/**
 * Client runtime helpers for reader route transitions, layered stage parallax
 * and ambient drift. Everything that touches browser globals is created inside
 * a controller function or onMount; module evaluation is SSR-safe.
 */
import { animate } from 'motion/mini';
import {
  PARALLAX_LAYERS,
  clampUnit,
  computeLayerParallax,
  createMotionLifecycle,
  createPageTransitionPreset,
  getMotionPolicy,
  resolveCalmState,
} from '../../lib/motion/index.ts';
import type {
  CalmState,
  MotionEasing,
  PageTransitionPhase,
  ParallaxLayer,
  Point2D,
  SettlePreset,
} from '../../lib/motion/index.ts';

export interface MotionControls {
  readonly stop?: () => void;
  readonly cancel?: () => void;
  readonly finished?: PromiseLike<unknown>;
}

export interface MotionRuntimeOptions {
  readonly duration: number;
  readonly delay?: number;
  readonly ease: MotionEasing;
  readonly fill?: 'both' | 'forwards' | 'backwards' | 'none';
  readonly repeat?: number;
  readonly repeatType?: 'reverse' | 'loop' | 'mirror';
}

export type MotionKeyframes = Readonly<
  Record<string, string | readonly (string | number)[] | readonly string[]>
>;

export type AnimateFn = (
  target: Element,
  keyframes: MotionKeyframes,
  options: MotionRuntimeOptions,
) => MotionControls | null | undefined;

export const DEFAULT_CALM_STATE: CalmState = resolveCalmState(false, false);

export const FINE_POINTER_MEDIA_QUERY = '(hover: hover) and (pointer: fine)';
export const REST_TRANSFORM = 'translate3d(0px, 0px, 0px)';

const defaultAnimate: AnimateFn = (target, keyframes, options) =>
  animate(
    target,
    keyframes as unknown as Parameters<typeof animate>[1],
    options as unknown as Parameters<typeof animate>[2],
  ) as unknown as MotionControls;

function stopControls(controls: MotionControls | null | undefined): void {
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

function ignoreRejection(controls: MotionControls | null | undefined): void {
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
    // A exotic thenable must not break motion setup.
  }
}

function onFinished(controls: MotionControls | null | undefined, callback: () => void): void {
  const finished = controls?.finished;
  if (finished == null || typeof finished.then !== 'function') {
    return;
  }
  try {
    finished.then(callback, () => {});
  } catch {
    // Ignore non-standard thenables.
  }
}

function clearInlineStyle(target: Element | null | undefined, ...properties: string[]): void {
  if (target == null) {
    return;
  }
  const style = (target as { readonly style?: Record<string, unknown> }).style;
  if (style == null) {
    return;
  }
  for (const property of properties) {
    try {
      if (typeof style.removeProperty === 'function') {
        (style.removeProperty as (name: string) => void)(property);
      } else {
        style[property] = '';
      }
    } catch {
      // Style cleanup must never throw.
    }
  }
}

/** Builds transform/opacity keyframes for a page transition phase. */
export function buildPageKeyframes(phase: PageTransitionPhase): {
  readonly opacity: readonly [number, number];
  readonly transform?: readonly [string, string];
} | null {
  if (!Number.isFinite(phase.durationMs) || phase.durationMs <= 0) {
    return null;
  }
  if (phase.opacityFrom === phase.opacityTo && phase.offsetYPx === 0) {
    return null;
  }
  const opacity: readonly [number, number] = [phase.opacityFrom, phase.opacityTo];
  if (phase.offsetYPx === 0) {
    return { opacity };
  }
  return {
    opacity,
    transform: [`translate3d(0px, ${formatPx(phase.offsetYPx)}, 0px)`, REST_TRANSFORM],
  };
}

/** Builds motion/mini options from token-derived phase values (duration in seconds). */
export function buildPageAnimationOptions(phase: PageTransitionPhase): MotionRuntimeOptions {
  return {
    duration: phase.durationMs / 1000,
    ease: phase.easing,
    fill: 'both',
  };
}

/** Normalizes a viewport pointer position into clamped [-1, 1] coordinates. */
export function normalizePointer(
  clientX: number,
  clientY: number,
  width: number,
  height: number,
): Point2D {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return { x: 0, y: 0 };
  }
  return {
    x: clampUnit((clientX / width) * 2 - 1),
    y: clampUnit((clientY / height) * 2 - 1),
  };
}

function formatPx(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  const rounded = Math.round(safe * 1000) / 1000;
  return `${Object.is(rounded, -0) ? 0 : rounded}px`;
}

/** Formats a clamped parallax translation as a GPU-friendly transform. */
export function buildLayerTransform(point: Point2D): string {
  return `translate3d(${formatPx(point.x)}, ${formatPx(point.y)}, 0px)`;
}

/** Builds the gentle alternating ambient drift keyframes from a distance token. */
export function buildAmbientKeyframes(distancePx: number): readonly [string, string] {
  const distance = Number.isFinite(distancePx) ? Math.abs(distancePx) : 0;
  return [
    `translate3d(0px, ${formatPx(-distance)}, 0px)`,
    `translate3d(0px, ${formatPx(distance)}, 0px)`,
  ];
}

export function isParallaxLayer(value: string | null): value is ParallaxLayer {
  return value !== null && (PARALLAX_LAYERS as readonly string[]).includes(value);
}

function isExcludedMotionNode(node: Element): boolean {
  try {
    if (typeof node.closest === 'function') {
      return (
        node.closest(
          '.reader-overlay, a, button, input, select, textarea, [role="button"], [contenteditable="true"]',
        ) !== null
      );
    }
  } catch {
    // Fall through to including the decorative node.
  }
  return false;
}

interface ParallaxLayerNode {
  readonly element: Element;
  readonly layer: ParallaxLayer;
}

function collectParallaxLayers(root: Element): ParallaxLayerNode[] {
  if (typeof root.querySelectorAll !== 'function') {
    return [];
  }
  const nodes = Array.from(root.querySelectorAll('[data-parallax]'));
  const layers: ParallaxLayerNode[] = [];
  for (const node of nodes) {
    if (isExcludedMotionNode(node)) {
      continue;
    }
    const layer = node.getAttribute('data-parallax');
    if (!isParallaxLayer(layer)) {
      continue;
    }
    layers.push({ element: node, layer });
  }
  return layers;
}

function collectAmbientNodes(root: Element): Element[] {
  if (typeof root.querySelectorAll !== 'function') {
    return [];
  }
  return Array.from(root.querySelectorAll('[data-ambient-drift]')).filter(
    (node) => !isExcludedMotionNode(node),
  );
}

export interface PageTransitionRunner {
  playEnter(target: Element, options?: { readonly immediate?: boolean }): boolean;
  playExit(target: Element, options?: { readonly immediate?: boolean }): boolean;
  settle(): void;
  setCalm(calm: boolean): void;
  suspend(): void;
  resume(): void;
  dispose(): void;
  isSuspended(): boolean;
  getCalm(): boolean;
}

/** Creates a cancellable route transition runner backed by motion/mini. */
export function createMotionTransitionRunner(
  options: { readonly animate?: AnimateFn } = {},
): PageTransitionRunner {
  const animateFn = options.animate ?? defaultAnimate;
  let calm = false;
  let suspended = false;
  let disposed = false;
  let token = 0;
  let active: {
    readonly element: Element;
    readonly controls: MotionControls;
    readonly animationToken: number;
  } | null = null;

  function settle(): void {
    token += 1;
    const current = active;
    active = null;
    if (current === null) {
      return;
    }
    stopControls(current.controls);
    clearInlineStyle(current.element, 'transform', 'opacity');
  }

  function play(
    direction: 'enter' | 'exit',
    target: Element,
    playOptions: { readonly immediate?: boolean } = {},
  ): boolean {
    if (disposed || suspended) {
      return false;
    }
    settle();
    const preset = createPageTransitionPreset(calm, {
      immediate: playOptions.immediate === true,
    });
    const phase = direction === 'enter' ? preset.enter : preset.exit;
    const keyframes = buildPageKeyframes(phase);
    if (keyframes === null) {
      clearInlineStyle(target, 'transform', 'opacity');
      return false;
    }
    clearInlineStyle(target, 'transform', 'opacity');

    let controls: MotionControls | null | undefined;
    try {
      controls = animateFn(target, keyframes, buildPageAnimationOptions(phase));
    } catch {
      clearInlineStyle(target, 'transform', 'opacity');
      return false;
    }
    if (controls == null) {
      clearInlineStyle(target, 'transform', 'opacity');
      return false;
    }

    const animationToken = token + 1;
    token = animationToken;
    active = { element: target, controls, animationToken };
    ignoreRejection(controls);
    onFinished(controls, () => {
      if (disposed || active === null || active.animationToken !== animationToken) {
        return;
      }
      active = null;
      clearInlineStyle(target, 'transform', 'opacity');
    });
    return true;
  }

  return {
    playEnter(target, playOptions) {
      return play('enter', target, playOptions);
    },
    playExit(target, playOptions) {
      return play('exit', target, playOptions);
    },
    settle,
    setCalm(next) {
      const nextCalm = next === true;
      if (nextCalm === calm) {
        return;
      }
      calm = nextCalm;
      if (calm) {
        settle();
      }
    },
    suspend() {
      if (suspended) {
        return;
      }
      suspended = true;
      settle();
    },
    resume() {
      suspended = false;
    },
    dispose() {
      if (disposed) {
        return;
      }
      disposed = true;
      settle();
    },
    isSuspended() {
      return suspended;
    },
    getCalm() {
      return calm;
    },
  };
}

export interface StageParallaxState {
  readonly calm: boolean;
  readonly suspended: boolean;
  readonly pointerEnabled: boolean;
  readonly layerCount: number;
  readonly ambientNodeCount: number;
}

export interface StageParallaxOptions {
  readonly calm?: boolean;
  readonly animate?: AnimateFn;
  readonly window?: Window | null;
  readonly document?: Document | null;
}

export interface StageParallaxController {
  setCalm(calm: boolean): void;
  dispose(): void;
  getState(): StageParallaxState;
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
 * Creates a pointer-parallax and ambient-drift controller for one stage root.
 * Handles coarse/no-hover pointers, visibility suspension, calm mode, resize,
 * orientation and full cleanup of listeners, rAF handles and animations.
 */
export function createStageParallax(
  root: Element,
  options: StageParallaxOptions = {},
): StageParallaxController {
  const win = resolveWindow(options.window);
  const doc = resolveDocument(options.document);
  const animateFn = options.animate ?? defaultAnimate;
  const layerNodes = collectParallaxLayers(root);
  const ambientNodes = collectAmbientNodes(root);
  const pointerAnimations = new Map<Element, MotionControls>();
  const lastTransforms = new Map<Element, string>();
  const ambientAnimations = new Map<Element, MotionControls>();
  const disposers: Array<() => void> = [];

  let calm = options.calm === true;
  let disposed = false;
  let suspended = false;
  let pointerEnabled = false;
  let pendingPointer: Point2D | null = null;
  let rafId: number | null = null;
  let pointerQuery: MediaQueryList | null = null;
  let removePointerQueryListener: (() => void) | null = null;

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

  function stopMapAnimations(map: Map<Element, MotionControls>, clearTransform: boolean): void {
    for (const [element, controls] of map.entries()) {
      stopControls(controls);
      if (clearTransform) {
        clearInlineStyle(element, 'transform');
      }
    }
    map.clear();
    if (clearTransform) {
      lastTransforms.clear();
    }
  }

  function stopPointerAnimationsImmediate(): void {
    stopMapAnimations(pointerAnimations, true);
    // Layers may have been left with inline transforms without an active map entry.
    for (const layerNode of layerNodes) {
      clearInlineStyle(layerNode.element, 'transform');
    }
    lastTransforms.clear();
  }

  function stopAmbientImmediate(): void {
    stopMapAnimations(ambientAnimations, false);
    for (const node of ambientNodes) {
      clearInlineStyle(node, 'transform');
    }
  }

  function startAmbient(): void {
    if (disposed || calm || suspended) {
      return;
    }
    const policy = getMotionPolicy(calm);
    const drift = policy.ambientDrift;
    if (!drift.enabled || drift.durationMs <= 0 || drift.distancePx <= 0) {
      return;
    }
    const keyframes = buildAmbientKeyframes(drift.distancePx);
    for (const node of ambientNodes) {
      if (ambientAnimations.has(node)) {
        continue;
      }
      let controls: MotionControls | null | undefined;
      try {
        controls = animateFn(
          node,
          { transform: keyframes },
          {
            duration: drift.durationMs / 1000,
            ease: drift.easing,
            repeat: Number.POSITIVE_INFINITY,
            repeatType: 'reverse',
            fill: 'both',
          },
        );
      } catch {
        controls = null;
      }
      if (controls != null) {
        ambientAnimations.set(node, controls);
        ignoreRejection(controls);
      }
    }
  }

  function animatePointerLayer(
    layerNode: ParallaxLayerNode,
    transform: string,
    settle: SettlePreset,
  ): void {
    const element = layerNode.element;
    const existing = pointerAnimations.get(element);
    if (existing != null) {
      stopControls(existing);
      pointerAnimations.delete(element);
    }
    if (settle.durationMs <= 0) {
      clearInlineStyle(element, 'transform');
      lastTransforms.delete(element);
      return;
    }
    const previous = lastTransforms.get(element) ?? REST_TRANSFORM;
    let controls: MotionControls | null | undefined;
    try {
      controls = animateFn(
        element,
        { transform: [previous, transform] as const },
        { duration: settle.durationMs / 1000, ease: settle.easing, fill: 'both' },
      );
    } catch {
      controls = null;
    }
    if (controls == null) {
      return;
    }
    pointerAnimations.set(element, controls);
    lastTransforms.set(element, transform);
    ignoreRejection(controls);
  }

  function flushPointer(): void {
    rafId = null;
    const pointer = pendingPointer;
    pendingPointer = null;
    if (disposed || pointer === null || calm || suspended || !pointerEnabled) {
      return;
    }
    const policy = getMotionPolicy(calm);
    if (!policy.parallax.enabled) {
      stopPointerAnimationsImmediate();
      return;
    }
    for (const layerNode of layerNodes) {
      const translation = computeLayerParallax(layerNode.layer, pointer, policy.parallax);
      animatePointerLayer(layerNode, buildLayerTransform(translation), policy.settle);
    }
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

  function resetPointer(immediate: boolean): void {
    cancelScheduledFrame();
    pendingPointer = null;
    const policy = getMotionPolicy(calm);
    const settle = policy.settle;
    const canAnimate = !immediate && !calm && policy.parallax.enabled && settle.durationMs > 0;
    for (const layerNode of layerNodes) {
      const element = layerNode.element;
      const existing = pointerAnimations.get(element);
      if (existing != null) {
        stopControls(existing);
        pointerAnimations.delete(element);
      }
      if (!canAnimate) {
        clearInlineStyle(element, 'transform');
        lastTransforms.delete(element);
        continue;
      }
      const previous = lastTransforms.get(element);
      if (previous === undefined) {
        clearInlineStyle(element, 'transform');
        continue;
      }
      let controls: MotionControls | null | undefined;
      try {
        controls = animateFn(
          element,
          { transform: [previous, REST_TRANSFORM] as const },
          { duration: settle.durationMs / 1000, ease: settle.easing, fill: 'both' },
        );
      } catch {
        controls = null;
      }
      if (controls == null) {
        clearInlineStyle(element, 'transform');
        lastTransforms.delete(element);
        continue;
      }
      pointerAnimations.set(element, controls);
      lastTransforms.set(element, REST_TRANSFORM);
      ignoreRejection(controls);
      onFinished(controls, () => {
        if (pointerAnimations.get(element) === controls) {
          pointerAnimations.delete(element);
          lastTransforms.delete(element);
          clearInlineStyle(element, 'transform');
        }
      });
    }
  }

  function readPointerCapabilityFromQuery(): boolean {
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
      const query = win.matchMedia(FINE_POINTER_MEDIA_QUERY);
      return query?.matches === true;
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
      pointerQuery = win.matchMedia(FINE_POINTER_MEDIA_QUERY);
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
      pointerEnabled = readPointerCapabilityFromQuery();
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
      // Missing or hostile event targets simply skip the listener.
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
    pendingPointer = normalizePointer(pointerEvent.clientX, pointerEvent.clientY, width, height);
    schedulePointerFlush();
  };

  const handlePointerLeave = (): void => {
    if (disposed) {
      return;
    }
    resetPointer(false);
  };

  const handleWindowBlur = (): void => {
    if (disposed) {
      return;
    }
    resetPointer(false);
  };

  const handleViewportChange = (): void => {
    if (disposed) {
      return;
    }
    cancelScheduledFrame();
    pendingPointer = null;
    stopPointerAnimationsImmediate();
    stopAmbientImmediate();
    pointerEnabled = readPointerCapabilityFromQuery();
    startAmbient();
  };

  const lifecycle = createMotionLifecycle(
    {
      onSuspend: () => {
        if (disposed) {
          return;
        }
        suspended = true;
        cancelScheduledFrame();
        pendingPointer = null;
        stopPointerAnimationsImmediate();
        stopAmbientImmediate();
      },
      onResume: () => {
        if (disposed) {
          return;
        }
        suspended = false;
        if (!calm) {
          startAmbient();
        }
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

  startAmbient();

  return {
    setCalm(next: boolean): void {
      if (disposed || calm === (next === true)) {
        return;
      }
      calm = next === true;
      if (calm) {
        cancelScheduledFrame();
        pendingPointer = null;
        stopPointerAnimationsImmediate();
        stopAmbientImmediate();
      } else {
        startAmbient();
      }
    },
    dispose(): void {
      if (disposed) {
        return;
      }
      disposed = true;
      cancelScheduledFrame();
      pendingPointer = null;
      stopPointerAnimationsImmediate();
      stopAmbientImmediate();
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
    getState(): StageParallaxState {
      return {
        calm,
        suspended,
        pointerEnabled,
        layerCount: layerNodes.length,
        ambientNodeCount: ambientNodes.length,
      };
    },
  };
}
