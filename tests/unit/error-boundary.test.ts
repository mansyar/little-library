import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import type { Component } from 'svelte';
import { createServer, type Plugin, type ViteDevServer } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { UI_STRINGS } from '../../src/lib/ui-strings.ts';

interface ErrorBoundaryModule {
  readonly default: Component<Record<string, unknown>>;
  readonly createErrorBoundaryLogger: (
    log: (message: string, error: unknown) => void,
  ) => (error: unknown) => void;
}

function aliasReaderApp(fixturePath: string): Plugin {
  return {
    name: 'alias-reader-app-fixture',
    enforce: 'pre',
    resolveId(source, importer) {
      if (
        source === '../../App.svelte' &&
        importer?.replaceAll('\\', '/').endsWith('/src/components/reader/ErrorBoundary.svelte')
      ) {
        return fixturePath;
      }
      return null;
    },
  };
}

async function loadBoundaryServer(
  cacheName: string,
  fixtureName: string,
): Promise<{ vite: ViteDevServer; module: ErrorBoundaryModule }> {
  const vite = await createServer({
    appType: 'custom',
    cacheDir: `node_modules/.vite/${cacheName}`,
    configFile: false,
    logLevel: 'silent',
    plugins: [aliasReaderApp(join(process.cwd(), 'tests/unit/fixtures', fixtureName)), svelte()],
    server: { middlewareMode: true },
  });
  const module = (await vite.ssrLoadModule(
    '/src/components/reader/ErrorBoundary.svelte',
  )) as unknown as ErrorBoundaryModule;
  return { vite, module };
}

describe('reader error boundary', () => {
  let vite: ViteDevServer;
  let throwingVite: ViteDevServer;
  let renderView: (typeof import('svelte/server'))['render'];
  let throwingRenderView: (typeof import('svelte/server'))['render'];
  let boundaryModule: ErrorBoundaryModule;
  let throwingBoundary: ErrorBoundaryModule;

  beforeAll(async () => {
    const safe = await loadBoundaryServer('error-boundary-test', 'SafeReaderChild.svelte');
    vite = safe.vite;
    boundaryModule = safe.module;
    const throwing = await loadBoundaryServer(
      'error-boundary-throwing-test',
      'ThrowingReaderChild.svelte',
    );
    throwingVite = throwing.vite;
    throwingBoundary = throwing.module;
    const serverModule = (await vite.ssrLoadModule('svelte/server')) as {
      render: (typeof import('svelte/server'))['render'];
    };
    renderView = serverModule.render;
    const throwingServerModule = (await throwingVite.ssrLoadModule('svelte/server')) as {
      render: (typeof import('svelte/server'))['render'];
    };
    throwingRenderView = throwingServerModule.render;
  }, 30_000);

  afterAll(async () => {
    await vite?.close();
    await throwingVite?.close();
  });

  it('renders a calm fallback with focused heading, Reload and Back to library', () => {
    const body = throwingRenderView(throwingBoundary.default, {
      transformError: (error: unknown) => error,
    }).body;

    expect(body).toContain('class="error-boundary"');
    expect(body).toContain('tabindex="-1"');
    expect(body).toContain(UI_STRINGS.error.heading);
    expect(body).toContain(UI_STRINGS.error.body);
    expect(body).toContain(UI_STRINGS.error.reload);
    expect(body).toContain(`href="/"`);
    expect(body).toContain(UI_STRINGS.notFound.backToLibrary);
    expect(body).not.toContain('data-reader-shell');
    expect(body).not.toContain('<script');
  });

  it('renders a healthy child unchanged without showing the recovery screen', () => {
    const body = renderView(boundaryModule.default).body;

    expect(body).toContain('data-safe-reader-child');
    expect(body).not.toContain('class="error-boundary"');
    expect(body).not.toContain(UI_STRINGS.error.heading);
  });

  it('logs locally once per error object, caps entries and never throws from the logger', () => {
    const entries: Array<{ message: string; error: unknown }> = [];
    const logger = boundaryModule.createErrorBoundaryLogger((message, error) => {
      entries.push({ message, error });
    });
    const repeated = new Error('same object');
    logger(repeated);
    logger(repeated);
    logger(new Error('second'));
    logger('third');
    logger(new Error('over limit'));

    expect(entries).toHaveLength(3);
    expect(entries[0]?.message).toBe('[Little Library] error');
    expect(entries[0]?.error).toBe(repeated);

    const throwingLogger = boundaryModule.createErrorBoundaryLogger(() => {
      throw new Error('logger failed');
    });
    expect(() => throwingLogger(new Error('first'))).not.toThrow();
    expect(() => throwingLogger(new Error('second'))).not.toThrow();
  });

  it('stays local-only and uses centralised copy with no network or telemetry calls', () => {
    const source = readFileSync(
      join(process.cwd(), 'src/components/reader/ErrorBoundary.svelte'),
      'utf8',
    );
    const mainSource = readFileSync(join(process.cwd(), 'src/main.ts'), 'utf8');
    expect(source).toContain('<svelte:boundary');
    expect(source).toContain('<App />');
    expect(source).toContain('use:focusFallbackHeading');
    expect(source).toContain('window.location.reload()');
    expect(source).toContain('UI_STRINGS.error.');
    expect(source).not.toMatch(
      /\bfetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|https?:\/\//,
    );
    expect(source).not.toMatch(/\b(?:analytics|sentry|datadog)\b/i);
    expect(mainSource).toContain(
      "import ErrorBoundary from './components/reader/ErrorBoundary.svelte'",
    );
    expect(mainSource).toContain('mount(ErrorBoundary, { target })');
  });
});
