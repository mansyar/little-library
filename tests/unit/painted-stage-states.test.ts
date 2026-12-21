import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import type { Component } from 'svelte';
import { createServer, type ViteDevServer } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { getPaintedArtScene } from '../../src/lib/reader/index.ts';
import { UI_STRINGS } from '../../src/lib/ui-strings.ts';

interface PaintedStageModule {
  readonly default: Component<Record<string, unknown>>;
}

describe('painted stage loading and retry states', () => {
  let vite: ViteDevServer;
  let renderView: (typeof import('svelte/server'))['render'];
  let stageModule: PaintedStageModule;
  let scene: NonNullable<ReturnType<typeof getPaintedArtScene>>;

  beforeAll(async () => {
    vite = await createServer({
      appType: 'custom',
      cacheDir: 'node_modules/.vite/painted-stage-states-test',
      configFile: false,
      logLevel: 'silent',
      plugins: [svelte()],
      server: { middlewareMode: true },
    });
    stageModule = (await vite.ssrLoadModule(
      '/src/components/reader/PaintedStage.svelte',
    )) as unknown as PaintedStageModule;
    const serverModule = (await vite.ssrLoadModule('svelte/server')) as {
      render: (typeof import('svelte/server'))['render'];
    };
    renderView = serverModule.render;
    const parsed = getPaintedArtScene('tortoise-and-hare', 'tortoise-and-hare-page-3');
    if (parsed === null) {
      throw new Error('Missing painted scene fixture');
    }
    scene = parsed;
  }, 30_000);

  afterAll(async () => {
    await vite?.close();
  });

  it('renders a calm accessible loading notice and keeps the stage and image present', () => {
    const body = renderView(stageModule.default, {
      props: { scene, calm: false },
    }).body;

    expect(body).toContain('data-painted-state="loading"');
    expect(body).toContain('painted-stage__notice');
    expect(body).toContain(UI_STRINGS.painted.loading);
    expect(body).toContain('class="painted-stage__image"');
    expect(body).toContain('src="/art/tortoise-and-hare/page-3.webp"');
    expect(body).not.toContain('data-painted-fallback');
    expect(body).toContain('<button');
    const readerCss = readFileSync(join(process.cwd(), 'src/styles/reader.css'), 'utf8');
    expect(readerCss).toContain(
      ".painted-stage:not([data-painted-state='failed']) .painted-stage__notice button",
    );
  });

  it('keeps live loading, loaded, failed and fresh retry transitions in the component', () => {
    const source = readFileSync(
      join(process.cwd(), 'src/components/reader/PaintedStage.svelte'),
      'utf8',
    );
    expect(source).toContain("let activeKey = $state('');");
    expect(source).toContain("let status = $state<'loading' | 'loaded' | 'failed'>('loading');");
    expect(source).toContain("if (activeKey === sceneKey && status !== 'loading') return;");
    expect(source).toContain('activeKey = sceneKey;');
    expect(source).toContain('status = next;');
    expect(source).toContain('activeKey = scene.sceneKey;');
    expect(source).toContain("status = 'loading';");
    expect(source).not.toContain('createPaintedArtState');
    expect(source).not.toContain('settlePaintedArtLoad');
  });

  it('feature-detects image.decode and fails empty or throwing images calmly', () => {
    const source = readFileSync(
      join(process.cwd(), 'src/components/reader/PaintedStage.svelte'),
      'utf8',
    );
    expect(source).toContain(
      "if (typeof image.decode !== 'function') return settle(sceneKey, 'loaded');",
    );
    expect(source).toContain("if (!image.naturalWidth) return settle(sceneKey, 'failed');");
    expect(source).toContain('image.decode().then(');
    expect(source.indexOf("typeof image.decode !== 'function'")).toBeLessThan(
      source.indexOf('image.decode().then('),
    );
  });

  it('keeps retry failure fallback and focus contracts in the component source', () => {
    const source = readFileSync(
      join(process.cwd(), 'src/components/reader/PaintedStage.svelte'),
      'utf8',
    );
    expect(source).toContain('onload={handleImageLoad}');
    expect(source).toContain('onerror={handleImageError}');
    expect(source).toContain('painted-stage__notice');
    expect(source).toContain('painted-stage__fallback');
    expect(source).toContain('role="status"');
    expect(source).toContain('onclick={() => {');
    expect(source).toContain('UI_STRINGS.painted.unavailable');
    expect(source).toContain('UI_STRINGS.painted.retry');
    expect(source).not.toContain('autofocus');
  });
});
