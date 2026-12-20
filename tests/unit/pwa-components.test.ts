import { svelte } from '@sveltejs/vite-plugin-svelte';
import type { Component } from 'svelte';
import { createServer, type ViteDevServer } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { UI_STRINGS } from '../../src/lib/ui-strings.ts';

let vite: ViteDevServer;
let PwaInstallControl: Component;
let PwaUpdateNotice: Component;
let renderView: (typeof import('svelte/server'))['render'];

describe('PWA components render nothing until capability events arrive', () => {
  beforeAll(async () => {
    vite = await createServer({
      configFile: false,
      appType: 'custom',
      cacheDir: 'node_modules/.vite/pwa-components-test',
      logLevel: 'silent',
      plugins: [svelte()],
      server: { middlewareMode: true },
    });
    const installModule = (await vite.ssrLoadModule(
      '/src/components/reader/PwaInstallControl.svelte',
    )) as { default: Component };
    const noticeModule = (await vite.ssrLoadModule(
      '/src/components/reader/PwaUpdateNotice.svelte',
    )) as { default: Component };
    const serverModule = (await vite.ssrLoadModule('svelte/server')) as {
      render: (typeof import('svelte/server'))['render'];
    };
    PwaInstallControl = installModule.default;
    PwaUpdateNotice = noticeModule.default;
    renderView = serverModule.render;
  }, 30_000);

  afterAll(async () => {
    await vite?.close();
  });

  it('keeps install and update markup out of the initial server render', () => {
    expect(renderView(PwaInstallControl).body).not.toContain('pwa-install-control');
    expect(renderView(PwaInstallControl).body).not.toContain(UI_STRINGS.install.label);
    expect(renderView(PwaUpdateNotice).body).not.toContain('pwa-update-notice');
    expect(renderView(PwaUpdateNotice).body).not.toContain(UI_STRINGS.updateNotice.message);
  });
});
