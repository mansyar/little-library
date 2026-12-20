import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import type { Component } from 'svelte';
import { createServer, type ViteDevServer } from 'vite';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { PARALLAX_LAYERS } from '../../src/lib/motion/index.ts';
import { getProductionScene, listProductionSceneKeys } from '../../src/lib/art/index.ts';
import {
  IDLE_AUDIO_SNAPSHOT,
  LIBRARY_STORIES,
  adaptProductionSceneForReader,
  createProductionRigMotion,
  deriveProductionRigPlacements,
  deriveProductionRigResponse,
  findStoryNarration,
  getPageSentences,
  getPaintedArtScene,
  getProductionHotspotAnchor,
  getProductionHotspotPreset,
  getProductionStageScene,
  getStoryPage,
  getStoryPageNavigation,
  type NarrationControlsView,
} from '../../src/lib/reader/index.ts';
import {
  listProductionRigSelectors,
  type RigAnimateFn,
} from '../../src/lib/reader/production-rig.ts';
import { UI_STRINGS } from '../../src/lib/ui-strings.ts';

const readerCss = readFileSync(join(process.cwd(), 'src/styles/reader.css'), 'utf8');
const indexHtml = readFileSync(join(process.cwd(), 'index.html'), 'utf8');
const inlineTemplateId = 'production-scene-tortoise-and-hare-page-3';
const inlineTemplates = [
  ...indexHtml.matchAll(
    /<template id="(production-scene-[^"]+)" data-production-scene-template data-story-id="([^"]+)" data-page-id="([^"]+)">([\s\S]*?)<\/template>/g,
  ),
].map((match) => ({
  id: match[1] ?? '',
  storyId: match[2] ?? '',
  pageId: match[3] ?? '',
  innerHTML: match[4] ?? '',
}));
const inlineMetaById = new Map(
  [
    ...indexHtml.matchAll(
      /<script id="(production-scene-[^"]+-meta)" data-production-scene-meta type="application\/json">([\s\S]*?)<\/script>/g,
    ),
  ].map((match) => [match[1] ?? '', match[2] ?? '']),
);
const inlineTemplateHtml =
  inlineTemplates.find((template) => template.id === inlineTemplateId)?.innerHTML ?? '';
const inlineMetaJson = inlineMetaById.get(`${inlineTemplateId}-meta`) ?? '';

function textContent(markup: string): string {
  return markup.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]*>/g, '');
}

function expandSelfClosingTags(markup: string): string {
  return markup.replace(
    /<([A-Za-z][\w:-]*)\b((?:[^>"']|"[^"]*"|'[^']*')*?)\s*\/>/g,
    (_match, tagName: string, attributes: string) => `<${tagName}${attributes}></${tagName}>`,
  );
}

beforeAll(() => {
  const stubTemplates = inlineTemplates.map((template) => ({
    id: template.id,
    dataset: {
      productionSceneTemplate: '',
      storyId: template.storyId,
      pageId: template.pageId,
    },
    innerHTML: template.innerHTML,
  }));
  vi.stubGlobal('document', {
    querySelectorAll: (selector: string) =>
      selector === 'template[data-production-scene-template]' ? stubTemplates : [],
    getElementById: (id: string) => {
      const metaText = inlineMetaById.get(id);
      return metaText === undefined ? null : { textContent: metaText };
    },
  });
});

afterAll(() => {
  vi.unstubAllGlobals();
});

describe('reader production scene adapter and hotspot anchor', () => {
  it('keeps the inline app-shell template and metadata in sync with the composed production scene', () => {
    const composed = getProductionScene('tortoise-and-hare-page-3');
    expect(composed).toBeDefined();
    if (composed === undefined) return;
    const adapted = adaptProductionSceneForReader(composed);
    const { svg, ...meta } = adapted;
    const expectedSvg = expandSelfClosingTags(svg).replace(
      ' data-ambient-drift ',
      ' data-ambient-drift="" ',
    );
    if (inlineTemplateHtml !== expectedSvg) {
      throw new Error(
        'Inline Page 3 template is stale. Run `pnpm build:production-scene` to regenerate index.html.',
      );
    }
    expect(inlineTemplateHtml).toBe(expectedSvg);
    if (inlineMetaJson === undefined) {
      throw new Error(
        'Inline Page 3 metadata is missing. Run `pnpm build:production-scene` to regenerate index.html.',
      );
    }
    if (JSON.stringify(JSON.parse(inlineMetaJson)) !== JSON.stringify(meta)) {
      throw new Error(
        'Inline Page 3 metadata is stale. Run `pnpm build:production-scene` to regenerate index.html.',
      );
    }
    expect(JSON.parse(inlineMetaJson)).toEqual(meta);
  });

  it('composes every configured rig selector into scene metadata and the inline template', () => {
    const scene = getProductionScene('tortoise-and-hare-page-3');
    expect(scene).toBeDefined();
    if (scene === undefined) return;
    const staged = getProductionStageScene('tortoise-and-hare', 'page-3');
    expect(staged).not.toBeNull();
    const composedKeys = new Set(
      scene.rigGroups.map((group) => `${group.placementId}:${group.group}`),
    );
    const selectors = listProductionRigSelectors();
    expect(selectors.length).toBeGreaterThan(0);
    for (const selector of selectors) {
      const key = /^\[data-rig-group="([^"]+)"\]$/.exec(selector)?.[1];
      if (key === undefined) throw new Error(`Malformed configured rig selector: ${selector}`);
      if (!composedKeys.has(key)) {
        throw new Error(`Missing from composed scene: ${selector}`);
      }
      if (!scene.svg.includes(`data-rig-group="${key}"`)) {
        throw new Error(`Missing from composed SVG: ${selector}`);
      }
      if (!inlineTemplateHtml?.includes(`data-rig-group="${key}"`)) {
        throw new Error(
          `Inline Page 3 template is stale and missing ${selector}. Run \`pnpm build:production-scene\` to regenerate index.html.`,
        );
      }
      if (
        !staged?.rigGroups.some(
          (group) => `[data-rig-group="${group.placementId}:${group.group}"]` === selector,
        )
      ) {
        throw new Error(`Missing from adapted reader scene: ${selector}`);
      }
      expect(composedKeys.has(key)).toBe(true);
      expect(scene.svg).toContain(`data-rig-group="${key}"`);
      expect(inlineTemplateHtml).toContain(`data-rig-group="${key}"`);
      expect(staged).not.toBeNull();
    }
    const inlineRigGroupCount = inlineTemplateHtml?.match(/data-rig-group="/g)?.length ?? 0;
    expect(inlineRigGroupCount).toBe(scene.metrics.rigGroupCount);
  });

  it('resolves every production view (library, cover, story pages, end) and falls back to null for unknown scenes', () => {
    const scene = getProductionStageScene('tortoise-and-hare', 'page-3');
    expect(scene).not.toBeNull();
    expect(scene).toBe(getProductionStageScene('tortoise-and-hare', 'page-3'));
    expect(scene?.sceneKey).toBe('tortoise-and-hare-page-3');
    expect(scene?.storyId).toBe('tortoise-and-hare');
    expect(scene?.pageId).toBe('page-3');
    expect(scene?.kitId).toBe('tortoise-and-hare');
    expect(scene?.lighting).toBe('midday');
    expect(scene?.viewBox).toBe('0 0 1600 1000');

    expect(listProductionSceneKeys()).toHaveLength(11);
    for (const sceneKey of listProductionSceneKeys()) {
      const composed = getProductionScene(sceneKey);
      expect(composed).toBeDefined();
      if (composed === undefined) continue;
      const staged = getProductionStageScene(composed.storyId, composed.pageId);
      expect(staged).not.toBeNull();
      expect(staged?.sceneKey).toBe(sceneKey);
      expect(staged?.storyId).toBe(composed.storyId);
      expect(staged?.pageId).toBe(composed.pageId);
      expect(staged?.svg).toContain(`data-production-scene="${sceneKey}"`);
      expect(staged?.svg).toContain('preserveAspectRatio="xMidYMid slice"');
      expect(staged?.svg.match(/data-ambient-drift/g)).toHaveLength(1);
      for (const layer of staged?.layers ?? []) {
        expect(staged?.svg).toContain(`data-layer="${layer.layer}" data-parallax="${layer.layer}"`);
      }
    }

    for (const [storyId, pageId] of [
      ['unknown-story', 'page-3'],
      ['tortoise-and-hare', 'page-99'],
      ['', 'page-3'],
      ['tortoise-and-hare', ''],
    ] as const) {
      expect(getProductionStageScene(storyId, pageId)).toBeNull();
    }
  });

  it('derives ambient rig placements and hotspot responses for every production view', () => {
    for (const sceneKey of listProductionSceneKeys()) {
      const composed = getProductionScene(sceneKey);
      expect(composed).toBeDefined();
      if (composed === undefined) continue;
      const staged = getProductionStageScene(composed.storyId, composed.pageId);
      expect(staged).not.toBeNull();
      if (staged === null) continue;
      const placements = deriveProductionRigPlacements(staged);
      for (const placement of placements) {
        for (const gesture of placement.gestures) {
          expect(staged.svg).toContain(
            `data-rig-group="${placement.placementId}:${gesture.group}"`,
          );
        }
      }
      const response = deriveProductionRigResponse(staged);
      const expectedPlacementId = staged.hotspot?.placementId ?? null;
      expect(response?.placementId ?? null).toBe(expectedPlacementId);
      expect(
        response === null ||
          staged.svg.includes(`data-rig-group="${response.placementId}:${response.group}"`),
      ).toBe(true);
    }

    const page1 = getProductionStageScene('tortoise-and-hare', 'page-1');
    expect(page1).not.toBeNull();
    if (page1 === null) return;
    const response = deriveProductionRigResponse(page1);
    expect(response).not.toBeNull();
    if (response === null) return;

    const animatedTargets: Element[] = [];
    const animate: RigAnimateFn = (target) => {
      animatedTargets.push(target);
      return { cancel() {}, finished: Promise.resolve() };
    };
    const fakeElement = {
      removeAttribute: () => {},
      setAttribute: () => {},
      style: { removeProperty: () => {} },
    } as unknown as Element;
    const root = {
      querySelector: () => fakeElement,
    } as unknown as ParentNode;
    const rig = createProductionRigMotion({
      animate,
      placements: deriveProductionRigPlacements(page1),
      responses: { 'page-1': response },
      root: () => root,
    });
    rig.triggerResponse('page-1');
    expect(animatedTargets).toHaveLength(1);
    expect(rig.getState().activePlacementId).toBe(response.placementId);
    expect(rig.getState().activeResponse).toBe(true);

    rig.setCalm(true);
    rig.triggerResponse('page-1');
    expect(animatedTargets).toHaveLength(1);

    rig.setCalm(false);
    rig.suspend();
    rig.triggerResponse('page-1');
    expect(animatedTargets).toHaveLength(1);
    expect(rig.getState().suspended).toBe(true);
    rig.dispose();
  });

  it('adapts layer parallax names, ambient drift, decorative semantics and pivots without rasters', () => {
    const scene = getProductionStageScene('tortoise-and-hare', 'page-3');
    expect(scene).not.toBeNull();
    if (scene === null) return;

    expect(scene.svg.startsWith('<svg class="production-scene-art"')).toBe(true);
    expect(scene.svg).toContain('preserveAspectRatio="xMidYMid slice"');
    expect(scene.svg).toContain('aria-hidden="true"');
    expect(scene.svg).toContain('focusable="false"');
    expect(scene.svg).toContain('data-production-scene="tortoise-and-hare-page-3"');
    expect(scene.svg).toContain('role="presentation"');
    const rootTag = scene.svg.slice(0, scene.svg.indexOf('>') + 1);
    expect(rootTag).not.toContain('role="img"');
    expect(scene.svg).toContain('viewBox="0 0 1600 1000"');

    expect(scene.layers.map((layer) => layer.layer)).toEqual([...PARALLAX_LAYERS]);
    for (const layer of scene.layers) {
      expect(scene.svg).toContain(
        `data-scene-layer="${layer.layer}" data-layer="${layer.layer}" data-parallax="${layer.layer}"`,
      );
      expect(scene.svg).not.toContain(`data-parallax="${layer.parallax}"`);
    }
    expect(scene.svg).toMatch(/<g data-ambient-drift(?:="")? data-scene-placement="light-midday"/);
    expect(scene.svg.match(/data-ambient-drift/g)).toHaveLength(1);

    expect(scene.svg).toContain('data-rig-group="daisy-patch:bloom-center"');
    expect(scene.svg).toMatch(
      /<g[^>]*data-rig-group="daisy-patch:bloom-center"[^>]*style="transform-box: view-box; transform-origin: 150px 82px"/,
    );
    expect(scene.svg).toMatch(
      /<g[^>]*data-rig-group="hare:head"[^>]*style="transform-box: view-box; transform-origin: 170px 160px"/,
    );

    expect(scene.svg).not.toMatch(/<text[\s>]/i);
    expect(scene.svg).not.toMatch(/<image[\s>]/i);
    expect(scene.svg).not.toMatch(/<script[\s>]/i);
    expect(scene.svg).not.toMatch(/\son[a-z]+\s*=/i);
    expect(scene.svg.replaceAll('xmlns="http://www.w3.org/2000/svg"', '')).not.toMatch(
      /https?:\/\//i,
    );
    expect(scene.svg).not.toContain('data:image');
    expect(scene.metrics.animatedPlacementCount).toBe(6);
    expect(scene.metrics.animatedRigGroupCount).toBe(30);
    expect(scene.metrics.rigGroupCount).toBe(36);
    expect(scene.metrics.maxConcurrentAnimatedGroups).toBe(1);
    expect(scene.metrics.elementCount).toBeLessThanOrEqual(1500);
  });

  it('throws when adapting malformed production scene markup', () => {
    const raw = getProductionScene('tortoise-and-hare-page-3');
    expect(raw).toBeDefined();
    if (raw === undefined) return;
    expect(() => adaptProductionSceneForReader({ ...raw, svg: '<div></div>' })).toThrow(/svg root/);
    expect(() =>
      adaptProductionSceneForReader({
        ...raw,
        svg: raw.svg.replace('data-scene-layer="sky"', 'data-scene-layer="missing"'),
      }),
    ).toThrow(/reader parallax hook/);
  });

  it('re-anchors the Page 3 daisy hotspot to the composed production placement within the safe zone', () => {
    const anchor = getProductionHotspotAnchor('tortoise-and-hare', 'page-3');
    expect(anchor).not.toBeNull();
    if (anchor === null) return;
    expect(anchor).toBe(getProductionHotspotAnchor('tortoise-and-hare', 'page-3'));
    expect(anchor.pageId).toBe('page-3');
    expect(anchor.placementId).toBe('daisy-patch');
    expect(anchor.selector).toBe('[data-scene-placement="daisy-patch"]');
    expect(anchor.label).toBe('Three-daisy patch');
    expect(anchor.position).toEqual({ x: 1000, y: 760 });
    expect(anchor.safeZone).toEqual({ height: 1000, width: 1600, x: 120, y: 0 });
    expect(anchor.preset).toBe(getProductionHotspotPreset('tortoise-and-hare', 'page-3'));
    expect(anchor.preset.position).toEqual({ x: 1000, y: 760 });
    expect(anchor.preset.visualKey).toBe('daisy-sway-petals');
    expect(anchor.preset.cueClassName).toBe('hotspot-cue hotspot-cue--page-3');
    expect(anchor.preset.calm.kind).toBe('static');

    expect(getProductionHotspotAnchor('unknown-story', 'page-3')).toBeNull();
    expect(getProductionHotspotAnchor('tortoise-and-hare', 'cover')).toBeNull();
  });

  it('re-anchors every story-page hotspot to its composed production placement inside the safe zone', () => {
    const expectedVisualKeys: Record<string, string> = {
      'page-1': 'butterfly-flutter',
      'page-2': 'bluebird-bob-notes',
      'page-4': 'oak-leaf-drift',
      'page-5': 'snail-peek-sparkles',
      'page-6': 'bell-flower-swing-rings',
      'page-7': 'daisy-basket-shower',
      'page-8': 'clover-glow-sparkles',
    };
    for (const [pageId, visualKey] of Object.entries(expectedVisualKeys)) {
      const anchor = getProductionHotspotAnchor('tortoise-and-hare', pageId);
      expect(anchor).not.toBeNull();
      if (anchor === null) continue;
      const composed = getProductionScene(`tortoise-and-hare-${pageId}`);
      expect(composed?.hotspot).toBeDefined();
      expect(anchor.placementId).toBe(composed?.hotspot?.placementId);
      expect(anchor.position).toEqual({ x: composed?.hotspot?.x, y: composed?.hotspot?.y });
      expect(anchor.position.x).toBeGreaterThanOrEqual(120);
      expect(anchor.position.x).toBeLessThanOrEqual(1480);
      expect(anchor.position.y).toBeGreaterThanOrEqual(0);
      expect(anchor.position.y).toBeLessThanOrEqual(1000);
      expect(anchor.preset.visualKey).toBe(visualKey);
      expect(anchor.preset.position).toEqual(anchor.position);
      expect(getProductionHotspotPreset('tortoise-and-hare', pageId)).toBe(anchor.preset);
    }
  });
});

describe('production Story Page 3 reader rendering', () => {
  let vite: ViteDevServer;
  let renderView: (typeof import('svelte/server'))['render'];
  let StoryPageView: Component<Record<string, unknown>>;

  beforeAll(async () => {
    vite = await createServer({
      configFile: false,
      appType: 'custom',
      cacheDir: 'node_modules/.vite/reader-production-scene-test',
      logLevel: 'silent',
      plugins: [svelte()],
      server: { middlewareMode: true },
    });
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

  it('renders the painted stage on Page 3 while preserving overlay copy and hotspot contracts', () => {
    const [story] = LIBRARY_STORIES;
    expect(story).toBeDefined();
    if (story === undefined) return;
    const page3 = getStoryPage(story.manifest, 3);
    expect(page3).toBeDefined();
    if (page3 === undefined) return;

    const body = renderView(StoryPageView, {
      props: { page: page3, pageNumber: 3, story },
    }).body;

    expect(body).toContain('class="reader-view story-view story-view--production"');
    expect(body).toContain('data-painted-stage="true"');
    expect(body).toContain('data-production-stage="false"');
    expect(body).toContain('class="painted-stage"');
    expect(body).toContain('data-painted-stage="tortoise-and-hare-page-3"');
    expect(body).toContain('class="painted-stage__image"');
    expect(body).toContain('src="/art/tortoise-and-hare/page-3.webp"');
    expect(body).toContain('width="1600"');
    expect(body).toContain('height="1000"');
    expect(body).not.toContain('class="production-scene"');
    expect(body).not.toContain('class="production-scene-art"');
    expect(body).not.toContain('class="reader-stage-art"');
    expect(body).toContain('data-painted-drift');
    expect(body).toContain('data-painted-parallax');
    expect(body).toContain('data-painted-overlay="petals"');

    expect(body).toContain('class="reader-body story-read-aloud"');
    expect(textContent(body)).toContain(page3.readAloud);
    expect(body).toContain('data-story-tap-caption');
    expect(body).toContain(page3.tapMoment.caption);
    expect(body).toContain('data-story-tap-status');
    expect(body).toContain('aria-live="polite"');
    expect(body).toContain('aria-atomic="true"');
    expect(body).toContain(`aria-label="${page3.tapMoment.accessibleLabel}"`);
    expect(body).toContain('aria-describedby="story-tap-caption-page-3"');
    expect(body).toContain('data-hotspot-production="true"');
    expect(body).toContain('data-hotspot-anchor="daisy-patch"');
    expect(body).toContain('data-hotspot-visual="daisy-sway-petals"');
    expect(body).toContain('data-hotspot-cue');
    expect(body.match(/data-hotspot-button/g)).toHaveLength(1);
    expect(body).not.toContain('data-hotspot-response');
    expect(body).not.toMatch(/<text[\s>]/i);
    expect(body.replaceAll('xmlns="http://www.w3.org/2000/svg"', '')).not.toMatch(/https?:\/\//i);
  });

  it('keeps read-along highlights, narration controls and Back/Next navigation readable alongside the Page 3 hotspot', () => {
    const [story] = LIBRARY_STORIES;
    expect(story).toBeDefined();
    if (story === undefined) return;
    const page3 = getStoryPage(story.manifest, 3);
    expect(page3).toBeDefined();
    if (page3 === undefined) return;

    const narration: NarrationControlsView = {
      available: true,
      onListen() {},
      onReplay() {},
      onToggleSound() {},
      snapshot: { ...IDLE_AUDIO_SNAPSHOT, activePageId: 'page-3', state: 'playing' },
    };
    const narrationManifest = findStoryNarration(story.id);
    expect(narrationManifest).not.toBeUndefined();
    if (narrationManifest === undefined) return;
    const sentences = getPageSentences(narrationManifest, page3.id);
    const firstSentence = sentences[0];
    const firstWord = firstSentence?.words[0]?.text ?? '';
    expect(firstWord.length).toBeGreaterThan(0);
    const navigation = getStoryPageNavigation(story.id, 3);
    const body = renderView(StoryPageView, {
      props: {
        currentSentenceId: firstSentence?.id ?? null,
        currentWordIndex: 0,
        narration,
        narrationSentences: sentences,
        page: page3,
        pageNumber: 3,
        soundEnabled: true,
        story,
      },
    }).body;

    expect(body).toContain('story-read-aloud__word--active');
    expect(body).toMatch(
      new RegExp(
        `story-read-aloud__word--active[^>]*>${firstWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}<`,
      ),
    );
    expect(body).toContain(UI_STRINGS.narration.controlsLabel);
    expect(body).toContain(UI_STRINGS.narration.pauseLabel);
    expect(body).toContain(UI_STRINGS.narration.replayLabel);
    expect(body).toContain(UI_STRINGS.narration.sound);
    expect(body).toContain('reader-actions story-controls');
    expect(body).toContain(`href="${navigation.back.href}"`);
    expect(body).toContain(`href="${navigation.next.href}"`);
    expect(body).toContain('data-story-tap-caption');
    expect(body).toContain('data-story-tap-status');
    expect(body).toContain('data-hotspot-button');
    expect(body).toContain('data-hotspot-production="true"');
    expect(body).not.toContain('disabled');
  });

  it('renders painted stages with anchored hotspots on every Story Page', () => {
    const [story] = LIBRARY_STORIES;
    if (story === undefined) return;
    for (const pageNumber of [1, 2, 4, 5, 6, 7, 8] as const) {
      const page = getStoryPage(story.manifest, pageNumber);
      expect(page).toBeDefined();
      if (page === undefined) continue;
      const sceneKey = `tortoise-and-hare-page-${pageNumber}`;
      const paintedScene = getPaintedArtScene('tortoise-and-hare', sceneKey);
      expect(paintedScene?.hotspot).toBeDefined();
      const body = renderView(StoryPageView, {
        props: { page, pageNumber, story },
      }).body;
      expect(body).toContain('story-view--production');
      expect(body).toContain('data-painted-stage="true"');
      expect(body).toContain('data-production-stage="false"');
      expect(body).toContain(`data-painted-stage="${sceneKey}"`);
      expect(body).toContain(`src="/art/tortoise-and-hare/page-${pageNumber}.webp"`);
      expect(body).not.toContain('class="production-scene-art"');
      expect(body).not.toContain('reader-stage-art');
      expect(body).toContain('data-hotspot-production="true"');
      expect(body).toContain(
        `data-hotspot-anchor="${paintedScene?.hotspot?.placementId ?? 'missing'}"`,
      );
      expect(body).toContain(`aria-label="${page.tapMoment.accessibleLabel}"`);
      expect(body).toContain('class="reader-body story-read-aloud"');
      expect(textContent(body)).toContain(page.readAloud);
    }
  });

  it('keeps production overlay scrims and calm hot-spot overrides token-driven in reader CSS', () => {
    expect(readerCss).toContain('.production-scene');
    expect(readerCss).toContain('.production-scene > svg');
    expect(readerCss).toContain('.story-view--production .reader-overlay--story');
    expect(readerCss).toContain('.story-view--production .reader-topbar__cluster');
    expect(readerCss).toContain('color-mix(in srgb, var(--art-ui-surface)');
    expect(readerCss).toContain(".tap-hotspot-layer[data-hotspot-production='true']");
    expect(readerCss).toContain('.hotspot-visual--production-daisies .hotspot-daisy__head');
    expect(readerCss).toContain(
      ".tap-hotspot-layer[data-hotspot-production='true'][data-hotspot-calm='true'] .hotspot-daisy__head",
    );
    expect(readerCss).toContain('@media (prefers-reduced-motion: reduce)');
    expect(readerCss).toContain(".production-scene [data-rig-group][data-rig-active='true']");
    expect(readerCss).not.toMatch(/\.production-scene \[data-rig-group\]\s*\{/);
    expect(readerCss).not.toContain(":root[data-calm='true'] .production-scene [data-rig-group]");
    expect(readerCss).not.toMatch(/@import\s+url\(/i);
  });
});
