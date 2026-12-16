import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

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
const allSources = [appSource, ...componentSources, readerCss];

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
    for (const source of allSources) {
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
    expect(allSources.length).toBeGreaterThan(0);
    for (const source of allSources) {
      expectNoMatch(source, /#[0-9a-f]{3,8}\b/i);
      expectNoMatch(source, /\brgba?\(/i);
    }
  });

  it('keeps decorative SVG free of text, rasters and production art-kit imports', () => {
    expect(readerComponents.length).toBeGreaterThanOrEqual(7);
    for (const source of [...componentSources, appSource]) {
      expectNoMatch(source, /<text[\s>]/i);
      expectNoMatch(source, /<img[\s>]/i);
      expectNoMatch(source, /data:image/i);
      expectNoMatch(source, /\.(?:png|jpe?g|webp)['")]/i);
      expectNoMatch(source, /lib\/art|\.\.\/art\//);
      expectNoMatch(source, /START_SCREEN_COPY|lib\/content/);
    }
  });

  it('marks every root illustration as decorative and accessible-hidden', () => {
    const svgComponents = ['BookCoverArt.svelte', 'LibraryNook.svelte', 'ReaderStage.svelte'];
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
