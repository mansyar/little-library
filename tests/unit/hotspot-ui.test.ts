import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import type { Component } from 'svelte';
import { createServer, type ViteDevServer } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  HOTSPOT_PAGE_IDS,
  HOTSPOT_STAGE_HEIGHT,
  HOTSPOT_STAGE_WIDTH,
  LIBRARY_STORIES,
  getCoverPage,
  getEndPage,
  getHotspotPreset,
  getStoryPage,
  resolveHotspot,
} from '../../src/lib/reader/index.ts';
import type { HotspotPoint } from '../../src/lib/reader/index.ts';
import { UI_STRINGS } from '../../src/lib/ui-strings.ts';

const projectRoot = process.cwd();
const hotspotSource = readFileSync(
  join(projectRoot, 'src/components/reader/TapHotspot.svelte'),
  'utf8',
);
const storyPageSource = readFileSync(
  join(projectRoot, 'src/components/reader/StoryPageView.svelte'),
  'utf8',
);
const readerCss = readFileSync(join(projectRoot, 'src/styles/reader.css'), 'utf8');

interface HotspotViewportMetrics {
  readonly stageWidth: number;
  readonly stageHeight: number;
  readonly viewportWidth: number;
  readonly viewportHeight: number;
}

interface HotspotProjection {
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

type ProjectHotspot = (point: HotspotPoint, metrics: HotspotViewportMetrics) => HotspotProjection;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function textContent(markup: string): string {
  return markup.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]*>/g, '');
}

function hotspotButtonTag(markup: string): string {
  const match = markup.match(/<button[^>]*\bdata-hotspot-button\b[^>]*>/);
  if (match === null) {
    throw new Error('Expected a native hotspot button');
  }
  return match[0];
}

function readAttribute(tag: string, name: string): string {
  const match = tag.match(new RegExp(`\\b${escapeRegExp(name)}="([^"]*)"`));
  if (match === null || match[1] === undefined) {
    throw new Error(`Missing attribute ${name}`);
  }
  return match[1];
}

describe('hotspot projection helper', () => {
  let projectHotspot: ProjectHotspot;
  let targetSize: number;

  beforeAll(async () => {
    const vite = await createServer({
      configFile: false,
      appType: 'custom',
      cacheDir: 'node_modules/.vite/hotspot-ui-test',
      logLevel: 'silent',
      plugins: [svelte()],
      server: { middlewareMode: true },
    });
    try {
      const module = (await vite.ssrLoadModule('/src/components/reader/TapHotspot.svelte')) as {
        projectHotspot: ProjectHotspot;
        HOTSPOT_TARGET_SIZE: number;
      };
      projectHotspot = module.projectHotspot;
      targetSize = module.HOTSPOT_TARGET_SIZE;
    } finally {
      await vite.close();
    }
  }, 30_000);

  it('matches the stage xMidYMid slice fit at required viewports', () => {
    const viewports: readonly HotspotViewportMetrics[] = [
      { stageWidth: 1280, stageHeight: 800, viewportWidth: 1280, viewportHeight: 800 },
      { stageWidth: 1024, stageHeight: 768, viewportWidth: 1024, viewportHeight: 768 },
      { stageWidth: 390, stageHeight: 844, viewportWidth: 390, viewportHeight: 844 },
    ];

    expect(targetSize).toBeGreaterThanOrEqual(64);

    for (const metrics of viewports) {
      const scale = Math.max(
        metrics.stageWidth / HOTSPOT_STAGE_WIDTH,
        metrics.stageHeight / HOTSPOT_STAGE_HEIGHT,
      );
      const offsetX = (metrics.stageWidth - HOTSPOT_STAGE_WIDTH * scale) / 2;
      const offsetY = (metrics.stageHeight - HOTSPOT_STAGE_HEIGHT * scale) / 2;
      const half = targetSize / 2;
      const margin = 8;

      for (const pageId of HOTSPOT_PAGE_IDS) {
        const preset = getHotspotPreset(pageId);
        expect(preset).toBeDefined();
        if (!preset) {
          throw new Error(`Missing hotspot preset for ${pageId}`);
        }
        const projection = projectHotspot(preset.position, metrics);
        const expectedRawX = offsetX + preset.position.x * scale;
        const expectedRawY = offsetY + preset.position.y * scale;
        const minX = half + margin;
        const maxX = metrics.viewportWidth - half - margin;
        const minY = half + margin;
        const maxY = metrics.viewportHeight - half - margin;

        expect(projection.scale).toBeCloseTo(scale, 6);
        expect(projection.rawX).toBeCloseTo(expectedRawX, 6);
        expect(projection.rawY).toBeCloseTo(expectedRawY, 6);
        expect(projection.centerX).toBeCloseTo(clamp(expectedRawX, minX, maxX), 6);
        expect(projection.centerY).toBeCloseTo(clamp(expectedRawY, minY, maxY), 6);
        expect(projection.size).toBe(targetSize);
        expect(projection.size).toBeGreaterThanOrEqual(64);
        expect(projection.left).toBeCloseTo(projection.centerX - half, 6);
        expect(projection.top).toBeCloseTo(projection.centerY - half, 6);
        expect(projection.left).toBeGreaterThanOrEqual(0);
        expect(projection.top).toBeGreaterThanOrEqual(0);
        expect(projection.left + projection.size).toBeLessThanOrEqual(metrics.viewportWidth);
        expect(projection.top + projection.size).toBeLessThanOrEqual(metrics.viewportHeight);
        expect(projection.clampedX).toBe(expectedRawX !== projection.centerX);
        expect(projection.clampedY).toBe(expectedRawY !== projection.centerY);
      }
    }
  });
});

let vite: ViteDevServer;
let renderView: (typeof import('svelte/server'))['render'];
let StoryPageView: Component<Record<string, unknown>>;
let createStoryLiveStatus: (options: {
  setMessage: (message: string) => void;
  queue?: (callback: () => void) => void;
}) => {
  announce(caption: string): void;
  reset(): void;
  onVisibilityChange(hidden: boolean): void;
};
let CoverView: Component<Record<string, unknown>>;
let EndView: Component<Record<string, unknown>>;

describe('hotspot reader UI rendering', () => {
  beforeAll(async () => {
    vite = await createServer({
      configFile: false,
      appType: 'custom',
      cacheDir: 'node_modules/.vite/hotspot-ui-test',
      logLevel: 'silent',
      plugins: [svelte()],
      server: { middlewareMode: true },
    });
    const loadComponent = async <T>(path: string): Promise<T> => {
      const module = (await vite.ssrLoadModule(path)) as { default: T };
      return module.default;
    };
    const storyPageModule = (await vite.ssrLoadModule(
      '/src/components/reader/StoryPageView.svelte',
    )) as {
      default: Component<Record<string, unknown>>;
      createStoryLiveStatus: typeof createStoryLiveStatus;
    };
    StoryPageView = storyPageModule.default;
    createStoryLiveStatus = storyPageModule.createStoryLiveStatus;
    CoverView = await loadComponent('/src/components/reader/CoverView.svelte');
    EndView = await loadComponent('/src/components/reader/EndView.svelte');
    const serverModule = (await vite.ssrLoadModule('svelte/server')) as {
      render: (typeof import('svelte/server'))['render'];
    };
    renderView = serverModule.render;
  }, 30_000);

  afterAll(async () => {
    await vite?.close();
  });

  it('renders exactly one accessible native hotspot and one persistent caption on every story page', () => {
    const [story] = LIBRARY_STORIES;
    expect(story).toBeDefined();
    if (!story) return;

    for (let pageNumber = 1; pageNumber <= 8; pageNumber += 1) {
      const page = getStoryPage(story.manifest, pageNumber);
      expect(page, `page-${pageNumber}`).toBeDefined();
      if (!page) continue;
      const hotspot = resolveHotspot(page);
      expect(hotspot, `hotspot page-${pageNumber}`).not.toBeNull();
      if (!hotspot) continue;
      const preset = getHotspotPreset(hotspot.pageId);
      expect(preset).toBeDefined();
      if (!preset) continue;

      const { body } = renderView(StoryPageView, {
        props: { story, pageNumber, page },
      });

      expect(body.match(/<button[^>]*\bdata-hotspot-button\b[^>]*>/g) ?? []).toHaveLength(1);
      expect(body.match(/\bdata-story-tap-caption\b/g) ?? []).toHaveLength(1);
      expect(body.match(/\bdata-story-tap-status\b/g) ?? []).toHaveLength(1);

      const button = hotspotButtonTag(body);
      expect(button).toContain('type="button"');
      expect(readAttribute(button, 'aria-label')).toBe(hotspot.accessibleLabel);
      const captionId = `story-tap-caption-${hotspot.pageId}`;
      expect(readAttribute(button, 'aria-describedby')).toBe(captionId);

      expect(body).toMatch(
        new RegExp(
          `<p class="reader-caption story-tap-caption" id="${escapeRegExp(captionId)}"[^>]*data-story-tap-caption`,
        ),
      );
      expect(textContent(body)).toContain(hotspot.caption);
      expect(body).toContain('aria-live="polite"');
      expect(body).toContain('aria-atomic="true"');
      expect(body).not.toMatch(/<[^>]*story-tap-status[^>]*role="status"/);
      expect(body).toContain(`data-hotspot-page="${hotspot.pageId}"`);
      expect(body).toContain(`data-hotspot-visual="${preset.visualKey}"`);
      expect(body).toContain('data-hotspot-cue');
      expect(body).toContain(preset.cueClassName);

      expect(body).toMatch(/<svg[\s\S]*?aria-hidden="true"[\s\S]*?focusable="false"/);
      expect(body).toContain('viewBox="0 0 1600 1000"');
      expect(body).toContain('preserveAspectRatio="xMidYMid slice"');
      expect(body).not.toContain('data-hotspot-response');
      expect(body).toContain('class="reader-body story-read-aloud"');
      expect(textContent(body)).toContain(page.readAloud);
    }
  });

  it('renders no hotspot or caption on cover and end views', () => {
    const [story] = LIBRARY_STORIES;
    expect(story).toBeDefined();
    if (!story) return;
    const endPage = getEndPage(story.manifest);
    expect(endPage).toBeDefined();
    if (!endPage) return;
    expect(getCoverPage(story.manifest)).toBeDefined();

    const cover = renderView(CoverView, {
      props: { story, continueTarget: null },
    }).body;
    expect(cover).not.toContain('tap-hotspot-layer');
    expect(cover).not.toContain('data-hotspot-button');
    expect(cover).not.toContain('story-tap-caption');
    expect(cover).not.toContain('story-tap-status');

    const end = renderView(EndView, {
      props: { story, endPage },
    }).body;
    expect(end).not.toContain('tap-hotspot-layer');
    expect(end).not.toContain('data-hotspot-button');
    expect(end).not.toContain('story-tap-caption');
    expect(end).not.toContain('story-tap-status');
  });

  it('reflects calm mode on the hotspot shell and keeps Sound-off neutral', () => {
    const [story] = LIBRARY_STORIES;
    expect(story).toBeDefined();
    if (!story) return;
    const page = getStoryPage(story.manifest, 1);
    expect(page).toBeDefined();
    if (!page) return;

    const normal = renderView(StoryPageView, {
      props: { story, pageNumber: 1, page, calm: false, soundEnabled: false },
    }).body;
    expect(normal).toContain('data-hotspot-calm="false"');
    expect(normal).toContain(`aria-label="${UI_STRINGS.hotspot.regionLabel}"`);
    expect(normal).not.toContain('aria-pressed="false" data-hotspot');

    const calm = renderView(StoryPageView, {
      props: { story, pageNumber: 1, page, calm: true },
    }).body;
    expect(calm).toContain('data-hotspot-calm="true"');
    expect(calm).not.toContain('hotspot-response');
  });

  it('re-announces captions through the polite live region on every activation', () => {
    expect(hotspotSource).toContain('onAnnounce(hotspot.caption)');
    expect(storyPageSource).toContain('aria-live="polite"');
    expect(storyPageSource).toContain('aria-atomic="true"');
    expect(storyPageSource).not.toContain('role="status"');
    expect(storyPageSource).toContain('queueMicrotask');
    expect(storyPageSource).toContain('options.setMessage(caption)');
    expect(storyPageSource).toContain("from '../../lib/motion/index.ts'");
    expect(storyPageSource).toContain('subscribeDocumentVisibility((hidden) => {');
    expect(storyPageSource).toContain('liveStatus.onVisibilityChange(hidden)');
  });

  it('clears the live status and invalidates pending announcements when the document hides', () => {
    const messages: string[] = [];
    const queued: Array<() => void> = [];
    const status = createStoryLiveStatus({
      setMessage: (message) => messages.push(message),
      queue: (callback) => queued.push(callback),
    });

    status.announce('Butterfly flutters to the flower.');
    expect(messages).toEqual(['']);
    expect(queued).toHaveLength(1);

    // Hiding before the microtask runs cancels the pending announcement.
    status.onVisibilityChange(true);
    expect(messages).toEqual(['', '']);
    queued.shift()?.();
    expect(messages).toEqual(['', '']);

    // Returning to visible does not replay the cancelled caption.
    status.onVisibilityChange(false);
    expect(messages).toEqual(['', '']);

    status.announce('Bluebird bobs to the notes.');
    queued.shift()?.();
    expect(messages).toEqual(['', '', '', 'Bluebird bobs to the notes.']);

    // Hiding after an announcement clears the visible polite status text.
    status.onVisibilityChange(true);
    expect(messages.at(-1)).toBe('');

    // A later activation after returning still reaches the live region.
    status.onVisibilityChange(false);
    status.announce('Daisy sways its petals.');
    queued.shift()?.();
    expect(messages.at(-1)).toBe('Daisy sways its petals.');
  });

  it('ships all eight response visuals, calm equivalents and decorative-only SVG', () => {
    const visualKeys = [
      'butterfly-flutter',
      'bluebird-bob-notes',
      'daisy-sway-petals',
      'oak-leaf-drift',
      'snail-peek-sparkles',
      'bell-flower-swing-rings',
      'daisy-basket-shower',
      'clover-glow-sparkles',
    ] as const;

    const presetVisualKeys = HOTSPOT_PAGE_IDS.map((pageId) => getHotspotPreset(pageId)?.visualKey);
    expect(presetVisualKeys.toSorted()).toEqual([...visualKeys].toSorted());

    for (const key of visualKeys) {
      expect(hotspotSource).toContain(`visualKey === '${key}'`);
    }
    expect(hotspotSource).toContain('data-hotspot-response');
    expect(hotspotSource).toContain('hotspot-response--running');
    const calmKinds = new Set(
      HOTSPOT_PAGE_IDS.map((pageId) => getHotspotPreset(pageId)?.calm.kind),
    );
    expect(calmKinds).toEqual(new Set(['static', 'held']));
    for (const pageId of HOTSPOT_PAGE_IDS) {
      const preset = getHotspotPreset(pageId);
      expect(preset?.calm.className).toContain(`hotspot-response--calm-${preset?.calm.kind}`);
    }
    expect(hotspotSource).not.toMatch(/<text[\s>]/i);
    expect(hotspotSource).not.toMatch(/<img[\s>]/i);
    expect(hotspotSource).not.toMatch(/lib\/art|\.\.\/art\//);
    expect(hotspotSource).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(hotspotSource).not.toMatch(/\brgba?\(/i);

    for (const visualClass of [
      'butterfly',
      'bluebird',
      'daisy',
      'oak',
      'snail',
      'bell',
      'basket',
      'clover',
    ]) {
      expect(hotspotSource).toContain(`hotspot-visual--${visualClass}`);
    }
    for (const selector of [
      '.hotspot-response--calm-static',
      '.hotspot-response--calm-held',
      '.hotspot-cue__shimmer',
      ".tap-hotspot-layer[data-hotspot-calm='true']",
    ]) {
      expect(readerCss.includes(selector)).toBe(true);
    }
    expect(readerCss).toMatch(/@keyframes hotspot-/);
    expect(readerCss).toMatch(/@media \(prefers-reduced-motion: reduce\)\s*\{[\s\S]*\.tap-hotspot/);
    expect(readerCss).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(readerCss).not.toMatch(/\brgba?\(/i);
  });
});
