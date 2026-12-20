import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { expect, test } from '@playwright/test';
import { storyBook, storyPath } from './reader-fixtures';

const require = createRequire(import.meta.url);

function pngDimensions(buffer: Buffer): { width: number; height: number } | undefined {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (buffer.length < 24 || !buffer.subarray(0, 8).equals(signature)) {
    return undefined;
  }
  return { height: buffer.readUInt32BE(20), width: buffer.readUInt32BE(16) };
}

async function stopChild(child: ChildProcess): Promise<void> {
  if (child.exitCode !== null || child.killed) {
    return;
  }
  await new Promise<void>((resolve) => {
    const timer = setTimeout(() => {
      if (process.platform === 'win32' && child.pid !== undefined) {
        spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
      } else {
        child.kill('SIGKILL');
      }
      resolve();
    }, 5_000);
    child.once('exit', () => {
      clearTimeout(timer);
      resolve();
    });
    child.kill();
  });
}

test.describe('production PWA artifacts', () => {
  test('build emits a valid manifest, placeholder icons and a service worker', async () => {
    const manifestPath = join(process.cwd(), 'dist', 'manifest.webmanifest');
    expect(existsSync(manifestPath)).toBe(true);
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as Record<string, unknown>;
    expect(manifest.name).toBe('Little Library');
    expect(manifest.short_name).toBe('Little Library');
    expect(manifest.start_url).toBe('/');
    expect(manifest.display).toBe('standalone');
    expect(manifest.theme_color).toBe('#a6432a');
    expect(manifest.background_color).toBe('#fbf3e4');

    const icons = manifest.icons as Array<Record<string, string>>;
    expect(Array.isArray(icons)).toBe(true);
    const expected = [
      { file: 'icon-192.png', height: 192, purpose: 'any', width: 192 },
      { file: 'icon-512.png', height: 512, purpose: 'any', width: 512 },
      { file: 'icon-maskable-512.png', height: 512, purpose: 'maskable', width: 512 },
    ];
    for (const icon of expected) {
      const entry = icons.find((candidate) => candidate.src === `icons/${icon.file}`);
      expect(entry).toBeDefined();
      expect(entry?.sizes).toBe(`${icon.width}x${icon.height}`);
      expect(entry?.type).toBe('image/png');
      expect(entry?.purpose).toBe(icon.purpose);
      const filePath = join(process.cwd(), 'dist', 'icons', icon.file);
      expect(existsSync(filePath)).toBe(true);
      const dimensions = pngDimensions(readFileSync(filePath));
      expect(dimensions).toEqual({ height: icon.height, width: icon.width });
    }

    const swPath = join(process.cwd(), 'dist', 'sw.js');
    expect(existsSync(swPath)).toBe(true);
    const sw = readFileSync(swPath, 'utf8');
    expect(sw.length).toBeGreaterThan(100);
    const precacheUrls = [...sw.matchAll(/url:"([^"]+)"/g)].map((match) => match[1]);
    expect(precacheUrls.length).toBe(25);
    expect(new Set(precacheUrls).size).toBe(precacheUrls.length);
    const expectedPainted = [
      'library',
      'cover',
      ...[1, 2, 3, 4, 5, 6, 7, 8].map((pageNumber) => `page-${pageNumber}`),
      'end',
    ].map((suffix) => `art/tortoise-and-hare/${suffix}.webp`);
    for (const paintedUrl of expectedPainted) {
      expect(precacheUrls).toContain(paintedUrl);
    }
    expect(precacheUrls.filter((url) => /\.(?:svg|mp3|wav|ogg)$|\/audio\//i.test(url))).toEqual([]);
    const html = readFileSync(join(process.cwd(), 'dist', 'index.html'), 'utf8');
    expect(html).toContain('rel="manifest"');
    expect(html).toContain('registerSW.js');
    expect(html).not.toContain('data-production-scene-template');
  });
});

test.describe('preview service worker registration', () => {
  test.use({ serviceWorkers: 'allow' });

  test('registers the generated worker in Chromium and serves manifest assets', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'service-worker registration check is Chromium-only');
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));

    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: 'Little Library' })).toBeVisible();

    const registration = await page.evaluate(async () => {
      const ready = await navigator.serviceWorker.ready;
      return {
        active: ready.active?.scriptURL ?? '',
        scope: ready.scope,
      };
    });
    expect(registration.active.endsWith('/sw.js')).toBe(true);
    expect(registration.scope).toBe(`${new URL(page.url()).origin}/`);

    const manifestResponse = await page.request.get('/manifest.webmanifest');
    expect(manifestResponse.status()).toBe(200);
    const manifest = (await manifestResponse.json()) as { icons: Array<{ src: string }> };
    for (const icon of manifest.icons) {
      const iconResponse = await page.request.get(`/${icon.src}`);
      expect(iconResponse.status()).toBe(200);
      expect(pngDimensions(await iconResponse.body())).toBeDefined();
    }
    expect(pageErrors).toEqual([]);

    await page.evaluate(async () => {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((entry) => entry.unregister()));
    });
  });

  test('serves the library, all 11 painted deep links and page navigation offline from precache', async ({
    page,
    context,
    browserName,
  }) => {
    test.setTimeout(180_000);
    test.skip(browserName !== 'chromium', 'offline service-worker check is Chromium-only');
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));

    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: 'Little Library' })).toBeVisible();
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Little Library' })).toBeVisible();
    expect(await page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
    await page.evaluate(async () => {
      await document.fonts.ready;
    });

    await context.setOffline(true);
    const paintedViews = [
      {
        label: 'library',
        path: '/',
        sceneKeys: ['tortoise-and-hare-library', 'tortoise-and-hare-cover'],
      },
      { label: 'cover', path: storyPath, sceneKeys: ['tortoise-and-hare-cover'] },
      ...[1, 2, 3, 4, 5, 6, 7, 8].map((pageNumber) => ({
        label: `page ${pageNumber}`,
        path: `${storyPath}/page-${pageNumber}`,
        sceneKeys: [`tortoise-and-hare-page-${pageNumber}`],
      })),
      { label: 'end', path: `${storyPath}/end`, sceneKeys: ['tortoise-and-hare-end'] },
    ];

    for (const view of paintedViews) {
      const response = await page.goto(view.path);
      expect(response?.status(), view.label).toBe(200);
      expect(response?.fromServiceWorker(), view.label).toBe(true);
      await expect(page).toHaveURL((url) => url.pathname === view.path);
      await expect(page.getByRole('heading', { level: 1 }), view.label).toBeVisible();
      for (const sceneKey of view.sceneKeys) {
        const stage = page.locator(`[data-painted-stage="${sceneKey}"]`);
        await expect(stage, `${view.label} ${sceneKey}`).toBeVisible();
        const image = stage.locator('.painted-stage__image');
        await expect(image, `${view.label} ${sceneKey}`).toHaveCount(1);
        await expect
          .poll(
            () =>
              image.evaluate((node) =>
                node instanceof HTMLImageElement && node.complete ? node.naturalWidth : 0,
              ),
            { timeout: 10_000 },
          )
          .toBe(1600);
        await expect(stage.locator('[data-painted-fallback]'), view.label).toHaveCount(0);
      }
      await expect(page.locator('.production-scene-art')).toHaveCount(0);
      await expect(page.locator('[data-production-scene]')).toHaveCount(0);
      await expect(page.locator('.reader-stage-art')).toHaveCount(0);
    }

    await page.goto(`${storyPath}/page-4`);
    await expect(page).toHaveTitle(`${storyBook.title} · Page 4 of 8 · Little Library`);
    await page.getByRole('link', { name: 'Next', exact: true }).click();
    await expect(page).toHaveURL((url) => url.pathname === `${storyPath}/page-5`);
    await expect(page.getByText('Page 5 of 8', { exact: true })).toBeVisible();
    await page.getByRole('link', { name: 'Back', exact: true }).click();
    await expect(page).toHaveURL((url) => url.pathname === `${storyPath}/page-4`);
    await expect(page.getByText('Page 4 of 8', { exact: true })).toBeVisible();

    expect(pageErrors).toEqual([]);
  });
});

test.describe('dev server service worker isolation', () => {
  test.use({ serviceWorkers: 'allow' });

  test('does not register a service worker in dev', async ({ page, browserName }) => {
    test.setTimeout(120_000);
    test.skip(browserName !== 'chromium', 'service-worker dev check is Chromium-only');
    const devHost = '127.0.0.1';
    const devPort = 5176;
    const devUrl = `http://${devHost}:${devPort}`;
    const vitePackage = require.resolve('vite/package.json');
    const viteBin = join(dirname(vitePackage), 'bin', 'vite.js');
    const child = spawn(
      process.execPath,
      [viteBin, '--host', devHost, '--port', String(devPort), '--strictPort'],
      { cwd: process.cwd(), env: { ...process.env, BROWSER: 'none' }, stdio: 'ignore' },
    );

    try {
      const deadline = Date.now() + 90_000;
      let ready = false;
      while (Date.now() < deadline) {
        if (child.exitCode !== null) {
          break;
        }
        try {
          const response = await fetch(devUrl, { signal: AbortSignal.timeout(1_000) });
          if (response.ok) {
            ready = true;
            break;
          }
        } catch {
          // Server is still starting.
        }
        await new Promise((resolve) => setTimeout(resolve, 200));
      }
      expect(ready).toBe(true);

      const requestedUrls: string[] = [];
      page.on('request', (request) => requestedUrls.push(request.url()));
      await page.goto(devUrl);
      await expect(page.getByRole('heading', { level: 1, name: 'Little Library' })).toBeVisible();
      await page.waitForTimeout(500);

      const state = await page.evaluate(async () => ({
        html: document.documentElement.outerHTML,
        manifestLinks: document.querySelectorAll('link[rel="manifest"]').length,
        registrations: (await navigator.serviceWorker.getRegistrations()).length,
        serviceWorkerSupported: 'serviceWorker' in navigator,
      }));
      expect(state.serviceWorkerSupported).toBe(true);
      expect(state.registrations).toBe(0);
      expect(state.manifestLinks).toBe(0);
      expect(state.html).not.toContain('registerSW');
      expect(requestedUrls.some((url) => /\/(?:sw|registerSW)\.js(?:\?|$)/.test(url))).toBe(false);
    } finally {
      await stopChild(child);
    }
  });
});
