import type { VisibilityDocument } from '../motion/lifecycle.ts';
import {
  isDocumentHidden,
  resolveVisibilityDocument,
  subscribeDocumentVisibility,
} from '../motion/lifecycle.ts';
import type {
  HotspotCalmVariant,
  HotspotPageId,
  HotspotPagePreset,
  HotspotVisualKey,
} from './hotspots.ts';
import { getHotspotPreset, isHotspotPageId } from './hotspots.ts';

/**
 * Repeat/cancel lifecycle controller for tap-to-discover hotspots.
 *
 * Owns one active placeholder response at a time with a generation guard so
 * stale timers and callbacks can never affect a later page or activation. The
 * controller is pure orchestration: motion, audio and timers are injected, it
 * never reads storage, navigates, or touches progress.
 */
export type HotspotEndReason =
  | 'repeat'
  | 'settle'
  | 'calm'
  | 'hidden'
  | 'page-change'
  | 'reset'
  | 'dispose';

export interface HotspotMotionStartEvent {
  readonly pageId: HotspotPageId;
  readonly preset: HotspotPagePreset;
  readonly calm: boolean;
  readonly durationMs: number;
}

export interface HotspotMotionStopEvent {
  readonly pageId: HotspotPageId;
  readonly preset: HotspotPagePreset;
  readonly calm: boolean;
  readonly reason: HotspotEndReason;
}

export interface HotspotMotionAdapter {
  start?(event: HotspotMotionStartEvent): void;
  stop?(event: HotspotMotionStopEvent): void;
}

export interface HotspotCuePlayer {
  play(pageId: HotspotPageId): void;
  stop(): void;
  dispose?(): void;
}

export interface HotspotTimers {
  setTimeout(callback: () => void, delayMs: number): ReturnType<typeof setTimeout>;
  clearTimeout(handle: ReturnType<typeof setTimeout>): void;
}

export interface HotspotControllerSnapshot {
  readonly pageId: HotspotPageId | null;
  readonly calm: boolean;
  readonly soundEnabled: boolean;
  readonly active: boolean;
  readonly generation: number;
  readonly visualKey: HotspotVisualKey | null;
  readonly calmVariant: HotspotCalmVariant | null;
}

export type HotspotSnapshotListener = (snapshot: HotspotControllerSnapshot) => void;

export interface HotspotControllerOptions {
  readonly audio?: HotspotCuePlayer | null;
  readonly motion?: HotspotMotionAdapter | null;
  readonly timers?: HotspotTimers;
  readonly document?: VisibilityDocument | null;
  readonly initialCalm?: boolean;
  readonly initialSoundEnabled?: boolean;
  readonly initialPageId?: string | null;
  readonly onSnapshot?: HotspotSnapshotListener;
}

const DEFAULT_TIMERS: HotspotTimers = {
  setTimeout(callback, delayMs) {
    return setTimeout(callback, delayMs);
  },
  clearTimeout(handle) {
    clearTimeout(handle);
  },
};

function normalizePageId(pageId: unknown): HotspotPageId | null {
  if (typeof pageId === 'string' && isHotspotPageId(pageId)) {
    return pageId;
  }
  return null;
}

export class HotspotController {
  private readonly audio: HotspotCuePlayer | null;
  private readonly motion: HotspotMotionAdapter | null;
  private readonly timers: HotspotTimers;
  private readonly listeners = new Set<HotspotSnapshotListener>();
  private readonly unsubscribeVisibility: () => void;
  private pageId: HotspotPageId | null;
  private calmState: boolean;
  private soundEnabledState: boolean;
  private activeState = false;
  private cueActive = false;
  private generationValue = 0;
  private activeEvent: HotspotMotionStartEvent | null = null;
  private settleHandle: ReturnType<typeof setTimeout> | null = null;
  private hidden: boolean;
  private disposed = false;

  constructor(options: HotspotControllerOptions = {}) {
    this.audio = options.audio ?? null;
    this.motion = options.motion ?? null;
    this.timers = options.timers ?? DEFAULT_TIMERS;
    this.pageId = normalizePageId(options.initialPageId);
    this.calmState = options.initialCalm === true;
    this.soundEnabledState = options.initialSoundEnabled !== false;
    if (options.onSnapshot !== undefined) {
      this.listeners.add(options.onSnapshot);
    }

    const doc = resolveVisibilityDocument(options.document);
    this.hidden = isDocumentHidden(doc);
    this.unsubscribeVisibility = subscribeDocumentVisibility((hidden) => {
      if (this.disposed) {
        return;
      }
      this.hidden = hidden;
      if (hidden) {
        this.cancelActive('hidden');
      }
    }, doc);
  }

  getSnapshot(): HotspotControllerSnapshot {
    const preset = this.pageId === null ? null : getHotspotPreset(this.pageId);
    return {
      pageId: this.pageId,
      calm: this.calmState,
      soundEnabled: this.soundEnabledState,
      active: this.activeState,
      generation: this.generationValue,
      visualKey: preset?.visualKey ?? null,
      calmVariant: this.calmState && preset !== null ? preset.calm : null,
    };
  }

  subscribe(listener: HotspotSnapshotListener): () => void {
    if (this.disposed) {
      return () => {};
    }
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * Activates the placeholder response for a story page. Repeated calls cancel
   * the previous response (audio, motion and timer) and restart from baseline.
   */
  activate(pageId: unknown): boolean {
    if (this.disposed || this.hidden) {
      return false;
    }
    const preset = getHotspotPreset(pageId);
    if (preset === null) {
      return false;
    }

    const previousPage = this.activeEvent?.pageId ?? this.pageId;
    if (this.activeState || this.cueActive) {
      this.cancelActive(previousPage === preset.pageId ? 'repeat' : 'page-change', false);
    }
    this.pageId = preset.pageId;
    const generation = (this.generationValue += 1);
    const calm = this.calmState;
    const durationMs = calm ? preset.calm.durationMs : preset.durationMs;
    const event: HotspotMotionStartEvent = {
      pageId: preset.pageId,
      preset,
      calm,
      durationMs,
    };
    this.activeEvent = event;
    this.activeState = true;

    if (this.soundEnabledState) {
      this.playCue(preset.pageId);
    }
    this.triggerMotionStart(event);
    this.scheduleSettle(generation, durationMs, event);
    this.emit();
    return true;
  }

  /** Updates the current page; any active response is cancelled to baseline. */
  setPage(pageId: unknown): void {
    if (this.disposed) {
      return;
    }
    const nextPage = normalizePageId(pageId);
    const wasActive = this.cancelActive('page-change', false);
    const changed = this.pageId !== nextPage;
    this.pageId = nextPage;
    if (wasActive || changed) {
      this.emit();
    }
  }

  /** Explicit route/Read-again reset back to the discoverable baseline. */
  reset(): void {
    if (this.disposed) {
      return;
    }
    if (this.cancelActive('reset', false)) {
      this.emit();
    }
  }

  /**
   * Updates calm mode, stopping any active response immediately without
   * replaying it. The snapshot exposes the calm static/held variant metadata.
   */
  setCalm(calm: boolean): void {
    if (this.disposed) {
      return;
    }
    const nextCalm = calm === true;
    if (nextCalm === this.calmState) {
      return;
    }
    this.cancelActive('calm', false);
    this.calmState = nextCalm;
    this.emit();
  }

  /** Sound off stops an active cue immediately while the visual response continues. */
  setSoundEnabled(enabled: boolean): void {
    if (this.disposed) {
      return;
    }
    const nextEnabled = enabled === true;
    if (nextEnabled === this.soundEnabledState) {
      return;
    }
    this.soundEnabledState = nextEnabled;
    if (!nextEnabled) {
      this.stopCue();
    }
    this.emit();
  }

  /** Releases timers, visibility listener, audio and motion hooks. Idempotent. */
  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    try {
      this.unsubscribeVisibility();
    } catch {
      // Listener removal failures must not prevent disposal.
    }
    this.cancelActive('dispose', false);
    this.disposeCue();
    this.listeners.clear();
  }

  private cancelActive(reason: HotspotEndReason, shouldEmit = true): boolean {
    const wasActive = this.activeState;
    if (!wasActive) {
      // The cue outlives the calm visual settle, so cancellations must still
      // stop a still-sounding tail even when no response is active.
      if (reason !== 'dispose' && this.cueActive) {
        this.stopCue();
      }
      return false;
    }
    this.generationValue += 1;
    this.clearSettleTimer();
    const event = this.activeEvent;
    this.activeEvent = null;
    this.activeState = false;
    if (reason !== 'dispose') {
      this.stopCue();
    }
    if (event !== null) {
      this.triggerMotionStop(event, reason);
    }
    if (shouldEmit) {
      this.emit();
    }
    return true;
  }

  private scheduleSettle(
    generation: number,
    durationMs: number,
    event: HotspotMotionStartEvent,
  ): void {
    this.clearSettleTimer();
    try {
      this.settleHandle = this.timers.setTimeout(() => {
        if (this.disposed || generation !== this.generationValue || !this.activeState) {
          return;
        }
        this.settleHandle = null;
        this.generationValue += 1;
        this.activeEvent = null;
        this.activeState = false;
        // The cue finishes on its own cleanup schedule so calm visual settle
        // never truncates the gentle motif.
        this.triggerMotionStop(event, 'settle');
        this.emit();
      }, durationMs);
    } catch {
      this.settleHandle = null;
    }
  }

  private clearSettleTimer(): void {
    if (this.settleHandle === null) {
      return;
    }
    const handle = this.settleHandle;
    this.settleHandle = null;
    try {
      this.timers.clearTimeout(handle);
    } catch {
      // Timer cleanup must never surface as an uncaught error.
    }
  }

  private playCue(pageId: HotspotPageId): void {
    if (this.audio === null) {
      this.cueActive = false;
      return;
    }
    try {
      this.audio.play(pageId);
      this.cueActive = true;
    } catch {
      this.cueActive = false;
      // Audio failures stay silent; the visual response still runs.
    }
  }

  private stopCue(): void {
    if (this.audio === null) {
      this.cueActive = false;
      return;
    }
    try {
      this.audio.stop();
    } catch {
      // Audio cleanup failures stay silent.
    } finally {
      this.cueActive = false;
    }
  }

  private disposeCue(): void {
    if (this.audio === null) {
      this.cueActive = false;
      return;
    }
    try {
      if (typeof this.audio.dispose === 'function') {
        this.audio.dispose();
      } else {
        this.audio.stop();
      }
    } catch {
      // Audio disposal failures stay silent.
    } finally {
      this.cueActive = false;
    }
  }

  private triggerMotionStart(event: HotspotMotionStartEvent): void {
    if (this.motion === null) {
      return;
    }
    try {
      this.motion.start?.(event);
    } catch {
      // Motion hook failures must not break the controller lifecycle.
    }
  }

  private triggerMotionStop(event: HotspotMotionStartEvent, reason: HotspotEndReason): void {
    if (this.motion === null) {
      return;
    }
    try {
      this.motion.stop?.({
        pageId: event.pageId,
        preset: event.preset,
        calm: event.calm,
        reason,
      });
    } catch {
      // Motion hook failures must not break the controller lifecycle.
    }
  }

  private emit(): void {
    if (this.listeners.size === 0) {
      return;
    }
    const snapshot = this.getSnapshot();
    for (const listener of Array.from(this.listeners)) {
      try {
        listener(snapshot);
      } catch {
        // Listener failures are isolated from controller state.
      }
    }
  }
}

export function createHotspotController(options?: HotspotControllerOptions): HotspotController {
  return new HotspotController(options);
}
