import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import type { Component } from 'svelte';
import { createServer, type ViteDevServer } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  HOTSPOT_STAGE_HEIGHT,
  HOTSPOT_STAGE_WIDTH,
  LIBRARY_STORIES,
  createHotspotController,
  getPaintedHotspotAnchor,
  getStoryPage,
} from '../../src/lib/reader/index.ts';
import type {
  HotspotControllerSnapshot,
  HotspotCuePlayer,
  HotspotMotionAdapter,
  HotspotTimers,
} from '../../src/lib/reader/index.ts';

const readerCss = readFileSync(join(process.cwd(), 'src/styles/reader.css'), 'utf8');
const hotspotSource = readFileSync(
  join(process.cwd(), 'src/components/reader/TapHotspot.svelte'),
  'utf8',
);

interface ProjectionMetrics {
  readonly stageWidth: number;
  readonly stageHeight: number;
  readonly viewportWidth: number;
  readonly viewportHeight: number;
}

interface AvoidRect {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

interface Projection {
  readonly rawX: number;
  readonly rawY: number;
  readonly centerX: number;
  readonly centerY: number;
  readonly left: number;
  readonly top: number;
  readonly size: number;
  readonly scale: number;
  readonly clampedX: boolean;
  readonly clampedY: boolean;
}

function createFakeTimers() {
  let nextId = 1;
  const scheduled: Array<{
    readonly id: number;
    readonly callback: () => void;
    readonly delayMs: number;
    cleared: boolean;
  }> = [];
  const timers: HotspotTimers = {
    setTimeout(callback, delayMs) {
      const entry = { callback, cleared: false, delayMs, id: nextId };
      nextId += 1;
      scheduled.push(entry);
      return entry.id as unknown as ReturnType<typeof setTimeout>;
    },
    clearTimeout(handle) {
      const id = Number(handle);
      const entry = scheduled.find((item) => item.id === id);
      if (entry !== undefined) {
        entry.cleared = true;
      }
    },
  };
  return {
    pending: () => scheduled.filter((entry) => !entry.cleared),
    runAll() {
      for (const entry of scheduled.filter((candidate) => !candidate.cleared)) {
        entry.cleared = true;
        entry.callback();
      }
    },
    scheduled,
    timers,
  };
}

describe('painted Page 3 hotspot projection and lifecycle', () => {
  let vite: ViteDevServer;
  let projectHotspot: (
    point: { x: number; y: number },
    metrics: ProjectionMetrics,
    avoid?: readonly AvoidRect[],
  ) => Projection;
  let renderView: (typeof import('svelte/server'))['render'];
  let StoryPageView: Component<Record<string, unknown>>;
  let safeAreaClearance: number;

  beforeAll(async () => {
    vite = await createServer({
      appType: 'custom',
      cacheDir: 'node_modules/.vite/painted-hotspot-test',
      configFile: false,
      logLevel: 'silent',
      plugins: [svelte()],
      server: { middlewareMode: true },
    });
    const hotspotModule = (await vite.ssrLoadModule(
      '/src/components/reader/TapHotspot.svelte',
    )) as {
      projectHotspot: typeof projectHotspot;
      HOTSPOT_SAFE_AREA_CLEARANCE: number;
    };
    projectHotspot = hotspotModule.projectHotspot;
    safeAreaClearance = hotspotModule.HOTSPOT_SAFE_AREA_CLEARANCE;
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

  it('projects the painted daisies anchor without overlap at 1280x800 and 1024x768', () => {
    const anchor = getPaintedHotspotAnchor('tortoise-and-hare', 'page-3');
    expect(anchor).not.toBeNull();
    if (anchor === null) return;
    expect(anchor.position).toEqual({ x: 1240, y: 655 });

    const cases: Array<{
      readonly metrics: ProjectionMetrics;
      readonly panel: AvoidRect;
    }> = [
      {
        metrics: { stageHeight: 800, stageWidth: 1280, viewportHeight: 800, viewportWidth: 1280 },
        panel: { bottom: 700, left: 32, right: 608, top: 140 },
      },
      {
        metrics: { stageHeight: 768, stageWidth: 1024, viewportHeight: 768, viewportWidth: 1024 },
        panel: { bottom: 700, left: 32, right: 608, top: 140 },
      },
    ];

    for (const item of cases) {
      const projection = projectHotspot(anchor.position, item.metrics, [item.panel]);
      expect(projection.scale).toBeCloseTo(
        Math.max(
          item.metrics.stageWidth / HOTSPOT_STAGE_WIDTH,
          item.metrics.stageHeight / HOTSPOT_STAGE_HEIGHT,
        ),
        6,
      );
      expect(projection.size).toBeGreaterThanOrEqual(64);
      expect(projection.left).toBeGreaterThanOrEqual(0);
      expect(projection.top).toBeGreaterThanOrEqual(0);
      expect(projection.left + projection.size).toBeLessThanOrEqual(item.metrics.viewportWidth);
      expect(projection.top + projection.size).toBeLessThanOrEqual(item.metrics.viewportHeight);
      const overlapsPanel =
        projection.centerX > item.panel.left - safeAreaClearance &&
        projection.centerX < item.panel.right + safeAreaClearance &&
        projection.centerY > item.panel.top - safeAreaClearance &&
        projection.centerY < item.panel.bottom + safeAreaClearance;
      expect(overlapsPanel).toBe(false);
    }
  });

  it('shifts the cue away from an overlapping panel while keeping the response anchored', () => {
    const anchor = getPaintedHotspotAnchor('tortoise-and-hare', 'page-3');
    expect(anchor).not.toBeNull();
    if (anchor === null) return;
    const metrics: ProjectionMetrics = {
      stageHeight: 768,
      stageWidth: 1024,
      viewportHeight: 768,
      viewportWidth: 1024,
    };
    const avoid: AvoidRect = { bottom: 768, left: 0, right: 900, top: 400 };
    const projection = projectHotspot(anchor.position, metrics, [avoid]);
    expect(projection.centerY).toBeLessThanOrEqual(avoid.top - safeAreaClearance + 0.001);
    expect(projection.centerY).not.toBeCloseTo(projection.rawY, 3);
    expect(projection.left).toBeGreaterThanOrEqual(0);
    expect(projection.top).toBeGreaterThanOrEqual(0);
    expect(projection.top + projection.size).toBeLessThanOrEqual(metrics.viewportHeight);
  });

  it('stacks the hotspot below the story panel when no in-viewport safe spot exists', () => {
    const anchor = getPaintedHotspotAnchor('tortoise-and-hare', 'page-3');
    expect(anchor).not.toBeNull();
    if (anchor === null) return;
    const metrics: ProjectionMetrics = {
      stageHeight: 1100,
      stageWidth: 320,
      viewportHeight: 568,
      viewportWidth: 320,
    };
    const panel: AvoidRect = { bottom: 700, left: 26, right: 294, top: 260 };
    const topbar: AvoidRect = { bottom: 210, left: 20, right: 300, top: 32 };
    const projection = projectHotspot(anchor.position, metrics, [panel, topbar]);
    expect(projection.top).toBeGreaterThan(panel.bottom);
    expect(projection.centerY).toBeGreaterThan(panel.bottom + safeAreaClearance);
    expect(projection.size).toBeGreaterThanOrEqual(64);
    expect(projection.left).toBeGreaterThanOrEqual(0);
    expect(projection.left + projection.size).toBeLessThanOrEqual(metrics.viewportWidth);
    expect(projection.clampedY).toBe(true);
  });

  it('renders the painted anchor on a native keyboard-operable hotspot button with caption', () => {
    const [story] = LIBRARY_STORIES;
    expect(story).toBeDefined();
    if (story === undefined) return;
    const page3 = getStoryPage(story.manifest, 3);
    expect(page3).toBeDefined();
    if (page3 === undefined) return;

    const body = renderView(StoryPageView, {
      props: { page: page3, pageNumber: 3, story },
    }).body;
    const buttonTag = body.match(/<button[^>]*\bdata-hotspot-button\b[^>]*>/)?.[0] ?? '';
    expect(buttonTag.length).toBeGreaterThan(0);
    expect(buttonTag).toContain('type="button"');
    expect(buttonTag).toContain(`aria-label="${page3.tapMoment.accessibleLabel}"`);
    expect(buttonTag).toContain('aria-describedby="story-tap-caption-page-3"');
    expect(buttonTag).toContain('data-hotspot-anchor="daisy-patch"');
    expect(body).toContain('data-hotspot-production="true"');
    expect(body).toContain('data-hotspot-visual="daisy-sway-petals"');
    expect(body).toContain('The daisies wave hello!');
    expect(body).toContain('aria-live="polite"');
    expect(body).toContain('aria-atomic="true"');
    expect(body).not.toContain('data-hotspot-response');
    expect(hotspotSource).toContain('onclick={handleActivate}');
    expect(hotspotSource).toContain('type="button"');
    expect(hotspotSource).not.toContain('role="button"');
  });

  it('keeps painted hotspot responses repeatable with a calm static variant and no fail state', () => {
    const anchor = getPaintedHotspotAnchor('tortoise-and-hare', 'page-3');
    expect(anchor).not.toBeNull();
    if (anchor === null) return;
    const fakeTimers = createFakeTimers();
    const audioEvents: string[] = [];
    const audio: HotspotCuePlayer = {
      play(pageId) {
        audioEvents.push(`play:${pageId}`);
      },
      stop() {
        audioEvents.push('stop');
      },
    };
    const starts: Array<{ readonly calm: boolean; readonly durationMs: number }> = [];
    const stops: Array<{ readonly reason: string }> = [];
    const motion: HotspotMotionAdapter = {
      start(event) {
        starts.push({ calm: event.calm, durationMs: event.durationMs });
      },
      stop(event) {
        stops.push({ reason: event.reason });
      },
    };
    const snapshots: HotspotControllerSnapshot[] = [];
    const controller = createHotspotController({
      audio,
      document: null,
      initialPageId: 'page-3',
      motion,
      onSnapshot: (snapshot) => snapshots.push(snapshot),
      timers: fakeTimers.timers,
    });

    expect(anchor.preset.visualKey).toBe('daisy-sway-petals');
    expect(anchor.preset.calm.kind).toBe('static');
    expect(anchor.preset.calm.className).toContain('hotspot-response--calm-static');

    expect(controller.activate('page-3')).toBe(true);
    expect(controller.getSnapshot()).toMatchObject({
      active: true,
      calm: false,
      pageId: 'page-3',
      visualKey: 'daisy-sway-petals',
    });
    expect(starts[0]).toEqual({ calm: false, durationMs: anchor.preset.durationMs });
    expect(fakeTimers.pending()[0]?.delayMs).toBe(anchor.preset.durationMs);

    // Repeat activation cancels the prior response and starts a fresh one; no failure or lockout.
    expect(controller.activate('page-3')).toBe(true);
    expect(controller.getSnapshot().active).toBe(true);
    expect(starts).toHaveLength(2);
    expect(stops.some((stop) => stop.reason === 'repeat')).toBe(true);

    // Calm mode settles the active response without replay and uses the static calm variant.
    controller.setCalm(true);
    expect(controller.getSnapshot()).toMatchObject({
      active: false,
      calm: true,
      calmVariant: anchor.preset.calm,
    });
    expect(stops.at(-1)).toEqual({ reason: 'calm' });
    expect(controller.activate('page-3')).toBe(true);
    expect(controller.getSnapshot()).toMatchObject({
      active: true,
      calm: true,
      calmVariant: anchor.preset.calm,
    });
    expect(starts.at(-1)).toEqual({ calm: true, durationMs: anchor.preset.calm.durationMs });
    expect(fakeTimers.pending().at(-1)?.delayMs).toBe(anchor.preset.calm.durationMs);
    fakeTimers.runAll();
    expect(controller.getSnapshot().active).toBe(false);
    expect(audioEvents.filter((event) => event === 'play:page-3').length).toBe(3);
    expect(snapshots.length).toBeGreaterThan(0);
    controller.dispose();
  });

  it('documents the calm and reduced-motion static daisy response overrides', () => {
    expect(readerCss).toContain('.hotspot-response--calm-static');
    expect(readerCss).toContain(
      ".tap-hotspot-layer[data-hotspot-production='true'][data-hotspot-calm='true']",
    );
    expect(readerCss).toMatch(
      /@media \(prefers-reduced-motion: reduce\)\s*\{[\s\S]*?\.tap-hotspot-layer\[data-hotspot-production='true'\] \.hotspot-daisy__head/,
    );
  });
});
