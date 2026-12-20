import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PARALLAX_LAYERS } from '../../src/lib/motion/index.ts';

const projectRoot = process.cwd();
const readerComponentDir = join(projectRoot, 'src/components/reader');
const readerComponents = readdirSync(readerComponentDir)
  .filter((name) => name.endsWith('.svelte'))
  .toSorted();

interface SourceFile {
  readonly path: string;
  readonly content: string;
}

const appSource: SourceFile = {
  path: 'src/App.svelte',
  content: readFileSync(join(projectRoot, 'src/App.svelte'), 'utf8'),
};
const componentSources: SourceFile[] = readerComponents.map((name) => ({
  path: `src/components/reader/${name}`,
  content: readFileSync(join(readerComponentDir, name), 'utf8'),
}));
const readerCss: SourceFile = {
  path: 'src/styles/reader.css',
  content: readFileSync(join(projectRoot, 'src/styles/reader.css'), 'utf8'),
};
const approvedProductionSources: SourceFile[] = [
  'src/lib/reader/production-scene.ts',
  'src/lib/reader/production-hotspot.ts',
  'src/lib/reader/production-rig.ts',
  'src/lib/reader/painted-art.ts',
  'src/lib/reader/painted-motion.ts',
  'src/components/reader/production-stage-motion.ts',
  'src/components/reader/painted-stage-motion.ts',
  'src/lib/motion/rig.ts',
].map((path) => ({
  path,
  content: readFileSync(join(projectRoot, path), 'utf8'),
}));
const allSources = [appSource, ...componentSources, readerCss];
const styledSources = [...allSources, ...approvedProductionSources];

function expectNoMatch(source: SourceFile, pattern: RegExp): void {
  const match = source.content.match(pattern);
  if (match !== null) {
    throw new Error(`${source.path} must not match ${String(pattern)} (found ${match[0]})`);
  }
}

function expectMatch(source: SourceFile, pattern: RegExp): void {
  if (!pattern.test(source.content)) {
    throw new Error(`${source.path} must match ${String(pattern)}`);
  }
}

describe('reader art and token discipline', () => {
  it('defines every consumed CSS custom property in the token files', () => {
    const tokenSources = [
      readFileSync(join(projectRoot, 'src/styles/tokens.css'), 'utf8'),
      readFileSync(join(projectRoot, 'src/styles/art-tokens.css'), 'utf8'),
    ].join('\n');
    const definedTokens = new Set(
      [...tokenSources.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((match) => match[1]),
    );

    let usageCount = 0;
    for (const source of styledSources) {
      for (const match of source.content.matchAll(/var\((--[a-z0-9-]+)(?:\s*,[^)]*)?\)/g)) {
        const token = match[1];
        if (token === undefined || !definedTokens.has(token)) {
          throw new Error(`${source.path} uses undefined token ${token ?? ''}`);
        }
        usageCount += 1;
      }
    }
    expect(usageCount).toBeGreaterThan(0);
  });

  it('uses no raw palette hex or rgb() colors in the shell, components or reader CSS', () => {
    expect(styledSources.length).toBeGreaterThan(0);
    for (const source of styledSources) {
      expectNoMatch(source, /#[0-9a-f]{3,8}\b/i);
      expectNoMatch(source, /\brgba?\(/i);
    }
  });

  it('allows only approved production scene modules onto the reader stage path', () => {
    const productionScene = approvedProductionSources.find((source) =>
      source.path.endsWith('/production-scene.ts'),
    );
    expect(productionScene?.content ?? '').toContain('import type {');
    expect(productionScene?.content ?? '').toContain("from '../art/index.ts'");
    expect(productionScene?.content ?? '').not.toMatch(
      /^import\s+\{[\s\S]*?\}\s+from\s+'\.\.\/art\/index\.ts'/m,
    );
    expect(productionScene?.content ?? '').toContain('data-production-scene-template');
    expect(productionScene?.content ?? '').toContain('data-layer=');
    expect(productionScene?.content ?? '').toContain('data-parallax=');
    expect(productionScene?.content ?? '').toContain('data-ambient-drift');
    expect(productionScene?.content ?? '').toContain('aria-hidden="true"');

    for (const source of approvedProductionSources) {
      expectNoMatch(source, /<text[\s>]/i);
      expectNoMatch(source, /<img[\s>]/i);
      expectNoMatch(source, /data:image/i);
      expectNoMatch(source, /\.(?:png|jpe?g|webp)['")]/i);
      expectNoMatch(source, /START_SCREEN_COPY|lib\/content/);
      expectNoMatch(source, /\bfetch\s*\(|XMLHttpRequest|new\s+Image\s*\(/);
      expectNoMatch(source, /https?:\/\//);
    }

    for (const source of [...allSources, ...approvedProductionSources]) {
      expectNoMatch(source, /\bfetch\s*\(|XMLHttpRequest|new\s+Image\s*\(/);
    }

    const storyPage = componentSources.find((source) =>
      source.path.endsWith('/StoryPageView.svelte'),
    );
    expect(storyPage?.content ?? '').toContain('getProductionStageScene');
    expect(storyPage?.content ?? '').toContain('getPaintedArtScene');
    expect(storyPage?.content ?? '').toContain('<PaintedStage');
    expect(storyPage?.content ?? '').toContain('<ProductionStoryStage');
    expect(storyPage?.content ?? '').toContain('<ReaderStage variant={pageNumber} />');

    // Every production view resolves its inline scene and keeps the placeholder
    // component only as the safe fallback for stories without a recipe.
    for (const source of approvedProductionSources) {
      expectNoMatch(source, /^import\s*\{[^}]*\}\s+from\s+'[^']*lib\/art/m);
      expectNoMatch(source, /kit\.json|lib\/art\/kits|docs\/art\/gallery/);
    }
    const library = componentSources.find((source) => source.path.endsWith('/LibraryView.svelte'));
    expect(library?.content ?? '').toContain('getProductionStageScene');
    expect(library?.content ?? '').toContain('getPaintedArtSceneForPage');
    expect(library?.content ?? '').toContain('<PaintedStage');
    expect(library?.content ?? '').toContain('<ProductionStoryStage');
    expect(library?.content ?? '').toContain('<LibraryNook />');
    expect(library?.content ?? '').toContain('<BookCoverArt />');

    const cover = componentSources.find((source) => source.path.endsWith('/CoverView.svelte'));
    expect(cover?.content ?? '').toContain('getProductionStageScene');
    expect(cover?.content ?? '').toContain('getPaintedArtSceneForPage');
    expect(cover?.content ?? '').toContain('<PaintedStage');
    expect(cover?.content ?? '').toContain('<ProductionStoryStage');
    expect(cover?.content ?? '').toContain('<ReaderStage variant="cover" />');

    const end = componentSources.find((source) => source.path.endsWith('/EndView.svelte'));
    expect(end?.content ?? '').toContain('getProductionStageScene');
    expect(end?.content ?? '').toContain('getPaintedArtSceneForPage');
    expect(end?.content ?? '').toContain('<PaintedStage');
    expect(end?.content ?? '').toContain('<ProductionStoryStage');
    expect(end?.content ?? '').toContain('<ReaderStage variant="end" />');

    for (const name of ['LibraryView.svelte', 'CoverView.svelte', 'EndView.svelte']) {
      const view = componentSources.find((source) => source.path.endsWith(`/${name}`));
      expect(view?.content ?? '').toContain('use:productionStageMotion');
      expect(view?.content ?? '').toContain("from './production-stage-motion.ts'");
    }
  });

  it('keeps kit SVGs, kit.json and the gallery out of dist and precache with the shell glob unchanged', () => {
    const viteConfig = readFileSync(join(projectRoot, 'vite.config.ts'), 'utf8');
    expect(viteConfig).toContain("globPatterns: ['**/*.{js,css,html,woff2,txt}']");
    expect(viteConfig).not.toContain('kit.json');
    expect(viteConfig).not.toContain('lib/art/kits');

    const indexHtml = readFileSync(join(projectRoot, 'index.html'), 'utf8');
    const templateCount = indexHtml.match(/data-production-scene-template/g)?.length ?? 0;
    const metaCount = indexHtml.match(/data-production-scene-meta/g)?.length ?? 0;
    expect(templateCount).toBe(11);
    expect(metaCount).toBe(11);
    expect(indexHtml).not.toContain('kit.json');
    expect(indexHtml).not.toContain('/src/lib/art/kits/');
    expect(indexHtml).not.toContain('docs/art/gallery');

    for (const source of [...componentSources, appSource, ...approvedProductionSources]) {
      expectNoMatch(source, /kit\.json|docs\/art\/gallery|lib\/art\/kits/);
      expectNoMatch(source, /\bfetch\s*\(\s*['"`][^'"`]*\.svg/i);
    }
  });

  it('keeps decorative SVG free of text, rasters and production art-kit imports', () => {
    expect(readerComponents.length).toBeGreaterThanOrEqual(7);
    for (const source of [...componentSources, appSource]) {
      expectNoMatch(source, /<text[\s>]/i);
      if (!source.path.endsWith('/PaintedStage.svelte')) {
        expectNoMatch(source, /<img[\s>]/i);
      }
      expectNoMatch(source, /data:image/i);
      expectNoMatch(source, /\.(?:png|jpe?g|webp)['")]/i);
      expectNoMatch(source, /lib\/art|\.\.\/art\//);
      expectNoMatch(source, /START_SCREEN_COPY|lib\/content/);
    }

    const paintedStage = componentSources.find((source) =>
      source.path.endsWith('/PaintedStage.svelte'),
    );
    if (paintedStage === undefined) {
      throw new Error('Missing PaintedStage component');
    }
    expectMatch(paintedStage, /<img[\s\S]*?alt=""[\s\S]*?aria-hidden="true"/);
    expect(paintedStage.content).toContain('loading="eager"');
    expect(paintedStage.content).toContain('width={scene.width}');
    expect(paintedStage.content).toContain('height={scene.height}');
    expect(paintedStage.content).toContain('onerror={handleImageError}');
    expect(paintedStage.content).toContain('data-painted-fallback');
    expect(paintedStage.content).toContain('data-painted-overlay');
    expect(paintedStage.content).toContain('use:paintedStageMotion={{ calm }}');
    expect(paintedStage.content).not.toContain('<button');
    expect(paintedStage.content).not.toContain('<a ');
  });

  it('marks every root illustration as decorative and accessible-hidden', () => {
    const svgComponents = [
      'BookCoverArt.svelte',
      'LibraryNook.svelte',
      'ReaderStage.svelte',
      'TapHotspot.svelte',
    ];
    for (const name of svgComponents) {
      const source = componentSources.find((file) => file.path.endsWith(`/${name}`));
      if (source === undefined) {
        throw new Error(`Missing reader SVG component ${name}`);
      }
      expectMatch(source, /<svg[\s\S]*?aria-hidden="true"[\s\S]*?focusable="false"/);
      expectMatch(source, /viewBox="0 0 1600 1000"|viewBox="0 0 600 800"/);
    }
    const stage = componentSources.find((file) => file.path.endsWith('/ReaderStage.svelte'));
    expect(stage?.content ?? '').toContain('viewBox="0 0 1600 1000"');
  });

  it('includes a friendly empty-library fallback when discovery finds no valid stories', () => {
    const library = componentSources.find((file) => file.path.endsWith('/LibraryView.svelte'));
    expect(library?.content ?? '').toContain('class="library-empty reader-panel"');
    expect(library?.content ?? '').toContain('UI_STRINGS.library.emptyHeading');
    expect(library?.content ?? '').toContain('UI_STRINGS.library.emptyBody');
  });

  it('never removes focus outlines without a visible replacement', () => {
    for (const source of allSources) {
      expectNoMatch(source, /outline\s*:\s*none\b|\boutline\s*:\s*0\s*;/i);
    }
    expect(readerCss.content).toContain('outline: 0.25rem solid var(--art-ui-focus)');
    expect(readerCss.content).toContain('prefers-reduced-motion: reduce');
  });

  it('renders narration controls as native buttons with centralised copy and pressed state', () => {
    const controls = componentSources.find((file) =>
      file.path.endsWith('/NarrationControls.svelte'),
    );
    if (controls === undefined) {
      throw new Error('Missing reader narration controls component');
    }
    expect(controls.content).toContain('<button');
    expect(controls.content).toContain('type="button"');
    expect(controls.content).toContain('onclick=');
    expect(controls.content).toContain('aria-label=');
    expect(controls.content).toContain('aria-pressed=');
    expect(controls.content).toContain('role="group"');
    expect(controls.content).toContain('UI_STRINGS.narration.');
    expectNoMatch(controls, />\s*(?:Listen|Pause|Resume|Replay|Sound)\s*</);
    expect(readerCss.content).toContain('.narration-action:disabled');
    expect(readerCss.content).toContain('min-height: var(--layout-reader-action-min)');
  });

  it('highlights read-along words without changing text or relying on colour alone', () => {
    const storyPage = componentSources.find((file) => file.path.endsWith('/StoryPageView.svelte'));
    if (storyPage === undefined) {
      throw new Error('Missing StoryPageView component');
    }
    expect(storyPage.content).toContain('buildReadAlongTokens');
    expect(storyPage.content).toContain('class:story-read-aloud__word--active');
    expect(readerCss.content).toContain('.story-read-aloud__word--active');
    expect(readerCss.content).toContain('text-decoration-line: underline');
    expect(readerCss.content).toContain('overflow: visible');
  });
});

describe('reader parallax layers, calm toggle and motion token discipline', () => {
  const runtimeSource: SourceFile = {
    path: 'src/components/reader/motion-runtime.ts',
    content: readFileSync(join(readerComponentDir, 'motion-runtime.ts'), 'utf8'),
  };
  const stageSources = componentSources.filter(
    (source) =>
      source.path.endsWith('/ReaderStage.svelte') || source.path.endsWith('/LibraryNook.svelte'),
  );

  it('groups decorative stage art into valid semantic parallax layers only', () => {
    expect(stageSources).toHaveLength(2);
    for (const source of stageSources) {
      const pairs = [...source.content.matchAll(/data-layer="([^"]+)"\s+data-parallax="([^"]+)"/g)];
      expect(pairs.length).toBeGreaterThan(0);
      for (const [, layer, parallax] of pairs) {
        expect(layer).toBe(parallax);
        expect((PARALLAX_LAYERS as readonly string[]).includes(layer ?? '')).toBe(true);
      }
      expect(source.content).toMatch(/data-layer="sky"\s+data-parallax="sky"/);
      expect(source.content).toMatch(
        /data-layer="light-atmosphere"\s+data-parallax="light-atmosphere"/,
      );
      expectNoMatch(source, /<(?:a|button|p|h[1-6]|input|nav|header|article)[^>]*data-parallax/);
    }

    const readerStage = stageSources.find((source) => source.path.endsWith('/ReaderStage.svelte'));
    for (const layer of ['far', 'mid', 'cast', 'foreground']) {
      expectMatch(
        readerStage ?? { path: '', content: '' },
        new RegExp(`data-layer="${layer}"\\s+data-parallax="${layer}"`),
      );
    }
    expect(readerStage?.content ?? '').toContain('data-ambient-drift');

    for (const source of componentSources) {
      if (stageSources.includes(source)) continue;
      expectNoMatch(source, /data-layer="|data-parallax="/);
    }
  });

  it('renders an accessible calm toggle in every reader view with UI_STRINGS copy', () => {
    const toggle = componentSources.find((source) =>
      source.path.endsWith('/ReaderCalmToggle.svelte'),
    );
    if (toggle === undefined) {
      throw new Error('Missing reader calm toggle component');
    }
    expect(toggle.content).toContain('type="button"');
    expect(toggle.content).toContain('aria-pressed=');
    expect(toggle.content).toContain('data-calm-toggle');
    expect(toggle.content).toContain('data-forced-by-system');
    expect(toggle.content).toContain(
      'class="reader-action reader-action--quiet reader-calm-toggle"',
    );
    expect(toggle.content).toContain('UI_STRINGS.calmMode.onLabel');
    expect(toggle.content).toContain('UI_STRINGS.calmMode.offLabel');
    expect(toggle.content).toContain('UI_STRINGS.calmMode.forcedBySystem');
    expect(toggle.content).toContain('UI_STRINGS.calmMode.actionLabel');
    expect(toggle.content).toContain('reader-calm-toggle__meta');

    expect(readerCss.content).toContain('min-height: var(--layout-reader-action-min)');
    expect(readerCss.content).toContain('min-width: var(--layout-reader-action-min)');
    expect(readerCss.content).toContain('.reader-calm-toggle__meta');
    expect(readerCss.content).toContain('.reader-calm-toggle[aria-pressed=');

    const viewNames = [
      'CoverView.svelte',
      'StoryPageView.svelte',
      'EndView.svelte',
      'LibraryView.svelte',
      'NotFoundView.svelte',
    ];
    for (const name of viewNames) {
      const source = componentSources.find((file) => file.path.endsWith(`/${name}`));
      if (source === undefined) {
        throw new Error(`Missing reader view ${name}`);
      }
      expect(source.content).toContain("import ReaderCalmToggle from './ReaderCalmToggle.svelte'");
      expect(source.content).toContain('<ReaderCalmToggle');
      expect(source.content).toContain('use:stageParallax={{ calm }}');
      expect(source.content).toContain("from './stage-parallax.ts'");
    }
    expect(appSource.content).toContain('createCalmMode');
    expect(appSource.content).toContain('routeRunner.playEnter');
  });

  it('disables decorative CSS loops and transitions in calm mode and not only OS media', () => {
    expect(readerCss.content).toContain(":root[data-calm='true'] .reader-action");
    expect(readerCss.content).toContain(":root[data-calm='true'] .library-card");
    expect(readerCss.content).toMatch(
      /:root\[data-calm='true'\] \.library-nook__beam\s*\{\s*animation: none;/,
    );
    expect(readerCss.content).toMatch(
      /:root\[data-calm='true'\] \.reader-action,\s*:root\[data-calm='true'\] \.library-card\s*\{\s*transition: none;/,
    );
    expect(readerCss.content).toContain('@keyframes library-nook-breathe');
    expect(appSource.content).toContain(
      "document.documentElement.dataset.calm = state.calm ? 'true' : 'false'",
    );
    expect(appSource.content).toContain('createMotionLifecycle');
  });

  it('keeps motion timing, easing and implementation token-driven with narrow Motion imports', () => {
    const motionUiSources = [...allSources, ...approvedProductionSources, runtimeSource];
    for (const source of motionUiSources) {
      expectNoMatch(source, /cubic-bezier\(/);
      expectNoMatch(source, /(?<![\w-])\d+(?:\.\d+)?(?:ms|s)\b/);
    }
    expect(runtimeSource.content).toContain("from 'motion/mini'");
    expect(runtimeSource.content).not.toMatch(/from 'motion'/);
    expect(runtimeSource.content).toContain("from '../../lib/motion/index.ts'");
    const paintedMotionSource = approvedProductionSources.find((source) =>
      source.path.endsWith('/painted-motion.ts'),
    );
    expect(paintedMotionSource?.content ?? '').toContain("from 'motion/mini'");
    expect(paintedMotionSource?.content ?? '').not.toMatch(/from 'motion'\s*;/);
    expect(appSource.content).toContain("from './components/reader/motion-runtime.ts'");
  });

  it('keeps the grown-ups stylesheet token-only with no external references', () => {
    const grownUpsCss: SourceFile = {
      path: 'src/styles/grown-ups.css',
      content: readFileSync(join(projectRoot, 'src/styles/grown-ups.css'), 'utf8'),
    };
    expectNoMatch(grownUpsCss, /#[0-9a-f]{3,8}\b/i);
    expectNoMatch(grownUpsCss, /\brgba?\(/i);
    expectNoMatch(grownUpsCss, /https?:\/\//);
    expectNoMatch(grownUpsCss, /url\(/i);
    expectNoMatch(grownUpsCss, /@import/i);

    const tokenSources = [
      readFileSync(join(projectRoot, 'src/styles/tokens.css'), 'utf8'),
      readFileSync(join(projectRoot, 'src/styles/art-tokens.css'), 'utf8'),
    ].join('\n');
    const definedTokens = new Set(
      [...tokenSources.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((match) => match[1]),
    );
    let usageCount = 0;
    for (const match of grownUpsCss.content.matchAll(/var\((--[a-z0-9-]+)(?:\s*,[^)]*)?\)/g)) {
      const token = match[1];
      if (token === undefined || !definedTokens.has(token)) {
        throw new Error(`${grownUpsCss.path} uses undefined token ${token ?? ''}`);
      }
      usageCount += 1;
    }
    expect(usageCount).toBeGreaterThan(0);
  });

  it('keeps the zero-story empty credits branch on the grown-ups view', () => {
    const grownUpsView = componentSources.find((source) =>
      source.path.endsWith('/GrownUpsView.svelte'),
    );
    expect(grownUpsView?.content ?? '').toContain('content.storyCredits.credits.length === 0');
    expect(grownUpsView?.content ?? '').toContain('content.storyCredits.emptyMessage');
  });
});
