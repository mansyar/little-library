import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import type { Component } from 'svelte';
import { createServer, type ViteDevServer } from 'vite';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { LibraryStory } from '../../src/lib/reader/index.ts';
import { LIBRARY_STORIES } from '../../src/lib/reader/index.ts';
import { UI_STRINGS } from '../../src/lib/ui-strings.ts';

const indexHtml = readFileSync(join(process.cwd(), 'index.html'), 'utf8');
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

let vite: ViteDevServer;
let LibraryView: Component<{ stories: readonly LibraryStory[] }>;
let renderView: (typeof import('svelte/server'))['render'];

describe('LibraryView shelf rendering', () => {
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
        const textContent = inlineMetaById.get(id);
        return textContent === undefined ? null : { textContent };
      },
    });
  });

  afterAll(() => {
    vi.unstubAllGlobals();
  });

  beforeAll(async () => {
    vite = await createServer({
      configFile: false,
      appType: 'custom',
      cacheDir: 'node_modules/.vite/reader-library-render-test',
      logLevel: 'silent',
      plugins: [svelte()],
      server: { middlewareMode: true },
    });
    const module = (await vite.ssrLoadModule('/src/components/reader/LibraryView.svelte')) as {
      default: Component<{ stories: readonly LibraryStory[] }>;
    };
    LibraryView = module.default;
    const serverModule = (await vite.ssrLoadModule('svelte/server')) as {
      render: (typeof import('svelte/server'))['render'];
    };
    renderView = serverModule.render;
  }, 30_000);

  afterAll(async () => {
    await vite?.close();
  });

  it('renders the friendly empty-library guidance without story cards or errors', () => {
    const { body } = renderView(LibraryView, { props: { stories: [] } });

    expect(body).toContain('library-empty reader-panel');
    expect(body).toContain(UI_STRINGS.library.heading);
    expect(body).toContain(UI_STRINGS.library.emptyHeading);
    expect(body).toContain(UI_STRINGS.library.emptyBody);
    expect(body).not.toContain('library-card');
  });

  it('renders painted library art and the painted cover card with a fallback for stories without painted art', () => {
    const [first] = LIBRARY_STORIES;
    expect(first).toBeDefined();
    if (!first) return;

    const second: LibraryStory = {
      ...first,
      id: 'second-story',
      title: 'Second Story',
      manifest: { ...first.manifest, id: 'second-story', title: 'Second Story' },
    };
    const { body } = renderView(LibraryView, { props: { stories: [first, second] } });
    const cardHrefs = [...body.matchAll(/href="(\/stories\/[^"]+)"/g)].map((match) => match[1]);

    expect(body.match(/class="library-card[\s"]/g) ?? []).toHaveLength(2);
    expect(new Set(cardHrefs).size).toBe(cardHrefs.length);
    expect(body).not.toContain('id="cover-daisy"');
    expect(body).toContain('data-painted-stage="tortoise-and-hare-library"');
    expect(body).toContain('data-painted-stage="tortoise-and-hare-cover"');
    expect(body).toContain('src="/art/tortoise-and-hare/library.webp"');
    expect(body).toContain('src="/art/tortoise-and-hare/cover.webp"');
    expect(body).not.toContain('production-scene-art');
    expect(body).not.toContain('library-nook__');
    // The second story has no painted manifest, so its card keeps the token fallback cover.
    expect(body).toContain('book-cover-art');
  });
});
