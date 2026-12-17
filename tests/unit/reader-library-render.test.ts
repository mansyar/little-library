import { svelte } from '@sveltejs/vite-plugin-svelte';
import type { Component } from 'svelte';
import { createServer, type ViteDevServer } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { LibraryStory } from '../../src/lib/reader/index.ts';
import { LIBRARY_STORIES } from '../../src/lib/reader/index.ts';
import { UI_STRINGS } from '../../src/lib/ui-strings.ts';

let vite: ViteDevServer;
let LibraryView: Component<{ stories: readonly LibraryStory[] }>;
let renderView: (typeof import('svelte/server'))['render'];

describe('LibraryView shelf rendering', () => {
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

    expect(body).toContain('class="library-empty reader-panel"');
    expect(body).toContain(UI_STRINGS.library.heading);
    expect(body).toContain(UI_STRINGS.library.emptyHeading);
    expect(body).toContain(UI_STRINGS.library.emptyBody);
    expect(body).not.toContain('class="library-card"');
  });

  it('renders one card per story without duplicate DOM ids', () => {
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
    const ids = [...body.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);

    expect(body.match(/class="library-card"/g) ?? []).toHaveLength(2);
    expect(new Set(ids).size).toBe(ids.length);
    expect(body).not.toContain('cover-daisy');
    expect(body.match(/<ellipse/g)?.length).toBeGreaterThan(10);
  });
});
