import { svelte } from '@sveltejs/vite-plugin-svelte';
import type { Component } from 'svelte';
import { createServer, type ViteDevServer } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  LIBRARY_STORIES,
  getCoverPage,
  getEndPage,
  getStoryPage,
} from '../../src/lib/reader/index.ts';
import { UI_STRINGS } from '../../src/lib/ui-strings.ts';

let vite: ViteDevServer;
let renderView: (typeof import('svelte/server'))['render'];
let LibraryView: Component<Record<string, unknown>>;
let CoverView: Component<Record<string, unknown>>;
let EndView: Component<Record<string, unknown>>;
let StoryPageView: Component<Record<string, unknown>>;

describe('painted production views', () => {
  beforeAll(async () => {
    vite = await createServer({
      configFile: false,
      appType: 'custom',
      cacheDir: 'node_modules/.vite/painted-views-test',
      logLevel: 'silent',
      plugins: [svelte()],
      server: { middlewareMode: true },
    });
    const loadComponent = async (path: string): Promise<Component<Record<string, unknown>>> => {
      const module = (await vite.ssrLoadModule(path)) as {
        default: Component<Record<string, unknown>>;
      };
      return module.default;
    };
    LibraryView = await loadComponent('/src/components/reader/LibraryView.svelte');
    CoverView = await loadComponent('/src/components/reader/CoverView.svelte');
    EndView = await loadComponent('/src/components/reader/EndView.svelte');
    StoryPageView = await loadComponent('/src/components/reader/StoryPageView.svelte');
    const serverModule = (await vite.ssrLoadModule('svelte/server')) as {
      render: (typeof import('svelte/server'))['render'];
    };
    renderView = serverModule.render;
  }, 30_000);

  afterAll(async () => {
    await vite?.close();
  });

  it('renders the painted library stage and painted cover card with no legacy scenes', () => {
    const [story] = LIBRARY_STORIES;
    expect(story).toBeDefined();
    if (story === undefined) return;
    const body = renderView(LibraryView, { props: { stories: [story] } }).body;
    expect(body).toContain('data-painted-stage="tortoise-and-hare-library"');
    expect(body).toContain('data-painted-stage="tortoise-and-hare-cover"');
    expect(body).toContain('src="/art/tortoise-and-hare/library.webp"');
    expect(body).toContain('src="/art/tortoise-and-hare/cover.webp"');
    expect(body).toContain('data-painted-calm="true"');
    expect(body).toContain(`aria-label="${UI_STRINGS.library.regionLabel}"`);
    expect(body).not.toContain('class="production-scene');
    expect(body).not.toContain('class="reader-stage-art');
    expect(body).not.toContain('class="library-nook');
    expect(body).not.toContain('class="book-cover-art');
    expect(body).not.toContain('data-production-scene');
    expect(body).not.toContain('data-production-stage');
  });

  it('renders the painted cover stage for the cover view', () => {
    const [story] = LIBRARY_STORIES;
    expect(story).toBeDefined();
    if (story === undefined) return;
    const cover = getCoverPage(story.manifest);
    expect(cover).toBeDefined();
    const body = renderView(CoverView, {
      props: { continueTarget: null, story },
    }).body;
    expect(body).toContain('data-painted-stage="tortoise-and-hare-cover"');
    expect(body).toContain('src="/art/tortoise-and-hare/cover.webp"');
    expect(body).toContain('data-painted-overlay="butterflies"');
    expect(body).not.toContain('class="production-scene');
    expect(body).not.toContain('data-production-scene');
    expect(body).not.toContain('class="reader-stage-art');
  });

  it('renders the painted end stage for the end view', () => {
    const [story] = LIBRARY_STORIES;
    expect(story).toBeDefined();
    if (story === undefined) return;
    const endPage = getEndPage(story.manifest);
    expect(endPage).toBeDefined();
    if (endPage === undefined) return;
    const body = renderView(EndView, {
      props: { endPage, story },
    }).body;
    expect(body).toContain('data-painted-stage="tortoise-and-hare-end"');
    expect(body).toContain('src="/art/tortoise-and-hare/end.webp"');
    expect(body).toContain('data-painted-overlay="sunbeams"');
    expect(body).not.toContain('class="production-scene');
    expect(body).not.toContain('data-production-scene');
    expect(body).not.toContain('class="reader-stage-art');
  });

  it('renders painted art on every Story Page 1-8 with its manifest anchor', () => {
    const [story] = LIBRARY_STORIES;
    expect(story).toBeDefined();
    if (story === undefined) return;
    const expectedAnchors: Record<number, string> = {
      1: 'butterfly-on-wildflower',
      2: 'bluebird-on-signpost',
      3: 'daisy-patch',
      4: 'oak-leaves-above-hare',
      5: 'snail-on-leaf',
      6: 'bell-flower',
      7: 'daisy-basket',
      8: 'shared-clover',
    };
    for (const pageNumber of [1, 2, 3, 4, 5, 6, 7, 8] as const) {
      const page = getStoryPage(story.manifest, pageNumber);
      expect(page).toBeDefined();
      if (page === undefined) continue;
      const body = renderView(StoryPageView, {
        props: { page, pageNumber, story },
      }).body;
      expect(body, `page ${pageNumber}`).toContain(
        `data-painted-stage="tortoise-and-hare-page-${pageNumber}"`,
      );
      expect(body, `page ${pageNumber}`).toContain(
        `src="/art/tortoise-and-hare/page-${pageNumber}.webp"`,
      );
      expect(body, `page ${pageNumber}`).toContain(
        `data-hotspot-anchor="${expectedAnchors[pageNumber] ?? ''}"`,
      );
      expect(body, `page ${pageNumber}`).not.toContain('class="production-scene');
      expect(body, `page ${pageNumber}`).not.toContain('data-production-scene');
      expect(body, `page ${pageNumber}`).not.toContain('data-production-stage');
      expect(body, `page ${pageNumber}`).not.toContain('class="reader-stage-art');
    }
  });
});
