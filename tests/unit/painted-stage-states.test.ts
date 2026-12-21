import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import type { Component } from 'svelte';
import { createServer, type ViteDevServer } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { getPaintedArtScene } from '../../src/lib/reader/index.ts';
import { UI_STRINGS } from '../../src/lib/ui-strings.ts';

interface PaintedArtState {
  readonly sceneKey: string;
  readonly status: 'loading' | 'loaded' | 'failed';
}

interface PaintedStageModule {
  readonly default: Component<Record<string, unknown>>;
  readonly createPaintedArtState: (sceneKey: string) => PaintedArtState;
  readonly settlePaintedArtLoad: (
    state: PaintedArtState,
    sceneKey: string,
    next: 'loaded' | 'failed',
  ) => PaintedArtState;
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

  it('transitions from pending to loaded and ignores stale scene updates', () => {
    const key = scene.sceneKey;
    const pending = stageModule.createPaintedArtState(key);
    expect(pending).toEqual({ sceneKey: key, status: 'loading' });

    const loaded = stageModule.settlePaintedArtLoad(pending, key, 'loaded');
    expect(loaded).toEqual({ sceneKey: key, status: 'loaded' });
    expect(stageModule.settlePaintedArtLoad(loaded, key, 'loaded')).toBe(loaded);
    expect(stageModule.settlePaintedArtLoad(loaded, key, 'failed')).toBe(loaded);
    expect(stageModule.settlePaintedArtLoad(pending, 'another-scene', 'loaded')).toBe(pending);
  });

  it('enters the unavailable state on image or decode failure and retries a fresh attempt', () => {
    const key = scene.sceneKey;
    const pending = stageModule.createPaintedArtState(key);
    const failed = stageModule.settlePaintedArtLoad(pending, key, 'failed');
    expect(failed).toEqual({ sceneKey: key, status: 'failed' });
    expect(stageModule.settlePaintedArtLoad(failed, key, 'loaded')).toBe(failed);
    expect(stageModule.settlePaintedArtLoad(failed, key, 'failed')).toBe(failed);

    const retrying = stageModule.createPaintedArtState(key);
    expect(retrying).toEqual({ sceneKey: key, status: 'loading' });
    expect(stageModule.settlePaintedArtLoad(retrying, key, 'loaded')).toEqual({
      sceneKey: key,
      status: 'loaded',
    });
    const failedAgain = stageModule.settlePaintedArtLoad(retrying, key, 'failed');
    expect(failedAgain).toEqual({ sceneKey: key, status: 'failed' });
    expect(stageModule.createPaintedArtState(key)).toEqual({ sceneKey: key, status: 'loading' });
  });

  it('keeps retry failure fallback and focus contracts in the component source', () => {
    const source = readFileSync(
      join(process.cwd(), 'src/components/reader/PaintedStage.svelte'),
      'utf8',
    );
    expect(source).toContain('image.decode()');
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
