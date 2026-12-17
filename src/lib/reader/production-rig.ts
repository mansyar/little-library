import { animate } from 'motion/mini';
import {
  buildRigGestureKeyframes,
  getRigMotionPreset,
  type RigGestureKind,
  type RigKeyframe,
  type RigMotionPhase,
} from '../motion/index.ts';
import type {
  HotspotMotionAdapter,
  HotspotMotionStartEvent,
  HotspotMotionStopEvent,
} from './hotspot-controller.ts';

/**
 * Reader-side Page 3 rig choreography over the existing Motion runtime. Every
 * animated part is a kit pivot group already composed into the production
 * scene; this module only schedules gentle transform gestures, one at a time.
 */
export interface ProductionRigGesture {
  readonly group: string;
  readonly kind: RigGestureKind;
}

export interface ProductionRigPlacement {
  readonly placementId: string;
  readonly gestures: readonly ProductionRigGesture[];
}

export const PRODUCTION_RIG_PLACEMENTS: readonly ProductionRigPlacement[] = [
  {
    placementId: 'tortoise',
    gestures: [
      { group: 'head', kind: 'sway' },
      { group: 'leg-front', kind: 'bob' },
      { group: 'leg-back', kind: 'bob' },
      { group: 'tail', kind: 'flutter' },
    ],
  },
  {
    placementId: 'hare',
    gestures: [
      { group: 'head', kind: 'sway' },
      { group: 'ear-left', kind: 'flutter' },
      { group: 'ear-right', kind: 'flutter' },
      { group: 'arm-left', kind: 'sway' },
      { group: 'arm-right', kind: 'sway' },
      { group: 'leg-back', kind: 'bob' },
      { group: 'leg-front', kind: 'bob' },
    ],
  },
  {
    placementId: 'daisy-patch',
    gestures: [
      { group: 'bloom-center', kind: 'bob' },
      { group: 'stem-left', kind: 'sway' },
      { group: 'stem-center', kind: 'bob' },
      { group: 'stem-right', kind: 'sway' },
      { group: 'bloom-left', kind: 'sway' },
      { group: 'bloom-right', kind: 'sway' },
    ],
  },
  {
    placementId: 'hum-notes',
    gestures: [
      { group: 'note-low', kind: 'sway' },
      { group: 'note-mid', kind: 'bob' },
      { group: 'note-high', kind: 'flutter' },
    ],
  },
  {
    placementId: 'butterfly-near-patch',
    gestures: [
      { group: 'body', kind: 'bob' },
      { group: 'wing-left', kind: 'flutter' },
      { group: 'wing-right', kind: 'flutter' },
    ],
  },
  {
    placementId: 'drifting-petals-high',
    gestures: [
      { group: 'petal-one', kind: 'flutter' },
      { group: 'petal-three', kind: 'flutter' },
      { group: 'petal-four', kind: 'flutter' },
    ],
  },
];

export const PRODUCTION_DAISY_RESPONSE_GESTURE: ProductionRigGesture = {
  group: 'bloom-center',
  kind: 'bob',
};

export const DAISY_RESPONSE_VISUAL_KEY = 'daisy-sway-petals';

export interface RigAnimationOptions {
  readonly duration: number;
  readonly ease: string;
  readonly fill: 'both';
}

export interface RigAnimationControls {
  stop?(): void;
  cancel?(): void;
  finished?: Promise<unknown> | null;
}

export type RigAnimateFn = (
  target: Element,
  keyframes: readonly RigKeyframe[],
  options: RigAnimationOptions,
) => RigAnimationControls | null | void;

export interface RigTimers {
  setTimeout(callback: () => void, delayMs: number): ReturnType<typeof setTimeout>;
  clearTimeout(handle: ReturnType<typeof setTimeout>): void;
}

export interface ProductionRigResponseGesture {
  readonly placementId: string;
  readonly group: string;
  readonly kind: RigGestureKind;
}

export interface ProductionRigMotionOptions {
  readonly root: () => ParentNode | null | undefined;
  readonly calm?: boolean;
  readonly animate?: RigAnimateFn;
  readonly timers?: RigTimers;
  /**
   * Ambient placements to cycle. Defaults to the Page 3 choreography table so
   * existing callers keep their exact behaviour; production views pass the
   * scene-derived placements instead.
   */
  readonly placements?: readonly ProductionRigPlacement[];
  /**
   * Hotspot response gestures keyed by page id. Defaults to the Page 3 daisy
   * response; production story views pass the scene hotspot gesture.
   */
  readonly responses?: Readonly<Record<string, ProductionRigResponseGesture>>;
}

/** Minimal scene shape needed to derive rig choreography without art imports. */
export interface ProductionRigSceneLike {
  readonly rigGroups: readonly {
    readonly animated?: boolean;
    readonly group: string;
    readonly placementId: string;
  }[];
  readonly hotspot?: { readonly placementId: string } | null;
}

function rigKindForGroup(group: string): RigGestureKind {
  if (group === 'bloom-center') {
    return 'bob';
  }
  if (group.startsWith('ear-') || group.includes('wing') || group.startsWith('petal-')) {
    return 'flutter';
  }
  if (
    group.startsWith('leg-') ||
    group.startsWith('foot-') ||
    group.startsWith('note-') ||
    group === 'stem'
  ) {
    return 'bob';
  }
  return 'sway';
}

/**
 * Derives the ambient choreography for one production scene from its animated
 * rig groups, preserving registry placement order. Only groups whose placement
 * is marked animated participate; at most one gesture runs at a time.
 */
export function deriveProductionRigPlacements(
  scene: ProductionRigSceneLike,
): readonly ProductionRigPlacement[] {
  const order: string[] = [];
  const gesturesByPlacement = new Map<string, ProductionRigGesture[]>();
  for (const rigGroup of scene.rigGroups) {
    if (rigGroup.animated !== true) {
      continue;
    }
    let gestures = gesturesByPlacement.get(rigGroup.placementId);
    if (gestures === undefined) {
      gestures = [];
      gesturesByPlacement.set(rigGroup.placementId, gestures);
      order.push(rigGroup.placementId);
    }
    gestures.push({ group: rigGroup.group, kind: rigKindForGroup(rigGroup.group) });
  }
  return order.map((placementId) => {
    const gestures = gesturesByPlacement.get(placementId) ?? [];
    return { gestures, placementId };
  });
}

/**
 * Derives the hotspot response gesture for a production scene: the hotspot
 * placement's preferred rig group (animated groups first, `bloom-center`
 * preferred for the daisy patch), or null when the scene has no hotspot.
 */
export function deriveProductionRigResponse(
  scene: ProductionRigSceneLike,
): ProductionRigResponseGesture | null {
  const hotspot = scene.hotspot;
  if (hotspot === null || hotspot === undefined) {
    return null;
  }
  const own = scene.rigGroups.filter((rigGroup) => rigGroup.placementId === hotspot.placementId);
  if (own.length === 0) {
    return null;
  }
  const preferred =
    own.find((rigGroup) => rigGroup.group === 'bloom-center') ??
    own.find((rigGroup) => rigGroup.animated === true) ??
    own[0];
  if (preferred === undefined) {
    return null;
  }
  return {
    group: preferred.group,
    kind: rigKindForGroup(preferred.group),
    placementId: hotspot.placementId,
  };
}

export interface ProductionRigState {
  readonly calm: boolean;
  readonly suspended: boolean;
  readonly running: boolean;
  readonly activePlacementId: string | null;
  readonly activeGroup: string | null;
  readonly activeResponse: boolean;
}

export interface ProductionRigMotion {
  readonly motion: HotspotMotionAdapter;
  start(): void;
  stop(): void;
  setCalm(calm: boolean): void;
  suspend(): void;
  resume(): void;
  triggerResponse(pageId: string): void;
  clearResponse(): void;
  dispose(): void;
  getState(): ProductionRigState;
}

const defaultTimers: RigTimers = {
  clearTimeout(handle) {
    globalThis.clearTimeout(handle);
  },
  setTimeout(callback, delayMs) {
    return globalThis.setTimeout(callback, delayMs);
  },
};

function defaultAnimate(
  target: Element,
  keyframes: readonly RigKeyframe[],
  options: RigAnimationOptions,
): RigAnimationControls | null {
  try {
    const motionKeyframes = {
      transform: keyframes.map((keyframe) => keyframe.transform),
    };
    const controls = animate(
      target,
      motionKeyframes as unknown as Parameters<typeof animate>[1],
      options as unknown as Parameters<typeof animate>[2],
    );
    return controls as unknown as RigAnimationControls;
  } catch {
    return null;
  }
}

function stopControls(controls: RigAnimationControls | null): void {
  if (controls === null) {
    return;
  }
  try {
    if (typeof controls.stop === 'function') {
      controls.stop();
    } else if (typeof controls.cancel === 'function') {
      controls.cancel();
    }
  } catch {
    // Stopping a already-finished motion animation is safe to ignore.
  }
  try {
    const finished = controls.finished;
    if (finished !== null && finished !== undefined && typeof finished.then === 'function') {
      finished.then(undefined, () => {});
    }
  } catch {
    // Rejections from interrupted animations are intentionally ignored.
  }
}

function clearTransform(target: Element | null): void {
  if (target === null) {
    return;
  }
  const style = (target as Element & { style?: CSSStyleDeclaration }).style;
  if (style === undefined) {
    return;
  }
  try {
    if (typeof style.removeProperty === 'function') {
      style.removeProperty('transform');
    } else {
      style.transform = '';
    }
  } catch {
    // Inline style cleanup must never break teardown.
  }
}

const RIG_ACTIVE_ATTRIBUTE = 'data-rig-active';

function setRigActive(target: Element | null): void {
  if (target === null) {
    return;
  }
  try {
    target.setAttribute(RIG_ACTIVE_ATTRIBUTE, 'true');
  } catch {
    // Active-state markers are a progressive enhancement only.
  }
}

function clearRigActive(target: Element | null): void {
  if (target === null) {
    return;
  }
  try {
    target.removeAttribute(RIG_ACTIVE_ATTRIBUTE);
  } catch {
    // Active-state cleanup must never break teardown.
  }
}

function findRigGroup(root: ParentNode | null, placementId: string, group: string): Element | null {
  if (root === null || typeof root.querySelector !== 'function') {
    return null;
  }
  try {
    return root.querySelector(`[data-rig-group="${placementId}:${group}"]`);
  } catch {
    return null;
  }
}

function groupSelector(placementId: string, group: string): string {
  return `[data-rig-group="${placementId}:${group}"]`;
}

/**
 * Selectors for every choreographed pivot group, exposed for discipline tests
 * and diagnostics without re-querying the scene runtime.
 */
export function listProductionRigSelectors(
  placements: readonly ProductionRigPlacement[] = PRODUCTION_RIG_PLACEMENTS,
): readonly string[] {
  const selectors: string[] = [];
  for (const placement of placements) {
    for (const gesture of placement.gestures) {
      selectors.push(groupSelector(placement.placementId, gesture.group));
    }
  }
  return selectors;
}

export function createProductionRigMotion(
  options: ProductionRigMotionOptions,
): ProductionRigMotion {
  const timers = options.timers ?? defaultTimers;
  const animateFn = options.animate ?? defaultAnimate;

  let calm = options.calm === true;
  let suspended = false;
  let disposed = false;
  let started = false;
  let running = false;
  let sequenceIndex = 0;
  let ambientTimer: ReturnType<typeof setTimeout> | null = null;
  let responseTimer: ReturnType<typeof setTimeout> | null = null;
  let activePlacementId: string | null = null;
  let activeGroup: string | null = null;
  let activeElement: Element | null = null;
  let activeControls: RigAnimationControls | null = null;
  let responseElement: Element | null = null;
  let responseControls: RigAnimationControls | null = null;

  const placements = options.placements ?? PRODUCTION_RIG_PLACEMENTS;
  const flatGestures: { placementId: string; gesture: ProductionRigGesture }[] = [];
  for (const placement of placements) {
    for (const gesture of placement.gestures) {
      flatGestures.push({ gesture, placementId: placement.placementId });
    }
  }

  function clearAmbientTimer(): void {
    if (ambientTimer !== null) {
      timers.clearTimeout(ambientTimer);
      ambientTimer = null;
    }
  }

  function clearResponseTimer(): void {
    if (responseTimer !== null) {
      timers.clearTimeout(responseTimer);
      responseTimer = null;
    }
  }

  function stopAmbientGesture(): void {
    clearAmbientTimer();
    stopControls(activeControls);
    clearTransform(activeElement);
    clearRigActive(activeElement);
    activeControls = null;
    activeElement = null;
    activePlacementId = null;
    activeGroup = null;
  }

  function stopAmbient(): void {
    stopAmbientGesture();
    running = false;
  }

  function canAnimate(): boolean {
    return !disposed && !calm && !suspended && (options.root() ?? null) !== null;
  }

  function runGestureOn(
    element: Element,
    gesture: ProductionRigGesture,
    phase: RigMotionPhase,
  ): { controls: RigAnimationControls | null; durationMs: number } | null {
    const preset = getRigMotionPreset(calm);
    if (!preset.enabled || preset.gestureDurationMs <= 0) {
      return null;
    }
    const keyframes = buildRigGestureKeyframes(gesture.kind, preset, phase);
    const durationMs = phase === 'response' ? preset.responseDurationMs : preset.gestureDurationMs;
    if (durationMs <= 0) {
      return null;
    }
    const animationOptions: RigAnimationOptions = {
      duration: durationMs / 1000,
      ease: phase === 'response' ? preset.responseEase : preset.ease,
      fill: 'both',
    };
    clearTransform(element);
    let controls: RigAnimationControls | null = null;
    try {
      controls = animateFn(element, keyframes, animationOptions) ?? null;
    } catch {
      controls = null;
    }
    stopControlsSilently(controls);
    return { controls, durationMs };
  }

  function stopControlsSilently(controls: RigAnimationControls | null): void {
    if (controls === null) {
      return;
    }
    const finished = controls.finished;
    if (finished !== null && finished !== undefined && typeof finished.then === 'function') {
      try {
        finished.then(undefined, () => {});
      } catch {
        // Rejections from interrupted animations are intentionally ignored.
      }
    }
  }

  function scheduleNextAmbient(delayMs: number): void {
    clearAmbientTimer();
    if (!running || !canAnimate() || flatGestures.length === 0) {
      return;
    }
    ambientTimer = timers.setTimeout(
      () => {
        ambientTimer = null;
        runNextAmbientGesture();
      },
      Math.max(0, delayMs),
    );
  }

  function runNextAmbientGesture(): void {
    if (!running || !canAnimate()) {
      stopAmbient();
      return;
    }
    const root = options.root() ?? null;
    if (root === null) {
      stopAmbient();
      return;
    }
    stopAmbientGesture();

    let attempted = 0;
    while (attempted < flatGestures.length) {
      const entry = flatGestures[sequenceIndex % flatGestures.length];
      sequenceIndex = (sequenceIndex + 1) % flatGestures.length;
      attempted += 1;
      if (entry === undefined) {
        continue;
      }
      const element = findRigGroup(root, entry.placementId, entry.gesture.group);
      if (element === null) {
        continue;
      }
      const startedGesture = runGestureOn(element, entry.gesture, 'ambient');
      if (startedGesture === null) {
        continue;
      }
      const preset = getRigMotionPreset(calm);
      activeElement = element;
      activeControls = startedGesture.controls;
      activePlacementId = entry.placementId;
      activeGroup = entry.gesture.group;
      setRigActive(element);
      scheduleNextAmbient(startedGesture.durationMs + preset.gestureGapMs);
      return;
    }

    // No rig group is currently mounted; try again after the calm gap.
    scheduleNextAmbient(getRigMotionPreset(calm).gestureGapMs);
  }

  function stopResponse(): void {
    const hadResponse = responseElement !== null || responseControls !== null;
    clearResponseTimer();
    stopControls(responseControls);
    clearTransform(responseElement);
    clearRigActive(responseElement);
    responseControls = null;
    responseElement = null;
    if (hadResponse && !running) {
      activePlacementId = null;
      activeGroup = null;
    }
  }

  function clearResponse(): void {
    stopResponse();
    if (started && !calm && !suspended && !disposed && !running) {
      running = true;
      scheduleNextAmbient(getRigMotionPreset(calm).gestureGapMs);
    }
  }

  function triggerResponse(pageId: string, scheduleAutoClear = true): void {
    if ((pageId !== 'page-3' && options.responses?.[pageId] === undefined) || !canAnimate()) {
      return;
    }
    const root = options.root() ?? null;
    if (root === null) {
      return;
    }
    const placement = placements.find((item) => item.placementId === 'daisy-patch');
    const configured = options.responses?.[pageId];
    const responsePlacementId = configured?.placementId ?? 'daisy-patch';
    const responseGesture: ProductionRigGesture = configured ?? PRODUCTION_DAISY_RESPONSE_GESTURE;
    const element = findRigGroup(root, responsePlacementId, responseGesture.group);
    if (placement === undefined && configured === undefined) {
      return;
    }
    if (element === null) {
      return;
    }
    stopAmbient();
    stopResponse();
    const active = runGestureOn(element, responseGesture, 'response');
    if (active === null) {
      return;
    }
    responseElement = element;
    responseControls = active.controls;
    activePlacementId = responsePlacementId;
    activeGroup = responseGesture.group;
    setRigActive(element);
    if (scheduleAutoClear) {
      responseTimer = timers.setTimeout(() => {
        responseTimer = null;
        clearResponse();
      }, active.durationMs);
    }
  }

  const motion: HotspotMotionAdapter = {
    start(event: HotspotMotionStartEvent) {
      const hasConfiguredResponse = options.responses?.[event.pageId] !== undefined;
      if (
        (hasConfiguredResponse || event.preset.visualKey === DAISY_RESPONSE_VISUAL_KEY) &&
        !event.calm
      ) {
        triggerResponse(event.pageId, false);
      }
    },
    stop(event: HotspotMotionStopEvent) {
      if (
        options.responses?.[event.pageId] !== undefined ||
        event.preset.visualKey === DAISY_RESPONSE_VISUAL_KEY
      ) {
        clearResponse();
      }
    },
  };

  function start(): void {
    if (disposed) {
      return;
    }
    started = true;
    if (!canAnimate() || running) {
      return;
    }
    running = true;
    scheduleNextAmbient(0);
  }

  function stop(): void {
    started = false;
    stopAmbient();
    stopResponse();
  }

  function setCalm(nextCalm: boolean): void {
    const changed = calm !== nextCalm;
    calm = nextCalm;
    if (calm) {
      stopAmbient();
      stopResponse();
    } else if (changed && started && !suspended && !disposed) {
      running = true;
      scheduleNextAmbient(0);
    }
  }

  function suspend(): void {
    suspended = true;
    stopAmbient();
    stopResponse();
  }

  function resume(): void {
    if (!suspended) {
      return;
    }
    suspended = false;
    if (started && !calm && !disposed) {
      running = true;
      scheduleNextAmbient(0);
    }
  }

  function dispose(): void {
    if (disposed) {
      return;
    }
    stop();
    disposed = true;
  }

  function getState(): ProductionRigState {
    return {
      activeGroup,
      activePlacementId,
      activeResponse: responseElement !== null,
      calm,
      running,
      suspended,
    };
  }

  return {
    clearResponse,
    dispose,
    getState,
    motion,
    resume,
    setCalm,
    start,
    stop,
    suspend,
    triggerResponse,
  };
}
