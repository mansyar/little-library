import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { NarrationSentence, NarrationWord } from '../../src/lib/book/index.ts';
import {
  AudioController,
  createAudioController,
  resolveClipUrl,
  resolveHighlightedWordIndex,
  resolveWordHighlight,
} from '../../src/lib/reader/index.ts';
import type {
  AudioControllerOptions,
  AudioControllerSnapshot,
  AudioElementLike,
  MediaErrorLike,
} from '../../src/lib/reader/index.ts';

const DEFAULT_WORDS: readonly NarrationWord[] = [
  { text: 'First', startMs: 0, endMs: 200 },
  { text: 'Second', startMs: 300, endMs: 500 },
  { text: 'Third', startMs: 600, endMs: 900 },
];

function createSentence(id: string, overrides: Partial<NarrationSentence> = {}): NarrationSentence {
  const words = overrides.words ?? DEFAULT_WORDS;
  const base: NarrationSentence = {
    id,
    pageId: 'page-1',
    text: words.map((word) => word.text).join(' '),
    clip: `audio/demo/${id}.mp3`,
    durationMs: Math.max(...words.map((word) => word.endMs), 1),
    timingSource: 'estimated',
    words: [...words],
  };
  return { ...base, ...overrides };
}

class FakeAudio implements AudioElementLike {
  src = '';
  currentTime = 0;
  muted = false;
  paused = true;
  ended = false;
  error: MediaErrorLike | null = null;
  playCalls = 0;
  pauseCalls = 0;
  loadCalls = 0;
  removedAttributes: string[] = [];
  nextPlay: () => Promise<void> = () => Promise.resolve();
  private readonly listeners = new Map<string, Set<() => void>>();

  play(): Promise<void> {
    this.playCalls += 1;
    this.paused = false;
    return this.nextPlay();
  }

  pause(): void {
    this.pauseCalls += 1;
    this.paused = true;
  }

  load(): void {
    this.loadCalls += 1;
  }

  removeAttribute(name: string): void {
    this.removedAttributes.push(name);
    if (name === 'src') {
      this.src = '';
    }
  }

  addEventListener(type: string, listener: () => void): void {
    let typeListeners = this.listeners.get(type);
    if (typeListeners === undefined) {
      typeListeners = new Set();
      this.listeners.set(type, typeListeners);
    }
    typeListeners.add(listener);
  }

  removeEventListener(type: string, listener: () => void): void {
    this.listeners.get(type)?.delete(listener);
  }

  listenerCount(type: string): number {
    return this.listeners.get(type)?.size ?? 0;
  }

  emit(type: string): void {
    const typeListeners = this.listeners.get(type);
    if (typeListeners === undefined) {
      return;
    }
    for (const listener of typeListeners) {
      listener();
    }
  }
}

interface Deferred {
  readonly promise: Promise<void>;
  readonly resolve: () => void;
  readonly reject: (reason: unknown) => void;
}

function createDeferred(): Deferred {
  let resolveFn: (() => void) | undefined;
  let rejectFn: ((reason?: unknown) => void) | undefined;
  const promise = new Promise<void>((resolve, reject) => {
    resolveFn = () => resolve();
    rejectFn = (reason) => reject(reason);
  });
  return {
    promise,
    resolve: () => resolveFn?.(),
    reject: (reason) => rejectFn?.(reason),
  };
}

function namedError(name: string): Error {
  const error = new Error(name);
  error.name = name;
  return error;
}

function createController(
  audio: FakeAudio | null,
  options: Omit<AudioControllerOptions, 'createAudio'> = {},
): { controller: AudioController; getFactoryCalls: () => number } {
  let factoryCalls = 0;
  const controller = createAudioController({
    ...options,
    createAudio: () => {
      factoryCalls += 1;
      return audio;
    },
  });
  return { controller, getFactoryCalls: () => factoryCalls };
}

describe('word highlight timing resolver', () => {
  it('returns -1 and a null word for empty word lists', () => {
    expect(resolveHighlightedWordIndex([], 0)).toBe(-1);
    expect(resolveHighlightedWordIndex([], 500)).toBe(-1);
    expect(resolveWordHighlight([], 500)).toEqual({ index: -1, word: null });
  });

  it('clamps to the first word before the start and for invalid times', () => {
    expect(resolveHighlightedWordIndex(DEFAULT_WORDS, -50)).toBe(0);
    expect(resolveHighlightedWordIndex(DEFAULT_WORDS, 0)).toBe(0);
    expect(resolveHighlightedWordIndex(DEFAULT_WORDS, 150)).toBe(0);
    expect(resolveHighlightedWordIndex(DEFAULT_WORDS, Number.NaN)).toBe(0);
    expect(resolveHighlightedWordIndex(DEFAULT_WORDS, Number.NEGATIVE_INFINITY)).toBe(0);
  });

  it('resolves word starts and keeps the previous word across inter-word gaps', () => {
    expect(resolveHighlightedWordIndex(DEFAULT_WORDS, 200)).toBe(0);
    expect(resolveHighlightedWordIndex(DEFAULT_WORDS, 299)).toBe(0);
    expect(resolveHighlightedWordIndex(DEFAULT_WORDS, 300)).toBe(1);
    expect(resolveHighlightedWordIndex(DEFAULT_WORDS, 550)).toBe(1);
    expect(resolveHighlightedWordIndex(DEFAULT_WORDS, 600)).toBe(2);
  });

  it('clamps past the last word for longer audio and returns matching words', () => {
    expect(resolveHighlightedWordIndex(DEFAULT_WORDS, 900)).toBe(2);
    expect(resolveHighlightedWordIndex(DEFAULT_WORDS, 50_000)).toBe(2);
    expect(resolveHighlightedWordIndex(DEFAULT_WORDS, Number.POSITIVE_INFINITY)).toBe(2);
    expect(resolveWordHighlight(DEFAULT_WORDS, 350)).toEqual({
      index: 1,
      word: DEFAULT_WORDS[1],
    });
    expect(resolveWordHighlight(DEFAULT_WORDS, -1).word?.text).toBe('First');
  });

  it('resolves clip paths to root-relative public URLs', () => {
    expect(resolveClipUrl('audio/demo/s1.mp3')).toBe('/audio/demo/s1.mp3');
    expect(resolveClipUrl('/audio/demo/s1.mp3')).toBe('/audio/demo/s1.mp3');
    expect(resolveClipUrl('///audio/demo/s1.mp3')).toBe('/audio/demo/s1.mp3');
  });
});

describe('AudioController playback state machine', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('starts idle and locked, and ignores playPage before unlock', async () => {
    const audio = new FakeAudio();
    const { controller, getFactoryCalls } = createController(audio);
    const snapshots: AudioControllerSnapshot[] = [];
    controller.subscribe((snapshot) => snapshots.push(snapshot));

    expect(controller.state).toBe('idle');
    expect(controller.unlocked).toBe(false);
    expect(controller.muted).toBe(false);
    expect(controller.activePageId).toBeNull();
    expect(controller.currentSentence).toBeNull();
    expect(controller.currentSentenceId).toBeNull();
    expect(controller.currentWord).toBeNull();
    expect(controller.currentWordIndex).toBe(-1);
    expect(controller.errorCode).toBeNull();
    expect(controller.getSnapshot()).toEqual({
      state: 'idle',
      unlocked: false,
      muted: false,
      activePageId: null,
      currentSentenceId: null,
      currentWordIndex: -1,
      errorCode: null,
    });

    expect(await controller.playPage('page-1', [createSentence('s1')])).toBe(false);
    expect(controller.state).toBe('idle');
    expect(controller.activePageId).toBe('page-1');
    expect(controller.currentSentenceId).toBeNull();
    expect(getFactoryCalls()).toBe(0);
    expect(audio.playCalls).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
    expect(snapshots.at(-1)?.activePageId).toBe('page-1');

    controller.unlock();
    controller.unlock();
    expect(controller.unlocked).toBe(true);
    expect(getFactoryCalls()).toBe(1);
    expect(audio.muted).toBe(false);
    expect(audio.listenerCount('ended')).toBe(1);
    expect(audio.listenerCount('error')).toBe(1);
    expect(audio.listenerCount('timeupdate')).toBe(1);
  });

  it('plays sentences in order and advances on ended using one reusable element', async () => {
    const audio = new FakeAudio();
    const { controller, getFactoryCalls } = createController(audio);
    controller.unlock();
    const first = createSentence('s1');
    const second = createSentence('s2', { pageId: 'page-1' });

    const started = controller.playPage('page-1', [first, second]);
    expect(controller.state).toBe('loading');
    expect(await started).toBe(true);
    expect(controller.state).toBe('playing');
    expect(controller.currentSentenceId).toBe('s1');
    expect(controller.currentWord?.text).toBe('First');
    expect(controller.currentWordIndex).toBe(0);
    expect(audio.src).toBe('/audio/demo/s1.mp3');
    expect(audio.currentTime).toBe(0);
    expect(audio.playCalls).toBe(1);
    expect(vi.getTimerCount()).toBe(1);

    audio.currentTime = 0.35;
    audio.emit('ended');
    expect(controller.state).toBe('loading');
    expect(controller.currentSentenceId).toBe('s2');
    expect(audio.src).toBe('/audio/demo/s2.mp3');
    expect(audio.currentTime).toBe(0);
    expect(audio.playCalls).toBe(2);
    expect(getFactoryCalls()).toBe(1);
    expect(vi.getTimerCount()).toBe(0);

    await Promise.resolve();
    expect(controller.state).toBe('playing');
    expect(controller.currentWordIndex).toBe(0);
    expect(vi.getTimerCount()).toBe(1);

    audio.currentTime = 0.7;
    audio.emit('ended');
    expect(controller.state).toBe('ended');
    expect(controller.currentSentenceId).toBeNull();
    expect(controller.currentWordIndex).toBe(-1);
    expect(vi.getTimerCount()).toBe(0);
    expect(audio.playCalls).toBe(2);
    expect(audio.paused).toBe(true);

    audio.emit('ended');
    expect(controller.state).toBe('ended');

    const replayAfterEnd = controller.play();
    expect(controller.state).toBe('loading');
    expect(await replayAfterEnd).toBe(true);
    expect(controller.state).toBe('playing');
    expect(controller.currentSentenceId).toBe('s1');
    expect(audio.src).toBe('/audio/demo/s1.mp3');
    expect(audio.currentTime).toBe(0);
    expect(audio.playCalls).toBe(3);

    expect(await controller.play()).toBe(false);
  });

  it('updates highlight on timer ticks and timeupdate only while playing', async () => {
    const audio = new FakeAudio();
    const { controller } = createController(audio);
    const snapshots: AudioControllerSnapshot[] = [];
    controller.subscribe((snapshot) => snapshots.push(snapshot));
    expect(vi.getTimerCount()).toBe(0);

    controller.unlock();
    expect(vi.getTimerCount()).toBe(0);
    await controller.playPage('page-1', [createSentence('s1')]);
    expect(vi.getTimerCount()).toBe(1);

    audio.currentTime = 0.32;
    const beforeTimer = snapshots.length;
    vi.advanceTimersByTime(50);
    expect(controller.currentWordIndex).toBe(1);
    expect(controller.currentWord?.text).toBe('Second');
    expect(snapshots.length).toBeGreaterThan(beforeTimer);
    expect(vi.getTimerCount()).toBe(1);

    audio.currentTime = 0.65;
    const beforeTimeUpdate = snapshots.length;
    audio.emit('timeupdate');
    expect(controller.currentWordIndex).toBe(2);
    expect(controller.currentWord?.text).toBe('Third');
    expect(snapshots.length).toBeGreaterThan(beforeTimeUpdate);

    const beforeStableTick = snapshots.length;
    vi.advanceTimersByTime(100);
    expect(controller.currentWordIndex).toBe(2);
    expect(snapshots.length).toBe(beforeStableTick);
    expect(vi.getTimerCount()).toBe(1);
  });

  it('pauses while retaining sentence, word and position, then resumes', async () => {
    const audio = new FakeAudio();
    const { controller } = createController(audio);
    controller.unlock();
    await controller.playPage('page-1', [createSentence('s1'), createSentence('s2')]);

    audio.currentTime = 0.35;
    audio.emit('timeupdate');
    expect(controller.currentWordIndex).toBe(1);

    expect(controller.pause()).toBe(true);
    expect(controller.state).toBe('paused');
    expect(audio.paused).toBe(true);
    expect(controller.currentSentenceId).toBe('s1');
    expect(controller.currentWordIndex).toBe(1);
    expect(controller.currentWord?.text).toBe('Second');
    expect(vi.getTimerCount()).toBe(0);
    expect(controller.pause()).toBe(false);

    const resumed = controller.resume();
    expect(controller.state).toBe('loading');
    expect(await resumed).toBe(true);
    expect(controller.state).toBe('playing');
    expect(controller.currentSentenceId).toBe('s1');
    expect(controller.currentWordIndex).toBe(1);
    expect(audio.currentTime).toBe(0.35);
    expect(audio.src).toBe('/audio/demo/s1.mp3');
    expect(audio.playCalls).toBe(2);
    expect(vi.getTimerCount()).toBe(1);
    expect(await controller.resume()).toBe(false);

    expect(controller.pause()).toBe(true);
    audio.playCalls = 0;
    expect(await controller.play()).toBe(true);
    expect(controller.state).toBe('playing');
    expect(controller.currentSentenceId).toBe('s1');
    expect(audio.playCalls).toBe(1);
    expect(controller.pause()).toBe(true);
    expect(controller.state).toBe('paused');
    controller.stop();
    expect(controller.pause()).toBe(false);
  });

  it('pause during loading ignores the stale play resolution and resumes cleanly', async () => {
    const audio = new FakeAudio();
    const pendingPlay = createDeferred();
    audio.nextPlay = () => pendingPlay.promise;
    const { controller } = createController(audio);
    controller.unlock();

    const started = controller.playPage('page-1', [createSentence('s1')]);
    expect(controller.state).toBe('loading');
    expect(controller.pause()).toBe(true);
    expect(controller.state).toBe('paused');
    expect(vi.getTimerCount()).toBe(0);

    pendingPlay.resolve();
    expect(await started).toBe(false);
    expect(controller.state).toBe('paused');
    expect(controller.currentSentenceId).toBe('s1');
    expect(controller.currentWordIndex).toBe(0);
    expect(vi.getTimerCount()).toBe(0);

    audio.nextPlay = () => Promise.resolve();
    expect(await controller.resume()).toBe(true);
    expect(controller.state).toBe('playing');
  });

  it('replayPage restarts the first sentence and clears highlight', async () => {
    const audio = new FakeAudio();
    const { controller } = createController(audio);
    controller.unlock();
    await controller.playPage('page-1', [createSentence('s1'), createSentence('s2')]);

    audio.currentTime = 0.35;
    audio.emit('timeupdate');
    expect(controller.currentWordIndex).toBe(1);
    audio.currentTime = 0.7;
    audio.emit('ended');
    await Promise.resolve();
    expect(controller.currentSentenceId).toBe('s2');

    const replayed = controller.replayPage();
    expect(controller.state).toBe('loading');
    expect(controller.currentSentenceId).toBe('s1');
    expect(controller.currentWordIndex).toBe(0);
    expect(controller.currentWord?.text).toBe('First');
    expect(audio.src).toBe('/audio/demo/s1.mp3');
    expect(audio.currentTime).toBe(0);
    expect(await replayed).toBe(true);
    expect(controller.state).toBe('playing');
    expect(audio.playCalls).toBe(3);
    expect(vi.getTimerCount()).toBe(1);
  });

  it('replayPage from idle, stopped, muted or locked is safe and resets highlight', async () => {
    const audio = new FakeAudio();
    const { controller } = createController(audio);
    expect(await controller.replayPage()).toBe(false);
    expect(controller.state).toBe('idle');

    controller.unlock();
    await controller.playPage('page-1', [createSentence('s1')]);
    audio.currentTime = 0.35;
    audio.emit('timeupdate');
    expect(controller.currentWordIndex).toBe(1);

    controller.setMuted(true);
    expect(await controller.replayPage()).toBe(false);
    expect(controller.state).toBe('idle');
    expect(controller.currentSentenceId).toBeNull();
    expect(controller.currentWordIndex).toBe(-1);
    expect(audio.playCalls).toBe(1);
  });

  it('stop resets page, queue, highlight, timers and audio source', async () => {
    const audio = new FakeAudio();
    const { controller } = createController(audio);
    controller.unlock();
    await controller.playPage('page-1', [createSentence('s1')]);
    audio.currentTime = 0.65;
    audio.emit('timeupdate');
    expect(controller.currentWordIndex).toBe(2);
    expect(vi.getTimerCount()).toBe(1);

    controller.stop();
    expect(controller.state).toBe('idle');
    expect(controller.activePageId).toBeNull();
    expect(controller.currentSentence).toBeNull();
    expect(controller.currentSentenceId).toBeNull();
    expect(controller.currentWordIndex).toBe(-1);
    expect(controller.currentWord).toBeNull();
    expect(controller.unlocked).toBe(true);
    expect(audio.paused).toBe(true);
    expect(audio.removedAttributes).toContain('src');
    expect(audio.loadCalls).toBe(1);
    expect(audio.src).toBe('');
    expect(audio.currentTime).toBe(0);
    expect(vi.getTimerCount()).toBe(0);

    expect(await controller.play()).toBe(false);
    expect(await controller.replayPage()).toBe(false);
    expect(await controller.resume()).toBe(false);
    controller.stop();
    expect(controller.state).toBe('idle');
  });

  it('stop falls back to clearing src when removeAttribute is unavailable', async () => {
    const minimal: AudioElementLike = {
      src: 'audio/demo/s1.mp3',
      currentTime: 5,
      muted: false,
      play: () => Promise.resolve(),
      pause() {},
      addEventListener() {},
      removeEventListener() {},
    };
    const controller = new AudioController({ createAudio: () => minimal });
    controller.unlock();
    expect(await controller.playPage('page-1', [createSentence('s1')])).toBe(true);
    controller.stop();
    expect(minimal.src).toBe('');
    expect(minimal.currentTime).toBe(0);
    expect(controller.state).toBe('idle');

    const silent = new AudioController({ createAudio: () => null });
    silent.stop();
    expect(silent.state).toBe('idle');
  });

  it('notifies subscribers with snapshots and cleans up on unsubscribe and destroy', async () => {
    const audio = new FakeAudio();
    const { controller } = createController(audio);
    const received: AudioControllerSnapshot[] = [];
    const unsubscribe = controller.subscribe((snapshot) => received.push(snapshot));

    controller.unlock();
    expect(received).toHaveLength(1);
    expect(received[0]).toEqual(controller.getSnapshot());
    expect(received[0]?.unlocked).toBe(true);

    unsubscribe();
    await controller.playPage('page-1', [createSentence('s1')]);
    expect(received).toHaveLength(1);
    expect(controller.state).toBe('playing');

    const destroyEvents: AudioControllerSnapshot[] = [];
    controller.subscribe((snapshot) => destroyEvents.push(snapshot));
    controller.destroy();
    expect(destroyEvents).toHaveLength(1);
    expect(controller.state).toBe('idle');
    expect(audio.listenerCount('ended')).toBe(0);
    expect(audio.listenerCount('error')).toBe(0);
    expect(audio.listenerCount('timeupdate')).toBe(0);
    expect(vi.getTimerCount()).toBe(0);

    controller.stop();
    expect(destroyEvents).toHaveLength(1);
  });

  it('supports injectable timers', async () => {
    const audio = new FakeAudio();
    const scheduled: ReturnType<typeof setTimeout>[] = [];
    let cleared = 0;
    const { controller } = createController(audio, {
      timers: {
        setTimeout(callback, delayMs) {
          const handle = setTimeout(callback, delayMs);
          scheduled.push(handle);
          return handle;
        },
        clearTimeout(handle) {
          cleared += 1;
          clearTimeout(handle);
        },
      },
    });
    controller.unlock();
    await controller.playPage('page-1', [createSentence('s1')]);
    expect(scheduled.length).toBeGreaterThan(0);

    controller.pause();
    expect(cleared).toBeGreaterThanOrEqual(1);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('AudioController mute behavior', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('mutes by stopping active narration and never auto-plays on unmute', async () => {
    const audio = new FakeAudio();
    const { controller } = createController(audio);
    const snapshots: AudioControllerSnapshot[] = [];
    controller.subscribe((snapshot) => snapshots.push(snapshot));
    controller.unlock();
    await controller.playPage('page-1', [createSentence('s1'), createSentence('s2')]);

    audio.currentTime = 0.65;
    audio.emit('timeupdate');
    expect(controller.currentWordIndex).toBe(2);

    expect(controller.setMuted(true)).toBe(true);
    expect(controller.muted).toBe(true);
    expect(audio.muted).toBe(true);
    expect(controller.state).toBe('idle');
    expect(audio.paused).toBe(true);
    expect(controller.currentSentenceId).toBeNull();
    expect(controller.currentWordIndex).toBe(-1);
    expect(controller.activePageId).toBe('page-1');
    expect(controller.currentSentence).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
    expect(audio.playCalls).toBe(1);
    expect(snapshots.at(-1)?.muted).toBe(true);

    const countAfterMute = snapshots.length;
    expect(controller.setMuted(true)).toBe(true);
    expect(snapshots.length).toBe(countAfterMute);

    expect(controller.setMuted(false)).toBe(false);
    expect(controller.muted).toBe(false);
    expect(audio.muted).toBe(false);
    expect(controller.state).toBe('idle');
    expect(audio.playCalls).toBe(1);
    expect(vi.getTimerCount()).toBe(0);

    expect(await controller.play()).toBe(true);
    expect(controller.state).toBe('playing');
    expect(controller.currentSentenceId).toBe('s1');
    expect(audio.src).toBe('/audio/demo/s1.mp3');
    expect(audio.playCalls).toBe(2);

    expect(controller.toggleMuted()).toBe(true);
    expect(controller.state).toBe('idle');
    expect(audio.playCalls).toBe(2);

    expect(controller.toggleMuted()).toBe(false);
    expect(controller.state).toBe('idle');
    expect(controller.muted).toBe(false);
    expect(audio.muted).toBe(false);
    expect(audio.playCalls).toBe(2);
  });

  it('honors initial mute and blocks playPage while muted until unmuted', async () => {
    const audio = new FakeAudio();
    const { controller } = createController(audio, { muted: true });
    controller.unlock();
    expect(controller.muted).toBe(true);
    expect(audio.muted).toBe(true);

    expect(await controller.playPage('page-1', [createSentence('s1')])).toBe(false);
    expect(controller.state).toBe('idle');
    expect(audio.playCalls).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
    expect(controller.activePageId).toBe('page-1');

    expect(controller.setMuted(false)).toBe(false);
    expect(controller.state).toBe('idle');
    expect(audio.playCalls).toBe(0);
    expect(audio.muted).toBe(false);

    expect(await controller.play()).toBe(true);
    expect(controller.state).toBe('playing');
    expect(audio.playCalls).toBe(1);
  });
});

describe('AudioController error handling', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('handles an unavailable audio factory without throwing', async () => {
    const { controller } = createController(null);
    const snapshots: AudioControllerSnapshot[] = [];
    controller.subscribe((snapshot) => snapshots.push(snapshot));
    controller.unlock();
    expect(controller.unlocked).toBe(true);

    expect(await controller.playPage('page-1', [createSentence('s1')])).toBe(false);
    expect(controller.state).toBe('error');
    expect(controller.errorCode).toBe('no-audio');
    expect(controller.currentSentenceId).toBeNull();
    expect(controller.currentWordIndex).toBe(-1);
    expect(vi.getTimerCount()).toBe(0);
    expect(snapshots.at(-1)?.errorCode).toBe('no-audio');

    expect(await controller.play()).toBe(false);
    expect(await controller.replayPage()).toBe(false);
    expect(controller.state).toBe('error');
  });

  it('treats a throwing audio factory as unavailable', async () => {
    const controller = new AudioController({
      createAudio: () => {
        throw new Error('blocked');
      },
    });
    controller.unlock();
    expect(await controller.playPage('page-1', [createSentence('s1')])).toBe(false);
    expect(controller.state).toBe('error');
    expect(controller.errorCode).toBe('no-audio');
  });

  it('uses the default browser audio factory safely when Audio is unavailable', async () => {
    vi.stubGlobal('Audio', undefined);
    const controller = new AudioController();
    controller.unlock();
    expect(await controller.playPage('page-1', [createSentence('s1')])).toBe(false);
    expect(controller.state).toBe('error');
    expect(controller.errorCode).toBe('no-audio');
  });

  it('catches rejected play promises and classifies unsupported playback', async () => {
    const audio = new FakeAudio();
    const { controller } = createController(audio);
    controller.unlock();

    audio.nextPlay = () => Promise.reject(namedError('NotAllowedError'));
    expect(await controller.playPage('page-1', [createSentence('s1')])).toBe(false);
    expect(controller.state).toBe('error');
    expect(controller.errorCode).toBe('play-rejected');
    expect(controller.currentSentenceId).toBeNull();
    expect(controller.currentWordIndex).toBe(-1);
    expect(vi.getTimerCount()).toBe(0);
    expect(audio.paused).toBe(true);

    audio.emit('ended');
    expect(controller.state).toBe('error');

    audio.nextPlay = () => Promise.resolve();
    expect(await controller.play()).toBe(true);
    expect(controller.state).toBe('playing');
    expect(controller.errorCode).toBeNull();

    audio.nextPlay = () => Promise.reject(namedError('NotSupportedError'));
    expect(await controller.replayPage()).toBe(false);
    expect(controller.state).toBe('error');
    expect(controller.errorCode).toBe('unsupported');
  });

  it('handles synchronous play throws as play rejections', async () => {
    const audio = new FakeAudio();
    const { controller } = createController(audio);
    controller.unlock();
    audio.nextPlay = () => {
      throw new Error('sync failure');
    };

    expect(await controller.playPage('page-1', [createSentence('s1')])).toBe(false);
    expect(controller.state).toBe('error');
    expect(controller.errorCode).toBe('play-rejected');
  });

  it('ignores AbortError from stale loads after pause or stop', async () => {
    const audio = new FakeAudio();
    const { controller } = createController(audio);
    controller.unlock();

    const pausedPlay = createDeferred();
    audio.nextPlay = () => pausedPlay.promise;
    const firstStart = controller.playPage('page-1', [createSentence('s1')]);
    controller.pause();
    pausedPlay.reject(namedError('AbortError'));
    expect(await firstStart).toBe(false);
    expect(controller.state).toBe('paused');
    expect(controller.errorCode).toBeNull();

    const stoppedPlay = createDeferred();
    audio.nextPlay = () => stoppedPlay.promise;
    const resumeAttempt = controller.resume();
    expect(controller.state).toBe('loading');
    controller.stop();
    stoppedPlay.reject(namedError('AbortError'));
    expect(await resumeAttempt).toBe(false);
    expect(controller.state).toBe('idle');
    expect(controller.errorCode).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('returns to idle without error for AbortError tied to the current load', async () => {
    const audio = new FakeAudio();
    const abortedPlay = createDeferred();
    audio.nextPlay = () => abortedPlay.promise;
    const { controller } = createController(audio);
    controller.unlock();

    const started = controller.playPage('page-1', [createSentence('s1')]);
    abortedPlay.reject(namedError('AbortError'));
    expect(await started).toBe(false);
    expect(controller.state).toBe('idle');
    expect(controller.errorCode).toBeNull();
    expect(controller.currentSentenceId).toBeNull();
    expect(controller.currentWordIndex).toBe(-1);
    expect(vi.getTimerCount()).toBe(0);

    audio.nextPlay = () => Promise.resolve();
    expect(await controller.play()).toBe(true);
    expect(controller.state).toBe('playing');
    expect(controller.currentSentenceId).toBe('s1');
  });

  it('maps media error events to codes and ignores errors outside active playback', async () => {
    const audio = new FakeAudio();
    const { controller } = createController(audio);
    controller.unlock();
    audio.error = { code: 2 };
    audio.emit('error');
    expect(controller.state).toBe('idle');
    expect(controller.errorCode).toBeNull();

    await controller.playPage('page-1', [createSentence('s1')]);
    expect(controller.state).toBe('playing');
    expect(controller.errorCode).toBeNull();

    audio.error = { code: 2 };
    audio.emit('error');
    expect(controller.state).toBe('error');
    expect(controller.errorCode).toBe('network');
    expect(controller.currentSentenceId).toBeNull();
    expect(controller.currentWordIndex).toBe(-1);
    expect(audio.paused).toBe(true);
    expect(vi.getTimerCount()).toBe(0);

    const snapshots: AudioControllerSnapshot[] = [];
    controller.subscribe((snapshot) => snapshots.push(snapshot));
    audio.error = { code: 3 };
    audio.emit('error');
    expect(controller.errorCode).toBe('network');
    expect(snapshots).toHaveLength(0);

    audio.nextPlay = () => Promise.resolve();
    expect(await controller.play()).toBe(true);
    audio.error = { code: 3 };
    audio.emit('error');
    expect(controller.errorCode).toBe('decode');

    expect(await controller.play()).toBe(true);
    audio.error = { code: 4 };
    audio.emit('error');
    expect(controller.errorCode).toBe('unsupported');

    expect(await controller.play()).toBe(true);
    audio.error = { code: 1 };
    audio.emit('error');
    expect(controller.errorCode).toBe('media-error');

    expect(await controller.play()).toBe(true);
    audio.error = null;
    audio.emit('error');
    expect(controller.errorCode).toBe('media-error');

    controller.stop();
    audio.error = { code: 2 };
    audio.emit('error');
    expect(controller.state).toBe('idle');
    expect(controller.errorCode).toBeNull();
  });

  it('ignores media errors during ended state', async () => {
    const audio = new FakeAudio();
    const { controller } = createController(audio);
    controller.unlock();
    await controller.playPage('page-1', [createSentence('s1')]);
    audio.emit('ended');
    expect(controller.state).toBe('ended');
    audio.error = { code: 2 };
    audio.emit('error');
    expect(controller.state).toBe('ended');
    expect(controller.errorCode).toBeNull();
  });
});
