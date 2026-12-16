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
  resume?(): Promise<void> | void;
  createOscillator?(): CueOscillatorLike;
  createGain?(): CueGainLike;
  close?(): Promise<void> | void;
}

export type CueAudioContextFactory = () => CueAudioContextLike | null;

export interface CueAudioTimers {
  setTimeout(callback: () => void, delayMs: number): ReturnType<typeof setTimeout>;
  clearTimeout(handle: ReturnType<typeof setTimeout>): void;
}

export interface CueAudioOptions {
  readonly createAudioContext?: CueAudioContextFactory;
  readonly timers?: CueAudioTimers;
}

export interface CueMotifNote {
  readonly frequencyHz: number;
  readonly startOffsetMs: number;
  readonly durationMs: number;
  readonly gain: number;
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
}

function note(
  frequencyHz: number,
  startOffsetMs: number,
  durationMs: number,
  gain: number,
): CueMotifNote {
  return { frequencyHz, startOffsetMs, durationMs, gain };
}

/** Short, soft, page-specific motifs (Hz, offsets and envelope in ms). */
export const CUE_MOTIFS: Readonly<Record<HotspotPageId, CueMotif>> = {
  'page-1': {
    pageId: 'page-1',
    waveform: 'sine',
    notes: [note(523.25, 0, 160, 0.045), note(659.25, 95, 190, 0.04)],
    envelope: { attackMs: 18, releaseMs: 90 },
  },
  'page-2': {
    pageId: 'page-2',
    waveform: 'triangle',
    notes: [note(783.99, 0, 150, 0.035), note(880, 120, 150, 0.033), note(1046.5, 240, 190, 0.03)],
    envelope: { attackMs: 14, releaseMs: 110 },
  },
  'page-3': {
    pageId: 'page-3',
    waveform: 'sine',
    notes: [note(587.33, 0, 210, 0.036), note(698.46, 130, 240, 0.03)],
    envelope: { attackMs: 26, releaseMs: 130 },
  },
  'page-4': {
    pageId: 'page-4',
    waveform: 'sine',
    notes: [note(392, 0, 260, 0.038), note(493.88, 180, 280, 0.028)],
    envelope: { attackMs: 32, releaseMs: 170 },
  },
  'page-5': {
    pageId: 'page-5',
    waveform: 'sine',
    notes: [note(659.25, 0, 180, 0.032), note(880, 110, 220, 0.026)],
    envelope: { attackMs: 22, releaseMs: 120 },
  },
  'page-6': {
    pageId: 'page-6',
    waveform: 'triangle',
    notes: [note(783.99, 0, 320, 0.036), note(1046.5, 350, 280, 0.026)],
    envelope: { attackMs: 12, releaseMs: 180 },
  },
  'page-7': {
    pageId: 'page-7',
    waveform: 'triangle',
    notes: [
      note(523.25, 0, 170, 0.034),
      note(659.25, 130, 170, 0.032),
      note(783.99, 260, 230, 0.03),
    ],
    envelope: { attackMs: 16, releaseMs: 120 },
  },
  'page-8': {
    pageId: 'page-8',
    waveform: 'sine',
    notes: [note(698.46, 0, 220, 0.03), note(880, 140, 240, 0.026), note(1046.5, 290, 280, 0.022)],
    envelope: { attackMs: 24, releaseMs: 160 },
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
  readonly oscillator: CueOscillatorLike;
  gain: CueGainLike | null;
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
  private readonly timers: CueAudioTimers;
  private context: CueAudioContextLike | null = null;
  private voices: ScheduledVoice[] = [];
  private cleanupHandle: ReturnType<typeof setTimeout> | null = null;
  private generation = 0;
  private disposed = false;

  constructor(options: CueAudioOptions = {}) {
    this.createContext = options.createAudioContext ?? defaultCreateAudioContext;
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

  /** Cancels any active cue and closes the AudioContext; safe to call repeatedly. */
  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    this.stop();
    const context = this.context;
    this.context = null;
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

  private isCurrent(generation: number): boolean {
    return !this.disposed && generation === this.generation;
  }

  private ensureContext(): CueAudioContextLike | null {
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
        const voice: ScheduledVoice = { oscillator, gain: null };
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
        gain.gain.setValueAtTime(0, startTime);
        gain.gain.linearRampToValueAtTime(cueNote.gain, attackEnd);
        gain.gain.setValueAtTime(cueNote.gain, releaseStart);
        gain.gain.linearRampToValueAtTime(0, endTime);

        oscillator.start(startTime);
        oscillator.stop(endTime);
      }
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
      voice.oscillator.stop();
    } catch {
      // Already-stopped or partially created voices stay silent.
    }
  }

  private safeDisconnectVoice(voice: ScheduledVoice): void {
    try {
      if (typeof voice.oscillator.disconnect === 'function') {
        voice.oscillator.disconnect();
      }
    } catch {
      // Ignore disconnect failures on partially constructed nodes.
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
