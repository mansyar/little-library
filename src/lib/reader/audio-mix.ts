import type { AudioBed, AudioView, StoryAudioManifest } from '../book/index.ts';
import { resolveClipUrl } from './audio.ts';

/**
 * Shared audio-mix controller for the story's ambience and music beds.
 *
 * Graph: bed source -> per-voice gain -> ambience/music bus -> master gain ->
 * destination. Bus gains carry the base levels and the narration-duck
 * factor; voice gains carry fade-in, crossfade and fade-out ramps, so a view
 * change never fights a duck ramp.
 *
 * Lifecycle is fully explicit: the context is created lazily by `unlock()`
 * (or an explicit `playView()`), `playView()` never runs from the
 * constructor, and `setMuted(false)` never restarts playback. Hidden-tab
 * suspension pauses by stopping voices while remembering the view; becoming
 * visible restarts it from the decoded-buffer cache. A throwing or missing
 * audio context, a failed fetch, and a failed decode are all silent: they
 * surface only through `getSnapshot().errorCode` and `onError`.
 */

/** Base gain for the ambience bus (before ducking). */
export const AMBIENCE_BASE_GAIN = 0.3;
/** Base gain for the music bus (before ducking). */
export const MUSIC_BASE_GAIN = 0.45;
/** Master gain feeding the destination. */
export const MASTER_BASE_GAIN = 1.0;
/** Bus multiplier while narration is loading or playing. */
export const DUCK_FACTOR = 0.25;
/** Ramp used when a view starts from silence. */
export const FADE_IN_MS = 800;
/** Crossfade duration when one view replaces another. */
export const CROSSFADE_MS = 600;
/** Ramp down into ducked narration. */
export const DUCK_DOWN_MS = 400;
/** Ramp back up when narration stops needing the floor. */
export const DUCK_UP_MS = 800;
/** Fade-to-quiet duration ending a `fade-to-quiet` view. */
export const END_FADE_MS = 1500;

export type AudioMixStatus = 'idle' | 'loading' | 'playing' | 'suspended' | 'error';

export interface AudioMixSnapshot {
  readonly status: AudioMixStatus;
  readonly pageId: string | null;
  readonly view: AudioView | null;
  readonly ducked: boolean;
  readonly muted: boolean;
  readonly errorCode: string | null;
}

export interface AudioMixNodeLike {
  disconnect?(): void;
}

export interface AudioMixParamLike {
  value: number;
  cancelScheduledValues(cancelTime: number): void;
  setValueAtTime(value: number, startTime: number): void;
  linearRampToValueAtTime(value: number, endTime: number): void;
}

export interface AudioMixGainLike {
  readonly gain: AudioMixParamLike;
  connect(destination: unknown): unknown;
  disconnect?(): void;
}

export interface AudioMixBufferSourceLike {
  buffer: unknown;
  loop: boolean;
  connect(destination: unknown): unknown;
  disconnect?(): void;
  start(when?: number): void;
  stop(when?: number): void;
}

export interface AudioMixContextLike {
  readonly currentTime: number;
  readonly state: string;
  readonly destination: AudioMixNodeLike;
  resume?(): Promise<void> | void;
  suspend?(): Promise<void> | void;
  close?(): Promise<void> | void;
  createGain?(): AudioMixGainLike;
  createBufferSource?(): AudioMixBufferSourceLike;
  decodeAudioData?(data: ArrayBuffer): Promise<unknown>;
}

export type AudioMixContextFactory = () => AudioMixContextLike | null;

export interface AudioMixTimers {
  setTimeout(callback: () => void, delayMs: number): ReturnType<typeof setTimeout>;
  clearTimeout(handle: ReturnType<typeof setTimeout>): void;
}

/** Minimal narration surface the mixer needs for ducking decisions. */
export interface NarrationSourceSnapshot {
  readonly state: string;
  readonly unlocked: boolean;
  readonly muted: boolean;
}

export interface NarrationSourceLike {
  subscribe(listener: (snapshot: NarrationSourceSnapshot) => void): () => void;
  getSnapshot(): NarrationSourceSnapshot;
}

export type AudioMixFetchArrayBuffer = (url: string) => Promise<ArrayBuffer>;
export type AudioMixDecodeAudioData = (
  context: AudioMixContextLike,
  data: ArrayBuffer,
) => Promise<unknown>;

export interface AudioMixOptions {
  readonly manifest: StoryAudioManifest;
  readonly createAudioContext?: AudioMixContextFactory;
  readonly narration?: NarrationSourceLike | null;
  readonly timers?: AudioMixTimers;
  readonly onError?: (code: string) => void;
  readonly fetchArrayBuffer?: AudioMixFetchArrayBuffer;
  readonly decodeAudioData?: AudioMixDecodeAudioData;
}

const DEFAULT_TIMERS: AudioMixTimers = {
  setTimeout(callback, delayMs) {
    return setTimeout(callback, delayMs);
  },
  clearTimeout(handle) {
    clearTimeout(handle);
  },
};

function defaultCreateAudioContext(): AudioMixContextLike | null {
  if (typeof AudioContext === 'undefined') {
    return null;
  }
  try {
    return new AudioContext();
  } catch {
    return null;
  }
}

async function defaultFetchArrayBuffer(url: string): Promise<ArrayBuffer> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} for ${url}`);
  }
  return response.arrayBuffer();
}

async function defaultDecodeAudioData(
  context: AudioMixContextLike,
  data: ArrayBuffer,
): Promise<unknown> {
  if (typeof context.decodeAudioData !== 'function') {
    throw new Error('decodeAudioData is unavailable');
  }
  return context.decodeAudioData(data);
}

function isPromiseLike(value: unknown): value is Promise<void> {
  return (
    typeof value === 'object' &&
    value !== null &&
    'then' in value &&
    typeof value.then === 'function'
  );
}

interface VoiceEntry {
  readonly source: AudioMixBufferSourceLike;
  readonly gainNode: AudioMixGainLike;
  readonly kind: 'ambience' | 'music';
}

type LoadResult =
  | { readonly ok: true; readonly buffer: unknown }
  | { readonly ok: false; readonly code: string };

export class AudioMixController {
  private readonly bedById: ReadonlyMap<string, AudioBed>;
  private readonly viewByPage: ReadonlyMap<string, AudioView>;
  private readonly createContext: AudioMixContextFactory;
  private readonly timers: AudioMixTimers;
  private readonly onError: ((code: string) => void) | null;
  private readonly fetchArrayBuffer: AudioMixFetchArrayBuffer;
  private readonly decodeAudioData: AudioMixDecodeAudioData;
  private readonly bufferCache = new Map<string, unknown>();
  private readonly loadInFlight = new Map<string, Promise<LoadResult>>();
  private readonly timerHandles = new Set<ReturnType<typeof setTimeout>>();
  private unsubscribeNarration: (() => void) | null = null;

  private context: AudioMixContextLike | null = null;
  private ambienceBus: AudioMixGainLike | null = null;
  private musicBus: AudioMixGainLike | null = null;
  private masterGain: AudioMixGainLike | null = null;

  private activeVoices: VoiceEntry[] = [];
  private currentVoices: VoiceEntry[] = [];

  private status: AudioMixStatus = 'idle';
  private pageId: string | null = null;
  private view: AudioView | null = null;
  private ducked = false;
  private muted = false;
  private errorCode: string | null = null;
  private generation = 0;
  private disposed = false;
  private suspendedHidden = false;
  private suspendedPageId: string | null = null;
  private fadingToQuiet = false;

  constructor(options: AudioMixOptions) {
    const bedById = new Map<string, AudioBed>();
    for (const bed of options.manifest.beds) {
      bedById.set(bed.id, bed);
    }
    const viewByPage = new Map<string, AudioView>();
    for (const view of options.manifest.views) {
      viewByPage.set(view.pageId, view);
    }
    this.bedById = bedById;
    this.viewByPage = viewByPage;
    this.createContext = options.createAudioContext ?? defaultCreateAudioContext;
    this.timers = options.timers ?? DEFAULT_TIMERS;
    this.onError = options.onError ?? null;
    this.fetchArrayBuffer = options.fetchArrayBuffer ?? defaultFetchArrayBuffer;
    this.decodeAudioData = options.decodeAudioData ?? defaultDecodeAudioData;

    const narration = options.narration ?? null;
    if (narration !== null) {
      try {
        this.ducked = this.shouldDuck(narration.getSnapshot());
      } catch {
        this.ducked = false;
      }
      try {
        this.unsubscribeNarration = narration.subscribe((snapshot) => {
          this.handleNarrationSnapshot(snapshot);
        });
      } catch {
        this.unsubscribeNarration = null;
      }
    }
  }

  /**
   * Creates the context and graph on first call (intended for a user
   * gesture) and resumes a suspended context. Never starts playback and
   * never rejects: an unavailable context is reported via `onError` only.
   */
  async unlock(): Promise<void> {
    if (this.disposed) {
      return;
    }
    if (!this.ensureGraph()) {
      this.reportError('unsupported');
      return;
    }
    await this.resumeContext();
  }

  /**
   * The shared context for other engines (for example the cue engine's
   * shared-context injection), or null before `unlock()`.
   */
  getSharedAudioContext(): AudioMixContextLike | null {
    return this.context;
  }

  getSnapshot(): AudioMixSnapshot {
    return {
      status: this.status,
      pageId: this.pageId,
      view: this.view,
      ducked: this.ducked,
      muted: this.muted,
      errorCode: this.errorCode,
    };
  }

  /**
   * Plays the ambience/music beds for a page view. Unknown pages, a muted
   * or disposed controller, and a hidden suspension are silent no-ops
   * (unknown pages also report through `onError`). Rapid view changes are
   * generation-guarded: only the latest call may start sources.
   */
  playView(pageId: string): void {
    if (this.disposed || this.muted || this.suspendedHidden) {
      return;
    }
    const view = this.viewByPage.get(pageId);
    if (view === undefined) {
      this.reportError('unknown-view');
      return;
    }
    this.generation += 1;
    const generation = this.generation;
    this.finalizeFadingVoices();
    this.clearAllTimers();
    const hadCurrentVoices = this.currentVoices.length > 0;
    if (hadCurrentVoices) {
      this.fadeOutVoices(this.currentVoices, CROSSFADE_MS);
      this.currentVoices = [];
    }
    this.fadingToQuiet = false;
    this.status = 'loading';
    this.pageId = view.pageId;
    this.view = view;
    this.errorCode = null;

    if (!this.ensureGraph()) {
      this.status = 'idle';
      this.pageId = null;
      this.view = null;
      this.reportError('unsupported');
      return;
    }
    this.resetBusGains();
    void this.resumeContext().catch(() => {});
    const fadeInMs = hadCurrentVoices ? CROSSFADE_MS : FADE_IN_MS;
    void this.loadAndStart(view, generation, fadeInMs).catch(() => {});
  }

  /** Stops all beds and any pending load; a later `playView()` may restart. */
  stopAll(): void {
    this.generation += 1;
    this.clearAllTimers();
    this.stopVoicesImmediately();
    this.fadingToQuiet = false;
    this.suspendedPageId = null;
    this.status = 'idle';
    this.pageId = null;
    this.view = null;
    this.errorCode = null;
  }

  /** Muting stops playback at once; unmuting never auto-starts it. */
  setMuted(muted: boolean): void {
    if (this.disposed) {
      return;
    }
    this.muted = muted === true;
    if (this.muted) {
      this.stopAll();
    }
  }

  /**
   * Hidden tabs pause the mix: voices stop and the view is remembered.
   * Becoming visible restarts the remembered view only when one was
   * playing (or loading) when the tab hid.
   */
  setSuspended(hidden: boolean): void {
    if (this.disposed) {
      return;
    }
    if (hidden === this.suspendedHidden) {
      return;
    }
    this.suspendedHidden = hidden;
    if (hidden) {
      if (this.status === 'playing' || this.status === 'loading') {
        this.suspendedPageId = this.pageId;
        this.generation += 1;
        this.clearAllTimers();
        this.stopVoicesImmediately();
        this.fadingToQuiet = false;
        this.status = 'suspended';
      }
      return;
    }
    const pageId = this.suspendedPageId;
    this.suspendedPageId = null;
    if (pageId !== null && !this.muted && this.status === 'suspended') {
      this.playView(pageId);
    }
  }

  /** Stops playback, unsubscribes narration, and closes the context. */
  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    this.generation += 1;
    if (this.unsubscribeNarration !== null) {
      try {
        this.unsubscribeNarration();
      } catch {
        // Unsubscribing must never surface as an uncaught error.
      }
      this.unsubscribeNarration = null;
    }
    this.clearAllTimers();
    this.stopVoicesImmediately();
    this.fadingToQuiet = false;
    this.suspendedPageId = null;
    this.status = 'idle';
    this.pageId = null;
    this.view = null;
    const context = this.context;
    this.context = null;
    this.ambienceBus = null;
    this.musicBus = null;
    this.masterGain = null;
    if (context !== null && typeof context.close === 'function') {
      try {
        const closing = context.close();
        if (isPromiseLike(closing)) {
          closing.then(
            () => {},
            () => {},
          );
        }
      } catch {
        // Closing a failed or already-closed context is intentionally silent.
      }
    }
  }

  private shouldDuck(snapshot: NarrationSourceSnapshot): boolean {
    return snapshot.state === 'playing' || snapshot.state === 'loading';
  }

  private handleNarrationSnapshot(snapshot: NarrationSourceSnapshot): void {
    if (this.disposed) {
      return;
    }
    const shouldDuck = this.shouldDuck(snapshot);
    if (shouldDuck === this.ducked) {
      return;
    }
    this.ducked = shouldDuck;
    this.applyBusGains(shouldDuck ? DUCK_DOWN_MS : DUCK_UP_MS);
  }

  private effectiveBusGain(baseGain: number): number {
    if (this.fadingToQuiet) {
      return 0;
    }
    return this.ducked ? baseGain * DUCK_FACTOR : baseGain;
  }

  private applyBusGains(durationMs: number): void {
    if (this.ambienceBus !== null) {
      this.rampParam(this.ambienceBus.gain, this.effectiveBusGain(AMBIENCE_BASE_GAIN), durationMs);
    }
    if (this.musicBus !== null) {
      this.rampParam(this.musicBus.gain, this.effectiveBusGain(MUSIC_BASE_GAIN), durationMs);
    }
  }

  private resetBusGains(): void {
    const context = this.context;
    const now = context !== null && Number.isFinite(context.currentTime) ? context.currentTime : 0;
    const buses: Array<{ param: AudioMixParamLike; baseGain: number }> = [];
    if (this.ambienceBus !== null) {
      buses.push({ param: this.ambienceBus.gain, baseGain: AMBIENCE_BASE_GAIN });
    }
    if (this.musicBus !== null) {
      buses.push({ param: this.musicBus.gain, baseGain: MUSIC_BASE_GAIN });
    }
    for (const bus of buses) {
      try {
        if (typeof bus.param.cancelScheduledValues === 'function') {
          bus.param.cancelScheduledValues(now);
        }
        bus.param.setValueAtTime(this.effectiveBusGain(bus.baseGain), now);
      } catch {
        // A throwing parameter must never break playback control.
      }
    }
  }

  private rampParam(param: AudioMixParamLike, target: number, durationMs: number): void {
    const context = this.context;
    const now = context !== null && Number.isFinite(context.currentTime) ? context.currentTime : 0;
    try {
      if (typeof param.cancelScheduledValues === 'function') {
        param.cancelScheduledValues(now);
      }
      param.setValueAtTime(param.value, now);
      param.linearRampToValueAtTime(target, now + durationMs / 1000);
    } catch {
      // A throwing parameter must never break playback control.
    }
  }

  private ensureGraph(): boolean {
    if (this.context !== null && this.masterGain !== null) {
      return true;
    }
    const context = this.ensureContext();
    if (context === null) {
      return false;
    }
    if (typeof context.createGain !== 'function') {
      return false;
    }
    let ambienceBus: AudioMixGainLike;
    let musicBus: AudioMixGainLike;
    let masterGain: AudioMixGainLike;
    try {
      ambienceBus = context.createGain();
      musicBus = context.createGain();
      masterGain = context.createGain();
      ambienceBus.gain.value = this.effectiveBusGain(AMBIENCE_BASE_GAIN);
      musicBus.gain.value = this.effectiveBusGain(MUSIC_BASE_GAIN);
      masterGain.gain.value = MASTER_BASE_GAIN;
      ambienceBus.connect(masterGain);
      musicBus.connect(masterGain);
      masterGain.connect(context.destination);
    } catch {
      return false;
    }
    this.ambienceBus = ambienceBus;
    this.musicBus = musicBus;
    this.masterGain = masterGain;
    return true;
  }

  private ensureContext(): AudioMixContextLike | null {
    if (this.context !== null) {
      return this.context;
    }
    let context: AudioMixContextLike | null;
    try {
      context = this.createContext();
    } catch {
      return null;
    }
    if (context === null || context === undefined) {
      return null;
    }
    this.context = context;
    return context;
  }

  private async resumeContext(): Promise<void> {
    const context = this.context;
    if (context === null) {
      return;
    }
    try {
      if (context.state !== 'suspended') {
        return;
      }
      if (typeof context.resume !== 'function') {
        return;
      }
      await context.resume();
    } catch {
      // Resume failures stay silent; the next gesture may retry unlock().
    }
  }

  private async loadAndStart(view: AudioView, generation: number, fadeInMs: number): Promise<void> {
    const ambienceBed = this.bedById.get(view.ambienceId);
    const musicBed = view.musicId !== null ? this.bedById.get(view.musicId) : undefined;
    if (ambienceBed === undefined || (view.musicId !== null && musicBed === undefined)) {
      if (this.isCurrent(generation)) {
        this.status = 'error';
        this.errorCode = 'missing-bed';
        this.reportError('missing-bed');
      }
      return;
    }
    const context = this.context;
    if (context === null) {
      return;
    }
    const loads: Promise<LoadResult>[] = [this.loadBed(context, ambienceBed)];
    if (musicBed !== undefined) {
      loads.push(this.loadBed(context, musicBed));
    }
    const results = await Promise.all(loads);
    if (!this.isCurrent(generation)) {
      return;
    }
    for (const result of results) {
      if (!result.ok) {
        this.status = 'error';
        this.errorCode = result.code;
        this.reportError(result.code);
        return;
      }
    }
    const ambienceResult = results[0];
    const musicResult: LoadResult | null = results.length > 1 ? (results[1] ?? null) : null;
    if (ambienceResult === undefined || !ambienceResult.ok) {
      return;
    }
    const started: VoiceEntry[] = [];
    const ambienceVoice = this.startVoice(
      context,
      ambienceBed,
      ambienceResult.buffer,
      view,
      'ambience',
      fadeInMs,
    );
    if (ambienceVoice !== null) {
      started.push(ambienceVoice);
    }
    if (musicBed !== undefined && musicResult !== null && musicResult.ok) {
      const musicVoice = this.startVoice(
        context,
        musicBed,
        musicResult.buffer,
        view,
        'music',
        fadeInMs,
      );
      if (musicVoice !== null) {
        started.push(musicVoice);
      }
    }
    if (!this.isCurrent(generation)) {
      for (const voice of started) {
        this.stopVoiceEntry(voice);
      }
      return;
    }
    this.activeVoices.push(...started);
    this.currentVoices = started;
    if (started.length === 0) {
      this.status = 'error';
      this.errorCode = 'unsupported';
      this.reportError('unsupported');
      return;
    }
    this.status = 'playing';
    if (view.endPolicy === 'fade-to-quiet') {
      this.scheduleEndFade(view, generation, ambienceBed, musicBed);
    }
  }

  private loadBed(context: AudioMixContextLike, bed: AudioBed): Promise<LoadResult> {
    const cached = this.bufferCache.get(bed.id);
    if (cached !== undefined) {
      return Promise.resolve({ ok: true, buffer: cached });
    }
    const inFlight = this.loadInFlight.get(bed.id);
    if (inFlight !== undefined) {
      return inFlight;
    }
    const promise = this.loadBedUncached(context, bed);
    this.loadInFlight.set(bed.id, promise);
    return promise;
  }

  private async loadBedUncached(context: AudioMixContextLike, bed: AudioBed): Promise<LoadResult> {
    let data: ArrayBuffer;
    try {
      data = await this.fetchArrayBuffer(resolveClipUrl(bed.clip));
    } catch {
      this.loadInFlight.delete(bed.id);
      return { ok: false, code: 'network' };
    }
    let buffer: unknown;
    try {
      buffer = await this.decodeAudioData(context, data);
    } catch {
      this.loadInFlight.delete(bed.id);
      return { ok: false, code: 'decode' };
    }
    this.loadInFlight.delete(bed.id);
    this.bufferCache.set(bed.id, buffer);
    return { ok: true, buffer };
  }

  private startVoice(
    context: AudioMixContextLike,
    bed: AudioBed,
    buffer: unknown,
    view: AudioView,
    kind: 'ambience' | 'music',
    fadeInMs: number,
  ): VoiceEntry | null {
    if (
      typeof context.createBufferSource !== 'function' ||
      typeof context.createGain !== 'function'
    ) {
      return null;
    }
    const bus = kind === 'ambience' ? this.ambienceBus : this.musicBus;
    if (bus === null) {
      return null;
    }
    let source: AudioMixBufferSourceLike | null = null;
    let gainNode: AudioMixGainLike | null = null;
    try {
      source = context.createBufferSource();
      gainNode = context.createGain();
      source.buffer = buffer;
      // The end view's music plays exactly once; other beds follow the
      // manifest's loop flag.
      source.loop = kind === 'music' && view.endPolicy === 'fade-to-quiet' ? false : bed.loop;
      source.connect(gainNode);
      gainNode.connect(bus);
      const now = Number.isFinite(context.currentTime) ? context.currentTime : 0;
      gainNode.gain.setValueAtTime(0, now);
      gainNode.gain.linearRampToValueAtTime(1, now + fadeInMs / 1000);
      source.start(now);
    } catch {
      if (source !== null) {
        try {
          source.disconnect?.();
        } catch {
          // Already-dead nodes must not break the degrade path.
        }
      }
      if (gainNode !== null) {
        try {
          gainNode.disconnect?.();
        } catch {
          // Already-dead nodes must not break the degrade path.
        }
      }
      return null;
    }
    if (source === null || gainNode === null) {
      return null;
    }
    return { source, gainNode, kind };
  }

  private scheduleEndFade(
    view: AudioView,
    generation: number,
    ambienceBed: AudioBed,
    musicBed: AudioBed | undefined,
  ): void {
    void view;
    const baseDurationMs = musicBed !== undefined ? musicBed.durationMs : ambienceBed.durationMs;
    const delayMs = Math.max(0, baseDurationMs - END_FADE_MS);
    this.scheduleTimer(delayMs, () => {
      if (!this.isCurrent(generation) || this.status !== 'playing') {
        return;
      }
      this.fadingToQuiet = true;
      this.applyBusGains(END_FADE_MS);
      this.scheduleTimer(END_FADE_MS, () => {
        if (!this.isCurrent(generation)) {
          return;
        }
        this.stopVoicesImmediately();
        this.fadingToQuiet = false;
        this.status = 'idle';
        this.pageId = null;
        this.view = null;
        this.errorCode = null;
      });
    });
  }

  private fadeOutVoices(voices: readonly VoiceEntry[], fadeMs: number): void {
    if (voices.length === 0) {
      return;
    }
    for (const voice of voices) {
      this.rampParam(voice.gainNode.gain, 0, fadeMs);
    }
    const batch = [...voices];
    this.scheduleTimer(fadeMs, () => {
      this.finalizeVoiceBatch(batch);
    });
  }

  private finalizeVoiceBatch(batch: readonly VoiceEntry[]): void {
    for (const voice of batch) {
      const index = this.activeVoices.indexOf(voice);
      if (index >= 0) {
        this.activeVoices.splice(index, 1);
        this.stopVoiceEntry(voice);
      }
    }
  }

  private finalizeFadingVoices(): void {
    const current = new Set<VoiceEntry>(this.currentVoices);
    const fading = this.activeVoices.filter((voice) => !current.has(voice));
    this.finalizeVoiceBatch(fading);
  }

  private stopVoicesImmediately(): void {
    const voices = this.activeVoices;
    this.activeVoices = [];
    this.currentVoices = [];
    for (const voice of voices) {
      this.stopVoiceEntry(voice);
    }
  }

  private stopVoiceEntry(voice: VoiceEntry): void {
    try {
      voice.source.stop();
    } catch {
      // Already-stopped sources stay silent.
    }
    try {
      if (typeof voice.source.disconnect === 'function') {
        voice.source.disconnect();
      }
    } catch {
      // Ignore disconnect failures on partially constructed nodes.
    }
    try {
      if (typeof voice.gainNode.disconnect === 'function') {
        voice.gainNode.disconnect();
      }
    } catch {
      // Ignore disconnect failures on partially constructed nodes.
    }
  }

  private scheduleTimer(delayMs: number, callback: () => void): void {
    let handle: ReturnType<typeof setTimeout>;
    try {
      handle = this.timers.setTimeout(() => {
        this.timerHandles.delete(handle);
        callback();
      }, delayMs);
    } catch {
      return;
    }
    this.timerHandles.add(handle);
  }

  private clearAllTimers(): void {
    for (const handle of this.timerHandles) {
      try {
        this.timers.clearTimeout(handle);
      } catch {
        // Timer cleanup must never surface as an uncaught error.
      }
    }
    this.timerHandles.clear();
  }

  private isCurrent(generation: number): boolean {
    return !this.disposed && generation === this.generation;
  }

  private reportError(code: string): void {
    if (this.onError === null) {
      return;
    }
    try {
      this.onError(code);
    } catch {
      // Listener failures must never break playback control.
    }
  }
}

export function createAudioMixController(options: AudioMixOptions): AudioMixController {
  return new AudioMixController(options);
}
