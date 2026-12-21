import { expect, test, type Page } from '@playwright/test';
import {
  clipUrlForSentence,
  getAudioSnapshot,
  installAudioStub,
  sentencesForPage,
} from './audio-fixtures';
import { STORY_ID, storyPath, trackPageHealth } from './reader-fixtures';

interface TrackedRequest {
  readonly url: string;
  readonly pathname: string;
  readonly resourceType: string;
}

function pagePath(pageNumber: number): string {
  return `${storyPath}/page-${pageNumber}`;
}

function artworkUrl(pageId: string): string {
  return `/art/${STORY_ID}/${pageId}.webp`;
}

function firstClipUrl(pageId: string): string {
  const first = sentencesForPage(pageId)[0];
  if (first === undefined) {
    throw new Error(`Missing narration fixture sentence for ${pageId}`);
  }
  return clipUrlForSentence(first);
}

function trackRequests(page: Page): TrackedRequest[] {
  const requests: TrackedRequest[] = [];
  page.on('request', (request) => {
    const url = request.url();
    requests.push({
      url,
      pathname: new URL(url).pathname,
      resourceType: request.resourceType(),
    });
  });
  return requests;
}

function requestsForPath(requests: readonly TrackedRequest[], pathname: string): TrackedRequest[] {
  return requests.filter((request) => request.pathname === pathname);
}

function isBedAudioPath(pathname: string): boolean {
  return pathname.includes('/ambience/') || pathname.includes('/music/');
}

function warmPrefetchRequests(requests: readonly TrackedRequest[]): TrackedRequest[] {
  return requests.filter(
    (request) =>
      request.resourceType === 'fetch' &&
      (request.pathname.startsWith('/art/') ||
        (request.pathname.startsWith('/audio/') && !isBedAudioPath(request.pathname))),
  );
}

function applicationConsoleErrors(messages: readonly string[]): string[] {
  return messages.filter((message) => !message.startsWith('Failed to load resource:'));
}

async function waitForPaintedPage(page: Page, pageId: string): Promise<void> {
  const image = page.locator('.story-view .painted-stage__image');
  await expect(image).toHaveAttribute('src', artworkUrl(pageId));
  await expect
    .poll(
      async () =>
        image.evaluate(
          (element) =>
            element instanceof HTMLImageElement && element.complete && element.naturalWidth > 0,
        ),
      { timeout: 15_000 },
    )
    .toBe(true);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      }),
  );
}

async function clickListen(page: Page): Promise<void> {
  await page
    .getByRole('button', { name: /^(?:Listen to this page|Pause|Resume narration)$/ })
    .first()
    .click();
}

test.describe('reader next-page prefetch', () => {
  test('does not prefetch on the cold library route before or after a gesture', async ({
    page,
  }) => {
    const health = trackPageHealth(page, test.info().project.use.baseURL);
    const requests = trackRequests(page);
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: 'Little Library' })).toBeVisible();
    await page.waitForTimeout(300);

    expect(requests.filter((request) => request.pathname.startsWith('/audio/'))).toEqual([]);
    expect(
      requests.filter((request) => request.pathname.startsWith(`/art/${STORY_ID}/page-`)),
    ).toEqual([]);

    await page.getByRole('button', { name: 'Calm mode off', exact: true }).first().click();
    await page.waitForTimeout(400);

    expect(requests.filter((request) => request.pathname.startsWith('/audio/'))).toEqual([]);
    expect(
      requests.filter((request) => request.pathname.startsWith(`/art/${STORY_ID}/page-`)),
    ).toEqual([]);
    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  test('does not prefetch before a gesture on a painted story page', async ({ page }) => {
    await installAudioStub(page);
    const health = trackPageHealth(page, test.info().project.use.baseURL);
    const requests = trackRequests(page);
    await page.goto(pagePath(1));
    await waitForPaintedPage(page, 'page-1');
    await page.waitForTimeout(400);

    expect(requestsForPath(requests, artworkUrl('page-2'))).toEqual([]);
    expect(requestsForPath(requests, firstClipUrl('page-2'))).toEqual([]);
    expect(requests.filter((request) => request.pathname.startsWith('/audio/'))).toEqual([]);
    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  test('warms only the next page WebP and first narration clip once after paint and gesture', async ({
    page,
  }) => {
    await installAudioStub(page);
    const health = trackPageHealth(page, test.info().project.use.baseURL);
    const requests = trackRequests(page);
    await page.goto(pagePath(1));
    await waitForPaintedPage(page, 'page-1');

    expect(requestsForPath(requests, artworkUrl('page-2'))).toEqual([]);
    expect(requestsForPath(requests, firstClipUrl('page-2'))).toEqual([]);

    await clickListen(page);
    await expect
      .poll(() => requestsForPath(requests, artworkUrl('page-2')).length, { timeout: 5_000 })
      .toBe(1);
    await expect
      .poll(() => requestsForPath(requests, firstClipUrl('page-2')).length, { timeout: 5_000 })
      .toBe(1);
    await page.waitForTimeout(300);

    expect(requestsForPath(requests, artworkUrl('page-2'))).toHaveLength(1);
    expect(requestsForPath(requests, firstClipUrl('page-2'))).toHaveLength(1);
    expect(requestsForPath(requests, artworkUrl('page-2'))[0]?.resourceType).toBe('fetch');
    expect(requestsForPath(requests, firstClipUrl('page-2'))[0]?.resourceType).toBe('fetch');
    expect(
      requests.filter(
        (request) =>
          request.pathname.startsWith(`/art/${STORY_ID}/page-`) &&
          request.pathname !== artworkUrl('page-1') &&
          request.pathname !== artworkUrl('page-2'),
      ),
    ).toEqual([]);
    expect(
      requests.filter(
        (request) =>
          request.pathname.startsWith('/audio/') &&
          !isBedAudioPath(request.pathname) &&
          request.pathname !== firstClipUrl('page-2'),
      ),
    ).toEqual([]);
    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  test('does not prefetch past the final story page', async ({ page }) => {
    await installAudioStub(page);
    const health = trackPageHealth(page, test.info().project.use.baseURL);
    const requests = trackRequests(page);
    await page.goto(pagePath(8));
    await waitForPaintedPage(page, 'page-8');
    await clickListen(page);
    await page.waitForTimeout(500);

    expect(requestsForPath(requests, artworkUrl('page-9'))).toEqual([]);
    expect(
      requests
        .filter((request) => request.pathname.startsWith('/art/'))
        .every((request) => request.pathname === artworkUrl('page-8')),
    ).toBe(true);
    expect(
      requests.filter(
        (request) => request.pathname.startsWith('/audio/') && !isBedAudioPath(request.pathname),
      ),
    ).toEqual([]);
    expect(warmPrefetchRequests(requests)).toEqual([]);
    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  test('suppresses prefetch when Save-Data is enabled', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'connection', {
        configurable: true,
        get: () => ({ saveData: true }),
      });
    });
    await installAudioStub(page);
    const health = trackPageHealth(page, test.info().project.use.baseURL);
    const requests = trackRequests(page);
    await page.goto(pagePath(1));
    await waitForPaintedPage(page, 'page-1');
    expect(await page.evaluate(() => Reflect.get(navigator, 'connection')?.saveData === true)).toBe(
      true,
    );

    await clickListen(page);
    await page.waitForTimeout(600);

    expect(requestsForPath(requests, artworkUrl('page-2'))).toEqual([]);
    expect(requestsForPath(requests, firstClipUrl('page-2'))).toEqual([]);
    expect(warmPrefetchRequests(requests)).toEqual([]);
    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  test('skips cached resources and keeps in-flight prefetch requests deduplicated', async ({
    page,
  }) => {
    await installAudioStub(page);
    const health = trackPageHealth(page, test.info().project.use.baseURL);
    const requests = trackRequests(page);
    const nextArtwork = artworkUrl('page-2');
    const nextClip = firstClipUrl('page-2');
    await page.route('**/art/tortoise-and-hare/page-2.webp', async (route) => {
      if (route.request().resourceType() === 'fetch') {
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      await route.continue().catch(() => undefined);
    });
    await page.route(`**${nextClip}`, async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 250));
      await route.continue().catch(() => undefined);
    });
    await page.goto(pagePath(1));
    await waitForPaintedPage(page, 'page-1');
    await page.evaluate(async (url) => {
      const cache = await caches.open('little-library-prefetch-test');
      await cache.put(new URL(url, location.href).href, new Response('cached'));
    }, nextArtwork);

    await clickListen(page);
    await expect.poll(() => requestsForPath(requests, nextClip).length, { timeout: 5_000 }).toBe(1);
    await page
      .getByRole('button', { name: /Sound (?:On|Off)/ })
      .first()
      .click();
    await page.waitForTimeout(50);
    await page
      .getByRole('button', { name: /Sound (?:On|Off)/ })
      .first()
      .click();
    await page.waitForTimeout(500);

    expect(requestsForPath(requests, nextArtwork)).toEqual([]);
    expect(requestsForPath(requests, nextClip)).toHaveLength(1);
    expect(requestsForPath(requests, nextClip)[0]?.resourceType).toBe('fetch');
    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  test('aborts prefetch silently on navigation and keeps the next page usable', async ({
    page,
  }) => {
    await installAudioStub(page);
    const health = trackPageHealth(page, test.info().project.use.baseURL);
    const requests = trackRequests(page);
    const nextArtwork = artworkUrl('page-2');
    const nextClip = firstClipUrl('page-2');
    await page.route(`**${nextArtwork}`, async (route) => {
      if (route.request().resourceType() === 'fetch') {
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
      await route.continue().catch(() => undefined);
    });
    await page.route(`**${nextClip}`, async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 500));
      await route.continue().catch(() => undefined);
    });
    await page.goto(pagePath(1));
    await waitForPaintedPage(page, 'page-1');

    await clickListen(page);
    await expect
      .poll(
        () =>
          requestsForPath(requests, nextArtwork).length +
          requestsForPath(requests, nextClip).length,
        { timeout: 5_000 },
      )
      .toBeGreaterThan(0);
    await page.locator('.story-controls a').filter({ hasText: 'Next' }).click();
    await expect(page).toHaveURL(new RegExp(`${pagePath(2)}$`));
    await waitForPaintedPage(page, 'page-2');

    await expect
      .poll(
        async () => {
          const snapshot = await getAudioSnapshot(page);
          return snapshot.srcHistory.some((source) => source.endsWith(nextClip));
        },
        { timeout: 5_000 },
      )
      .toBe(true);
    await expect(page.locator('.story-view .painted-stage__image')).toBeVisible();
    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  test('swallows prefetch failures and still allows navigation and playback', async ({ page }) => {
    await installAudioStub(page);
    const health = trackPageHealth(page, test.info().project.use.baseURL);
    const requests = trackRequests(page);
    const nextArtwork = artworkUrl('page-2');
    const nextClip = firstClipUrl('page-2');
    await page.route(`**${nextArtwork}`, async (route) => {
      if (route.request().resourceType() === 'fetch') {
        await route.abort('failed');
        return;
      }
      await route.continue();
    });
    await page.route(`**${nextClip}`, async (route) => {
      await route.fulfill({ status: 500, contentType: 'audio/mpeg', body: 'failure' });
    });
    await page.goto(pagePath(1));
    await waitForPaintedPage(page, 'page-1');

    await clickListen(page);
    await expect
      .poll(() => requestsForPath(requests, nextArtwork).length, { timeout: 5_000 })
      .toBe(1);
    await expect.poll(() => requestsForPath(requests, nextClip).length, { timeout: 5_000 }).toBe(1);

    await page.locator('.story-controls a').filter({ hasText: 'Next' }).click();
    await expect(page).toHaveURL(new RegExp(`${pagePath(2)}$`));
    await waitForPaintedPage(page, 'page-2');
    await expect
      .poll(
        async () => {
          const snapshot = await getAudioSnapshot(page);
          return snapshot.srcHistory.some((source) => source.endsWith(nextClip));
        },
        { timeout: 5_000 },
      )
      .toBe(true);
    expect(applicationConsoleErrors(health.consoleErrors)).toEqual([]);
    expect(health.pageErrors).toEqual([]);
    expect(health.thirdPartyRequests).toEqual([]);
  });
});
