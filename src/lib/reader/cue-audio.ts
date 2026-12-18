import type { HotspotPageId } from './hotspots.ts';
import { getHotspotPreset } from './hotspots.ts';

/**
 * Synthesized, gesture-unlocked Web Audio cue adapter.
 *
 * The AudioContext is created lazily on the first `play` call, only while a
 * page preset exists. No audio file, network request, storage key or extra
 * dependency is used. Every browser call is guarded so missing, suspended,
 * rejected or throwing APIs stay silent, and rapid repeats or `stop`/`dispose`
 * cancel scheduled voices and timers so cues never overlap or queue.
 */
export interface CueAudioParamLike {
  value: number;
  setValueAtTime(value: number, startTime: number): void;
  linearRampToValueAtTime(value: number, endTime: number): void;
  exponentialRampToValueAtTime?(value: number, endTime: number): void;
}

export interface CueAudioBufferLike {
  getChannelData(channel: number): Float32Array;
}

export interface CueBufferSourceLike {
  buffer: unknown;
  connect(destination: unknown): unknown;
  disconnect?(): void;
  start(when?: number): void;
  stop(when?: number): void;
}

export interface CueBiquadFilterLike {
  type: string;
  readonly frequency: CueAudioParamLike;
  connect(destination: unknown): unknown;
  disconnect?(): void;
}

export interface CueAudioNodeLike {
  disconnect?(): void;
}

export interface CueGainLike {
  readonly gain: CueAudioParamLike;
  connect(destination: unknown): unknown;
  disconnect?(): void;
}

export interface CueOscillatorLike {
  readonly frequency: CueAudioParamLike;
  type: string;
  connect(destination: unknown): unknown;
  disconnect?(): void;
  start(when?: number): void;
  stop(when?: number): void;
}

export interface CueAudioContextLike {
  readonly currentTime: number;
  readonly state: string;
  readonly destination: CueAudioNodeLike;
  readonly sampleRate?: number;
  resume?(): Promise<void> | void;
  createOscillator?(): CueOscillatorLike;
  createGain?(): CueGainLike;
  createBuffer?(length: number, sampleRate: number, numberOfChannels: number): CueAudioBufferLike;
  createBufferSource?(): CueBufferSourceLike;
  createBiquadFilter?(): CueBiquadFilterLike;
  close?(): Promise<void> | void;
}

export type CueAudioContextFactory = () => CueAudioContextLike | null;

export interface CueAudioTimers {
  setTimeout(callback: () => void, delayMs: number): ReturnType<typeof setTimeout>;
  clearTimeout(handle: ReturnType<typeof setTimeout>): void;
}

export interface CueAudioOptions {
  readonly createAudioContext?: CueAudioContextFactory;
  /**
   * Returns a context owned by a shared mix controller when one exists. A
   * non-null result takes precedence over `createAudioContext`; null (or a
   * throwing getter) falls back to the factory. Shared contexts are never
   * closed by this engine.
   */
  readonly getSharedAudioContext?: () => CueAudioContextLike | null;
  readonly timers?: CueAudioTimers;
}

export interface CueMotifNote {
  readonly frequencyHz: number;
  /** Glide target reached at the note end; omitted for a steady pitch. */
  readonly endFrequencyHz?: number;
  readonly startOffsetMs: number;
  readonly durationMs: number;
  readonly gain: number;
}

/** Optional filtered noise swish layered under a motif's pitched notes. */
export interface CueMotifNoise {
  readonly startOffsetMs: number;
  readonly durationMs: number;
  readonly gain: number;
  readonly filterFrequencyHz: number;
}

export interface CueEnvelope {
  readonly attackMs: number;
  readonly releaseMs: number;
}

export interface CueMotif {
  readonly pageId: HotspotPageId;
  readonly waveform: 'sine' | 'triangle';
  readonly notes: readonly CueMotifNote[];
  readonly envelope: CueEnvelope;
  readonly noise?: CueMotifNoise;
}

function note(
  frequencyHz: number,
  startOffsetMs: number,
  durationMs: number,
  gain: number,
  endFrequencyHz?: number,
): CueMotifNote {
  if (endFrequencyHz === undefined) {
    return { frequencyHz, startOffsetMs, durationMs, gain };
  }
  return { frequencyHz, startOffsetMs, durationMs, gain, endFrequencyHz };
}

/**
 * Short, soft, page-specific motifs (Hz, offsets and envelope in ms).
 *
 * Enrichment: rising/falling pitch glides give each cue a distinct gesture,
 * and the two rustle motifs (page-3 daisy, page-4 leaf) layer a quiet
 * band-passed noise swish under gentle shimmer notes. Noise is scheduled
 * only when the context offers buffer-source support; contexts without it
 * play the pitched notes alone.
 */
export const CUE_MOTIFS: Readonly<Record<HotspotPageId, CueMotif>> = {
  'page-1': {
    pageId: 'page-1',
    waveform: 'sine',
    notes: [note(783.99, 0, 130, 0.04, 1174.66), note(987.77, 110, 150, 0.034, 659.25)],
    envelope: { attackMs: 10, releaseMs: 70 },
  },
  'page-2': {
    pageId: 'page-2',
    waveform: 'triangle',
    notes: [
      note(1046.5, 0, 120, 0.038, 1567.98),
      note(1174.66, 115, 120, 0.036, 1760),
      note(1318.51, 230, 160, 0.033, 1975.53),
    ],
    envelope: { attackMs: 12, releaseMs: 90 },
  },
  'page-3': {
    pageId: 'page-3',
    waveform: 'sine',
    notes: [note(1046.5, 0, 210, 0.027, 1174.66), note(1174.66, 160, 210, 0.023, 1318.51)],
    envelope: { attackMs: 24, releaseMs: 120 },
    noise: { startOffsetMs: 10, durationMs: 340, gain: 0.018, filterFrequencyHz: 3500 },
  },
  'page-4': {
    pageId: 'page-4',
    waveform: 'sine',
    notes: [note(392, 0, 260, 0.036, 415.3), note(493.88, 180, 280, 0.028, 523.25)],
    envelope: { attackMs: 34, releaseMs: 170 },
    noise: { startOffsetMs: 20, durationMs: 400, gain: 0.014, filterFrequencyHz: 1800 },
  },
  'page-5': {
    pageId: 'page-5',
    waveform: 'sine',
    notes: [note(659.25, 0, 220, 0.032), note(987.77, 140, 300, 0.026)],
    envelope: { attackMs: 20, releaseMs: 160 },
  },
  'page-6': {
    pageId: 'page-6',
    waveform: 'triangle',
    notes: [note(783.99, 0, 380, 0.034), note(1567.98, 300, 300, 0.02)],
    envelope: { attackMs: 10, releaseMs: 220 },
  },
  'page-7': {
    pageId: 'page-7',
    waveform: 'triangle',
    notes: [
      note(523.25, 0, 180, 0.036, 587.33),
      note(659.25, 130, 180, 0.034, 739.99),
      note(783.99, 260, 260, 0.032, 880),
    ],
    envelope: { attackMs: 16, releaseMs: 130 },
  },
  'page-8': {
    pageId: 'page-8',
    waveform: 'sine',
    notes: [note(698.46, 0, 260, 0.03), note(880, 160, 300, 0.026), note(1046.5, 330, 360, 0.022)],
    envelope: { attackMs: 22, releaseMs: 200 },
  },
};

export function getCueMotif(pageId: unknown): CueMotif | null {
  const preset = getHotspotPreset(pageId);
  if (preset === null) {
    return null;
  }
  return CUE_MOTIFS[preset.pageId];
}

interface ScheduledVoice {
  readonly source: CueOscillatorLike | CueBufferSourceLike;
  gain: CueGainLike | null;
  filter: CueBiquadFilterLike | null;
}

const DEFAULT_TIMERS: CueAudioTimers = {
  setTimeout(callback, delayMs) {
    return setTimeout(callback, delayMs);
  },
  clearTimeout(handle) {
    clearTimeout(handle);
  },
};

function defaultCreateAudioContext(): CueAudioContextLike | null {
  if (typeof AudioContext === 'undefined') {
    return null;
  }
  try {
    return new AudioContext();
  } catch {
    return null;
  }
}

function motifDurationMs(motif: CueMotif): number {
  let durationMs = 0;
  for (const cueNote of motif.notes) {
    const noteEnd = cueNote.startOffsetMs + cueNote.durationMs;
    if (noteEnd > durationMs) {
      durationMs = noteEnd;
    }
  }
  if (motif.noise !== undefined) {
    const noiseEnd = motif.noise.startOffsetMs + motif.noise.durationMs;
    if (noiseEnd > durationMs) {
      durationMs = noiseEnd;
    }
  }
  return durationMs;
}

function isPromiseLike(value: unknown): value is Promise<void> {
  return (
    typeof value === 'object' &&
    value !== null &&
    'then' in value &&
    typeof value.then === 'function'
  );
}

export class CueAudioEngine {
  private readonly createContext: CueAudioContextFactory;
  private readonly getSharedContext: (() => CueAudioContextLike | null) | null;
  private readonly timers: CueAudioTimers;
  private context: CueAudioContextLike | null = null;
  private contextOwned = true;
  private voices: ScheduledVoice[] = [];
  private cleanupHandle: ReturnType<typeof setTimeout> | null = null;
  private generation = 0;
  private disposed = false;

  constructor(options: CueAudioOptions = {}) {
    this.createContext = options.createAudioContext ?? defaultCreateAudioContext;
    this.getSharedContext = options.getSharedAudioContext ?? null;
    this.timers = options.timers ?? DEFAULT_TIMERS;
  }

  /** Plays one page cue; returns true when scheduling started or was queued on resume. */
  play(pageId: HotspotPageId | string): boolean {
    if (this.disposed) {
      return false;
    }
    const motif = getCueMotif(pageId);
    if (motif === null) {
      return false;
    }

    this.stop();
    const generation = this.generation;
    const context = this.ensureContext();
    if (context === null) {
      return false;
    }
    if (context.state === 'closed') {
      return false;
    }
    if (context.state === 'suspended') {
      if (typeof context.resume !== 'function') {
        return false;
      }
      let resumeResult: Promise<void> | void;
      try {
        resumeResult = context.resume();
      } catch {
        return false;
      }
      if (isPromiseLike(resumeResult)) {
        Promise.resolve(resumeResult).then(
          () => {
            if (this.isCurrent(generation)) {
              this.startMotif(context, motif, generation);
            }
          },
          () => {},
        );
        return true;
      }
    }

    return this.startMotif(context, motif, generation);
  }

  /** Cancels the active cue, stopping scheduled voices and clearing its timer. */
  stop(): void {
    this.generation += 1;
    this.clearCleanupTimer();
    this.releaseVoices(true);
  }

  /**
   * Muting stops any active cue immediately; unmuting never restarts one.
   * The visual response is unaffected (owned by the hotspot controller).
   */
  setMuted(muted: boolean): void {
    if (muted) {
      this.stop();
    }
  }

  /** Cancels any active cue and closes the AudioContext; safe to call repeatedly. */
  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    this.stop();
    const context = this.context;
    const owned = this.contextOwned;
    this.context = null;
    this.contextOwned = true;
    // A shared context belongs to the mix controller and must stay open.
    if (owned && context !== null && typeof context.close === 'function') {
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

  private isCurrent(generation: number): boolean {
    return !this.disposed && generation === this.generation;
  }

  private ensureContext(): CueAudioContextLike | null {
    if (this.context !== null && !this.contextOwned) {
      return this.context;
    }
    if (this.getSharedContext !== null) {
      let shared: CueAudioContextLike | null = null;
      try {
        shared = this.getSharedContext();
      } catch {
        shared = null;
      }
      if (shared !== null && shared !== undefined) {
        // A factory-owned cached context may be replaced by the shared
        // context once it exists: play() has already stopped any voices
        // on the old context, so switching is safe. The shared context
        // is never owned (and never closed) by this engine.
        this.context = shared;
        this.contextOwned = false;
        return shared;
      }
    }
    if (this.context !== null) {
      return this.context;
    }
    let context: CueAudioContextLike | null;
    try {
      context = this.createContext();
    } catch {
      return null;
    }
    if (context === null || context === undefined) {
      return null;
    }
    this.context = context;
    this.contextOwned = true;
    return context;
  }

  private startMotif(context: CueAudioContextLike, motif: CueMotif, generation: number): boolean {
    if (!this.isCurrent(generation) || context.state === 'closed') {
      return false;
    }
    const created: ScheduledVoice[] = [];
    try {
      if (
        typeof context.createOscillator !== 'function' ||
        typeof context.createGain !== 'function'
      ) {
        return false;
      }
      const baseTime = Number.isFinite(context.currentTime) ? context.currentTime : 0;
      for (const cueNote of motif.notes) {
        const oscillator = context.createOscillator();
        const voice: ScheduledVoice = { source: oscillator, gain: null, filter: null };
        created.push(voice);
        const gain = context.createGain();
        voice.gain = gain;
        oscillator.type = motif.waveform;
        oscillator.connect(gain);
        gain.connect(context.destination);

        const startTime = baseTime + cueNote.startOffsetMs / 1000;
        const endTime = startTime + cueNote.durationMs / 1000;
        const attackEnd = Math.min(
          startTime + motif.envelope.attackMs / 1000,
          startTime + (endTime - startTime) / 2,
        );
        const releaseStart = Math.max(attackEnd, endTime - motif.envelope.releaseMs / 1000);

        oscillator.frequency.setValueAtTime(cueNote.frequencyHz, startTime);
        if (cueNote.endFrequencyHz !== undefined && cueNote.endFrequencyHz > 0) {
          if (typeof oscillator.frequency.exponentialRampToValueAtTime === 'function') {
            oscillator.frequency.exponentialRampToValueAtTime(cueNote.endFrequencyHz, endTime);
          } else {
            oscillator.frequency.linearRampToValueAtTime(cueNote.endFrequencyHz, endTime);
          }
        }
        gain.gain.setValueAtTime(0, startTime);
        gain.gain.linearRampToValueAtTime(cueNote.gain, attackEnd);
        gain.gain.setValueAtTime(cueNote.gain, releaseStart);
        gain.gain.linearRampToValueAtTime(0, endTime);

        oscillator.start(startTime);
        oscillator.stop(endTime);
      }
      // Filtered swish layered under the pitched notes when supported.
      this.scheduleNoise(context, motif, baseTime, created);
      if (!this.isCurrent(generation) || context.state === 'closed') {
        this.releaseVoicesFrom(created, true);
        return false;
      }
      this.voices = created;
      const totalDurationMs = motifDurationMs(motif);
      this.cleanupHandle = this.timers.setTimeout(() => {
        if (!this.isCurrent(generation)) {
          return;
        }
        this.cleanupHandle = null;
        this.releaseVoices(false);
      }, totalDurationMs);
      return true;
    } catch {
      this.voices = [];
      this.cleanupHandle = null;
      this.releaseVoicesFrom(created, true);
      return false;
    }
  }

  /**
   * Schedules the motif's noise swish when the context supports buffers.
   * Returns false (silently) when buffer support is absent; a throwing
   * buffer/filter call propagates so the caller cancels the whole motif.
   */
  private scheduleNoise(
    context: CueAudioContextLike,
    motif: CueMotif,
    baseTime: number,
    created: ScheduledVoice[],
  ): boolean {
    const noise = motif.noise;
    if (noise === undefined) {
      return false;
    }
    if (
      typeof context.createBuffer !== 'function' ||
      typeof context.createBufferSource !== 'function' ||
      typeof context.createGain !== 'function'
    ) {
      return false;
    }
    const sampleRate =
      context.sampleRate !== undefined &&
      Number.isFinite(context.sampleRate) &&
      context.sampleRate > 0
        ? context.sampleRate
        : 44100;
    const durationSeconds = noise.durationMs / 1000;
    const length = Math.max(1, Math.ceil(sampleRate * durationSeconds));
    const buffer = context.createBuffer(length, sampleRate, 1);
    const channelData = buffer.getChannelData(0);
    for (let index = 0; index < channelData.length; index += 1) {
      channelData[index] = Math.random() * 2 - 1;
    }
    const source = context.createBufferSource();
    const voice: ScheduledVoice = { source, gain: null, filter: null };
    created.push(voice);
    const gain = context.createGain();
    voice.gain = gain;
    source.buffer = buffer;

    const startTime = baseTime + noise.startOffsetMs / 1000;
    const endTime = startTime + durationSeconds;
    if (typeof context.createBiquadFilter === 'function') {
      const filter = context.createBiquadFilter();
      voice.filter = filter;
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(noise.filterFrequencyHz, startTime);
      source.connect(filter);
      filter.connect(gain);
    } else {
      source.connect(gain);
    }
    gain.connect(context.destination);

    const attackEnd = Math.min(
      startTime + motif.envelope.attackMs / 1000,
      startTime + (endTime - startTime) / 2,
    );
    const releaseStart = Math.max(attackEnd, endTime - motif.envelope.releaseMs / 1000);
    gain.gain.setValueAtTime(0, startTime);
    gain.gain.linearRampToValueAtTime(noise.gain, attackEnd);
    gain.gain.setValueAtTime(noise.gain, releaseStart);
    gain.gain.linearRampToValueAtTime(0, endTime);

    source.start(startTime);
    source.stop(endTime);
    return true;
  }

  private clearCleanupTimer(): void {
    if (this.cleanupHandle === null) {
      return;
    }
    const handle = this.cleanupHandle;
    this.cleanupHandle = null;
    try {
      this.timers.clearTimeout(handle);
    } catch {
      // Timer cleanup must never surface as an uncaught error.
    }
  }

  private releaseVoices(shouldStop: boolean): void {
    const voices = this.voices;
    this.voices = [];
    this.releaseVoicesFrom(voices, shouldStop);
  }

  private releaseVoicesFrom(voices: readonly ScheduledVoice[], shouldStop: boolean): void {
    for (const voice of voices) {
      if (shouldStop) {
        this.safeStopVoice(voice);
      }
      this.safeDisconnectVoice(voice);
    }
  }

  private safeStopVoice(voice: ScheduledVoice): void {
    try {
      voice.source.stop();
    } catch {
      // Already-stopped or partially created voices stay silent.
    }
  }

  private safeDisconnectVoice(voice: ScheduledVoice): void {
    try {
      if (typeof voice.source.disconnect === 'function') {
        voice.source.disconnect();
      }
    } catch {
      // Ignore disconnect failures on partially constructed nodes.
    }
    if (voice.filter !== null) {
      try {
        if (typeof voice.filter.disconnect === 'function') {
          voice.filter.disconnect();
        }
      } catch {
        // Ignore disconnect failures on partially constructed nodes.
      }
    }
    const gain = voice.gain;
    if (gain === null) {
      return;
    }
    try {
      if (typeof gain.disconnect === 'function') {
        gain.disconnect();
      }
    } catch {
      // Ignore disconnect failures on partially constructed nodes.
    }
  }
}

export function createCueAudioEngine(options?: CueAudioOptions): CueAudioEngine {
  return new CueAudioEngine(options);
}
