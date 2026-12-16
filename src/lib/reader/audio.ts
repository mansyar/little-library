import type { NarrationSentence, NarrationWord } from '../book/index.ts';

export type PlaybackState = 'idle' | 'loading' | 'playing' | 'paused' | 'ended' | 'error';

export type AudioErrorCode =
  | 'no-audio'
  | 'play-rejected'
  | 'network'
  | 'decode'
  | 'unsupported'
  | 'media-error';

export interface MediaErrorLike {
  readonly code: number;
}

/** Minimal HTMLAudioElement surface used by the controller and its test fakes. */
export interface AudioElementLike {
  src: string;
  currentTime: number;
  muted: boolean;
  readonly ended?: boolean;
  readonly paused?: boolean;
  readonly error?: MediaErrorLike | null;
  play(): Promise<void>;
  pause(): void;
  load?(): void;
  removeAttribute?(name: string): void;
  addEventListener(type: string, listener: () => void): void;
  removeEventListener(type: string, listener: () => void): void;
}

export interface AudioTimers {
  setTimeout(callback: () => void, delayMs: number): ReturnType<typeof setTimeout>;
  clearTimeout(handle: ReturnType<typeof setTimeout>): void;
}

export interface AudioControllerOptions {
  /** Creates the single reusable audio element; return null when audio is unavailable. */
  readonly createAudio?: () => AudioElementLike | null;
  readonly timers?: AudioTimers;
  readonly muted?: boolean;
  readonly highlightIntervalMs?: number;
}

export interface AudioControllerSnapshot {
  readonly state: PlaybackState;
  readonly unlocked: boolean;
  readonly muted: boolean;
  readonly activePageId: string | null;
  readonly currentSentenceId: string | null;
  readonly currentWordIndex: number;
  readonly errorCode: AudioErrorCode | null;
}

export type AudioControllerListener = (snapshot: AudioControllerSnapshot) => void;

export const DEFAULT_HIGHLIGHT_INTERVAL_MS = 50;

const DEFAULT_TIMERS: AudioTimers = {
  setTimeout: (callback, delayMs) => setTimeout(callback, delayMs),
  clearTimeout: (handle) => clearTimeout(handle),
};

function defaultCreateAudio(): AudioElementLike | null {
  if (typeof Audio === 'undefined') {
    return null;
  }

  return new Audio();
}

/** Resolves a manifest clip path to a root-relative public URL. */
export function resolveClipUrl(clipPath: string): string {
  const normalizedPath = clipPath.replace(/^\/+/, '');
  return `/${normalizedPath}`;
}

/**
 * Resolves the highlighted word index for a sentence from word timings and the
 * audio position in milliseconds. Times before the first word clamp to index 0,
 * gaps between words keep the previous word, and times past the last word clamp
 * to the last index. `NaN` clamps to the first word, while infinities clamp to
 * their boundary words; an empty word list returns -1.
 */
export function resolveHighlightedWordIndex(
  words: readonly NarrationWord[],
  currentTimeMs: number,
): number {
  const firstWord = words[0];
  if (firstWord === undefined) {
    return -1;
  }

  if (Number.isNaN(currentTimeMs) || currentTimeMs <= firstWord.startMs) {
    return 0;
  }

  let highlightedIndex = 0;
  for (let index = 1; index < words.length; index += 1) {
    const word = words[index];
    if (word === undefined) {
      continue;
    }
    if (currentTimeMs >= word.startMs) {
      highlightedIndex = index;
    } else {
      break;
    }
  }

  return highlightedIndex;
}

/** Resolves both the highlighted word index and the word object for a sentence. */
export function resolveWordHighlight(
  words: readonly NarrationWord[],
  currentTimeMs: number,
): { readonly index: number; readonly word: NarrationWord | null } {
  const index = resolveHighlightedWordIndex(words, currentTimeMs);
  return {
    index,
    word: index >= 0 ? (words[index] ?? null) : null,
  };
}

function errorName(error: unknown): string | null {
  if (typeof error === 'object' && error !== null && 'name' in error) {
    return typeof error.name === 'string' ? error.name : null;
  }

  return null;
}

function isAbortError(error: unknown): boolean {
  return errorName(error) === 'AbortError';
}

function classifyPlayRejection(error: unknown): AudioErrorCode {
  return errorName(error) === 'NotSupportedError' ? 'unsupported' : 'play-rejected';
}

function classifyMediaError(error: MediaErrorLike | null | undefined): AudioErrorCode {
  switch (error?.code) {
    case 2:
      return 'network';
    case 3:
      return 'decode';
    case 4:
      return 'unsupported';
    default:
      return 'media-error';
  }
}

/**
 * Stateful narration playback controller wrapping one reusable audio element.
 * Sentences are queued per page and advanced on `ended`; every public control
 * is safe to call in any state and never leaves an unhandled play rejection.
 */
export class AudioController {
  private readonly createAudio: () => AudioElementLike | null;
  private readonly timers: AudioTimers;
  private readonly highlightIntervalMs: number;
  private readonly listeners = new Set<AudioControllerListener>();
  private audio: AudioElementLike | null = null;
  private playbackState: PlaybackState = 'idle';
  private unlockedState = false;
  private mutedState = false;
  private pageId: string | null = null;
  private queue: readonly NarrationSentence[] = [];
  private sentenceIndex = -1;
  private wordIndex = -1;
  private failure: AudioErrorCode | null = null;
  private playToken = 0;
  private timerHandle: ReturnType<typeof setTimeout> | null = null;

  constructor(options: AudioControllerOptions = {}) {
    this.createAudio = options.createAudio ?? defaultCreateAudio;
    this.timers = options.timers ?? DEFAULT_TIMERS;
    this.mutedState = options.muted ?? false;
    this.highlightIntervalMs =
      options.highlightIntervalMs === undefined
        ? DEFAULT_HIGHLIGHT_INTERVAL_MS
        : Math.max(1, options.highlightIntervalMs);
  }

  get state(): PlaybackState {
    return this.playbackState;
  }

  get unlocked(): boolean {
    return this.unlockedState;
  }

  get muted(): boolean {
    return this.mutedState;
  }

  get activePageId(): string | null {
    return this.pageId;
  }

  get currentSentence(): NarrationSentence | null {
    return this.queue[this.sentenceIndex] ?? null;
  }

  get currentSentenceId(): string | null {
    return this.currentSentence?.id ?? null;
  }

  get currentWordIndex(): number {
    return this.wordIndex;
  }

  get currentWord(): NarrationWord | null {
    const sentence = this.currentSentence;
    if (sentence === null || this.wordIndex < 0) {
      return null;
    }
    return sentence.words[this.wordIndex] ?? null;
  }

  get errorCode(): AudioErrorCode | null {
    return this.failure;
  }

  getSnapshot(): AudioControllerSnapshot {
    return {
      state: this.playbackState,
      unlocked: this.unlockedState,
      muted: this.mutedState,
      activePageId: this.pageId,
      currentSentenceId: this.currentSentenceId,
      currentWordIndex: this.wordIndex,
      errorCode: this.failure,
    };
  }

  subscribe(listener: AudioControllerListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** Marks audio as user-unlocked; a later `playPage()` may then start playback. */
  unlock(): void {
    this.ensureAudio();
    if (this.unlockedState) {
      return;
    }
    this.unlockedState = true;
    this.emit();
  }

  /**
   * Starts a page's sentence queue from the first sentence. Clears any prior
   * highlight, and returns false (without playing) when locked, muted, or empty.
   */
  playPage(pageId: string, sentences: readonly NarrationSentence[]): Promise<boolean> {
    this.pageId = pageId;
    this.queue = [...sentences];
    this.interruptPlayback();
    this.clearHighlight();
    this.failure = null;
    this.playbackState = 'idle';

    if (this.queue.length === 0 || !this.unlockedState || this.mutedState) {
      this.emit();
      return Promise.resolve(false);
    }

    return this.startSentence(0);
  }

  /** Plays the current page queue from its first sentence after pause or end. */
  play(): Promise<boolean> {
    if (this.playbackState === 'paused') {
      return this.resume();
    }
    if (this.playbackState === 'playing' || this.playbackState === 'loading') {
      return Promise.resolve(false);
    }
    if (this.queue.length === 0 || !this.unlockedState || this.mutedState) {
      return Promise.resolve(false);
    }

    this.interruptPlayback();
    this.clearHighlight();
    this.failure = null;
    return this.startSentence(0);
  }

  /** Pauses playback while retaining the current sentence and highlighted word. */
  pause(): boolean {
    if (this.playbackState !== 'playing' && this.playbackState !== 'loading') {
      return false;
    }

    this.playToken += 1;
    this.cancelHighlightTimer();
    if (this.playbackState === 'playing') {
      this.wordIndex = this.resolveCurrentWordIndex();
    }
    this.safePause();
    this.playbackState = 'paused';
    this.emit();
    return true;
  }

  /** Resumes a paused sentence from its retained audio position and highlight. */
  resume(): Promise<boolean> {
    if (this.playbackState !== 'paused') {
      return Promise.resolve(false);
    }
    if (!this.unlockedState || this.mutedState) {
      return Promise.resolve(false);
    }

    const audio = this.ensureAudio();
    const sentence = this.currentSentence;
    if (audio === null) {
      this.fail('no-audio');
      return Promise.resolve(false);
    }
    if (sentence === null) {
      return Promise.resolve(false);
    }

    const token = ++this.playToken;
    this.playbackState = 'loading';
    audio.muted = this.mutedState;
    this.emit();
    return this.requestPlay(audio, token);
  }

  /** Restarts the active page queue from its first sentence and resets highlight. */
  replayPage(): Promise<boolean> {
    this.interruptPlayback();
    this.clearHighlight();
    this.failure = null;
    this.playbackState = 'idle';

    if (this.queue.length === 0 || !this.unlockedState || this.mutedState) {
      this.emit();
      return Promise.resolve(false);
    }

    return this.startSentence(0);
  }

  /** Stops playback, clears page/queue, resets highlight, and releases audio source. */
  stop(): void {
    this.playToken += 1;
    this.cancelHighlightTimer();
    this.safePause();
    this.clearHighlight();
    this.failure = null;
    this.pageId = null;
    this.queue = [];
    this.playbackState = 'idle';
    this.releaseAudioSource();
    this.emit();
  }

  /**
   * Sets mute preference. Muting stops active narration and clears highlight;
   * unmuting updates the element only and never starts playback automatically.
   */
  setMuted(muted: boolean): boolean {
    const nextMuted = muted === true;
    const audio = this.ensureAudio();
    let changed = false;

    if (this.mutedState !== nextMuted) {
      this.mutedState = nextMuted;
      changed = true;
    }
    if (audio !== null) {
      audio.muted = nextMuted;
    }

    if (nextMuted) {
      const wasActive =
        this.playbackState === 'playing' ||
        this.playbackState === 'loading' ||
        this.playbackState === 'paused';
      if (wasActive) {
        this.interruptPlayback();
        this.clearHighlight();
        this.failure = null;
        this.playbackState = 'idle';
        changed = true;
      }
    }

    if (changed) {
      this.emit();
    }
    return this.mutedState;
  }

  toggleMuted(): boolean {
    return this.setMuted(!this.mutedState);
  }

  /** Removes listeners, clears owned timers, and drops the wrapped audio element. */
  destroy(): void {
    this.stop();
    this.listeners.clear();
    const audio = this.audio;
    if (audio !== null) {
      audio.removeEventListener('ended', this.handleEnded);
      audio.removeEventListener('error', this.handleError);
      audio.removeEventListener('timeupdate', this.handleTimeUpdate);
      this.audio = null;
    }
  }

  private ensureAudio(): AudioElementLike | null {
    if (this.audio !== null) {
      return this.audio;
    }

    let audio: AudioElementLike | null;
    try {
      audio = this.createAudio();
    } catch {
      audio = null;
    }
    if (audio === null) {
      return null;
    }

    this.audio = audio;
    audio.muted = this.mutedState;
    audio.addEventListener('ended', this.handleEnded);
    audio.addEventListener('error', this.handleError);
    audio.addEventListener('timeupdate', this.handleTimeUpdate);
    return audio;
  }

  private startSentence(index: number): Promise<boolean> {
    const sentence = this.queue[index];
    if (sentence === undefined) {
      this.finishEnded();
      return Promise.resolve(false);
    }

    const audio = this.ensureAudio();
    this.sentenceIndex = index;
    this.wordIndex = audio === null ? -1 : 0;
    this.failure = null;
    this.cancelHighlightTimer();
    const token = ++this.playToken;

    if (audio === null) {
      this.fail('no-audio');
      return Promise.resolve(false);
    }

    this.playbackState = 'loading';
    audio.muted = this.mutedState;
    audio.src = resolveClipUrl(sentence.clip);
    try {
      audio.currentTime = 0;
    } catch {
      // Some media elements reject writes before metadata loads; position still starts at zero.
    }
    this.emit();
    return this.requestPlay(audio, token);
  }

  private requestPlay(audio: AudioElementLike, token: number): Promise<boolean> {
    let playResult: Promise<void>;
    try {
      playResult = Promise.resolve(audio.play());
    } catch (error: unknown) {
      if (token === this.playToken) {
        this.fail(classifyPlayRejection(error));
      }
      return Promise.resolve(false);
    }

    return playResult.then(
      () => {
        if (token !== this.playToken || this.playbackState !== 'loading') {
          return false;
        }
        this.playbackState = 'playing';
        this.wordIndex = this.resolveCurrentWordIndex();
        this.scheduleHighlightTick();
        this.emit();
        return true;
      },
      (error: unknown) => {
        if (token !== this.playToken) {
          return false;
        }
        if (isAbortError(error)) {
          if (this.playbackState === 'loading') {
            this.clearHighlight();
            this.playbackState = 'idle';
            this.emit();
          }
          return false;
        }
        this.fail(classifyPlayRejection(error));
        return false;
      },
    );
  }

  private resolveCurrentWordIndex(): number {
    const sentence = this.currentSentence;
    const audio = this.audio;
    if (sentence === null || audio === null) {
      return -1;
    }
    return resolveHighlightedWordIndex(sentence.words, audio.currentTime * 1000);
  }

  private scheduleHighlightTick(): void {
    if (this.timerHandle !== null) {
      return;
    }
    this.timerHandle = this.timers.setTimeout(() => {
      this.timerHandle = null;
      if (this.playbackState !== 'playing') {
        return;
      }
      this.syncHighlightFromTime();
      this.scheduleHighlightTick();
    }, this.highlightIntervalMs);
  }

  private cancelHighlightTimer(): void {
    if (this.timerHandle === null) {
      return;
    }
    this.timers.clearTimeout(this.timerHandle);
    this.timerHandle = null;
  }

  private syncHighlightFromTime(): void {
    const nextIndex = this.resolveCurrentWordIndex();
    if (nextIndex !== this.wordIndex) {
      this.wordIndex = nextIndex;
      this.emit();
    }
  }

  private readonly handleEnded = (): void => {
    if (this.playbackState !== 'playing' && this.playbackState !== 'loading') {
      return;
    }

    const nextIndex = this.sentenceIndex + 1;
    if (nextIndex < this.queue.length) {
      void this.startSentence(nextIndex);
      return;
    }
    this.finishEnded();
  };

  private readonly handleError = (): void => {
    if (
      this.playbackState === 'idle' ||
      this.playbackState === 'ended' ||
      this.playbackState === 'error'
    ) {
      return;
    }
    this.fail(classifyMediaError(this.audio?.error));
  };

  private readonly handleTimeUpdate = (): void => {
    if (this.playbackState !== 'playing') {
      return;
    }
    this.syncHighlightFromTime();
  };

  private finishEnded(): void {
    this.playToken += 1;
    this.cancelHighlightTimer();
    this.safePause();
    this.clearHighlight();
    this.failure = null;
    this.playbackState = 'ended';
    this.emit();
  }

  private fail(code: AudioErrorCode): void {
    this.playToken += 1;
    this.cancelHighlightTimer();
    this.safePause();
    this.clearHighlight();
    this.failure = code;
    this.playbackState = 'error';
    this.emit();
  }

  private interruptPlayback(): void {
    this.playToken += 1;
    this.cancelHighlightTimer();
    this.safePause();
  }

  private clearHighlight(): void {
    this.sentenceIndex = -1;
    this.wordIndex = -1;
  }

  private safePause(): void {
    if (this.audio === null) {
      return;
    }
    try {
      this.audio.pause();
    } catch {
      // Ignore pause failures from detached or already-disposed media elements.
    }
  }

  private releaseAudioSource(): void {
    const audio = this.audio;
    if (audio === null) {
      return;
    }
    try {
      if (typeof audio.removeAttribute === 'function') {
        audio.removeAttribute('src');
        if (typeof audio.load === 'function') {
          audio.load();
        }
      } else {
        audio.src = '';
      }
      audio.currentTime = 0;
    } catch {
      // Ignore source-release failures; the controller state is already reset.
    }
  }

  private emit(): void {
    if (this.listeners.size === 0) {
      return;
    }
    const snapshot = this.getSnapshot();
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }
}

export function createAudioController(options?: AudioControllerOptions): AudioController {
  return new AudioController(options);
}
