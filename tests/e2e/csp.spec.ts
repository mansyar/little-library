import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import {
  parseHeadersFile,
  resolveHeadersForPath,
  validateSecurityHeaders,
} from '../../vite.config.ts';
import {
  emittedAssetPaths,
  startHeadersStaticServer,
  type HeadersStaticServer,
} from './headers-static-server.ts';
import { storyPath, trackPageHealth } from './reader-fixtures.ts';

interface CspViolation {
  readonly effectiveDirective: string;
  readonly violatedDirective: string;
  readonly blockedURI: string;
  readonly disposition: string;
  readonly sourceFile: string;
  readonly lineNumber: number;
  readonly columnNumber: number;
  readonly sample: string;
}

declare global {
  interface Window {
    __cspViolations?: CspViolation[];
    __cspInlineRan?: boolean;
  }
}

const rootDir = process.cwd();
const distDir = join(rootDir, 'dist');

function expectedHeaders(pathname: string): Map<string, string> {
  const source = readFileSync(join(distDir, '_headers'), 'utf8');
  return new Map(
    resolveHeadersForPath(parseHeadersFile(source), pathname).map((header) => [
      header.name.toLowerCase(),
      header.value,
    ]),
  );
}

function expectHeadersMatch(responseHeaders: Record<string, string>, pathname: string): void {
  const expected = expectedHeaders(pathname);
  expect(expected.size).toBeGreaterThan(0);
  for (const [name, value] of expected) {
    expect(responseHeaders[name], `${pathname} ${name}`).toBe(value);
  }
}

async function installCspRecorder(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.__cspViolations = [];
    document.addEventListener('securitypolicyviolation', (event) => {
      window.__cspViolations?.push({
        effectiveDirective: event.effectiveDirective,
        violatedDirective: event.violatedDirective,
        blockedURI: event.blockedURI,
        disposition: event.disposition,
        sourceFile: event.sourceFile ?? '',
        lineNumber: event.lineNumber,
        columnNumber: event.columnNumber,
        sample: event.sample ?? '',
      });
    });
  });
}

async function readCspViolations(page: Page): Promise<CspViolation[]> {
  return page.evaluate(() => window.__cspViolations ?? []);
}

let server: HeadersStaticServer;

test.beforeAll(async () => {
  server = await startHeadersStaticServer(distDir);
});

test.afterAll(async () => {
  await server.close();
});

test.describe('enforced CSP and security headers (production)', () => {
  test('serves dist/_headers verbatim on documents, deep links, assets, manifest and worker', async ({
    request,
  }) => {
    const headersSource = readFileSync(join(distDir, '_headers'), 'utf8');
    expect(validateSecurityHeaders(headersSource)).toEqual([]);
    expect(server.headersSource).toBe(headersSource);

    const assetPaths = emittedAssetPaths(distDir);
    expect(assetPaths.length).toBeGreaterThanOrEqual(2);
    const routes = [
      { pathname: '/', contentType: 'text/html' },
      { pathname: `${storyPath}/page-4`, contentType: 'text/html' },
      { pathname: '/sw.js', contentType: 'text/javascript' },
      { pathname: '/manifest.webmanifest', contentType: 'application/manifest+json' },
      { pathname: '/icons/icon-192.png', contentType: 'image/png' },
      { pathname: '/art/tortoise-and-hare/cover.webp', contentType: 'image/webp' },
      { pathname: '/audio/tortoise-and-hare/cover-01.mp3', contentType: 'audio/mpeg' },
      ...assetPaths.map((assetPath) => ({
        pathname: assetPath,
        contentType: assetPath.endsWith('.css') ? 'text/css' : 'text/javascript',
      })),
    ];

    for (const route of routes) {
      const response = await request.get(`${server.baseURL}${route.pathname}`);
      expect(response.status(), route.pathname).toBe(200);
      expect(response.headers()['content-type'], route.pathname).toContain(route.contentType);
      expectHeadersMatch(response.headers(), route.pathname);
      const headers = response.headers();
      expect(headers['x-content-type-options'], route.pathname).toBe('nosniff');
      expect(headers['referrer-policy'], route.pathname).toBe('strict-origin-when-cross-origin');
      expect(headers['x-frame-options'], route.pathname).toBe('DENY');
      expect(headers['permissions-policy'], route.pathname).toContain('camera=()');
      expect(headers['content-security-policy'], route.pathname).toContain("default-src 'self'");
      expect(headers['content-security-policy'], route.pathname).not.toContain("'unsafe-eval'");
    }

    const deepLink = await request.get(`${server.baseURL}${storyPath}/page-4`);
    expect(await deepLink.text()).toContain('Little Library');
  });

  test('runs the app, fonts, painted images, audio, inline styles, motion and navigation with zero CSP violations', async ({
    page,
  }) => {
    await installCspRecorder(page);
    const health = trackPageHealth(page, server.baseURL);

    await page.goto(`${server.baseURL}/`);
    await expect(page.getByRole('heading', { level: 1, name: 'Little Library' })).toBeVisible();

    const fonts = await page.evaluate(async () => {
      await document.fonts.ready;
      return {
        loaded: [...document.fonts]
          .filter((face) => face.status === 'loaded')
          .map((face) => face.family.replaceAll(/["']/g, '')),
        status: document.fonts.status,
      };
    });
    expect(fonts.status).toBe('loaded');
    expect(fonts.loaded.length).toBeGreaterThan(0);
    expect(fonts.loaded.some((family) => /Andika|Fredoka/i.test(family))).toBe(true);

    const libraryImage = page.locator(
      '[data-painted-stage="tortoise-and-hare-library"] .painted-stage__image',
    );
    await expect(libraryImage).toHaveCount(1);
    await expect
      .poll(() =>
        libraryImage.evaluate((node) =>
          node instanceof HTMLImageElement && node.complete ? node.naturalWidth : 0,
        ),
      )
      .toBe(1600);

    const inlineLabel = await page
      .locator('.library-card__label')
      .first()
      .evaluate((element) => ({
        attribute: element.getAttribute('style') ?? '',
        position: getComputedStyle(element).position,
      }));
    expect(inlineLabel.attribute).toContain('position: relative');
    expect(inlineLabel.position).toBe('relative');

    await expect
      .poll(
        () =>
          page.evaluate(() => {
            const stage = document.querySelector(
              '[data-painted-stage="tortoise-and-hare-library"]',
            );
            const drift = stage?.querySelector<HTMLElement>('[data-painted-drift]');
            if (drift == null) {
              return '';
            }
            const running = drift
              .getAnimations()
              .some((animation) => animation.playState === 'running');
            return running ? 'running' : '';
          }),
        { timeout: 15_000 },
      )
      .toBe('running');
    const driftAnimated = await page.evaluate(() => {
      const drift = document.querySelector<HTMLElement>('[data-painted-drift]');
      return drift != null && drift.getAnimations().length > 0;
    });
    expect(driftAnimated).toBe(true);

    const manifest = await page.evaluate(async () => {
      const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
      const response = await fetch(link?.href ?? '/manifest.webmanifest');
      const json = (await response.json()) as { icons?: unknown[] };
      return { href: link?.getAttribute('href') ?? '', icons: json.icons?.length ?? 0 };
    });
    expect(manifest.href).toBe('/manifest.webmanifest');
    expect(manifest.icons).toBeGreaterThan(0);

    const audio = await page.evaluate(
      () =>
        new Promise<{ duration: number; readyState: number; errorCode: number }>((resolve) => {
          const element = new Audio('/audio/tortoise-and-hare/cover-01.mp3');
          element.preload = 'metadata';
          const finish = (errorCode: number): void => {
            resolve({
              duration: Number.isFinite(element.duration) ? element.duration : 0,
              readyState: element.readyState,
              errorCode,
            });
          };
          element.addEventListener('loadedmetadata', () => finish(0), { once: true });
          element.addEventListener('error', () => finish(element.error?.code ?? -1), {
            once: true,
          });
          window.setTimeout(() => finish(element.error?.code ?? -2), 10_000);
          element.load();
        }),
    );
    expect(audio.errorCode).toBe(0);
    expect(audio.readyState).toBeGreaterThanOrEqual(1);
    expect(audio.duration).toBeGreaterThan(0);

    await page.goto(`${server.baseURL}${storyPath}/page-1`);
    await expect(page.getByText('Page 1 of 8', { exact: true })).toBeVisible();
    const hotspot = page.locator('[data-hotspot-button]');
    await expect(hotspot).toBeVisible();
    const hotspotStyles = await hotspot.evaluate((element) => ({
      attribute: element.getAttribute('style') ?? '',
      left: getComputedStyle(element).left,
      top: getComputedStyle(element).top,
      width: getComputedStyle(element).width,
      height: getComputedStyle(element).height,
    }));
    expect(hotspotStyles.attribute).toMatch(/left:/);
    expect(hotspotStyles.attribute).toMatch(/top:/);
    expect(hotspotStyles.attribute).toMatch(/width:/);
    expect(hotspotStyles.attribute).toMatch(/height:/);
    expect(hotspotStyles.left).not.toBe('auto');
    expect(hotspotStyles.top).not.toBe('auto');
    expect(hotspotStyles.width).not.toBe('0px');
    expect(hotspotStyles.height).not.toBe('0px');

    await hotspot.click();
    await expect(page.locator('[data-hotspot-response]')).toHaveCount(1);

    const page1Image = page.locator(
      '[data-painted-stage="tortoise-and-hare-page-1"] .painted-stage__image',
    );
    await expect
      .poll(() =>
        page1Image.evaluate((node) =>
          node instanceof HTMLImageElement && node.complete ? node.naturalWidth : 0,
        ),
      )
      .toBe(1600);

    await page.getByRole('link', { name: 'Next', exact: true }).click();
    await expect(page).toHaveURL((url) => url.pathname === `${storyPath}/page-2`);
    await expect(page.getByText('Page 2 of 8', { exact: true })).toBeVisible();

    expect(await readCspViolations(page)).toEqual([]);
    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
    expect(health.thirdPartyRequests).toEqual([]);
  });

  test('enforces script-src by blocking injected inline scripts', async ({ page }) => {
    await installCspRecorder(page);
    await page.goto(`${server.baseURL}/`);
    await expect(page.getByRole('heading', { level: 1, name: 'Little Library' })).toBeVisible();

    await page.evaluate(() => {
      window.__cspViolations = [];
      window.__cspInlineRan = false;
      const script = document.createElement('script');
      script.textContent = 'window.__cspInlineRan = true;';
      document.head.appendChild(script);
    });

    expect(await page.evaluate(() => window.__cspInlineRan)).toBe(false);
    await expect.poll(async () => (await readCspViolations(page)).length).toBeGreaterThan(0);
    const violations = await readCspViolations(page);
    expect(violations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          blockedURI: 'inline',
          disposition: 'enforce',
          effectiveDirective: expect.stringMatching(/^script-src(?:-elem)?$/),
        }),
      ]),
    );
  });
});

test.describe('enforced CSP service worker and offline', () => {
  test.use({ serviceWorkers: 'allow' });

  test('registers the worker, precaches without CSP violations and serves a painted deep link offline', async ({
    page,
    context,
    browserName,
  }) => {
    test.setTimeout(180_000);
    test.skip(
      browserName !== 'chromium',
      'Playwright service-worker offline automation is Chromium-only: offline CSP deep-link check',
    );

    await installCspRecorder(page);
    const health = trackPageHealth(page, server.baseURL);

    await page.goto(`${server.baseURL}/`);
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

    const cachedPaths = await page.evaluate(async () => {
      const paths = new Set<string>();
      for (const name of await caches.keys()) {
        const cache = await caches.open(name);
        for (const request of await cache.keys()) {
          paths.add(new URL(request.url).pathname);
        }
      }
      return [...paths].toSorted();
    });
    expect(cachedPaths).toHaveLength(70);
    expect(cachedPaths.filter((path) => path.endsWith('.mp3'))).toHaveLength(45);
    expect(
      cachedPaths.filter(
        (path) => path.startsWith('/art/tortoise-and-hare/') && path.endsWith('.webp'),
      ),
    ).toHaveLength(11);

    await context.setOffline(true);
    const offlineResponse = await page.goto(`${server.baseURL}${storyPath}/page-4`);
    expect(offlineResponse?.status()).toBe(200);
    expect(offlineResponse?.fromServiceWorker()).toBe(true);
    await expect(page.getByText('Page 4 of 8', { exact: true })).toBeVisible();
    const offlineImage = page.locator(
      '[data-painted-stage="tortoise-and-hare-page-4"] .painted-stage__image',
    );
    await expect
      .poll(() =>
        offlineImage.evaluate((node) =>
          node instanceof HTMLImageElement && node.complete ? node.naturalWidth : 0,
        ),
      )
      .toBe(1600);
    await expect(
      page.locator('[data-painted-stage="tortoise-and-hare-page-4"] [data-painted-fallback]'),
    ).toHaveCount(0);

    await page.getByRole('link', { name: 'Next', exact: true }).click();
    await expect(page).toHaveURL((url) => url.pathname === `${storyPath}/page-5`);
    await expect(page.getByText('Page 5 of 8', { exact: true })).toBeVisible();

    expect(await readCspViolations(page)).toEqual([]);
    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
    expect(health.thirdPartyRequests).toEqual([]);
  });
});
