import { svelte } from '@sveltejs/vite-plugin-svelte';
import type { Component } from 'svelte';
import { createServer, type ViteDevServer } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  DEFAULT_CALM_STATE,
  FINE_POINTER_MEDIA_QUERY,
  REST_TRANSFORM,
  buildAmbientKeyframes,
  buildLayerTransform,
  buildPageAnimationOptions,
  buildPageKeyframes,
  createMotionTransitionRunner,
  createStageParallax,
  isParallaxLayer,
  normalizePointer,
} from '../../src/components/reader/motion-runtime.ts';
import { stageParallax } from '../../src/components/reader/stage-parallax.ts';
import type {
  AnimateFn,
  MotionControls,
  MotionKeyframes,
  MotionRuntimeOptions,
} from '../../src/components/reader/motion-runtime.ts';
import {
  PARALLAX_LAYERS,
  createPageTransitionPreset,
  resolveCalmState,
} from '../../src/lib/motion/index.ts';
import type { CalmState } from '../../src/lib/motion/index.ts';
import { LIBRARY_STORIES, getEndPage, getStoryPage } from '../../src/lib/reader/index.ts';
import { UI_STRINGS } from '../../src/lib/ui-strings.ts';

interface FakeStyle {
  [key: string]: unknown;
  removeProperty(name: string): void;
}

interface FakeElement {
  readonly style: FakeStyle;
  readonly removedStyleProps: string[];
  readonly attributes: Map<string, string>;
  getAttribute(name: string): string | null;
  closest(selector: string): unknown;
  querySelectorAll(selector: string): FakeElement[];
}

function createFakeElement(
  attributes: Record<string, string> = {},
  options: {
    readonly closestSelectors?: readonly string[];
    readonly children?: readonly FakeElement[];
  } = {},
): FakeElement {
  const removedStyleProps: string[] = [];
  const style: FakeStyle = {
    removeProperty(name: string) {
      removedStyleProps.push(name);
      delete style[name];
    },
  };
  const attributeMap = new Map(Object.entries(attributes));
  const element: FakeElement = {
    style,
    removedStyleProps,
    attributes: attributeMap,
    getAttribute(name: string) {
      return attributeMap.get(name) ?? null;
    },
    closest(selector: string) {
      const matched = (options.closestSelectors ?? []).some((candidate) =>
        selector.includes(candidate),
      );
      return matched ? {} : null;
    },
    querySelectorAll(selector: string) {
      return (options.children ?? []).filter((child) => {
        if (selector === '[data-parallax]') return child.getAttribute('data-parallax') !== null;
        if (selector === '[data-ambient-drift]') {
          return child.getAttribute('data-ambient-drift') !== null;
        }
        return false;
      });
    },
  };
  return element;
}

function asElement(element: FakeElement): Element {
  return element as unknown as Element;
}

interface FakeRoot {
  readonly root: Element;
  readonly layers: readonly FakeElement[];
  readonly ambient: readonly FakeElement[];
}

function createFakeStageRoot(): FakeRoot {
  const sky = createFakeElement({ 'data-parallax': 'sky', 'data-layer': 'sky' });
  const foreground = createFakeElement({
    'data-parallax': 'foreground',
    'data-layer': 'foreground',
  });
  const excludedOverlay = createFakeElement(
    { 'data-parallax': 'cast' },
    { closestSelectors: ['.reader-overlay'] },
  );
  const excludedControl = createFakeElement(
    { 'data-parallax': 'interactive' },
    { closestSelectors: ['button'] },
  );
  const unknownLayer = createFakeElement({ 'data-parallax': 'unknown-layer' });
  const ambient = createFakeElement({ 'data-ambient-drift': '' });
  const excludedAmbient = createFakeElement(
    { 'data-ambient-drift': '' },
    { closestSelectors: ['.reader-overlay'] },
  );
  const allParallax = [sky, foreground, excludedOverlay, excludedControl, unknownLayer];
  const root = {
    querySelectorAll(selector: string) {
      if (selector === '[data-parallax]') return allParallax;
      if (selector === '[data-ambient-drift]') return [ambient, excludedAmbient];
      return [];
    },
  } as unknown as Element;
  return { root, layers: [sky, foreground], ambient: [ambient] };
}

interface FakeControlsState {
  readonly controls: MotionControls;
  readonly stopped: () => number;
  readonly finished: () => Promise<void>;
}

function createFakeControls(options: { readonly withFinished?: boolean } = {}): FakeControlsState {
  let stopped = 0;
  let resolveFinished: (() => void) | null = null;
  const finished = new Promise<void>((resolve) => {
    resolveFinished = resolve;
  });
  const controls: MotionControls = {
    stop() {
      stopped += 1;
    },
    ...(options.withFinished === false ? {} : { finished }),
  };
  return {
    controls,
    stopped: () => stopped,
    finished: async () => {
      resolveFinished?.();
      await Promise.resolve();
      await Promise.resolve();
    },
  };
}

interface FakeAnimateSetup {
  readonly animate: AnimateFn;
  readonly calls: Array<{
    readonly target: Element;
    readonly keyframes: MotionKeyframes;
    readonly options: MotionRuntimeOptions;
  }>;
  readonly controlStates: FakeControlsState[];
}

function createFakeAnimate(
  options: {
    readonly throwOnCall?: boolean;
    readonly returnNull?: boolean;
    readonly withFinished?: boolean;
  } = {},
): FakeAnimateSetup {
  const calls: FakeAnimateSetup['calls'] = [];
  const controlStates: FakeControlsState[] = [];
  const animate: AnimateFn = (target, keyframes, runtimeOptions) => {
    if (options.throwOnCall === true) {
      throw new Error('animate failed');
    }
    calls.push({ target, keyframes, options: runtimeOptions });
    if (options.returnNull === true) {
      return null;
    }
    const state = createFakeControls({
      withFinished: options.withFinished !== false,
    });
    controlStates.push(state);
    return state.controls;
  };
  return { animate, calls, controlStates };
}

interface FakeMediaQuery {
  matches: boolean;
  readonly listeners: Set<() => void>;
  addEventListener(type: string, listener: () => void): void;
  removeEventListener(type: string, listener: () => void): void;
  setMatches(next: boolean): void;
}

function createFakeMediaQuery(initialMatches: boolean): FakeMediaQuery {
  const listeners = new Set<() => void>();
  const query: FakeMediaQuery = {
    matches: initialMatches,
    listeners,
    addEventListener(type, listener) {
      if (type === 'change') listeners.add(listener);
    },
    removeEventListener(type, listener) {
      if (type === 'change') listeners.delete(listener);
    },
    setMatches(next: boolean) {
      query.matches = next;
      for (const listener of new Set(listeners)) listener();
    },
  };
  return query;
}

interface FakeWindow {
  readonly win: Window;
  readonly listeners: Map<string, Set<EventListener>>;
  readonly removedListenerTypes: string[];
  readonly mediaQueries: string[];
  readonly query: FakeMediaQuery;
  readonly rafCallbacks: Map<number, FrameRequestCallback>;
  readonly canceledFrames: number[];
  dispatch(type: string, event?: unknown): void;
  flushRaf(): void;
}

function createFakeWindow(
  options: {
    readonly pointerMatches?: boolean;
    readonly withMatchMedia?: boolean;
    readonly withRaf?: boolean;
    readonly innerWidth?: number;
    readonly innerHeight?: number;
  } = {},
): FakeWindow {
  const listeners = new Map<string, Set<EventListener>>();
  const removedListenerTypes: string[] = [];
  const mediaQueries: string[] = [];
  const query = createFakeMediaQuery(options.pointerMatches ?? true);
  const rafCallbacks = new Map<number, FrameRequestCallback>();
  const canceledFrames: number[] = [];
  let nextFrameId = 1;

  const winObject: Record<string, unknown> = {
    innerWidth: options.innerWidth ?? 1000,
    innerHeight: options.innerHeight ?? 500,
    addEventListener(type: string, listener: EventListener) {
      let set = listeners.get(type);
      if (set === undefined) {
        set = new Set();
        listeners.set(type, set);
      }
      set.add(listener);
    },
    removeEventListener(type: string, listener: EventListener) {
      removedListenerTypes.push(type);
      listeners.get(type)?.delete(listener);
    },
  };
  if (options.withMatchMedia !== false) {
    winObject.matchMedia = (queryText: string) => {
      mediaQueries.push(queryText);
      return query;
    };
  }
  if (options.withRaf !== false) {
    winObject.requestAnimationFrame = (callback: FrameRequestCallback) => {
      const id = nextFrameId;
      nextFrameId += 1;
      rafCallbacks.set(id, callback);
      return id;
    };
    winObject.cancelAnimationFrame = (id: number) => {
      canceledFrames.push(id);
      rafCallbacks.delete(id);
    };
  }

  return {
    win: winObject as unknown as Window,
    listeners,
    removedListenerTypes,
    mediaQueries,
    query,
    rafCallbacks,
    canceledFrames,
    dispatch(type: string, event: unknown = {}) {
      for (const listener of new Set(listeners.get(type) ?? [])) {
        listener(event as Event);
      }
    },
    flushRaf() {
      const entries = [...rafCallbacks.entries()];
      rafCallbacks.clear();
      for (const [, callback] of entries) callback(0);
    },
  };
}

interface FakeDocument {
  readonly doc: Document;
  readonly visibilityListeners: () => number;
  setHidden(hidden: boolean): void;
}

function createFakeDocument(initiallyHidden = false): FakeDocument {
  const listeners = new Set<() => void>();
  const state = {
    hidden: initiallyHidden,
    visibilityState: initiallyHidden ? 'hidden' : 'visible',
  };
  const docObject = {
    get hidden() {
      return state.hidden;
    },
    get visibilityState() {
      return state.visibilityState;
    },
    addEventListener(type: string, listener: () => void) {
      if (type === 'visibilitychange') listeners.add(listener);
    },
    removeEventListener(type: string, listener: () => void) {
      if (type === 'visibilitychange') listeners.delete(listener);
    },
  };
  return {
    doc: docObject as unknown as Document,
    visibilityListeners: () => listeners.size,
    setHidden(hidden: boolean) {
      state.hidden = hidden;
      state.visibilityState = hidden ? 'hidden' : 'visible';
      for (const listener of new Set(listeners)) listener();
    },
  };
}

describe('stage parallax Svelte action', () => {
  it('creates, updates calm, and disposes a stage controller safely on an empty root', () => {
    const root = { querySelectorAll: () => [] } as unknown as Element;
    const action = stageParallax(root, { calm: true });

    expect(typeof action.update).toBe('function');
    expect(typeof action.destroy).toBe('function');

    action.update({ calm: false });
    action.destroy();
    action.destroy();
  });
});

describe('motion UI pure helpers', () => {
  it('stays SSR-safe without browser globals and exposes a default calm state', () => {
    expect(typeof window).toBe('undefined');
    expect(DEFAULT_CALM_STATE).toEqual({ calm: false, inAppCalm: false, forcedBySystem: false });
    expect(FINE_POINTER_MEDIA_QUERY).toBe('(hover: hover) and (pointer: fine)');
  });

  it('builds normal enter/exit keyframes and calm opacity-only keyframes from presets', () => {
    const normal = createPageTransitionPreset(false);
    const enter = buildPageKeyframes(normal.enter);
    expect(enter).not.toBeNull();
    expect(enter?.opacity).toEqual([0, 1]);
    expect(enter?.transform).toEqual(['translate3d(0px, 18px, 0px)', REST_TRANSFORM]);

    const exit = buildPageKeyframes(normal.exit);
    expect(exit?.opacity).toEqual([1, 0]);
    expect(exit?.transform).toEqual(['translate3d(0px, 12px, 0px)', REST_TRANSFORM]);

    const calm = createPageTransitionPreset(true);
    const calmEnter = buildPageKeyframes(calm.enter);
    expect(calmEnter).toEqual({ opacity: [0, 1] });
    expect(calmEnter !== null && 'transform' in calmEnter).toBe(false);

    const enterOptions = buildPageAnimationOptions(normal.enter);
    expect(enterOptions.duration).toBeCloseTo(0.42, 5);
    expect(enterOptions.ease).toEqual(normal.enter.easing);
    expect(enterOptions.fill).toBe('both');
    expect(buildPageAnimationOptions(calm.enter).duration).toBeCloseTo(0.14, 5);
  });

  it('returns no page keyframes for instant, zero-opacity-change or invalid phases', () => {
    const instant = createPageTransitionPreset(false, { immediate: true });
    expect(buildPageKeyframes(instant.enter)).toBeNull();
    expect(buildPageKeyframes(instant.exit)).toBeNull();
    expect(
      buildPageKeyframes({
        durationMs: 140,
        easing: [0.45, 0, 0.55, 1],
        offsetYPx: 0,
        opacityFrom: 1,
        opacityTo: 1,
        tokens: instant.enter.tokens,
      }),
    ).toBeNull();
    expect(
      buildPageKeyframes({
        durationMs: Number.NaN,
        easing: [0.45, 0, 0.55, 1],
        offsetYPx: 20,
        opacityFrom: 0,
        opacityTo: 1,
        tokens: instant.enter.tokens,
      }),
    ).toBeNull();
  });

  it('normalizes pointer coordinates into clamped viewport units', () => {
    expect(normalizePointer(500, 250, 1000, 500)).toEqual({ x: 0, y: 0 });
    expect(normalizePointer(0, 0, 1000, 500)).toEqual({ x: -1, y: -1 });
    expect(normalizePointer(1000, 500, 1000, 500)).toEqual({ x: 1, y: 1 });
    expect(normalizePointer(5000, -4000, 1000, 500)).toEqual({ x: 1, y: -1 });
    expect(normalizePointer(Number.NaN, 250, 1000, 500)).toEqual({ x: 0, y: 0 });
    expect(normalizePointer(100, 100, 0, 500)).toEqual({ x: 0, y: 0 });
    expect(normalizePointer(100, 100, Number.NaN, 500)).toEqual({ x: 0, y: 0 });
  });

  it('formats translator and ambient transforms safely', () => {
    expect(buildLayerTransform({ x: 1.4, y: -2 })).toBe('translate3d(1.4px, -2px, 0px)');
    expect(buildLayerTransform({ x: Number.NaN, y: 2 })).toBe('translate3d(0px, 2px, 0px)');
    expect(buildAmbientKeyframes(5)).toEqual([
      'translate3d(0px, -5px, 0px)',
      'translate3d(0px, 5px, 0px)',
    ]);
    expect(buildAmbientKeyframes(-5)).toEqual([
      'translate3d(0px, -5px, 0px)',
      'translate3d(0px, 5px, 0px)',
    ]);
    expect(buildAmbientKeyframes(Number.NaN)).toEqual([
      'translate3d(0px, 0px, 0px)',
      'translate3d(0px, 0px, 0px)',
    ]);
  });

  it('recognizes every named parallax layer and rejects unknown values', () => {
    for (const layer of PARALLAX_LAYERS) {
      expect(isParallaxLayer(layer)).toBe(true);
    }
    expect(isParallaxLayer('unknown')).toBe(false);
    expect(isParallaxLayer(null)).toBe(false);
  });
});

describe('page transition runner', () => {
  it('plays enter and exit transitions with preset keyframes and settles styles', async () => {
    const setup = createFakeAnimate();
    const runner = createMotionTransitionRunner({ animate: setup.animate });
    const target = createFakeElement();
    target.style.transform = 'translate3d(0px, 12px, 0px)';
    target.style.opacity = '0.4';

    expect(runner.playEnter(asElement(target))).toBe(true);
    expect(setup.calls).toHaveLength(1);
    expect(setup.calls[0]?.keyframes).toEqual({
      opacity: [0, 1],
      transform: ['translate3d(0px, 18px, 0px)', REST_TRANSFORM],
    });
    expect(setup.calls[0]?.options).toMatchObject({ duration: 0.42, fill: 'both' });
    expect(target.removedStyleProps).toContain('transform');
    expect(target.removedStyleProps).toContain('opacity');

    // Natural completion clears inline styles without stopping the animation again.
    await setup.controlStates[0]?.finished();
    expect(setup.controlStates[0]?.stopped()).toBe(0);

    expect(runner.playExit(asElement(target))).toBe(true);
    expect(setup.calls[1]?.keyframes).toEqual({
      opacity: [1, 0],
      transform: ['translate3d(0px, 12px, 0px)', REST_TRANSFORM],
    });
    expect(setup.calls[1]?.options).toMatchObject({ duration: 0.26 });
  });

  it('settles prior transitions on rapid navigation, calm toggles and suspension', async () => {
    const setup = createFakeAnimate();
    const runner = createMotionTransitionRunner({ animate: setup.animate });
    const first = createFakeElement();
    const second = createFakeElement();

    runner.playEnter(asElement(first));
    runner.playEnter(asElement(second));
    expect(setup.calls).toHaveLength(2);
    expect(setup.controlStates[0]?.stopped()).toBe(1);
    expect(first.removedStyleProps).toContain('transform');
    expect(first.removedStyleProps).toContain('opacity');

    runner.setCalm(true);
    expect(runner.getCalm()).toBe(true);
    expect(setup.controlStates[1]?.stopped()).toBe(1);
    expect(second.removedStyleProps).toContain('transform');

    // Calm transitions are short opacity-only fades with zero transform travel.
    second.removedStyleProps.length = 0;
    expect(runner.playEnter(asElement(second))).toBe(true);
    expect(setup.calls[2]?.keyframes).toEqual({ opacity: [0, 1] });
    expect(setup.calls[2]?.options.duration).toBeCloseTo(0.14, 5);

    runner.suspend();
    expect(runner.isSuspended()).toBe(true);
    expect(setup.controlStates[2]?.stopped()).toBe(1);
    expect(runner.playEnter(asElement(second))).toBe(false);
    expect(setup.calls).toHaveLength(3);
    runner.resume();
    expect(runner.isSuspended()).toBe(false);
    expect(runner.playEnter(asElement(second))).toBe(true);
    expect(setup.calls).toHaveLength(4);

    runner.setCalm(false);
    expect(runner.getCalm()).toBe(false);
    runner.settle();
    expect(setup.controlStates[3]?.stopped()).toBe(1);

    expect(runner.playEnter(asElement(second), { immediate: true })).toBe(false);
    expect(setup.calls).toHaveLength(4);

    runner.dispose();
    runner.dispose();
    expect(runner.playEnter(asElement(second))).toBe(false);
    expect(setup.calls).toHaveLength(4);
  });

  it('recovers safely when animate throws, returns null or lacks finished promises', () => {
    const throwing = createFakeAnimate({ throwOnCall: true });
    const throwRunner = createMotionTransitionRunner({ animate: throwing.animate });
    const target = createFakeElement();
    target.style.transform = 'translate3d(0px, 4px, 0px)';
    expect(throwRunner.playEnter(asElement(target))).toBe(false);
    expect(target.removedStyleProps).toContain('transform');

    const returningNull = createFakeAnimate({ returnNull: true });
    const nullRunner = createMotionTransitionRunner({ animate: returningNull.animate });
    expect(nullRunner.playEnter(asElement(target))).toBe(false);

    const noFinished = createFakeAnimate({ withFinished: false });
    const noFinishRunner = createMotionTransitionRunner({ animate: noFinished.animate });
    expect(noFinishRunner.playEnter(asElement(target))).toBe(true);
    noFinishRunner.settle();
    expect(noFinishRunner.playEnter(asElement(target))).toBe(true);
    expect(noFinished.controlStates[0]?.stopped()).toBe(1);

    // A controls object exposing only cancel() is also stopped safely.
    const cancelRunner = createMotionTransitionRunner({
      animate: () => ({
        cancel() {
          cancelRunner.settle();
        },
      }),
    });
    expect(cancelRunner.playEnter(asElement(target))).toBe(true);
    cancelRunner.settle();
  });
});

describe('stage parallax controller', () => {
  it('collects valid decorative layers only and starts ambient drift in normal mode', () => {
    const stage = createFakeStageRoot();
    const win = createFakeWindow();
    const doc = createFakeDocument();
    const setup = createFakeAnimate();
    const controller = createStageParallax(stage.root, {
      animate: setup.animate,
      window: win.win,
      document: doc.doc,
    });

    expect(controller.getState()).toEqual({
      calm: false,
      suspended: false,
      pointerEnabled: true,
      layerCount: 2,
      ambientNodeCount: 1,
    });
    expect(win.mediaQueries).toEqual([FINE_POINTER_MEDIA_QUERY]);
    expect(setup.calls).toHaveLength(1);
    expect(setup.calls[0]?.target).toBe(asElement(stage.ambient[0] as FakeElement));
    expect(setup.calls[0]?.keyframes).toEqual({
      transform: ['translate3d(0px, -5px, 0px)', 'translate3d(0px, 5px, 0px)'],
    });
    expect(setup.calls[0]?.options).toMatchObject({
      duration: 14,
      repeat: Number.POSITIVE_INFINITY,
      repeatType: 'reverse',
      fill: 'both',
    });

    controller.dispose();
  });

  it('throttles pointer moves with rAF, clamps layer translation and resets on leave', async () => {
    const stage = createFakeStageRoot();
    const win = createFakeWindow();
    const doc = createFakeDocument();
    const setup = createFakeAnimate();
    const controller = createStageParallax(stage.root, {
      animate: setup.animate,
      window: win.win,
      document: doc.doc,
    });
    const ambientCallCount = 1;

    win.dispatch('pointermove', { clientX: 500, clientY: 250, pointerType: 'mouse' });
    win.dispatch('pointermove', { clientX: 1000, clientY: 500, pointerType: 'mouse' });
    expect(win.rafCallbacks.size).toBe(1);
    expect(setup.calls).toHaveLength(ambientCallCount);

    win.flushRaf();
    expect(setup.calls).toHaveLength(ambientCallCount + 2);
    const skyCall = setup.calls[ambientCallCount];
    const foregroundCall = setup.calls[ambientCallCount + 1];
    expect(skyCall?.target).toBe(asElement(stage.layers[0] as FakeElement));
    expect(skyCall?.keyframes).toEqual({
      transform: ['translate3d(0px, 0px, 0px)', 'translate3d(1.4px, 0.9px, 0px)'],
    });
    expect(skyCall?.options).toMatchObject({ duration: 0.72, fill: 'both' });
    expect(foregroundCall?.target).toBe(asElement(stage.layers[1] as FakeElement));
    expect(foregroundCall?.keyframes).toEqual({
      transform: ['translate3d(0px, 0px, 0px)', 'translate3d(14px, 9px, 0px)'],
    });

    // Touching pointer moves while a layer animation is running stops it first.
    win.dispatch('pointermove', { clientX: 0, clientY: 0, pointerType: 'mouse' });
    win.flushRaf();
    expect(setup.controlStates[1]?.stopped()).toBe(1);
    expect(setup.calls[ambientCallCount + 2]?.keyframes).toEqual({
      transform: ['translate3d(1.4px, 0.9px, 0px)', 'translate3d(-1.4px, -0.9px, 0px)'],
    });

    // Touch pointer events are ignored.
    const callsBeforeTouch = setup.calls.length;
    win.dispatch('pointermove', { clientX: 0, clientY: 0, pointerType: 'touch' });
    expect(win.rafCallbacks.size).toBe(0);
    expect(setup.calls).toHaveLength(callsBeforeTouch);

    // Leaving the window returns layers smoothly to rest and clears styles on finish.
    win.dispatch('pointerleave');
    const leaveCalls = setup.calls.slice(callsBeforeTouch);
    expect(leaveCalls).toHaveLength(2);
    expect(leaveCalls[0]?.keyframes).toEqual({
      transform: ['translate3d(-1.4px, -0.9px, 0px)', REST_TRANSFORM],
    });
    await setup.controlStates.at(-1)?.finished();
    expect(stage.layers[1]?.removedStyleProps).toContain('transform');

    controller.dispose();
  });

  it('flushes pointer moves synchronously when rAF is unavailable', () => {
    const stage = createFakeStageRoot();
    const win = createFakeWindow({ withRaf: false });
    const doc = createFakeDocument();
    const setup = createFakeAnimate();
    const controller = createStageParallax(stage.root, {
      animate: setup.animate,
      window: win.win,
      document: doc.doc,
    });

    win.dispatch('pointermove', { clientX: 1000, clientY: 0, pointerType: 'mouse' });
    expect(setup.calls).toHaveLength(3);
    expect(setup.calls[1]?.keyframes).toEqual({
      transform: ['translate3d(0px, 0px, 0px)', 'translate3d(1.4px, -0.9px, 0px)'],
    });

    // Window blur also resets transforms.
    win.dispatch('blur');
    expect(setup.calls.length).toBeGreaterThan(3);
    controller.dispose();
  });

  it('disables pointer parallax on coarse or no-hover pointers and reacts to media changes', () => {
    const stage = createFakeStageRoot();
    const win = createFakeWindow({ pointerMatches: false });
    const doc = createFakeDocument();
    const setup = createFakeAnimate();
    const controller = createStageParallax(stage.root, {
      animate: setup.animate,
      window: win.win,
      document: doc.doc,
    });
    expect(controller.getState().pointerEnabled).toBe(false);
    win.dispatch('pointermove', { clientX: 1000, clientY: 500, pointerType: 'mouse' });
    expect(setup.calls).toHaveLength(1);

    win.query.setMatches(true);
    expect(controller.getState().pointerEnabled).toBe(true);
    win.dispatch('pointermove', { clientX: 1000, clientY: 500, pointerType: 'mouse' });
    win.flushRaf();
    expect(setup.calls).toHaveLength(3);

    // Switching to an unavailable fine pointer clears translated layers.
    win.query.setMatches(false);
    expect(controller.getState().pointerEnabled).toBe(false);
    expect(stage.layers[0]?.removedStyleProps).toContain('transform');
    expect(stage.layers[1]?.removedStyleProps).toContain('transform');

    controller.dispose();
    expect(win.query.listeners.size).toBe(0);

    // Missing matchMedia means pointer parallax stays off without errors.
    const noMediaWin = createFakeWindow({ withMatchMedia: false });
    const noMedia = createStageParallax(stage.root, {
      animate: createFakeAnimate().animate,
      window: noMediaWin.win,
      document: doc.doc,
    });
    expect(noMedia.getState().pointerEnabled).toBe(false);
    noMedia.dispose();

    const legacyQuery = createFakeMediaQuery(false);
    const legacyWin = createFakeWindow();
    const legacyListeners: Array<() => void> = [];
    const legacyMedia = {
      get matches() {
        return legacyQuery.matches;
      },
      addListener(listener: () => void) {
        legacyListeners.push(listener);
      },
      removeListener(listener: () => void) {
        const index = legacyListeners.indexOf(listener);
        if (index >= 0) legacyListeners.splice(index, 1);
      },
    };
    (legacyWin.win as unknown as { matchMedia: () => unknown }).matchMedia = () => legacyMedia;
    const legacy = createStageParallax(stage.root, {
      animate: createFakeAnimate().animate,
      window: legacyWin.win,
      document: doc.doc,
    });
    expect(legacy.getState().pointerEnabled).toBe(false);
    expect(legacyListeners).toHaveLength(1);
    legacy.dispose();
    expect(legacyListeners).toHaveLength(0);
  });

  it('cancels rAF, clears layers and restarts ambient on resize, orientation and calm changes', () => {
    const stage = createFakeStageRoot();
    const win = createFakeWindow();
    const doc = createFakeDocument();
    const setup = createFakeAnimate();
    const controller = createStageParallax(stage.root, {
      animate: setup.animate,
      window: win.win,
      document: doc.doc,
    });

    win.dispatch('pointermove', { clientX: 1000, clientY: 500, pointerType: 'mouse' });
    expect(win.rafCallbacks.size).toBe(1);
    win.dispatch('resize');
    expect(win.canceledFrames).toHaveLength(1);
    expect(setup.controlStates[0]?.stopped()).toBe(1);
    expect(setup.calls).toHaveLength(2);
    expect(stage.layers[0]?.removedStyleProps).toContain('transform');

    // Orientation cleanup also restarts ambient only once.
    win.dispatch('orientationchange');
    expect(setup.controlStates[1]?.stopped()).toBe(1);
    expect(setup.calls).toHaveLength(3);

    // Calm mode stops ambient and rejects pointer moves.
    controller.setCalm(true);
    expect(setup.controlStates[2]?.stopped()).toBe(1);
    expect(controller.getState().calm).toBe(true);
    expect(setup.calls).toHaveLength(3);
    win.dispatch('pointermove', { clientX: 1000, clientY: 500, pointerType: 'mouse' });
    expect(win.rafCallbacks.size).toBe(0);
    controller.setCalm(true);
    expect(setup.calls).toHaveLength(3);

    // Leaving calm restarts ambient drift and accepts pointer input again.
    controller.setCalm(false);
    expect(setup.calls).toHaveLength(4);
    win.dispatch('pointermove', { clientX: 1000, clientY: 500, pointerType: 'mouse' });
    win.flushRaf();
    expect(setup.calls).toHaveLength(6);

    controller.dispose();
    expect(setup.controlStates[3]?.stopped()).toBe(1);
    expect(setup.controlStates[4]?.stopped()).toBe(1);
    expect(doc.visibilityListeners()).toBe(0);
    for (const type of ['pointermove', 'pointerleave', 'blur', 'resize', 'orientationchange']) {
      expect(win.removedListenerTypes).toContain(type);
    }
    controller.dispose();
  });

  it('suspends loops and listeners while hidden and resumes safely', () => {
    const stage = createFakeStageRoot();
    const win = createFakeWindow();
    const doc = createFakeDocument();
    const setup = createFakeAnimate();
    const controller = createStageParallax(stage.root, {
      animate: setup.animate,
      window: win.win,
      document: doc.doc,
    });
    expect(controller.getState().suspended).toBe(false);
    expect(setup.calls).toHaveLength(1);

    win.dispatch('pointermove', { clientX: 1000, clientY: 500, pointerType: 'mouse' });
    win.flushRaf();
    doc.setHidden(true);
    expect(controller.getState().suspended).toBe(true);
    expect(setup.controlStates[0]?.stopped()).toBe(1);
    expect(setup.controlStates[1]?.stopped()).toBe(1);
    expect(stage.layers[0]?.removedStyleProps).toContain('transform');

    const callsWhileHidden = setup.calls.length;
    win.dispatch('pointermove', { clientX: 0, clientY: 0, pointerType: 'mouse' });
    expect(win.rafCallbacks.size).toBe(0);
    expect(setup.calls).toHaveLength(callsWhileHidden);

    doc.setHidden(false);
    expect(controller.getState().suspended).toBe(false);
    expect(setup.calls).toHaveLength(callsWhileHidden + 1);

    // Starting hidden defers ambient until visible.
    const hiddenDoc = createFakeDocument(true);
    const hiddenSetup = createFakeAnimate();
    const hiddenController = createStageParallax(stage.root, {
      animate: hiddenSetup.animate,
      window: win.win,
      document: hiddenDoc.doc,
    });
    expect(hiddenController.getState().suspended).toBe(true);
    expect(hiddenSetup.calls).toHaveLength(0);
    hiddenController.setCalm(true);
    hiddenController.setCalm(false);
    expect(hiddenSetup.calls).toHaveLength(0);
    hiddenDoc.setHidden(false);
    expect(hiddenSetup.calls).toHaveLength(1);
    hiddenController.dispose();

    controller.dispose();
  });

  it('supports calm-first startup, SSR/null environments and minimal roots', () => {
    const stage = createFakeStageRoot();
    const setup = createFakeAnimate();
    const calmController = createStageParallax(stage.root, {
      calm: true,
      animate: setup.animate,
      window: null,
      document: null,
    });
    expect(calmController.getState()).toEqual({
      calm: true,
      suspended: false,
      pointerEnabled: false,
      layerCount: 2,
      ambientNodeCount: 1,
    });
    expect(setup.calls).toHaveLength(0);
    calmController.setCalm(false);
    expect(setup.calls).toHaveLength(1);
    calmController.dispose();

    const bareRoot = {} as unknown as Element;
    const bare = createStageParallax(bareRoot, {
      animate: setup.animate,
      window: null,
      document: null,
    });
    expect(bare.getState().layerCount).toBe(0);
    bare.dispose();

    // Missing createMotionLifecycle document and throwing animate are tolerated.
    const noDocWin = createFakeWindow();
    const throwing = createFakeAnimate({ throwOnCall: true });
    const resilient = createStageParallax(stage.root, {
      animate: throwing.animate,
      window: noDocWin.win,
      document: null,
    });
    noDocWin.dispatch('pointermove', { clientX: 1000, clientY: 500, pointerType: 'mouse' });
    noDocWin.flushRaf();
    noDocWin.dispatch('pointerleave');
    resilient.dispose();
  });
});

describe('reader views SSR with calm toggle and stage layers', () => {
  let vite: ViteDevServer;
  let renderView: (typeof import('svelte/server'))['render'];
  let ReaderCalmToggle: Component<{ calmState: CalmState; onToggle: () => void }>;
  let LibraryView: Component<{
    stories: readonly (typeof LIBRARY_STORIES)[number][];
    calm?: boolean;
    calmState?: CalmState;
    onToggleCalm?: () => void;
  }>;
  let CoverView: Component<Record<string, unknown>>;
  let StoryPageView: Component<Record<string, unknown>>;
  let EndView: Component<Record<string, unknown>>;
  let NotFoundView: Component<Record<string, unknown>>;

  beforeAll(async () => {
    vite = await createServer({
      configFile: false,
      appType: 'custom',
      cacheDir: 'node_modules/.vite/motion-ui-test',
      logLevel: 'silent',
      plugins: [svelte()],
      server: { middlewareMode: true },
    });
    const load = async (path: string) =>
      ((await vite.ssrLoadModule(path)) as { default: Component<never> }).default;
    ReaderCalmToggle = (await load('/src/components/reader/ReaderCalmToggle.svelte')) as Component<{
      calmState: CalmState;
      onToggle: () => void;
    }>;
    LibraryView = (await load('/src/components/reader/LibraryView.svelte')) as typeof LibraryView;
    CoverView = (await load('/src/components/reader/CoverView.svelte')) as Component<
      Record<string, unknown>
    >;
    StoryPageView = (await load('/src/components/reader/StoryPageView.svelte')) as Component<
      Record<string, unknown>
    >;
    EndView = (await load('/src/components/reader/EndView.svelte')) as Component<
      Record<string, unknown>
    >;
    NotFoundView = (await load('/src/components/reader/NotFoundView.svelte')) as Component<
      Record<string, unknown>
    >;
    const serverModule = (await vite.ssrLoadModule('svelte/server')) as {
      render: (typeof import('svelte/server'))['render'];
    };
    renderView = serverModule.render;
  }, 30_000);

  afterAll(async () => {
    await vite?.close();
  });

  it('renders the calm toggle with off state, copy and pressed semantics', () => {
    const offState = resolveCalmState(false, false);
    const { body } = renderView(ReaderCalmToggle, {
      props: { calmState: offState, onToggle: () => {} },
    });
    expect(body).toContain('type="button"');
    expect(body).toContain('data-calm-toggle');
    expect(body).toContain('aria-pressed="false"');
    expect(body).toContain(UI_STRINGS.calmMode.offLabel);
    expect(body).toContain(UI_STRINGS.calmMode.actionLabel(false, false));
    expect(body).toContain('data-forced-by-system="false"');
    expect(body).not.toContain(UI_STRINGS.calmMode.forcedBySystem);
    expect(body).toContain('reader-action');
  });

  it('indicates OS-forced calm with pressed state and visible non-color text', () => {
    const forcedState = resolveCalmState(true, false);
    const { body } = renderView(ReaderCalmToggle, {
      props: { calmState: forcedState, onToggle: () => {} },
    });
    expect(body).toContain('aria-pressed="true"');
    expect(body).toContain(UI_STRINGS.calmMode.onLabel);
    expect(body).toContain('data-forced-by-system="true"');
    expect(body).toContain(UI_STRINGS.calmMode.forcedBySystem);
    expect(body).toContain(UI_STRINGS.calmMode.actionLabel(true, true));

    const inAppState = resolveCalmState(false, true);
    const inApp = renderView(ReaderCalmToggle, {
      props: { calmState: inAppState, onToggle: () => {} },
    });
    expect(inApp.body).toContain('aria-pressed="true"');
    expect(inApp.body).toContain(UI_STRINGS.calmMode.onLabel);
    expect(inApp.body).toContain('data-forced-by-system="false"');
    expect(inApp.body).not.toContain(UI_STRINGS.calmMode.forcedBySystem);
  });

  it('renders the stage layers, ambient hook and toggle in every reader view', () => {
    const [story] = LIBRARY_STORIES;
    expect(story).toBeDefined();
    if (story === undefined) return;
    const page = getStoryPage(story.manifest, 1);
    const endPage = getEndPage(story.manifest);
    expect(page).toBeDefined();
    expect(endPage).toBeDefined();
    if (page === undefined || endPage === undefined) return;

    const forcedCalm: CalmState = { calm: true, inAppCalm: false, forcedBySystem: true };
    const common = {
      calm: true,
      calmState: forcedCalm,
      onToggleCalm: () => {},
    };
    const bodies = [
      renderView(LibraryView, {
        props: { stories: LIBRARY_STORIES, ...common },
      }).body,
      renderView(CoverView, {
        props: { story, continueTarget: null, ...common },
      }).body,
      renderView(StoryPageView, {
        props: { story, pageNumber: 1, page, ...common },
      }).body,
      renderView(EndView, {
        props: { story, endPage, ...common },
      }).body,
      renderView(NotFoundView, {
        props: { ...common },
      }).body,
    ];

    for (const body of bodies) {
      expect(body).toContain('data-calm-toggle');
      expect(body).toContain('aria-pressed="true"');
      expect(body).toContain(UI_STRINGS.calmMode.forcedBySystem);
      expect(body).toContain('data-reader-stage');
      expect(body).toContain('class="reader-stage"');
    }
    expect(bodies[0]).toContain(`aria-label="${UI_STRINGS.library.regionLabel}"`);
    expect(bodies[4]).toContain(`aria-label="${UI_STRINGS.notFound.regionLabel}"`);

    const libraryBody = bodies[0] ?? '';
    expect(libraryBody).toContain('data-painted-stage="tortoise-and-hare-library"');
    expect(libraryBody).toContain('data-painted-stage="tortoise-and-hare-cover"');
    expect(libraryBody).toContain('src="/art/tortoise-and-hare/library.webp"');
    expect(libraryBody).toContain('src="/art/tortoise-and-hare/cover.webp"');
    expect(libraryBody).not.toContain('class="production-scene');

    const paintedViewBodies = bodies.slice(1, 4);
    expect(paintedViewBodies[0]).toContain('data-painted-stage="tortoise-and-hare-cover"');
    expect(paintedViewBodies[1]).toContain('data-painted-stage="tortoise-and-hare-page-1"');
    expect(paintedViewBodies[2]).toContain('data-painted-stage="tortoise-and-hare-end"');
    for (const body of paintedViewBodies) {
      expect(body).toContain('painted-stage__image');
      expect(body).toContain('data-painted-overlay');
      expect(body).not.toContain('class="production-scene');
      expect(body).not.toContain('class="reader-stage-art');
    }

    const notFoundBody = bodies[4] ?? '';
    expect(notFoundBody).toContain('data-layer="sky" data-parallax="sky"');
    expect(notFoundBody).toContain(
      'data-layer="light-atmosphere" data-parallax="light-atmosphere"',
    );
    expect(notFoundBody).toContain('data-layer="mid" data-parallax="mid"');
    expect(notFoundBody).toContain('data-layer="foreground" data-parallax="foreground"');
    expect(notFoundBody).not.toContain('class="painted-stage');
    expect(paintedViewBodies.join('\n')).toContain('reader-calm-toggle__meta');
  });

  it('renders default off toggle and empty library fallback without required calm props', () => {
    const { body } = renderView(LibraryView, { props: { stories: [] } });
    expect(body).toContain('class="library-empty reader-panel"');
    expect(body).toContain('data-calm-toggle');
    expect(body).toContain('aria-pressed="false"');
    expect(body).toContain(UI_STRINGS.calmMode.offLabel);
  });
});
