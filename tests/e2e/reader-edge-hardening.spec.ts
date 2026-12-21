import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import {
  clearAudioPlayFailures,
  getAudioContextSnapshot,
  getAudioSnapshot,
  installAudioContextStub,
  installAudioStub,
  installBedRouteStub,
} from './audio-fixtures';
import { expectMinimumTargetSizes, storyPath, trackPageHealth } from './reader-fixtures';
import { UI_STRINGS } from '../../src/lib/ui-strings';

const WCAG_2_2_AA_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'];

async function expectZeroSeriousAxe(page: Page, context: string): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(WCAG_2_2_AA_TAGS).analyze();
  const seriousOrCritical = results.violations
    .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    .map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      nodes: violation.nodes.map((node) => node.target.join(' ')),
    }));
  expect(seriousOrCritical, context).toEqual([]);
}

async function triggerReaderFailureOnNextPage(page: Page): Promise<void> {
  await page.evaluate(() => {
    const original = Element.prototype.getBoundingClientRect;
    let thrown = false;
    Element.prototype.getBoundingClientRect = function () {
      if (!thrown && this instanceof Element && this.classList.contains('tap-hotspot-layer')) {
        thrown = true;
        throw new Error('Simulated reader render failure');
      }
      return original.call(this);
    };
  });
  await page.getByRole('link', { name: 'Next', exact: true }).click();
  await expect(page.locator('.error-boundary')).toBeVisible();
}

test.describe('reader edge-case hardening', () => {
  test('shows a calm accessible loading state for slow painted art and resolves cleanly', async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(60_000);
    const health = trackPageHealth(page, baseURL);
    let releaseArtwork: (() => void) | undefined;
    const heldArtwork = new Promise<void>((resolve) => {
      releaseArtwork = resolve;
    });
    let markRequestSeen: (() => void) | undefined;
    const artworkSeen = new Promise<void>((resolve) => {
      markRequestSeen = resolve;
    });
    await page.route('**/art/tortoise-and-hare/page-3.webp', async (route) => {
      markRequestSeen?.();
      await heldArtwork;
      await route.continue().catch(() => undefined);
    });

    await page.goto(`${storyPath}/page-3`, { waitUntil: 'domcontentloaded' });
    await artworkSeen;
    const stage = page.locator('[data-painted-stage="tortoise-and-hare-page-3"]');
    await expect(stage).toHaveAttribute('data-painted-state', 'loading');
    const loading = stage.locator('.painted-stage__notice');
    await expect(loading).toBeVisible();
    await expect(loading.locator('[role="status"]')).toBeVisible();
    await expect(loading).toContainText(UI_STRINGS.painted.loading);
    const stageBox = await stage.boundingBox();
    expect(stageBox).not.toBeNull();
    expect(stageBox?.width ?? 0).toBeGreaterThan(0);
    expect(stageBox?.height ?? 0).toBeGreaterThan(0);
    await expect(page.getByRole('link', { name: 'Next', exact: true })).toBeVisible();
    await expectMinimumTargetSizes(page);
    await expectZeroSeriousAxe(page, 'slow painted art loading');

    releaseArtwork?.();
    await expect(stage).toHaveAttribute('data-painted-state', 'loaded');
    await expect(loading).toHaveCount(0);
    const image = stage.locator('.painted-stage__image');
    await expect(image).toHaveCount(1);
    await expect
      .poll(async () =>
        image.evaluate((node) => (node instanceof HTMLImageElement ? node.naturalWidth : 0)),
      )
      .toBe(1600);
    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
    expect(health.thirdPartyRequests).toEqual([]);
  });

  test('aborted painted art shows friendly unavailable state and Retry restores it', async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(60_000);
    const health = trackPageHealth(page, baseURL);
    let attempts = 0;
    await page.route('**/art/tortoise-and-hare/page-3.webp', async (route) => {
      attempts += 1;
      if (attempts === 1) {
        await route.abort('failed');
        return;
      }
      await route.continue();
    });

    await page.goto(`${storyPath}/page-3`);
    const stage = page.locator('[data-painted-stage="tortoise-and-hare-page-3"]');
    await expect(stage).toHaveAttribute('data-painted-state', 'failed');
    await expect(stage).toHaveAttribute('data-painted-calm', 'true');
    await expect(stage.locator('[data-painted-fallback]')).toHaveCount(1);
    await expect(stage.locator('[data-painted-fallback]')).toHaveAttribute('aria-hidden', 'true');
    await expect(stage.locator('.painted-stage__notice')).toContainText(
      UI_STRINGS.painted.unavailable,
    );
    await expect(stage.locator('.painted-stage__image')).toHaveCount(0);
    await expect(stage.locator('img')).toHaveCount(0);
    const retry = stage.getByRole('button', { name: UI_STRINGS.painted.retry });
    await expect(retry).toBeVisible();
    const stageBox = await stage.boundingBox();
    expect(stageBox?.width ?? 0).toBeGreaterThan(0);
    expect(stageBox?.height ?? 0).toBeGreaterThan(0);
    await expect(page.getByRole('link', { name: 'Next', exact: true })).toBeVisible();
    await expectMinimumTargetSizes(page);
    await expectZeroSeriousAxe(page, 'painted art unavailable');

    await retry.focus();
    await page.keyboard.press('Enter');
    await expect(stage).toHaveAttribute('data-painted-state', 'loaded');
    await expect(stage.locator('.painted-stage__notice')).toHaveCount(0);
    await expect(stage.locator('.painted-stage__image')).toHaveCount(1);
    await expect
      .poll(async () =>
        stage
          .locator('.painted-stage__image')
          .evaluate((node) => (node instanceof HTMLImageElement ? node.naturalWidth : 0)),
      )
      .toBe(1600);
    expect(attempts).toBeGreaterThanOrEqual(2);

    await page.getByRole('link', { name: 'Next', exact: true }).click();
    await expect(page).toHaveURL((url) => url.pathname === `${storyPath}/page-4`);
    await expect(page.locator('[data-painted-stage="tortoise-and-hare-page-4"]')).toHaveAttribute(
      'data-painted-state',
      'loaded',
    );
    expect(health.pageErrors).toEqual([]);
    expect(
      health.consoleErrors.filter(
        (message) => !/Failed to load resource|net::|ERR_/i.test(message),
      ),
    ).toEqual([]);
    expect(health.thirdPartyRequests).toEqual([]);
  });

  test('decode-failing painted art shows retry state and recovers on Retry', async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(60_000);
    const health = trackPageHealth(page, baseURL);
    await page.addInitScript(() => {
      const originalDecode = HTMLImageElement.prototype.decode;
      let failNextDecode = true;
      HTMLImageElement.prototype.decode = function () {
        if (failNextDecode) {
          failNextDecode = false;
          return Promise.reject(new DOMException('Simulated decode failure', 'EncodingError'));
        }
        return originalDecode.call(this);
      };
    });

    await page.goto(`${storyPath}/page-3`);
    const stage = page.locator('[data-painted-stage="tortoise-and-hare-page-3"]');
    await expect(stage).toHaveAttribute('data-painted-state', 'failed');
    await expect(stage.locator('.painted-stage__notice')).toContainText(
      UI_STRINGS.painted.unavailable,
    );
    await expectZeroSeriousAxe(page, 'decode-failing painted art');

    const retry = stage.getByRole('button', { name: UI_STRINGS.painted.retry });
    await retry.click();
    await expect(stage).toHaveAttribute('data-painted-state', 'loaded');
    await expect(stage.locator('.painted-stage__image')).toHaveCount(1);
    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
    expect(health.thirdPartyRequests).toEqual([]);
  });

  test('persistent missing painted art keeps calm messaging and leaves navigation usable', async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(60_000);
    const health = trackPageHealth(page, baseURL);
    let attempts = 0;
    await page.route('**/art/tortoise-and-hare/page-3.webp', async (route) => {
      attempts += 1;
      await route.fulfill({ status: 404, contentType: 'text/plain', body: 'missing art' });
    });

    await page.goto(`${storyPath}/page-3`);
    const stage = page.locator('[data-painted-stage="tortoise-and-hare-page-3"]');
    await expect(stage).toHaveAttribute('data-painted-state', 'failed');
    const retry = stage.getByRole('button', { name: UI_STRINGS.painted.retry });
    await retry.click();
    await expect(stage).toHaveAttribute('data-painted-state', 'failed');
    await expect(stage.locator('.painted-stage__notice')).toContainText(
      UI_STRINGS.painted.unavailable,
    );
    await expect(retry).toBeEnabled();
    await expect(retry).toBeVisible();
    expect(attempts).toBeGreaterThanOrEqual(2);
    await expect(page.getByRole('link', { name: 'Next', exact: true })).toBeVisible();
    await page.getByRole('link', { name: 'Next', exact: true }).click();
    await expect(page).toHaveURL((url) => url.pathname === `${storyPath}/page-4`);
    await expect(page.locator('[data-painted-stage="tortoise-and-hare-page-4"]')).toHaveAttribute(
      'data-painted-state',
      'loaded',
    );
    expect(health.pageErrors).toEqual([]);
    expect(
      health.consoleErrors.filter(
        (message) => !/Failed to load resource|net::|ERR_|404/i.test(message),
      ),
    ).toEqual([]);
    expect(health.thirdPartyRequests).toEqual([]);
  });

  test('top-level error boundary catches a deep-route throw, focuses heading and returns to library', async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(60_000);
    const health = trackPageHealth(page, baseURL);
    const requestedUrls: string[] = [];
    page.on('request', (request) => requestedUrls.push(request.url()));

    await page.goto(`${storyPath}/page-2`);
    await expect(page.locator('[data-painted-stage="tortoise-and-hare-page-2"]')).toHaveAttribute(
      'data-painted-state',
      'loaded',
    );
    await triggerReaderFailureOnNextPage(page);

    const boundary = page.locator('.error-boundary');
    await expect(
      boundary.getByRole('heading', { level: 1, name: UI_STRINGS.error.heading }),
    ).toBeVisible();
    await expect(boundary).toContainText(UI_STRINGS.error.body);
    await expect.poll(() => page.evaluate(() => document.activeElement?.tagName)).toBe('H1');
    await expect(page.getByRole('button', { name: UI_STRINGS.error.reload })).toBeVisible();
    const backToLibrary = page.getByRole('link', { name: UI_STRINGS.notFound.backToLibrary });
    await expect(backToLibrary).toBeVisible();
    await expect(backToLibrary).toHaveAttribute('href', '/');
    await expect(backToLibrary).toContainText(UI_STRINGS.notFound.backToLibrary);
    await expectMinimumTargetSizes(page);
    await expectZeroSeriousAxe(page, 'error boundary');
    expect(health.consoleErrors.length).toBeGreaterThan(0);
    expect(
      health.consoleErrors.every((message) => message.includes('[Little Library] error')),
    ).toBe(true);
    expect(health.pageErrors).toEqual([]);
    expect(health.thirdPartyRequests).toEqual([]);
    expect(
      requestedUrls.filter((url) => /\b(?:analytics|telemetry|sentry|datadog)\b/i.test(url)),
    ).toEqual([]);

    await backToLibrary.click();
    await expect(page).toHaveURL((url) => url.pathname === '/');
    await expect(page.locator('.error-boundary')).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 1, name: 'Little Library' })).toBeVisible();
    await expect(page.locator('[data-painted-stage="tortoise-and-hare-library"]')).toHaveAttribute(
      'data-painted-state',
      'loaded',
    );
  });

  test('top-level error boundary Reload recovers the same deep route', async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto(`${storyPath}/page-2`);
    await expect(page.locator('[data-painted-stage="tortoise-and-hare-page-2"]')).toHaveAttribute(
      'data-painted-state',
      'loaded',
    );
    await triggerReaderFailureOnNextPage(page);
    await expect(page.locator('.error-boundary')).toBeVisible();

    await page.getByRole('button', { name: UI_STRINGS.error.reload }).click();
    await page.waitForLoadState('load');
    await expect(page).toHaveURL((url) => url.pathname === `${storyPath}/page-3`);
    await expect(page.locator('.error-boundary')).toHaveCount(0);
    await expect(page.locator('[data-painted-stage="tortoise-and-hare-page-3"]')).toHaveAttribute(
      'data-painted-state',
      'loaded',
    );
    await expect(page.locator('.painted-stage__image')).toHaveCount(1);
  });

  test('bed decode failures stay silent while narration and navigation keep working', async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(60_000);
    const health = trackPageHealth(page, baseURL);
    await installAudioStub(page);
    await installAudioContextStub(page);
    await installBedRouteStub(page);
    await page.addInitScript(() => {
      const contextPrototype = window.AudioContext?.prototype;
      if (contextPrototype === undefined) {
        return;
      }
      const host = window as unknown as { __decodeFailureAttempts?: number };
      host.__decodeFailureAttempts = 0;
      contextPrototype.decodeAudioData = () => {
        host.__decodeFailureAttempts = (host.__decodeFailureAttempts ?? 0) + 1;
        return Promise.reject(new DOMException('Simulated decode failure', 'EncodingError'));
      };
    });

    await page.goto(`${storyPath}/page-1`);
    await expect(page.locator('[data-painted-stage="tortoise-and-hare-page-1"]')).toHaveAttribute(
      'data-painted-state',
      'loaded',
    );
    await page.getByRole('button', { name: 'Listen to this page', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Pause narration', exact: true })).toBeVisible();
    await expect
      .poll(async () => (await getAudioSnapshot(page)).playCalls)
      .toBeGreaterThanOrEqual(1);
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            (window as unknown as { __decodeFailureAttempts?: number }).__decodeFailureAttempts ??
            0,
        ),
      )
      .toBeGreaterThanOrEqual(1);
    const contextSnapshot = await getAudioContextSnapshot(page);
    expect(contextSnapshot.contextsCreated).toBeGreaterThanOrEqual(1);
    expect(contextSnapshot.bufferSources.filter((source) => source.started)).toEqual([]);
    await expect(page.locator('.painted-stage__notice')).toHaveCount(0);
    await expect(page.locator('.error-boundary')).toHaveCount(0);
    await page.getByRole('link', { name: 'Next', exact: true }).click();
    await expect(page).toHaveURL((url) => url.pathname === `${storyPath}/page-2`);
    await expect(page.locator('[data-painted-stage="tortoise-and-hare-page-2"]')).toHaveAttribute(
      'data-painted-state',
      'loaded',
    );
    await clearAudioPlayFailures(page);
    expect(health.pageErrors).toEqual([]);
    expect(health.consoleErrors).toEqual([]);
    expect(health.thirdPartyRequests).toEqual([]);
  });

  test('hotspot cue playback failure stays silent and leaves response and navigation usable', async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(60_000);
    const health = trackPageHealth(page, baseURL);
    await installAudioStub(page);
    await installAudioContextStub(page);
    await page.addInitScript(() => {
      const contextPrototype = window.AudioContext?.prototype;
      if (contextPrototype === undefined) {
        return;
      }
      contextPrototype.createOscillator = () => {
        throw new Error('Simulated cue failure');
      };
      contextPrototype.createBufferSource = () => {
        throw new Error('Simulated cue noise failure');
      };
    });

    await page.goto(`${storyPath}/page-3`);
    await expect(page.locator('[data-painted-stage="tortoise-and-hare-page-3"]')).toHaveAttribute(
      'data-painted-state',
      'loaded',
    );
    const hotspot = page.locator('[data-hotspot-button]');
    await expect(hotspot).toHaveCount(1);
    await hotspot.click();
    await expect(hotspot).toHaveAttribute('data-hotspot-active', 'true');
    await expect(page.locator('[data-hotspot-response]')).toHaveCount(1);
    await page.getByRole('link', { name: 'Next', exact: true }).click();
    await expect(page).toHaveURL((url) => url.pathname === `${storyPath}/page-4`);
    await expect(page.locator('[data-painted-stage="tortoise-and-hare-page-4"]')).toHaveAttribute(
      'data-painted-state',
      'loaded',
    );
    expect(health.pageErrors).toEqual([]);
    expect(health.consoleErrors).toEqual([]);
    expect(health.thirdPartyRequests).toEqual([]);
  });

  test('unknown routes still show friendly not-found with working Back to library', async ({
    page,
    baseURL,
  }) => {
    const health = trackPageHealth(page, baseURL);
    await page.goto(`${storyPath}/page-99`);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/not|couldn|find|page/i);
    const back = page.getByRole('link', { name: 'Back to library' });
    await expect(back).toHaveAttribute('href', '/');
    await back.click();
    await expect(page).toHaveURL((url) => url.pathname === '/');
    await expect(page.getByRole('heading', { level: 1, name: 'Little Library' })).toBeVisible();
    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
    expect(health.thirdPartyRequests).toEqual([]);
  });
});
