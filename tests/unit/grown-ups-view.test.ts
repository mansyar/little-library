import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import type { Component } from 'svelte';
import { createServer, type ViteDevServer } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { GrownUpsContent } from '../../src/lib/grown-ups/index.ts';
import { buildGrownUpsContent } from '../../src/lib/grown-ups/index.ts';
import { LIBRARY_STORIES } from '../../src/lib/reader/index.ts';
import { UI_STRINGS } from '../../src/lib/ui-strings.ts';

let vite: ViteDevServer;
let GrownUpsView: Component<{ content: GrownUpsContent }>;
let renderView: (typeof import('svelte/server'))['render'];

function countOccurrences(haystack: string, needle: string): number {
  return haystack.split(needle).length - 1;
}

function readReaderComponent(name: string): string {
  return readFileSync(join(process.cwd(), 'src/components/reader', name), 'utf8');
}

describe('GrownUpsView rendering', () => {
  beforeAll(async () => {
    vite = await createServer({
      configFile: false,
      appType: 'custom',
      cacheDir: 'node_modules/.vite/grown-ups-view-test',
      logLevel: 'silent',
      plugins: [svelte()],
      server: { middlewareMode: true },
    });
    const module = (await vite.ssrLoadModule('/src/components/reader/GrownUpsView.svelte')) as {
      default: Component<{ content: GrownUpsContent }>;
    };
    GrownUpsView = module.default;
    const serverModule = (await vite.ssrLoadModule('svelte/server')) as {
      render: (typeof import('svelte/server'))['render'];
    };
    renderView = serverModule.render;
  }, 30_000);

  afterAll(async () => {
    await vite?.close();
  });

  it('renders credits, narration disclosure, privacy note and the licence ledger', () => {
    const content = buildGrownUpsContent(LIBRARY_STORIES.map((story) => story.manifest));
    const { body } = renderView(GrownUpsView, { props: { content } });

    expect(body).toContain('grown-ups-view');
    expect(body).toContain(UI_STRINGS.grownUps.heading);
    expect(body).toContain(content.storyCredits.heading);
    expect(body).toContain(content.narration.heading);
    expect(body).toContain(content.narration.summary);
    expect(body).toContain(content.privacy.heading);
    expect(body).toContain(UI_STRINGS.grownUps.licenceLedgerHeading);

    for (const story of LIBRARY_STORIES) {
      expect(body).toContain(story.manifest.title);
      expect(body).toContain(story.manifest.credit);
    }

    for (const category of content.licenceLedger) {
      expect(body).toContain(category.title);
      for (const entry of category.entries) {
        expect(body).toContain(entry.name);
        expect(body).toContain(entry.licence);
      }
    }
    expect(body).toContain('Story illustrations');
    expect(body).toContain('Antigravity image-generator');
    expect(body).toContain('Qwen-Image 2.1');
    expect(body).toContain('No runtime AI calls');

    expect(body.match(/<h2[\s>]/g) ?? []).toHaveLength(5);
    expect(countOccurrences(body, '<h1')).toBe(1);
    expect(body).not.toContain('<img');
    expect(body).not.toContain('<svg');
  });

  it('renders static Add to Home Screen guidance without links or images', () => {
    const content = buildGrownUpsContent(LIBRARY_STORIES.map((story) => story.manifest));
    const { body } = renderView(GrownUpsView, { props: { content } });

    expect(body).toContain(UI_STRINGS.grownUps.installHeading);
    expect(body).toContain(UI_STRINGS.grownUps.installIntro);
    for (const step of UI_STRINGS.grownUps.installSteps) {
      expect(body).toContain(step);
    }
    expect(body).not.toContain('href="http');
    expect(body).not.toContain('<img');
  });

  it('renders exactly one internal back link and no external links', () => {
    const content = buildGrownUpsContent(LIBRARY_STORIES.map((story) => story.manifest));
    const { body } = renderView(GrownUpsView, { props: { content } });
    const hrefs = [...body.matchAll(/href="([^"]+)"/g)].map((match) => match[1]);

    expect(hrefs).toEqual(['/']);
    expect(body).toContain(UI_STRINGS.grownUps.backToLibrary);
    expect(body).not.toContain('href="http');
    expect(body).not.toContain('<script');
  });

  it('renders the empty story-credits message when there are no stories', () => {
    const content = buildGrownUpsContent([]);
    const { body } = renderView(GrownUpsView, { props: { content } });

    expect(body).toContain(content.storyCredits.emptyMessage);
    expect(body).toContain(content.privacy.heading);
    expect(body).toContain(UI_STRINGS.grownUps.licenceLedgerHeading);
  });

  it('escapes manifest text instead of rendering it as markup', () => {
    const content = buildGrownUpsContent([
      {
        id: 'escape-test',
        title: 'A <b>Bold</b> Story',
        credit: 'Credit <script>alert(1)</script>',
        source: {
          fable: 'Aesop <em>fable</em>',
          attribution: 'Attribution & notes',
          publicDomain: true,
        },
      },
    ]);
    const { body } = renderView(GrownUpsView, { props: { content } });

    expect(body).not.toContain('<b>Bold</b>');
    expect(body).not.toContain('<script>alert(1)</script>');
    expect(body).not.toContain('<em>fable</em>');
    expect(body).toContain(UI_STRINGS.grownUps.publicDomainTrue);
  });

  it('ships the entry link on Library, Cover and End only', () => {
    for (const name of ['LibraryView.svelte', 'CoverView.svelte', 'EndView.svelte']) {
      const source = readReaderComponent(name);
      expect(countOccurrences(source, 'grownUps.linkLabel')).toBe(1);
      expect(countOccurrences(source, 'hrefForGrownUps')).toBeGreaterThanOrEqual(1);
    }

    for (const name of ['StoryPageView.svelte', 'NotFoundView.svelte']) {
      const source = readReaderComponent(name);
      expect(source).not.toContain('grownUps');
      expect(source).not.toContain('For grown-ups');
    }
  });
});
