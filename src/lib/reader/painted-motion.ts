import { animate } from 'motion/mini';
import {
  computeParallaxTranslation,
  createMotionLifecycle,
  getMotionPolicy,
} from '../motion/index.ts';
import type { MotionEasing, Point2D } from '../motion/index.ts';

/**
 * Painted-stage hybrid gentle motion: a slow overscan drift on the artwork plus
 * clamped pointer parallax on fine-pointer devices. All values come from the
 * existing `--motion-*` tokens/policy; every animation is transform/opacity
 * only, calm mode freezes and clears transforms, hidden tabs suspend motion and
 * disposal removes every listener and animation.
 */
export const PAINTED_STAGE_PARALLAX_LAYER = 'mid' as const;
export const PAINTED_FINE_POINTER_MEDIA_QUERY = '(hover: hover) and (pointer: fine)';
export const PAINTED_REST_TRANSFORM = 'translate3d(0px, 0px, 0px)';

export interface PaintedMotionControls {
  readonly stop?: () => void;
  readonly cancel?: () => void;
  readonly finished?: PromiseLike<unknown>;
}

export interface PaintedMotionOptions {
  readonly duration: number;
  readonly ease: MotionEasing;
  readonly fill?: 'both' | 'forwards' | 'backwards' | 'none';
  readonly repeat?: number;
  readonly repeatType?: 'reverse' | 'loop' | 'mirror';
}

export type PaintedMotionAnimateFn = (
  target: Element,
  keyframes: Readonly<Record<string, readonly (string | number)[]>>,
  options: PaintedMotionOptions,
) => PaintedMotionControls | null | undefined;

function formatPx(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  const rounded = Math.round(safe * 1000) / 1000;
  return `${Object.is(rounded, -0) ? 0 : rounded}px`;
}

/** Formats a clamped parallax point as a GPU-friendly transform. */
export function buildPaintedTransform(point: Point2D): string {
  return `translate3d(${formatPx(point.x)}, ${formatPx(point.y)}, 0px)`;
}

/** Computes clamped painted-stage pointer translation from the motion policy. */
export function computePaintedParallaxTranslation(pointer: Point2D, calm = false): Point2D {
  const policy = getMotionPolicy(calm);
  return computeParallaxTranslation(pointer, {
    calm,
    depthFactor: policy.parallax.depthByLayer[PAINTED_STAGE_PARALLAX_LAYER],
    maxTravelX: policy.parallax.maxTravelXPx,
    maxTravelY: policy.parallax.maxTravelYPx,
  });
}

/** Builds gentle overscan drift keyframes from a token-derived distance. */
export function buildPaintedDriftKeyframes(distancePx: number): readonly [string, string] {
  const distance = Number.isFinite(distancePx) ? Math.abs(distancePx) : 0;
  return [
    buildPaintedTransform({ x: 0, y: -distance }),
    buildPaintedTransform({ x: 0, y: distance }),
  ];
}

function clampUnitValue(value: number): number {
  return Number.isFinite(value) ? Math.min(1, Math.max(-1, value)) : 0;
}

/** Normalizes a viewport pointer position into clamped [-1, 1] coordinates. */
export function normalizePaintedPointer(
  clientX: number,
  clientY: number,
  width: number,
  height: number,
): Point2D {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return { x: 0, y: 0 };
  }
  return {
    x: clampUnitValue((clientX / width) * 2 - 1),
    y: clampUnitValue((clientY / height) * 2 - 1),
  };
}

export interface PaintedStageMotionState {
  readonly calm: boolean;
  readonly suspended: boolean;
  readonly pointerEnabled: boolean;
  readonly drifting: boolean;
  readonly pointerActive: boolean;
}

export interface PaintedStageMotionOptions {
  readonly calm?: boolean;
  readonly animate?: PaintedMotionAnimateFn;
  readonly window?: Window | null;
  readonly document?: Document | null;
}

export interface PaintedStageMotionController {
  setCalm(calm: boolean): void;
  dispose(): void;
  getState(): PaintedStageMotionState;
}

const defaultAnimate: PaintedMotionAnimateFn = (target, keyframes, options) =>
  animate(
    target,
    keyframes as unknown as Parameters<typeof animate>[1],
    options as unknown as Parameters<typeof animate>[2],
  ) as unknown as PaintedMotionControls;

function stopControls(controls: PaintedMotionControls | null | undefined): void {
  if (controls == null) {
    return;
  }
  try {
    if (typeof controls.stop === 'function') {
      controls.stop();
    } else if (typeof controls.cancel === 'function') {
      controls.cancel();
    }
  } catch {
    // Stopping a finished or detached animation must never throw.
  }
}

function ignoreRejection(controls: PaintedMotionControls | null | undefined): void {
  const finished = controls?.finished;
  if (finished == null || typeof finished.then !== 'function') {
    return;
  }
  try {
    finished.then(
      () => {},
      () => {},
    );
  } catch {
    // Ignore non-standard thenables.
  }
}

function clearTransform(target: Element | null | undefined): void {
  if (target == null) {
    return;
  }
  const style = (target as { readonly style?: Record<string, unknown> }).style;
  if (style == null) {
    return;
  }
  try {
    if (typeof style.removeProperty === 'function') {
      (style.removeProperty as (name: string) => void)('transform');
    } else {
      style.transform = '';
    }
  } catch {
    // Style cleanup must never throw.
  }
}

function resolveWindow(win: Window | null | undefined): Window | null {
  if (win !== undefined) {
    return win;
  }
  return typeof window === 'undefined' ? null : window;
}

function resolveDocument(doc: Document | null | undefined): Document | null {
  if (doc !== undefined) {
    return doc;
  }
  return typeof document === 'undefined' ? null : document;
}

/**
 * Creates the painted stage's hybrid motion controller for one stage root.
 * Targets are the decorative `[data-painted-drift]` and
 * `[data-painted-parallax]` layers inside the root.
 */
export function createPaintedStageMotion(
  root: Element,
  options: PaintedStageMotionOptions = {},
): PaintedStageMotionController {
  const win = resolveWindow(options.window);
  const doc = resolveDocument(options.document);
  const animateFn = options.animate ?? defaultAnimate;
  const disposers: Array<() => void> = [];

  let calm = options.calm === true;
  let disposed = false;
  let suspended = false;
  let pointerEnabled = false;
  let pendingPointer: Point2D | null = null;
  let rafId: number | null = null;
  let pointerQuery: MediaQueryList | null = null;
  let removePointerQueryListener: (() => void) | null = null;
  let driftTarget: Element | null = null;
  let driftControls: PaintedMotionControls | null = null;
  let pointerTarget: Element | null = null;
  let pointerControls: PaintedMotionControls | null = null;
  let lastPointerTransform: string | null = null;

  function findTarget(attribute: string): Element | null {
    if (typeof root.querySelector !== 'function') {
      return null;
    }
    try {
      return root.querySelector(`[${attribute}]`);
    } catch {
      return null;
    }
  }

  function refreshTargets(): void {
    driftTarget = findTarget('data-painted-drift');
    pointerTarget = findTarget('data-painted-parallax');
  }

  function cancelScheduledFrame(): void {
    if (rafId === null) {
      return;
    }
    const handle = rafId;
    rafId = null;
    if (win !== null && typeof win.cancelAnimationFrame === 'function') {
      try {
        win.cancelAnimationFrame(handle);
      } catch {
        // Ignore cancellation errors during teardown.
      }
    }
  }

  function stopDrift(clear = true): void {
    stopControls(driftControls);
    driftControls = null;
    if (clear) {
      clearTransform(driftTarget);
    }
  }

  function stopPointer(clear = true): void {
    stopControls(pointerControls);
    pointerControls = null;
    if (clear) {
      clearTransform(pointerTarget);
      lastPointerTransform = null;
    }
  }

  function startDrift(): void {
    if (disposed || calm || suspended) {
      return;
    }
    if (driftControls !== null) {
      return;
    }
    if (driftTarget === null) {
      refreshTargets();
    }
    if (driftTarget === null) {
      return;
    }
    const drift = getMotionPolicy(false).ambientDrift;
    if (!drift.enabled || drift.durationMs <= 0 || drift.distancePx <= 0) {
      return;
    }
    let controls: PaintedMotionControls | null | undefined;
    try {
      controls = animateFn(
        driftTarget,
        { transform: buildPaintedDriftKeyframes(drift.distancePx) },
        {
          duration: drift.durationMs / 1000,
          ease: drift.easing,
          fill: 'both',
          repeat: Number.POSITIVE_INFINITY,
          repeatType: 'reverse',
        },
      );
    } catch {
      controls = null;
    }
    if (controls == null) {
      return;
    }
    driftControls = controls;
    ignoreRejection(controls);
  }

  function animatePointer(transform: string): void {
    if (disposed || calm || suspended || !pointerEnabled) {
      return;
    }
    if (pointerTarget === null) {
      refreshTargets();
    }
    if (pointerTarget === null) {
      return;
    }
    stopControls(pointerControls);
    pointerControls = null;
    const settle = getMotionPolicy(false).settle;
    if (settle.durationMs <= 0) {
      clearTransform(pointerTarget);
      lastPointerTransform = null;
      return;
    }
    const previous = lastPointerTransform ?? PAINTED_REST_TRANSFORM;
    let controls: PaintedMotionControls | null | undefined;
    try {
      controls = animateFn(
        pointerTarget,
        { transform: [previous, transform] as const },
        { duration: settle.durationMs / 1000, ease: settle.easing, fill: 'both' },
      );
    } catch {
      controls = null;
    }
    if (controls == null) {
      return;
    }
    pointerControls = controls;
    lastPointerTransform = transform;
    ignoreRejection(controls);
  }

  function resetPointer(immediate: boolean): void {
    cancelScheduledFrame();
    pendingPointer = null;
    if (pointerTarget === null) {
      refreshTargets();
    }
    const target = pointerTarget;
    const canAnimate =
      !immediate &&
      !calm &&
      pointerEnabled &&
      !disposed &&
      !suspended &&
      target !== null &&
      getMotionPolicy(false).settle.durationMs > 0 &&
      lastPointerTransform !== null;
    if (!canAnimate || target === null) {
      stopPointer(true);
      return;
    }
    const settle = getMotionPolicy(false).settle;
    const previous = lastPointerTransform ?? PAINTED_REST_TRANSFORM;
    stopControls(pointerControls);
    pointerControls = null;
    let controls: PaintedMotionControls | null | undefined;
    try {
      controls = animateFn(
        target,
        { transform: [previous, PAINTED_REST_TRANSFORM] as const },
        { duration: settle.durationMs / 1000, ease: settle.easing, fill: 'both' },
      );
    } catch {
      controls = null;
    }
    if (controls == null) {
      clearTransform(pointerTarget);
      lastPointerTransform = null;
      return;
    }
    pointerControls = controls;
    lastPointerTransform = PAINTED_REST_TRANSFORM;
    ignoreRejection(controls);
  }

  function flushPointer(): void {
    rafId = null;
    const pointer = pendingPointer;
    pendingPointer = null;
    if (disposed || pointer === null || calm || suspended || !pointerEnabled) {
      return;
    }
    const policy = getMotionPolicy(false);
    if (!policy.parallax.enabled) {
      stopPointer(true);
      return;
    }
    const translation = computePaintedParallaxTranslation(pointer, false);
    animatePointer(buildPaintedTransform(translation));
  }

  function schedulePointerFlush(): void {
    if (disposed || !pointerEnabled || calm || suspended) {
      return;
    }
    if (win !== null && typeof win.requestAnimationFrame === 'function') {
      if (rafId !== null) {
        return;
      }
      try {
        rafId = win.requestAnimationFrame(() => {
          rafId = null;
          flushPointer();
        });
      } catch {
        rafId = null;
        flushPointer();
      }
      return;
    }
    flushPointer();
  }

  function readPointerCapability(): boolean {
    if (pointerQuery !== null) {
      try {
        return pointerQuery.matches === true;
      } catch {
        return false;
      }
    }
    if (win === null || typeof win.matchMedia !== 'function') {
      return false;
    }
    try {
      return win.matchMedia(PAINTED_FINE_POINTER_MEDIA_QUERY)?.matches === true;
    } catch {
      return false;
    }
  }

  function bindPointerMedia(): void {
    pointerEnabled = false;
    if (win === null || typeof win.matchMedia !== 'function') {
      return;
    }
    try {
      pointerQuery = win.matchMedia(PAINTED_FINE_POINTER_MEDIA_QUERY);
    } catch {
      pointerQuery = null;
      return;
    }
    pointerEnabled = pointerQuery?.matches === true;
    if (pointerQuery === null) {
      return;
    }
    const query = pointerQuery;
    const handleChange = (): void => {
      if (disposed) {
        return;
      }
      pointerEnabled = readPointerCapability();
      if (!pointerEnabled) {
        resetPointer(true);
      }
    };
    try {
      if (typeof query.addEventListener === 'function') {
        query.addEventListener('change', handleChange);
        removePointerQueryListener = () => {
          try {
            query.removeEventListener('change', handleChange);
          } catch {
            // Cleanup must never throw.
          }
        };
      } else if (typeof query.addListener === 'function') {
        query.addListener(handleChange);
        removePointerQueryListener = () => {
          try {
            query.removeListener(handleChange);
          } catch {
            // Cleanup must never throw.
          }
        };
      }
    } catch {
      removePointerQueryListener = null;
    }
  }

  function addWindowListener(type: string, listener: EventListener): void {
    if (
      win === null ||
      typeof win.addEventListener !== 'function' ||
      typeof win.removeEventListener !== 'function'
    ) {
      return;
    }
    try {
      win.addEventListener(type, listener);
      disposers.push(() => {
        try {
          win.removeEventListener(type, listener);
        } catch {
          // Cleanup must never throw.
        }
      });
    } catch {
      // Hostile event targets simply skip the listener.
    }
  }

  const handlePointerMove = (event: Event): void => {
    if (disposed || calm || suspended || !pointerEnabled) {
      return;
    }
    const pointerEvent = event as PointerEvent;
    if (pointerEvent.pointerType === 'touch') {
      return;
    }
    const width = win !== null && typeof win.innerWidth === 'number' ? win.innerWidth : 0;
    const height = win !== null && typeof win.innerHeight === 'number' ? win.innerHeight : 0;
    pendingPointer = normalizePaintedPointer(
      pointerEvent.clientX,
      pointerEvent.clientY,
      width,
      height,
    );
    schedulePointerFlush();
  };

  const handlePointerLeave = (): void => {
    if (!disposed) {
      resetPointer(false);
    }
  };

  const handleWindowBlur = (): void => {
    if (!disposed) {
      resetPointer(false);
    }
  };

  const handleViewportChange = (): void => {
    if (disposed) {
      return;
    }
    cancelScheduledFrame();
    pendingPointer = null;
    stopDrift(true);
    stopPointer(true);
    pointerEnabled = readPointerCapability();
    refreshTargets();
    startDrift();
  };

  const lifecycle = createMotionLifecycle(
    {
      onResume: () => {
        if (disposed) {
          return;
        }
        suspended = false;
        if (!calm) {
          startDrift();
        }
      },
      onSuspend: () => {
        if (disposed) {
          return;
        }
        suspended = true;
        cancelScheduledFrame();
        pendingPointer = null;
        stopDrift(true);
        stopPointer(true);
      },
    },
    doc,
  );
  suspended = lifecycle.isSuspended();
  disposers.push(() => {
    lifecycle.dispose();
  });

  bindPointerMedia();
  if (removePointerQueryListener !== null) {
    disposers.push(() => {
      const cleanup = removePointerQueryListener;
      removePointerQueryListener = null;
      cleanup?.();
    });
  }

  addWindowListener('pointermove', handlePointerMove);
  addWindowListener('pointerleave', handlePointerLeave);
  addWindowListener('blur', handleWindowBlur);
  addWindowListener('resize', handleViewportChange);
  addWindowListener('orientationchange', handleViewportChange);

  refreshTargets();
  startDrift();

  return {
    dispose(): void {
      if (disposed) {
        return;
      }
      disposed = true;
      cancelScheduledFrame();
      pendingPointer = null;
      stopDrift(true);
      stopPointer(true);
      if (removePointerQueryListener !== null) {
        const cleanup = removePointerQueryListener;
        removePointerQueryListener = null;
        cleanup();
      }
      for (const cleanup of disposers.splice(0).toReversed()) {
        try {
          cleanup();
        } catch {
          // Every cleanup is best-effort.
        }
      }
      pointerQuery = null;
    },
    getState(): PaintedStageMotionState {
      return {
        calm,
        drifting: driftControls !== null && !calm && !suspended,
        pointerActive: pointerControls !== null && !calm && !suspended,
        pointerEnabled,
        suspended,
      };
    },
    setCalm(next: boolean): void {
      if (disposed || calm === (next === true)) {
        return;
      }
      calm = next === true;
      if (calm) {
        cancelScheduledFrame();
        pendingPointer = null;
        stopDrift(true);
        stopPointer(true);
      } else {
        startDrift();
      }
    },
  };
}
