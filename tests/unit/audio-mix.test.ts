import { describe, expect, it } from 'vitest';

import type { StoryAudioManifest } from '../../src/lib/book/index.ts';
import {
  AMBIENCE_BASE_GAIN,
  CROSSFADE_MS,
  DUCK_DOWN_MS,
  DUCK_FACTOR,
  DUCK_UP_MS,
  END_FADE_MS,
  FADE_IN_MS,
  MASTER_BASE_GAIN,
  MUSIC_BASE_GAIN,
  createAudioMixController,
} from '../../src/lib/reader/audio-mix.ts';
import type {
  AudioMixContextLike,
  AudioMixTimers,
  NarrationSourceLike,
  NarrationSourceSnapshot,
} from '../../src/lib/reader/audio-mix.ts';
import { createCueAudioEngine } from '../../src/lib/reader/cue-audio.ts';

function makeManifest(): StoryAudioManifest {
  return {
    schemaVersion: 1,
    storyId: 'tortoise-and-hare',
    generator: {
      name: 'little-library/audio-generator',
      version: '1',
      license: 'CC0-1.0',
      sampleRate: 44100,
      format: 'mp3',
      bitrateKbps: 96,
    },
    beds: [
      {
        id: 'ambience-1',
        pageId: 'page-1',
        kind: 'ambience',
        clip: 'audio/tortoise-and-hare/ambience/ambience-1.mp3',
        durationMs: 20000,
        loop: true,
        mood: 'meadow',
      },
      {
        id: 'music-1',
        pageId: 'page-1',
        kind: 'music',
        clip: 'audio/tortoise-and-hare/music/music-1.mp3',
        durationMs: 24000,
        loop: true,
        mood: 'bright',
      },
      {
        id: 'ambience-2',
        pageId: 'page-2',
        kind: 'ambience',
        clip: 'audio/tortoise-and-hare/ambience/ambience-2.mp3',
        durationMs: 20000,
        loop: true,
        mood: 'meadow',
      },
      {
        id: 'music-2',
        pageId: 'page-2',
        kind: 'music',
        clip: 'audio/tortoise-and-hare/music/music-2.mp3',
        durationMs: 24000,
        loop: true,
        mood: 'bright',
      },
      {
        id: 'ambience-end',
        pageId: 'end',
        kind: 'ambience',
        clip: 'audio/tortoise-and-hare/ambience/ambience-end.mp3',
        durationMs: 20000,
        loop: true,
        mood: 'evening',
      },
      {
        id: 'music-end',
        pageId: 'end',
        kind: 'music',
        clip: 'audio/tortoise-and-hare/music/music-end.mp3',
        durationMs: 3000,
        loop: false,
        mood: 'calm',
      },
    ],
    views: [
      { pageId: 'cover', ambienceId: 'ambience-1', musicId: null, endPolicy: 'loop' },
      { pageId: 'page-1', ambienceId: 'ambience-1', musicId: 'music-1', endPolicy: 'loop' },
      { pageId: 'page-2', ambienceId: 'ambience-2', musicId: 'music-2', endPolicy: 'loop' },
      {
        pageId: 'end',
        ambienceId: 'ambience-end',
        musicId: 'music-end',
        endPolicy: 'fade-to-quiet',
      },
    ],
  };
}

interface FakeParamEvent {
  readonly kind: 'set' | 'ramp';
  readonly value: number;
  readonly time: number;
}

class FakeParam {
  value: number;
  readonly events: FakeParamEvent[] = [];
  readonly cancelCalls: number[] = [];

  constructor(initialValue = 0) {
    this.value = initialValue;
  }

  cancelScheduledValues(cancelTime: number): void {
    this.cancelCalls.push(cancelTime);
    for (let index = this.events.length - 1; index >= 0; index -= 1) {
      if (this.events[index]!.time >= cancelTime) {
        this.events.splice(index, 1);
      }
    }
  }

  setValueAtTime(value: number, startTime: number): void {
    this.value = value;
    this.events.push({ kind: 'set', value, time: startTime });
  }

  linearRampToValueAtTime(value: number, endTime: number): void {
    this.value = value;
    this.events.push({ kind: 'ramp', value, time: endTime });
  }
}

class FakeGainNode {
  readonly gain = new FakeParam(0);
  readonly connections: unknown[] = [];
  disconnectCalls = 0;

  connect(destination: unknown): unknown {
    this.connections.push(destination);
    return destination;
  }

  disconnect(): void {
    this.disconnectCalls += 1;
  }
}

class FakeBufferSource {
  buffer: unknown = null;
  loop = false;
  readonly connections: unknown[] = [];
  readonly starts: Array<number | undefined> = [];
  stopCalls = 0;
  disconnectCalls = 0;

  constructor(private readonly failOnStart: boolean) {}

  connect(destination: unknown): unknown {
    this.connections.push(destination);
    return destination;
  }

  disconnect(): void {
    this.disconnectCalls += 1;
  }

  start(when?: number): void {
    this.starts.push(when);
    if (this.failOnStart) {
      throw new Error('source start failed');
    }
  }

  stop(): void {
    this.stopCalls += 1;
  }
}

class FakeDestination {
  disconnectCalls = 0;

  disconnect(): void {
    this.disconnectCalls += 1;
  }
}

interface FakeContextOptions {
  readonly failSourceIndexes?: ReadonlySet<number>;
  readonly closeRejects?: boolean;
  readonly resumeRejects?: boolean;
}

class FakeContext implements AudioMixContextLike {
  readonly currentTime = 10;
  state = 'running';
  readonly destination = new FakeDestination();
  readonly gains: FakeGainNode[] = [];
  readonly sources: FakeBufferSource[] = [];
  readonly decodeCalls: ArrayBuffer[] = [];
  closeCalls = 0;
  resumeCalls = 0;
  suspendCalls = 0;

  constructor(private readonly options: FakeContextOptions = {}) {}

  resume(): Promise<void> {
    this.resumeCalls += 1;
    if (this.options.resumeRejects === true) {
      return Promise.reject(new Error('resume failed'));
    }
    this.state = 'running';
    return Promise.resolve();
  }

  suspend(): Promise<void> {
    this.suspendCalls += 1;
    this.state = 'suspended';
    return Promise.resolve();
  }

  close(): Promise<void> {
    this.closeCalls += 1;
    this.state = 'closed';
    if (this.options.closeRejects === true) {
      return Promise.reject(new Error('close failed'));
    }
    return Promise.resolve();
  }

  createGain(): FakeGainNode {
    const gain = new FakeGainNode();
    this.gains.push(gain);
    return gain;
  }

  createBufferSource(): FakeBufferSource {
    const index = this.sources.length;
    const fail = this.options.failSourceIndexes?.has(index) === true;
    const source = new FakeBufferSource(fail);
    this.sources.push(source);
    return source;
  }

  decodeAudioData(data: ArrayBuffer): Promise<unknown> {
    this.decodeCalls.push(data);
    return Promise.resolve({ bufferFor: new TextDecoder().decode(data) });
  }
}

interface FakeTimerEntry {
  readonly id: number;
  readonly callback: () => void;
  readonly delayMs: number;
  cleared: boolean;
}

function createFakeTimers() {
  let nextId = 1;
  const scheduled: FakeTimerEntry[] = [];
  const timers: AudioMixTimers = {
    setTimeout(callback, delayMs) {
      const entry: FakeTimerEntry = { id: nextId, callback, delayMs, cleared: false };
      nextId += 1;
      scheduled.push(entry);
      return entry.id as unknown as ReturnType<typeof setTimeout>;
    },
    clearTimeout(handle) {
      const id = Number(handle);
      const entry = scheduled.find((item) => item.id === id);
      if (entry !== undefined) {
        entry.cleared = true;
      }
    },
  };

  function pending(): FakeTimerEntry[] {
    return scheduled.filter((entry) => !entry.cleared);
  }

  function runNext(): boolean {
    const entry = pending()[0];
    if (entry === undefined) {
      return false;
    }
    entry.cleared = true;
    entry.callback();
    return true;
  }

  function runAll(): void {
    while (runNext()) {
      // Drain every pending timeout in schedule order.
    }
  }

  return { timers, scheduled, pending, runNext, runAll };
}

class FakeNarration implements NarrationSourceLike {
  private snapshot: NarrationSourceSnapshot;
  private readonly listeners = new Set<(snapshot: NarrationSourceSnapshot) => void>();

  constructor(state = 'idle') {
    this.snapshot = { state, unlocked: false, muted: false };
  }

  subscribe(listener: (snapshot: NarrationSourceSnapshot) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  getSnapshot(): NarrationSourceSnapshot {
    return this.snapshot;
  }

  setState(state: string): void {
    this.snapshot = { ...this.snapshot, state };
    for (const listener of this.listeners) {
      listener(this.snapshot);
    }
  }

  get listenerCount(): number {
    return this.listeners.size;
  }
}

async function flushMicrotasks(): Promise<void> {
  for (let index = 0; index < 12; index += 1) {
    await Promise.resolve();
  }
}

function encodeBytes(text: string): ArrayBuffer {
  const bytes = new TextEncoder().encode(text);
  const copy = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(copy).set(bytes);
  return copy;
}

interface Harness {
  readonly controller: ReturnType<typeof createAudioMixController>;
  readonly context: FakeContext;
  readonly timers: ReturnType<typeof createFakeTimers>;
  readonly narration: FakeNarration;
  readonly errors: string[];
  readonly fetchedUrls: string[];
  readonly factoryCalls: () => number;
}

const AMB1_URL = '/audio/tortoise-and-hare/ambience/ambience-1.mp3';
const MUS1_URL = '/audio/tortoise-and-hare/music/music-1.mp3';
const AMB2_URL = '/audio/tortoise-and-hare/ambience/ambience-2.mp3';
const MUS2_URL = '/audio/tortoise-and-hare/music/music-2.mp3';

function makeHarness(
  overrides: {
    readonly context?: FakeContext;
    readonly narrationState?: string;
    readonly fetchArrayBuffer?: (url: string) => Promise<ArrayBuffer>;
    readonly decodeAudioData?: (
      context: AudioMixContextLike,
      data: ArrayBuffer,
    ) => Promise<unknown>;
    readonly manifest?: StoryAudioManifest;
  } = {},
): Harness {
  const context = overrides.context ?? new FakeContext();
  const timers = createFakeTimers();
  const narration = new FakeNarration(overrides.narrationState ?? 'idle');
  const errors: string[] = [];
  const fetchedUrls: string[] = [];
  let factoryCalls = 0;
  const controller = createAudioMixController({
    manifest: overrides.manifest ?? makeManifest(),
    createAudioContext: () => {
      factoryCalls += 1;
      return context;
    },
    narration,
    timers: timers.timers,
    onError: (code) => {
      errors.push(code);
    },
    fetchArrayBuffer:
      overrides.fetchArrayBuffer ??
      (async (url: string) => {
        fetchedUrls.push(url);
        return encodeBytes(url);
      }),
    decodeAudioData:
      overrides.decodeAudioData ??
      (async (_context: AudioMixContextLike, data: ArrayBuffer) => ({
        bufferFor: new TextDecoder().decode(data),
      })),
  });
  return {
    controller,
    context,
    timers,
    narration,
    errors,
    fetchedUrls,
    factoryCalls: () => factoryCalls,
  };
}

describe('audio mix constants', () => {
  it('exports the briefed base gains and timing constants', () => {
    expect(AMBIENCE_BASE_GAIN).toBe(0.3);
    expect(MUSIC_BASE_GAIN).toBe(0.45);
    expect(MASTER_BASE_GAIN).toBe(1.0);
    expect(DUCK_FACTOR).toBe(0.25);
    expect(DUCK_DOWN_MS).toBe(400);
    expect(DUCK_UP_MS).toBe(800);
    expect(CROSSFADE_MS).toBeGreaterThanOrEqual(500);
    expect(CROSSFADE_MS).toBeLessThanOrEqual(700);
  });
});

describe('AudioMixController', () => {
  it('creates the context lazily on unlock and never starts playback from it', async () => {
    const harness = makeHarness();
    expect(harness.factoryCalls()).toBe(0);
    expect(harness.controller.getSharedAudioContext()).toBeNull();
    expect(harness.controller.getSnapshot()).toEqual({
      status: 'idle',
      pageId: null,
      view: null,
      ducked: false,
      muted: false,
      errorCode: null,
    });

    await harness.controller.unlock();

    expect(harness.factoryCalls()).toBe(1);
    expect(harness.controller.getSharedAudioContext()).toBe(harness.context);
    expect(harness.context.gains).toHaveLength(3);
    const [ambienceBus, musicBus, master] = harness.context.gains;
    expect(ambienceBus?.gain.value).toBe(AMBIENCE_BASE_GAIN);
    expect(musicBus?.gain.value).toBe(MUSIC_BASE_GAIN);
    expect(master?.gain.value).toBe(MASTER_BASE_GAIN);
    expect(ambienceBus?.connections).toEqual([master]);
    expect(musicBus?.connections).toEqual([master]);
    expect(master?.connections).toEqual([harness.context.destination]);
    expect(harness.context.sources).toHaveLength(0);
    expect(harness.controller.getSnapshot().status).toBe('idle');

    await harness.controller.unlock();
    expect(harness.factoryCalls()).toBe(1);
  });

  it('resumes a suspended context on unlock and stays silent when resume rejects', async () => {
    const suspended = new FakeContext();
    suspended.state = 'suspended';
    const harness = makeHarness({ context: suspended });
    await harness.controller.unlock();
    expect(suspended.resumeCalls).toBe(1);
    expect(suspended.state).toBe('running');

    const rejecting = new FakeContext({ resumeRejects: true });
    rejecting.state = 'suspended';
    const failing = makeHarness({ context: rejecting });
    await expect(failing.controller.unlock()).resolves.toBeUndefined();
    expect(rejecting.resumeCalls).toBe(1);
    expect(failing.controller.getSnapshot().status).toBe('idle');
  });

  it('plays both beds of a view with base bus gains and looping sources', async () => {
    const harness = makeHarness();
    harness.controller.playView('page-1');
    await flushMicrotasks();

    expect(harness.factoryCalls()).toBe(1);
    expect(harness.fetchedUrls).toEqual([AMB1_URL, MUS1_URL]);
    const snapshot = harness.controller.getSnapshot();
    expect(snapshot.status).toBe('playing');
    expect(snapshot.pageId).toBe('page-1');
    expect(snapshot.ducked).toBe(false);
    expect(snapshot.errorCode).toBeNull();

    const [ambienceSource, musicSource] = harness.context.sources;
    expect(harness.context.sources).toHaveLength(2);
    expect(ambienceSource?.buffer).toEqual({ bufferFor: AMB1_URL });
    expect(musicSource?.buffer).toEqual({ bufferFor: MUS1_URL });
    expect(ambienceSource?.loop).toBe(true);
    expect(musicSource?.loop).toBe(true);
    expect(ambienceSource?.starts).toEqual([10]);
    expect(musicSource?.starts).toEqual([10]);

    const ambienceBus = harness.context.gains[0];
    const musicBus = harness.context.gains[1];
    const ambienceVoiceGain = harness.context.gains[3];
    const musicVoiceGain = harness.context.gains[4];
    expect(ambienceSource?.connections).toEqual([ambienceVoiceGain]);
    expect(musicSource?.connections).toEqual([musicVoiceGain]);
    expect(ambienceVoiceGain?.connections).toEqual([ambienceBus]);
    expect(musicVoiceGain?.connections).toEqual([musicBus]);
    expect(ambienceVoiceGain?.gain.events).toEqual([
      { kind: 'set', value: 0, time: 10 },
      { kind: 'ramp', value: 1, time: 10 + FADE_IN_MS / 1000 },
    ]);
    expect(ambienceBus?.gain.value).toBe(AMBIENCE_BASE_GAIN);
    expect(musicBus?.gain.value).toBe(MUSIC_BASE_GAIN);
    expect(harness.errors).toEqual([]);
  });

  it('plays ambience-only views whose musicId is null', async () => {
    const harness = makeHarness();
    harness.controller.playView('cover');
    await flushMicrotasks();

    expect(harness.context.sources).toHaveLength(1);
    expect(harness.context.sources[0]?.buffer).toEqual({ bufferFor: AMB1_URL });
    expect(harness.controller.getSnapshot().status).toBe('playing');
    expect(harness.controller.getSnapshot().pageId).toBe('cover');
  });

  it('ducks buses while narration loads or plays and restores afterwards', async () => {
    const harness = makeHarness();
    harness.controller.playView('page-1');
    await flushMicrotasks();
    const ambienceBus = harness.context.gains[0];
    const musicBus = harness.context.gains[1];
    expect(ambienceBus).toBeDefined();
    expect(musicBus).toBeDefined();

    harness.narration.setState('loading');
    expect(harness.controller.getSnapshot().ducked).toBe(true);
    const ambienceDuckEvents = ambienceBus?.gain.events ?? [];
    const musicDuckEvents = musicBus?.gain.events ?? [];
    expect(ambienceDuckEvents.at(-2)).toEqual({ kind: 'set', value: AMBIENCE_BASE_GAIN, time: 10 });
    expect(ambienceDuckEvents.at(-1)?.kind).toBe('ramp');
    expect(ambienceDuckEvents.at(-1)?.value).toBeCloseTo(AMBIENCE_BASE_GAIN * DUCK_FACTOR);
    expect(ambienceDuckEvents.at(-1)?.time).toBeCloseTo(10 + DUCK_DOWN_MS / 1000);
    expect(musicDuckEvents.at(-1)?.kind).toBe('ramp');
    expect(musicDuckEvents.at(-1)?.value).toBeCloseTo(MUSIC_BASE_GAIN * DUCK_FACTOR);
    expect(musicDuckEvents.at(-1)?.time).toBeCloseTo(10 + DUCK_DOWN_MS / 1000);

    harness.narration.setState('playing');
    expect(ambienceBus?.gain.events).toHaveLength(ambienceDuckEvents.length);

    harness.narration.setState('paused');
    expect(harness.controller.getSnapshot().ducked).toBe(false);
    const ambienceRestore = ambienceBus?.gain.events.at(-1);
    expect(ambienceRestore?.kind).toBe('ramp');
    expect(ambienceRestore?.value).toBe(AMBIENCE_BASE_GAIN);
    expect(ambienceRestore?.time).toBeCloseTo(10 + DUCK_UP_MS / 1000);
    expect(musicBus?.gain.events.at(-1)?.value).toBe(MUSIC_BASE_GAIN);

    harness.narration.setState('ended');
    expect(harness.controller.getSnapshot().ducked).toBe(false);
    harness.narration.setState('idle');
    expect(harness.controller.getSnapshot().ducked).toBe(false);
  });

  it('cancels a stale duck ramp when narration restores before it completes', async () => {
    const harness = makeHarness();
    harness.controller.playView('page-1');
    await flushMicrotasks();
    const ambienceBus = harness.context.gains[0];
    const musicBus = harness.context.gains[1];

    harness.narration.setState('loading');
    const ambienceCancelsAfterDuck = ambienceBus?.gain.cancelCalls.length ?? 0;
    const musicCancelsAfterDuck = musicBus?.gain.cancelCalls.length ?? 0;
    expect(ambienceCancelsAfterDuck).toBeGreaterThan(0);
    expect(musicCancelsAfterDuck).toBeGreaterThan(0);

    harness.narration.setState('paused');
    expect(ambienceBus?.gain.cancelCalls.length).toBeGreaterThan(ambienceCancelsAfterDuck);
    expect(musicBus?.gain.cancelCalls.length).toBeGreaterThan(musicCancelsAfterDuck);
    expect(ambienceBus?.gain.cancelCalls).toContain(10);

    const ambienceEvents = ambienceBus?.gain.events ?? [];
    expect(
      ambienceEvents.some(
        (event) =>
          event.kind === 'ramp' && Math.abs(event.value - AMBIENCE_BASE_GAIN * DUCK_FACTOR) < 1e-9,
      ),
    ).toBe(false);
    expect(ambienceEvents.at(-1)?.kind).toBe('ramp');
    expect(ambienceEvents.at(-1)?.value).toBe(AMBIENCE_BASE_GAIN);

    const musicEvents = musicBus?.gain.events ?? [];
    expect(
      musicEvents.some(
        (event) =>
          event.kind === 'ramp' && Math.abs(event.value - MUSIC_BASE_GAIN * DUCK_FACTOR) < 1e-9,
      ),
    ).toBe(false);
    expect(musicEvents.at(-1)?.value).toBe(MUSIC_BASE_GAIN);
  });

  it('starts ducked when narration is already playing at construction', async () => {
    const harness = makeHarness({ narrationState: 'playing' });
    expect(harness.controller.getSnapshot().ducked).toBe(true);
    await harness.controller.unlock();
    expect(harness.context.gains[0]?.gain.value).toBeCloseTo(AMBIENCE_BASE_GAIN * DUCK_FACTOR);
    expect(harness.context.gains[1]?.gain.value).toBeCloseTo(MUSIC_BASE_GAIN * DUCK_FACTOR);
  });

  it('tolerates a narration source whose snapshot or subscribe throws', () => {
    const throwingNarration: NarrationSourceLike = {
      getSnapshot() {
        throw new Error('snapshot unavailable');
      },
      subscribe() {
        throw new Error('subscribe unavailable');
      },
    };
    const context = new FakeContext();
    const controller = createAudioMixController({
      manifest: makeManifest(),
      createAudioContext: () => context,
      narration: throwingNarration,
    });
    expect(controller.getSnapshot().ducked).toBe(false);
    expect(() => controller.dispose()).not.toThrow();
  });

  it('mute stops instantly, unmute never auto-starts, and playView while muted is a no-op', async () => {
    const harness = makeHarness();
    harness.controller.playView('page-1');
    await flushMicrotasks();
    expect(harness.context.sources).toHaveLength(2);

    harness.controller.setMuted(true);
    const mutedSnapshot = harness.controller.getSnapshot();
    expect(mutedSnapshot.muted).toBe(true);
    expect(mutedSnapshot.status).toBe('idle');
    expect(mutedSnapshot.pageId).toBeNull();
    for (const source of harness.context.sources) {
      expect(source.stopCalls).toBe(1);
      expect(source.disconnectCalls).toBe(1);
    }

    harness.controller.playView('page-1');
    await flushMicrotasks();
    expect(harness.context.sources).toHaveLength(2);

    harness.controller.setMuted(false);
    await flushMicrotasks();
    expect(harness.controller.getSnapshot().status).toBe('idle');
    expect(harness.context.sources).toHaveLength(2);

    harness.controller.playView('page-1');
    await flushMicrotasks();
    expect(harness.context.sources).toHaveLength(4);
    expect(harness.controller.getSnapshot().status).toBe('playing');
    expect(harness.fetchedUrls).toEqual([AMB1_URL, MUS1_URL]);
  });

  it('suspends on hidden and resumes on visible only when a view was playing', async () => {
    const harness = makeHarness();
    harness.controller.playView('page-1');
    await flushMicrotasks();

    harness.controller.setSuspended(true);
    expect(harness.controller.getSnapshot().status).toBe('suspended');
    expect(harness.controller.getSnapshot().pageId).toBe('page-1');
    for (const source of harness.context.sources) {
      expect(source.stopCalls).toBe(1);
    }

    harness.controller.setSuspended(false);
    await flushMicrotasks();
    expect(harness.controller.getSnapshot().status).toBe('playing');
    expect(harness.context.sources).toHaveLength(4);
    expect(harness.fetchedUrls).toEqual([AMB1_URL, MUS1_URL]);

    const idle = makeHarness();
    idle.controller.setSuspended(true);
    expect(idle.controller.getSnapshot().status).toBe('idle');
    idle.controller.playView('page-1');
    await flushMicrotasks();
    expect(idle.context.sources).toHaveLength(0);
    idle.controller.setSuspended(false);
    await flushMicrotasks();
    expect(idle.context.sources).toHaveLength(0);
    expect(idle.controller.getSnapshot().status).toBe('idle');
  });

  it('crossfades the previous view out over CROSSFADE_MS and stops it after the fade', async () => {
    const harness = makeHarness();
    harness.controller.playView('page-1');
    await flushMicrotasks();
    const oldSources = [...harness.context.sources];
    const oldVoiceGains = [harness.context.gains[3], harness.context.gains[4]];

    harness.controller.playView('page-2');
    await flushMicrotasks();

    expect(harness.controller.getSnapshot().status).toBe('playing');
    expect(harness.controller.getSnapshot().pageId).toBe('page-2');
    for (const gain of oldVoiceGains) {
      expect(gain?.gain.events.at(-1)).toEqual({
        kind: 'ramp',
        value: 0,
        time: 10 + CROSSFADE_MS / 1000,
      });
    }
    for (const source of oldSources) {
      expect(source.stopCalls).toBe(0);
    }
    const newSources = harness.context.sources.slice(2);
    expect(newSources).toHaveLength(2);
    expect(newSources[0]?.buffer).toEqual({ bufferFor: AMB2_URL });
    expect(newSources[1]?.buffer).toEqual({ bufferFor: MUS2_URL });
    const newVoiceGain = harness.context.gains[6];
    expect(newVoiceGain?.gain.events.at(-1)).toEqual({
      kind: 'ramp',
      value: 1,
      time: 10 + CROSSFADE_MS / 1000,
    });

    harness.timers.runAll();
    for (const source of oldSources) {
      expect(source.stopCalls).toBe(1);
      expect(source.disconnectCalls).toBe(1);
    }
    for (const source of newSources) {
      expect(source.stopCalls).toBe(0);
    }
  });

  it('plays the end music once and fades to quiet', async () => {
    const harness = makeHarness();
    harness.controller.playView('end');
    await flushMicrotasks();

    const [ambienceSource, musicSource] = harness.context.sources;
    expect(harness.context.sources).toHaveLength(2);
    expect(ambienceSource?.loop).toBe(true);
    expect(musicSource?.loop).toBe(false);
    expect(musicSource?.buffer).toEqual({
      bufferFor: '/audio/tortoise-and-hare/music/music-end.mp3',
    });
    const endDelay = harness.timers.pending().map((entry) => entry.delayMs);
    expect(endDelay).toContain(3000 - END_FADE_MS);

    expect(harness.timers.runNext()).toBe(true);
    const ambienceBus = harness.context.gains[0];
    const musicBus = harness.context.gains[1];
    expect(ambienceBus?.gain.events.at(-1)).toEqual({
      kind: 'ramp',
      value: 0,
      time: 10 + END_FADE_MS / 1000,
    });
    expect(musicBus?.gain.events.at(-1)?.value).toBe(0);
    for (const source of harness.context.sources) {
      expect(source.stopCalls).toBe(0);
    }

    harness.timers.runAll();
    for (const source of harness.context.sources) {
      expect(source.stopCalls).toBe(1);
    }
    const snapshot = harness.controller.getSnapshot();
    expect(snapshot.status).toBe('idle');
    expect(snapshot.pageId).toBeNull();
    expect(snapshot.view).toBeNull();
  });

  it('restores bus gains when playView restarts after a completed end fade', async () => {
    const harness = makeHarness();
    harness.controller.playView('end');
    await flushMicrotasks();
    expect(harness.controller.getSnapshot().status).toBe('playing');

    harness.timers.runAll();
    expect(harness.controller.getSnapshot().status).toBe('idle');
    const ambienceBus = harness.context.gains[0];
    const musicBus = harness.context.gains[1];
    expect(ambienceBus?.gain.events.at(-1)?.value).toBe(0);
    expect(musicBus?.gain.events.at(-1)?.value).toBe(0);

    harness.controller.playView('page-1');
    await flushMicrotasks();

    expect(harness.controller.getSnapshot().status).toBe('playing');
    expect(harness.controller.getSnapshot().pageId).toBe('page-1');
    expect(ambienceBus?.gain.events.at(-1)).toEqual({
      kind: 'set',
      value: AMBIENCE_BASE_GAIN,
      time: 10,
    });
    expect(musicBus?.gain.events.at(-1)).toEqual({
      kind: 'set',
      value: MUSIC_BASE_GAIN,
      time: 10,
    });
    expect(ambienceBus?.gain.value).toBe(AMBIENCE_BASE_GAIN);
    expect(musicBus?.gain.value).toBe(MUSIC_BASE_GAIN);
  });

  it('restores bus gains when visible restart follows a suspend during the end fade', async () => {
    const harness = makeHarness();
    harness.controller.playView('end');
    await flushMicrotasks();
    expect(harness.controller.getSnapshot().status).toBe('playing');

    expect(harness.timers.runNext()).toBe(true);
    const ambienceBus = harness.context.gains[0];
    const musicBus = harness.context.gains[1];
    expect(ambienceBus?.gain.events.at(-1)).toEqual({
      kind: 'ramp',
      value: 0,
      time: 10 + END_FADE_MS / 1000,
    });

    harness.controller.setSuspended(true);
    expect(harness.controller.getSnapshot().status).toBe('suspended');

    harness.controller.setSuspended(false);
    await flushMicrotasks();

    expect(harness.controller.getSnapshot().status).toBe('playing');
    expect(harness.controller.getSnapshot().pageId).toBe('end');
    expect(ambienceBus?.gain.events.at(-1)).toEqual({
      kind: 'set',
      value: AMBIENCE_BASE_GAIN,
      time: 10,
    });
    expect(musicBus?.gain.events.at(-1)).toEqual({
      kind: 'set',
      value: MUSIC_BASE_GAIN,
      time: 10,
    });
    expect(ambienceBus?.gain.value).toBe(AMBIENCE_BASE_GAIN);
    expect(musicBus?.gain.value).toBe(MUSIC_BASE_GAIN);
  });

  it('generation-guards rapid A-B-A view changes so only the latest starts sources', async () => {
    const resolvers = new Map<string, (data: ArrayBuffer) => void>();
    const fetched: string[] = [];
    const harness = makeHarness({
      fetchArrayBuffer: (url: string) =>
        new Promise<ArrayBuffer>((resolve) => {
          fetched.push(url);
          resolvers.set(url, resolve);
        }),
    });

    harness.controller.playView('page-1');
    harness.controller.playView('page-2');
    harness.controller.playView('page-1');
    expect(fetched).toEqual([AMB1_URL, MUS1_URL, AMB2_URL, MUS2_URL]);

    for (const [url, resolve] of resolvers) {
      resolve(encodeBytes(url));
    }
    await flushMicrotasks();

    expect(harness.controller.getSnapshot().status).toBe('playing');
    expect(harness.controller.getSnapshot().pageId).toBe('page-1');
    expect(harness.context.sources).toHaveLength(2);
    expect(harness.context.sources[0]?.buffer).toEqual({ bufferFor: AMB1_URL });
    expect(harness.context.sources[1]?.buffer).toEqual({ bufferFor: MUS1_URL });
    harness.timers.runAll();
    for (const source of harness.context.sources) {
      expect(source.stopCalls).toBe(0);
    }
  });

  it('stopAll cancels an in-flight load so no sources start', async () => {
    const resolvers: Array<(data: ArrayBuffer) => void> = [];
    const harness = makeHarness({
      fetchArrayBuffer: (url: string) =>
        new Promise<ArrayBuffer>((resolve) => {
          resolvers.push(() => resolve(encodeBytes(url)));
        }),
    });

    harness.controller.playView('page-1');
    harness.controller.stopAll();
    for (const resolve of resolvers) {
      resolve(new ArrayBuffer(0));
    }
    await flushMicrotasks();

    expect(harness.context.sources).toHaveLength(0);
    expect(harness.controller.getSnapshot().status).toBe('idle');
  });

  it('reports decode failures in the snapshot and can retry successfully', async () => {
    let failMusicDecode = true;
    const harness = makeHarness({
      decodeAudioData: async (_context: AudioMixContextLike, data: ArrayBuffer) => {
        const url = new TextDecoder().decode(data);
        if (failMusicDecode && url === MUS1_URL) {
          throw new Error('decode failed');
        }
        return { bufferFor: url };
      },
    });

    harness.controller.playView('page-1');
    await flushMicrotasks();

    const failed = harness.controller.getSnapshot();
    expect(failed.status).toBe('error');
    expect(failed.errorCode).toBe('decode');
    expect(failed.pageId).toBe('page-1');
    expect(harness.errors).toEqual(['decode']);
    expect(harness.context.sources).toHaveLength(0);

    failMusicDecode = false;
    harness.controller.playView('page-1');
    await flushMicrotasks();
    expect(harness.controller.getSnapshot().status).toBe('playing');
    expect(harness.context.sources).toHaveLength(2);
    expect(harness.fetchedUrls).toEqual([AMB1_URL, MUS1_URL, MUS1_URL]);
  });

  it('reports fetch failures as network errors without throwing', async () => {
    const harness = makeHarness({
      fetchArrayBuffer: async () => {
        throw new Error('network unavailable');
      },
    });

    harness.controller.playView('page-1');
    await flushMicrotasks();

    expect(harness.controller.getSnapshot().status).toBe('error');
    expect(harness.controller.getSnapshot().errorCode).toBe('network');
    expect(harness.errors).toEqual(['network']);
    expect(harness.context.sources).toHaveLength(0);
  });

  it('stays silent when the audio context is unavailable or the factory throws', async () => {
    const errors: string[] = [];
    const timers = createFakeTimers();
    const controller = createAudioMixController({
      manifest: makeManifest(),
      createAudioContext: () => null,
      timers: timers.timers,
      onError: (code) => {
        errors.push(code);
      },
      fetchArrayBuffer: async () => new ArrayBuffer(0),
    });

    await expect(controller.unlock()).resolves.toBeUndefined();
    expect(errors).toEqual(['unsupported']);
    expect(controller.getSnapshot().status).toBe('idle');
    expect(controller.getSharedAudioContext()).toBeNull();
    expect(() => controller.playView('page-1')).not.toThrow();
    expect(controller.getSnapshot().status).toBe('idle');
    expect(errors).toEqual(['unsupported', 'unsupported']);

    const throwing = createAudioMixController({
      manifest: makeManifest(),
      createAudioContext: () => {
        throw new Error('factory failed');
      },
    });
    await expect(throwing.unlock()).resolves.toBeUndefined();
    expect(throwing.getSnapshot().status).toBe('idle');
  });

  it('stays silent when the context cannot build gains', async () => {
    const bareContext: AudioMixContextLike = {
      currentTime: 0,
      state: 'running',
      destination: {},
    };
    const errors: string[] = [];
    const controller = createAudioMixController({
      manifest: makeManifest(),
      createAudioContext: () => bareContext,
      onError: (code) => {
        errors.push(code);
      },
    });

    await expect(controller.unlock()).resolves.toBeUndefined();
    expect(errors).toEqual(['unsupported']);
    expect(controller.getSnapshot().status).toBe('idle');
  });

  it('no-ops unknown pages and reports unknown-view', async () => {
    const harness = makeHarness();
    harness.controller.playView('page-1');
    await flushMicrotasks();
    const before = harness.controller.getSnapshot();

    harness.controller.playView('page-99');

    expect(harness.errors).toEqual(['unknown-view']);
    expect(harness.controller.getSnapshot()).toEqual(before);
    expect(harness.context.sources).toHaveLength(2);
    for (const source of harness.context.sources) {
      expect(source.stopCalls).toBe(0);
    }
  });

  it('reports a missing bed in the snapshot without starting sources', async () => {
    const manifest = makeManifest();
    const brokenManifest: StoryAudioManifest = {
      ...manifest,
      views: manifest.views.map((view) =>
        view.pageId === 'page-1' ? { ...view, musicId: 'music-missing' } : view,
      ),
    };
    const harness = makeHarness({ manifest: brokenManifest });

    harness.controller.playView('page-1');
    await flushMicrotasks();

    expect(harness.controller.getSnapshot().status).toBe('error');
    expect(harness.controller.getSnapshot().errorCode).toBe('missing-bed');
    expect(harness.errors).toEqual(['missing-bed']);
    expect(harness.context.sources).toHaveLength(0);
  });

  it('degrades to the surviving bed when one source fails to start', async () => {
    const context = new FakeContext({ failSourceIndexes: new Set([0]) });
    const harness = makeHarness({ context });

    harness.controller.playView('page-1');
    await flushMicrotasks();

    expect(harness.controller.getSnapshot().status).toBe('playing');
    expect(harness.context.sources).toHaveLength(2);
    expect(harness.context.sources[1]?.starts).toEqual([10]);
    expect(harness.context.sources[0]?.disconnectCalls).toBe(1);
    expect(harness.context.gains[3]?.disconnectCalls).toBe(1);
  });

  it('uses the context decodeAudioData by default', async () => {
    const context = new FakeContext();
    const timers = createFakeTimers();
    const controller = createAudioMixController({
      manifest: makeManifest(),
      createAudioContext: () => context,
      timers: timers.timers,
      fetchArrayBuffer: async (url: string) => encodeBytes(url),
    });

    controller.playView('page-1');
    await flushMicrotasks();

    expect(context.decodeCalls).toHaveLength(2);
    expect(context.sources[0]?.buffer).toEqual({ bufferFor: AMB1_URL });
    expect(context.sources[1]?.buffer).toEqual({ bufferFor: MUS1_URL });
    expect(controller.getSnapshot().status).toBe('playing');
  });

  it('dispose unsubscribes narration, stops voices, and closes the context once', async () => {
    const harness = makeHarness();
    harness.controller.playView('page-1');
    await flushMicrotasks();
    expect(harness.narration.listenerCount).toBe(1);

    harness.controller.dispose();

    expect(harness.narration.listenerCount).toBe(0);
    for (const source of harness.context.sources) {
      expect(source.stopCalls).toBe(1);
    }
    expect(harness.context.closeCalls).toBe(1);
    expect(harness.controller.getSharedAudioContext()).toBeNull();
    expect(harness.controller.getSnapshot().status).toBe('idle');

    harness.controller.dispose();
    expect(harness.context.closeCalls).toBe(1);

    harness.controller.playView('page-1');
    await harness.controller.unlock();
    await flushMicrotasks();
    expect(harness.context.sources).toHaveLength(2);
    expect(harness.factoryCalls()).toBe(1);
  });

  it('swallows a rejecting context close on dispose', async () => {
    const context = new FakeContext({ closeRejects: true });
    const harness = makeHarness({ context });
    await harness.controller.unlock();
    expect(() => harness.controller.dispose()).not.toThrow();
    expect(context.closeCalls).toBe(1);
    await flushMicrotasks();
  });

  it('exposes a shared context the cue engine can consume directly', async () => {
    const harness = makeHarness();
    expect(harness.controller.getSharedAudioContext()).toBeNull();
    await harness.controller.unlock();
    const shared = harness.controller.getSharedAudioContext();
    expect(shared).toBe(harness.context);

    const cueEngine = createCueAudioEngine({
      getSharedAudioContext: () => shared,
      createAudioContext: () => {
        throw new Error('factory must not run when a shared context exists');
      },
    });
    expect(cueEngine).toBeDefined();
    cueEngine.dispose();
    expect(harness.context.closeCalls).toBe(0);
  });

  it('returns a fresh snapshot object per call', () => {
    const harness = makeHarness();
    expect(harness.controller.getSnapshot()).not.toBe(harness.controller.getSnapshot());
  });

  it('ignores repeated suspend calls and works without an onError listener', async () => {
    const context = new FakeContext();
    const timers = createFakeTimers();
    const controller = createAudioMixController({
      manifest: makeManifest(),
      createAudioContext: () => context,
      timers: timers.timers,
      fetchArrayBuffer: async (url: string) => encodeBytes(url),
      decodeAudioData: async () => {
        throw new Error('decode failed');
      },
    });

    controller.setSuspended(true);
    controller.setSuspended(true);
    controller.setSuspended(false);
    controller.setSuspended(false);
    controller.playView('unknown-page');
    controller.playView('page-1');
    await flushMicrotasks();
    expect(controller.getSnapshot().status).toBe('error');
    expect(controller.getSnapshot().errorCode).toBe('decode');
  });

  it('keeps playView silent when the context state getter throws or resume rejects', async () => {
    const base = new FakeContext();
    base.state = 'suspended';
    base.resume = () => {
      base.resumeCalls += 1;
      return Promise.reject(new Error('gesture blocked'));
    };
    const guarded = new Proxy(base, {
      get(target, prop, receiver) {
        if (prop === 'state') {
          throw new Error('state getter failed');
        }
        return Reflect.get(target, prop, receiver);
      },
    }) as AudioMixContextLike;
    const timers = createFakeTimers();
    const controller = createAudioMixController({
      manifest: makeManifest(),
      createAudioContext: () => guarded,
      timers: timers.timers,
      fetchArrayBuffer: async (url: string) => encodeBytes(url),
      decodeAudioData: async () => ({ buffer: 'decoded' }),
    });

    await expect(controller.unlock()).resolves.toBeUndefined();
    controller.playView('page-1');
    await flushMicrotasks();
    expect(controller.getSnapshot().status).toBe('playing');
    expect(base.sources.every((source) => source.starts.length === 1)).toBe(true);
    controller.dispose();
  });
});
