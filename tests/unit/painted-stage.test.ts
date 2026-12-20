import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import type { Component } from 'svelte';
import { createServer, type ViteDevServer } from 'vite';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { paintedStageMotion } from '../../src/components/reader/painted-stage-motion.ts';
import { MOTION_TOKENS, parseMotionPx, parseMotionTimeMs } from '../../src/lib/motion/index.ts';
import {
  LIBRARY_STORIES,
  PAINTED_FINE_POINTER_MEDIA_QUERY,
  PAINTED_REST_TRANSFORM,
  PAINTED_STAGE_PARALLAX_LAYER,
  buildPaintedDriftKeyframes,
  buildPaintedTransform,
  computePaintedParallaxTranslation,
  createPaintedStageMotion,
  getPaintedArtScene,
  getPaintedHotspotAnchor,
  getStoryPage,
  normalizePaintedPointer,
} from '../../src/lib/reader/index.ts';
import type {
  PaintedMotionAnimateFn,
  PaintedMotionControls,
  PaintedMotionOptions,
} from '../../src/lib/reader/index.ts';

const readerCss = readFileSync(join(process.cwd(), 'src/styles/reader.css'), 'utf8');

interface FakeStyle {
  [key: string]: unknown;
  removeProperty(name: string): void;
}

interface FakeElement {
  readonly style: FakeStyle;
  readonly removedStyleProps: string[];
  readonly attributes: Map<string, string>;
  getAttribute(name: string): string | null;
  querySelector(selector: string): FakeElement | null;
}

function createFakeElement(attributes: Record<string, string> = {}): FakeElement {
  const removedStyleProps: string[] = [];
  const style: FakeStyle = {
    removeProperty(name: string) {
      removedStyleProps.push(name);
      delete style[name];
    },
  };
  return {
    attributes: new Map(Object.entries(attributes)),
    getAttribute(name: string) {
      return attributes[name] ?? null;
    },
    querySelector: () => null,
    removedStyleProps,
    style,
  };
}

function createFakeStageRoot() {
  const drift = createFakeElement({ 'data-painted-drift': '' });
  const parallax = createFakeElement({ 'data-painted-parallax': '' });
  const root = {
    querySelector(selector: string) {
      if (selector === '[data-painted-drift]') return drift;
      if (selector === '[data-painted-parallax]') return parallax;
      return null;
    },
  } as unknown as Element;
  return { drift, parallax, root };
}

interface FakeControlsState {
  readonly controls: PaintedMotionControls;
  readonly stopped: () => number;
  readonly finished: () => Promise<void>;
}

function createFakeControls(): FakeControlsState {
  let stopped = 0;
  let resolveFinished: (() => void) | null = null;
  const finished = new Promise<void>((resolve) => {
    resolveFinished = resolve;
  });
  return {
    controls: {
      finished,
      stop() {
        stopped += 1;
      },
    },
    finished: async () => {
      resolveFinished?.();
      await Promise.resolve();
      await Promise.resolve();
    },
    stopped: () => stopped,
  };
}

function createFakeAnimate(options: { readonly throwOnCall?: boolean } = {}) {
  const calls: Array<{
    readonly target: Element;
    readonly keyframes: Readonly<Record<string, readonly (string | number)[]>>;
    readonly options: PaintedMotionOptions;
  }> = [];
  const controlStates: FakeControlsState[] = [];
  const animate: PaintedMotionAnimateFn = (target, keyframes, runtimeOptions) => {
    if (options.throwOnCall === true) {
      throw new Error('animate failed');
    }
    calls.push({ keyframes, options: runtimeOptions, target });
    const state = createFakeControls();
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
    listeners,
    matches: initialMatches,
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

function createFakeWindow(options: { readonly pointerMatches?: boolean } = {}) {
  const listeners = new Map<string, Set<EventListener>>();
  const removedListenerTypes: string[] = [];
  const mediaQueries: string[] = [];
  const query = createFakeMediaQuery(options.pointerMatches ?? true);
  const rafCallbacks = new Map<number, FrameRequestCallback>();
  const canceledFrames: number[] = [];
  let nextFrameId = 1;

  const winObject: Record<string, unknown> = {
    addEventListener(type: string, listener: EventListener) {
      let set = listeners.get(type);
      if (set === undefined) {
        set = new Set<EventListener>();
        listeners.set(type, set);
      }
      set.add(listener);
    },
    cancelAnimationFrame(id: number) {
      canceledFrames.push(id);
      rafCallbacks.delete(id);
    },
    innerHeight: 800,
    innerWidth: 1280,
    matchMedia(queryText: string) {
      mediaQueries.push(queryText);
      return query;
    },
    removeEventListener(type: string, listener: EventListener) {
      removedListenerTypes.push(type);
      listeners.get(type)?.delete(listener);
    },
    requestAnimationFrame(callback: FrameRequestCallback) {
      const id = nextFrameId;
      nextFrameId += 1;
      rafCallbacks.set(id, callback);
      return id;
    },
  };

  return {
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
    listeners,
    mediaQueries,
    query,
    rafCallbacks,
    removedListenerTypes,
    win: winObject as unknown as Window,
  };
}

function createFakeDocument(initiallyHidden = false) {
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
    setHidden(hidden: boolean) {
      state.hidden = hidden;
      state.visibilityState = hidden ? 'hidden' : 'visible';
      for (const listener of new Set(listeners)) listener();
    },
    visibilityListeners: () => listeners.size,
  };
}

describe('painted stage motion helpers', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('stays SSR-safe and derives drift and parallax values from motion tokens', () => {
    expect(typeof window).toBe('undefined');
    expect(PAINTED_FINE_POINTER_MEDIA_QUERY).toBe('(hover: hover) and (pointer: fine)');
    expect(PAINTED_STAGE_PARALLAX_LAYER).toBe('mid');
    expect(PAINTED_REST_TRANSFORM).toBe('translate3d(0px, 0px, 0px)');

    const distance = parseMotionPx(MOTION_TOKENS.ambientDriftDistance.value);
    expect(distance).toBe(5);
    expect(buildPaintedDriftKeyframes(distance)).toEqual([
      'translate3d(0px, -5px, 0px)',
      'translate3d(0px, 5px, 0px)',
    ]);
    expect(buildPaintedDriftKeyframes(-distance)).toEqual([
      'translate3d(0px, -5px, 0px)',
      'translate3d(0px, 5px, 0px)',
    ]);
    expect(buildPaintedDriftKeyframes(Number.NaN)).toEqual([
      'translate3d(0px, 0px, 0px)',
      'translate3d(0px, 0px, 0px)',
    ]);

    const maxX = parseMotionPx(MOTION_TOKENS.parallaxMaxX.value);
    const maxY = parseMotionPx(MOTION_TOKENS.parallaxMaxY.value);
    const depth = Number(MOTION_TOKENS.parallaxDepthMid.value);
    const full = computePaintedParallaxTranslation({ x: 1, y: 1 }, false);
    expect(full.x).toBeCloseTo(maxX * depth, 6);
    expect(full.y).toBeCloseTo(maxY * depth, 6);
    expect(computePaintedParallaxTranslation({ x: 1, y: 1 }, true)).toEqual({ x: 0, y: 0 });
    expect(computePaintedParallaxTranslation({ x: 99, y: -99 }, false).x).toBeCloseTo(
      maxX * depth,
      6,
    );
    expect(buildPaintedTransform({ x: 1.4, y: -2 })).toBe('translate3d(1.4px, -2px, 0px)');
    expect(buildPaintedTransform({ x: Number.NaN, y: 2 })).toBe('translate3d(0px, 2px, 0px)');

    expect(normalizePaintedPointer(640, 400, 1280, 800)).toEqual({ x: 0, y: 0 });
    expect(normalizePaintedPointer(0, 0, 1280, 800)).toEqual({ x: -1, y: -1 });
    expect(normalizePaintedPointer(5000, -4000, 1280, 800)).toEqual({ x: 1, y: -1 });
    expect(normalizePaintedPointer(10, 10, 0, 800)).toEqual({ x: 0, y: 0 });
  });

  it('starts token-driven overscan drift, throttles clamped pointer parallax and resets on leave', () => {
    const stage = createFakeStageRoot();
    const win = createFakeWindow();
    const doc = createFakeDocument();
    const setup = createFakeAnimate();
    const controller = createPaintedStageMotion(stage.root, {
      animate: setup.animate,
      document: doc.doc,
      window: win.win,
    });

    expect(win.mediaQueries).toEqual([PAINTED_FINE_POINTER_MEDIA_QUERY]);
    expect(setup.calls).toHaveLength(1);
    expect(setup.calls[0]?.target).toBe(stage.drift as unknown as Element);
    expect(setup.calls[0]?.keyframes).toEqual({
      transform: ['translate3d(0px, -5px, 0px)', 'translate3d(0px, 5px, 0px)'],
    });
    expect(setup.calls[0]?.options).toMatchObject({
      duration: parseMotionTimeMs(MOTION_TOKENS.ambientDriftDuration.value) / 1000,
      fill: 'both',
      repeat: Number.POSITIVE_INFINITY,
      repeatType: 'reverse',
    });
    expect(controller.getState()).toMatchObject({
      calm: false,
      drifting: true,
      pointerActive: false,
      pointerEnabled: true,
      suspended: false,
    });

    win.dispatch('pointermove', { clientX: 640, clientY: 400, pointerType: 'mouse' });
    win.dispatch('pointermove', { clientX: 1280, clientY: 800, pointerType: 'mouse' });
    expect(win.rafCallbacks.size).toBe(1);
    expect(setup.calls).toHaveLength(1);
    win.flushRaf();
    expect(setup.calls).toHaveLength(2);
    expect(setup.calls[1]?.target).toBe(stage.parallax as unknown as Element);
    expect(setup.calls[1]?.keyframes).toEqual({
      transform: ['translate3d(0px, 0px, 0px)', 'translate3d(7.7px, 4.95px, 0px)'],
    });
    expect(setup.calls[1]?.options).toMatchObject({
      duration: parseMotionTimeMs(MOTION_TOKENS.durationSettle.value) / 1000,
      fill: 'both',
    });
    expect(controller.getState().pointerActive).toBe(true);

    const callsBeforeTouch = setup.calls.length;
    win.dispatch('pointermove', { clientX: 0, clientY: 0, pointerType: 'touch' });
    expect(win.rafCallbacks.size).toBe(0);
    expect(setup.calls).toHaveLength(callsBeforeTouch);

    win.dispatch('pointerleave');
    const leaveCalls = setup.calls.slice(callsBeforeTouch);
    expect(leaveCalls).toHaveLength(1);
    expect(leaveCalls[0]?.keyframes).toEqual({
      transform: ['translate3d(7.7px, 4.95px, 0px)', PAINTED_REST_TRANSFORM],
    });
    controller.dispose();
  });

  it('disables pointer parallax on coarse pointers and reacts to media changes', () => {
    const stage = createFakeStageRoot();
    const win = createFakeWindow({ pointerMatches: false });
    const doc = createFakeDocument();
    const setup = createFakeAnimate();
    const controller = createPaintedStageMotion(stage.root, {
      animate: setup.animate,
      document: doc.doc,
      window: win.win,
    });
    expect(controller.getState().pointerEnabled).toBe(false);
    expect(controller.getState().drifting).toBe(true);
    win.dispatch('pointermove', { clientX: 1280, clientY: 800, pointerType: 'mouse' });
    expect(win.rafCallbacks.size).toBe(0);
    expect(setup.calls).toHaveLength(1);

    win.query.setMatches(true);
    expect(controller.getState().pointerEnabled).toBe(true);
    win.dispatch('pointermove', { clientX: 1280, clientY: 800, pointerType: 'mouse' });
    win.flushRaf();
    expect(setup.calls).toHaveLength(2);
    expect(controller.getState().pointerActive).toBe(true);

    win.query.setMatches(false);
    expect(controller.getState().pointerEnabled).toBe(false);
    expect(stage.parallax?.removedStyleProps).toContain('transform');
    controller.dispose();
    expect(win.query.listeners.size).toBe(0);
  });

  it('freezes drift and pointer parallax in calm mode and restarts drift when released', () => {
    const stage = createFakeStageRoot();
    const win = createFakeWindow();
    const doc = createFakeDocument();
    const setup = createFakeAnimate();
    const controller = createPaintedStageMotion(stage.root, {
      animate: setup.animate,
      document: doc.doc,
      window: win.win,
    });
    win.dispatch('pointermove', { clientX: 1280, clientY: 800, pointerType: 'mouse' });
    win.flushRaf();
    expect(setup.calls).toHaveLength(2);

    controller.setCalm(true);
    expect(controller.getState()).toMatchObject({
      calm: true,
      drifting: false,
      pointerActive: false,
    });
    expect(setup.controlStates[0]?.stopped()).toBe(1);
    expect(setup.controlStates[1]?.stopped()).toBe(1);
    expect(stage.drift.removedStyleProps).toContain('transform');
    expect(stage.parallax.removedStyleProps).toContain('transform');

    win.dispatch('pointermove', { clientX: 1280, clientY: 800, pointerType: 'mouse' });
    expect(win.rafCallbacks.size).toBe(0);
    expect(setup.calls).toHaveLength(2);

    controller.setCalm(true);
    expect(setup.calls).toHaveLength(2);
    controller.setCalm(false);
    expect(controller.getState()).toMatchObject({ calm: false, drifting: true });
    expect(setup.calls).toHaveLength(3);

    const calmFirstSetup = createFakeAnimate();
    const calmFirst = createPaintedStageMotion(stage.root, {
      animate: calmFirstSetup.animate,
      calm: true,
      document: doc.doc,
      window: win.win,
    });
    expect(calmFirst.getState()).toMatchObject({ calm: true, drifting: false });
    expect(calmFirstSetup.calls).toHaveLength(0);
    calmFirst.dispose();
    controller.dispose();
  });

  it('suspends on hidden tabs, resumes safely and disposes listeners and animations', () => {
    const stage = createFakeStageRoot();
    const win = createFakeWindow();
    const doc = createFakeDocument();
    const setup = createFakeAnimate();
    const controller = createPaintedStageMotion(stage.root, {
      animate: setup.animate,
      document: doc.doc,
      window: win.win,
    });
    expect(setup.calls).toHaveLength(1);

    win.dispatch('pointermove', { clientX: 1280, clientY: 800, pointerType: 'mouse' });
    win.flushRaf();
    doc.setHidden(true);
    expect(controller.getState().suspended).toBe(true);
    expect(controller.getState().drifting).toBe(false);
    expect(setup.controlStates[0]?.stopped()).toBe(1);
    expect(setup.controlStates[1]?.stopped()).toBe(1);
    const callsWhileHidden = setup.calls.length;
    win.dispatch('pointermove', { clientX: 0, clientY: 0, pointerType: 'mouse' });
    expect(win.rafCallbacks.size).toBe(0);
    expect(setup.calls).toHaveLength(callsWhileHidden);

    doc.setHidden(false);
    expect(controller.getState().suspended).toBe(false);
    expect(setup.calls).toHaveLength(callsWhileHidden + 1);

    controller.dispose();
    expect(setup.controlStates.at(-1)?.stopped()).toBe(1);
    expect(doc.visibilityListeners()).toBe(0);
    for (const type of ['pointermove', 'pointerleave', 'blur', 'resize', 'orientationchange']) {
      expect(win.removedListenerTypes).toContain(type);
    }
    controller.dispose();

    const hiddenDoc = createFakeDocument(true);
    const hiddenSetup = createFakeAnimate();
    const hiddenController = createPaintedStageMotion(stage.root, {
      animate: hiddenSetup.animate,
      document: hiddenDoc.doc,
      window: win.win,
    });
    expect(hiddenController.getState().suspended).toBe(true);
    expect(hiddenSetup.calls).toHaveLength(0);
    hiddenController.setCalm(true);
    hiddenController.setCalm(false);
    expect(hiddenSetup.calls).toHaveLength(0);
    hiddenDoc.setHidden(false);
    expect(hiddenSetup.calls).toHaveLength(1);
    hiddenController.dispose();
  });

  it('handles resize, missing targets, throwing animate and the Svelte action contract', () => {
    const stage = createFakeStageRoot();
    const win = createFakeWindow();
    const doc = createFakeDocument();
    const setup = createFakeAnimate();
    const controller = createPaintedStageMotion(stage.root, {
      animate: setup.animate,
      document: doc.doc,
      window: win.win,
    });
    win.dispatch('pointermove', { clientX: 1280, clientY: 800, pointerType: 'mouse' });
    win.dispatch('resize');
    expect(win.canceledFrames).toHaveLength(1);
    expect(setup.controlStates[0]?.stopped()).toBe(1);
    expect(setup.controlStates).toHaveLength(2);
    expect(setup.calls).toHaveLength(2);
    controller.dispose();

    const emptyRoot = { querySelector: () => null } as unknown as Element;
    const empty = createPaintedStageMotion(emptyRoot, {
      animate: createFakeAnimate().animate,
      document: null,
      window: null,
    });
    expect(empty.getState().drifting).toBe(false);
    empty.dispose();

    const throwing = createPaintedStageMotion(emptyRoot, {
      animate: createFakeAnimate({ throwOnCall: true }).animate,
      document: null,
      window: null,
    });
    throwing.setCalm(false);
    throwing.dispose();

    const actionRoot = createFakeStageRoot().root;
    const action = paintedStageMotion(actionRoot, { calm: true });
    action.update({ calm: false });
    action.destroy();
    action.destroy();
  });
});

describe('painted stage component and CSS contracts', () => {
  let vite: ViteDevServer;
  let renderView: (typeof import('svelte/server'))['render'];
  let PaintedStage: Component<Record<string, unknown>>;
  let StoryPageView: Component<Record<string, unknown>>;

  beforeAll(async () => {
    vite = await createServer({
      appType: 'custom',
      cacheDir: 'node_modules/.vite/painted-stage-test',
      configFile: false,
      logLevel: 'silent',
      plugins: [svelte()],
      server: { middlewareMode: true },
    });
    PaintedStage = (
      (await vite.ssrLoadModule('/src/components/reader/PaintedStage.svelte')) as {
        default: Component<Record<string, unknown>>;
      }
    ).default;
    StoryPageView = (
      (await vite.ssrLoadModule('/src/components/reader/StoryPageView.svelte')) as {
        default: Component<Record<string, unknown>>;
      }
    ).default;
    const serverModule = (await vite.ssrLoadModule('svelte/server')) as {
      render: (typeof import('svelte/server'))['render'];
    };
    renderView = serverModule.render;
  }, 30_000);

  afterAll(async () => {
    await vite?.close();
  });

  it('renders slice-equivalent eager decorative art with explicit dimensions and overlay', () => {
    const [story] = LIBRARY_STORIES;
    expect(story).toBeDefined();
    if (story === undefined) return;
    const scene = getPaintedArtScene('tortoise-and-hare', 'tortoise-and-hare-page-3');
    expect(scene).not.toBeNull();
    if (scene === null) return;

    const body = renderView(PaintedStage, {
      props: { scene, calm: false },
    }).body;

    expect(body).toContain('class="painted-stage"');
    expect(body).toContain('data-painted-stage="tortoise-and-hare-page-3"');
    expect(body).toContain('data-painted-calm="false"');
    expect(body).toContain('data-painted-overlay-preset="petals"');
    expect(body).toContain('data-painted-parallax');
    expect(body).toContain('data-painted-drift');
    expect(body).toMatch(
      /<img[^>]*class="painted-stage__image"[^>]*src="\/art\/tortoise-and-hare\/page-3\.webp"/,
    );
    expect(body).toContain('width="1600"');
    expect(body).toContain('height="1000"');
    expect(body).toContain('alt=""');
    expect(body).toContain('aria-hidden="true"');
    expect(body).toContain('draggable="false"');
    expect(body).toContain('loading="eager"');
    expect(body).toContain('decoding="async"');
    expect(body).toContain('fetchpriority="high"');
    expect(body).toContain('data-painted-overlay="petals"');
    expect(body).not.toContain('data-painted-fallback');
    expect(body).not.toContain('<button');
    expect(body).not.toContain('<a ');
    expect(body).not.toContain('data-hotspot-button');

    const calmBody = renderView(PaintedStage, {
      props: { scene, calm: true },
    }).body;
    expect(calmBody).toContain('painted-stage--calm');
    expect(calmBody).toContain('data-painted-calm="true"');
  });

  it('renders the painted stage on every story page and keeps fallback art for unknown stories', () => {
    const [story] = LIBRARY_STORIES;
    expect(story).toBeDefined();
    if (story === undefined) return;
    const page3 = getStoryPage(story.manifest, 3);
    const page4 = getStoryPage(story.manifest, 4);
    expect(page3).toBeDefined();
    expect(page4).toBeDefined();
    if (page3 === undefined || page4 === undefined) return;

    const page3Body = renderView(StoryPageView, {
      props: { calm: true, page: page3, pageNumber: 3, story },
    }).body;
    expect(page3Body).toContain('class="painted-stage painted-stage--calm');
    expect(page3Body).toContain('data-painted-stage="tortoise-and-hare-page-3"');
    expect(page3Body).toContain('data-painted-calm="true"');
    expect(page3Body).not.toContain('data-painted-stage="true"');
    expect(page3Body).not.toContain('data-painted-stage="false"');
    expect(page3Body).not.toContain('data-production-stage');
    expect(page3Body).not.toContain('class="production-scene"');
    expect(page3Body).not.toContain('class="production-scene-art"');
    expect(page3Body).not.toContain('class="reader-stage-art"');
    expect(page3Body).toContain('data-hotspot-anchor="daisy-patch"');
    expect(page3Body).toContain('data-hotspot-production="true"');
    expect(page3Body).toContain('aria-describedby="story-tap-caption-page-3"');
    expect(page3Body).toContain('The daisies wave hello!');
    expect(page3Body).toContain('data-hotspot-calm="true"');

    const anchor = getPaintedHotspotAnchor('tortoise-and-hare', 'page-3');
    expect(anchor?.position).toEqual({ x: 1240, y: 655 });
    expect(anchor?.preset.visualKey).toBe('daisy-sway-petals');
    expect(anchor?.preset.calm.kind).toBe('static');

    const page4Body = renderView(StoryPageView, {
      props: { page: page4, pageNumber: 4, story },
    }).body;
    expect(page4Body).not.toContain('data-painted-stage="true"');
    expect(page4Body).not.toContain('data-painted-stage="false"');
    expect(page4Body).toContain('data-painted-stage="tortoise-and-hare-page-4"');
    expect(page4Body).toContain('src="/art/tortoise-and-hare/page-4.webp"');
    expect(page4Body).toContain('data-painted-overlay="sunbeams"');
    expect(page4Body).not.toContain('data-production-stage');
    expect(page4Body).not.toContain('class="production-scene-art"');
    expect(page4Body).not.toContain('reader-stage-art');
    expect(page4Body).toContain('data-hotspot-anchor="oak-leaves-above-hare"');

    const fallbackBody = renderView(StoryPageView, {
      props: { page: page4, pageNumber: 4, story: { ...story, id: 'unknown-story' } },
    }).body;
    expect(fallbackBody).not.toContain('data-painted-stage');
    expect(fallbackBody).not.toContain('data-production-stage');
    expect(fallbackBody).toContain('reader-stage-art');
    expect(fallbackBody).not.toContain('class="painted-stage"');
    expect(fallbackBody).not.toContain('data-painted-overlay');
    expect(fallbackBody).not.toContain('data-painted-fallback');
  });

  it('keeps full-bleed cover mapping, fallback and calm/reduced-motion CSS contracts token-driven', () => {
    expect(readerCss).toContain('.painted-stage {');
    expect(readerCss).toContain('overflow: hidden');
    expect(readerCss).toContain('.painted-stage__image {');
    expect(readerCss).toMatch(/\.painted-stage__image\s*\{[\s\S]*?object-fit: cover;/);
    expect(readerCss).toMatch(/\.painted-stage__image\s*\{[\s\S]*?object-position: center;/);
    expect(readerCss).toMatch(/\.painted-stage__image\s*\{[\s\S]*?width: 100%;/);
    expect(readerCss).toMatch(/\.painted-stage__image\s*\{[\s\S]*?height: 100%;/);
    expect(readerCss).toContain('.painted-stage__fallback {');
    expect(readerCss).toContain('.painted-stage__fallback');
    expect(readerCss).toContain('var(--art-meadow-paper)');
    expect(readerCss).toContain('pointer-events: none;');

    expect(readerCss).toContain(":root[data-calm='true'] .painted-stage__overlay *");
    expect(readerCss).toContain(
      ".painted-stage[data-painted-calm='true'] .painted-stage__overlay *",
    );
    expect(readerCss).toContain(":root[data-calm='true'] .painted-stage__drift");
    expect(readerCss).toContain(
      ".painted-stage[data-painted-calm='true'] .painted-stage__parallax",
    );
    expect(readerCss).toMatch(
      /@media \(prefers-reduced-motion: reduce\)\s*\{[\s\S]*?\.painted-stage__overlay \*[\s\S]*?animation: none;/,
    );
    expect(readerCss).toContain('@keyframes painted-petal-drift');
    expect(readerCss).toContain('@keyframes painted-sunbeam-sway');
    expect(readerCss).toContain('@keyframes painted-butterfly-flutter');
    expect(readerCss).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(readerCss).not.toMatch(/\brgba?\(/i);
    expect(readerCss).toContain('var(--motion-duration-slow)');
    expect(readerCss).toContain('var(--motion-ease-calm)');

    const componentSource = readFileSync(
      join(process.cwd(), 'src/components/reader/PaintedStage.svelte'),
      'utf8',
    );
    expect(componentSource).toContain('handleImageError');
    expect(componentSource).toContain('painted-stage__fallback');
    expect(componentSource).toContain('aria-hidden="true"');
    expect(componentSource).toContain('data-painted-calm={calm || failed ?');
    expect(componentSource).toContain('use:paintedStageMotion={{ calm: calm || failed }}');
  });
});
