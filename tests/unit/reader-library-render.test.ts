import { svelte } from '@sveltejs/vite-plugin-svelte';
import type { Component } from 'svelte';
import { createServer, type ViteDevServer } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { UI_STRINGS } from '../../src/lib/ui-strings.ts';

let vite: ViteDevServer;
let LibraryView: Component<{ stories: [] }>;
let renderView: (typeof import('svelte/server'))['render'];

describe('LibraryView empty shelf rendering', () => {
  beforeAll(async () => {
    vite = await createServer({
      configFile: false,
      appType: 'custom',
      logLevel: 'silent',
      plugins: [svelte()],
      server: { middlewareMode: true },
    });
    const module = (await vite.ssrLoadModule('/src/components/reader/LibraryView.svelte')) as {
      default: Component<{ stories: [] }>;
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
});
