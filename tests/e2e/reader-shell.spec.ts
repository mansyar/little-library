import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import {
  PROGRESS_KEY,
  STORY_ID,
  coverCredit,
  coverPage,
  coverTitle,
  dragFromStage,
  endClosingLine,
  endMoral,
  expectMinimumTargetSizes,
  readAloudForPage,
  storyBook,
  storyPath,
  swipeStageLeft,
  swipeStageRight,
  trackPageHealth,
} from './reader-fixtures';
import { expectNoHorizontalOverflow } from './reader-fixtures';
import { installAudioStub } from './audio-fixtures';

test.describe.configure({ timeout: 180_000 });

async function installDeferredNarrationPlay(page: Page): Promise<void> {
  await page.evaluate(() => {
    const pending: Array<() => void> = [];
    const proto = window.Audio.prototype as Audio & { play(this: Audio): Promise<void> };
    const originalPlay = proto.play;
    proto.play = function deferredPlay(this: Audio): Promise<void> {
      void originalPlay.call(this).catch(() => {});
      return new Promise<void>((resolve) => {
        pending.push(resolve);
      });
    };
    (
      window as unknown as {
        __deferredNarrationPlay: { release(): void; pending(): number };
      }
    ).__deferredNarrationPlay = {
      release() {
        for (const resolve of pending.splice(0)) {
          resolve();
        }
      },
      pending() {
        return pending.length;
      },
    };
  });
}

async function releaseDeferredNarrationPlay(page: Page): Promise<number> {
  return page.evaluate(() => {
    const deferred = (
      window as unknown as {
        __deferredNarrationPlay: { release(): void; pending(): number };
      }
    ).__deferredNarrationPlay;
    const count = deferred.pending();
    deferred.release();
    return count;
  });
}

function storyPagePath(pageNumber: number): string {
  return `${storyPath}/page-${pageNumber}`;
}

const endPath = `${storyPath}/end`;

async function expectPathname(page: Page, pathname: string): Promise<void> {
  await expect(page).toHaveURL((url) => url.pathname === pathname);
}

async function expectStoryPage(page: Page, pageNumber: number): Promise<void> {
  const indicator = `Page ${pageNumber} of 8`;
  await expectPathname(page, storyPagePath(pageNumber));
  await expect(page).toHaveTitle(`${storyBook.title} · ${indicator} · Little Library`);
  await expect(page.getByRole('heading', { level: 1, name: storyBook.title })).toBeVisible();
  await expect(page.getByText(readAloudForPage(pageNumber), { exact: true })).toBeVisible();
  await expect(page.getByText(indicator, { exact: true })).toBeVisible();
}

async function expectCover(page: Page): Promise<void> {
  await expectPathname(page, storyPath);
  await expect(page).toHaveTitle(`${storyBook.title} · Little Library`);
  await expect(page.getByRole('heading', { level: 1, name: coverTitle })).toBeVisible();
  await expect(page.getByText(coverPage.tagline ?? '', { exact: true })).toBeVisible();
  await expect(page.getByText(coverCredit, { exact: true })).toBeVisible();
}

async function expectEnd(page: Page): Promise<void> {
  await expectPathname(page, endPath);
  await expect(page).toHaveTitle(`${storyBook.title} · The End · Little Library`);
  await expect(page.getByRole('heading', { level: 1, name: storyBook.title })).toBeVisible();
  await expect(page.getByText('The End', { exact: true })).toBeVisible();
  await expect(page.getByText(endClosingLine, { exact: true })).toHaveCount(1);
  await expect(page.getByText(endClosingLine, { exact: true })).toBeVisible();
  await expect(page.getByText(endMoral, { exact: true })).toHaveCount(1);
  await expect(page.getByText(endMoral, { exact: true })).toBeVisible();
}

async function setMarker(page: Page): Promise<void> {
  await page.evaluate(() => {
    (window as unknown as Record<string, unknown>).readerSessionMarker = 'kept';
  });
}

async function marker(page: Page): Promise<unknown> {
  return page.evaluate(() => (window as unknown as Record<string, unknown>).readerSessionMarker);
}

async function readProgress(
  page: Page,
): Promise<{ lastPageByStory?: Record<string, string> } | null> {
  return page.evaluate((key) => {
    const raw = localStorage.getItem(key);
    return raw === null ? null : (JSON.parse(raw) as { lastPageByStory?: Record<string, string> });
  }, PROGRESS_KEY);
}

test.describe('library entry screen', () => {
  test('renders the painted library nook, one Open card per story and self-hosted fonts', async ({
    page,
    baseURL,
  }) => {
    const health = trackPageHealth(page, baseURL);
    await page.goto('/');

    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page).toHaveTitle('Little Library');
    await expect(page.getByRole('heading', { level: 1, name: 'Little Library' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: storyBook.title })).toBeVisible();
    await expect(page.getByText(storyBook.subtitle ?? '', { exact: true })).toBeVisible();

    const openCard = page.getByRole('link', { name: /Open/ });
    await expect(openCard).toHaveCount(1);
    await expect(openCard).toHaveAttribute('href', storyPath);
    const cardBox = await openCard.boundingBox();
    expect(cardBox).not.toBeNull();
    expect(cardBox?.width ?? 0).toBeGreaterThanOrEqual(64);
    expect(cardBox?.height ?? 0).toBeGreaterThanOrEqual(64);

    const description = await page.locator('meta[name="description"]').getAttribute('content');
    expect(description).toBeTruthy();
    const paintedImages = page.locator('.painted-stage__image');
    await expect(paintedImages).toHaveCount(2);
    const imageAttributes = await paintedImages.evaluateAll((elements) =>
      elements.map((element) => ({
        ariaHidden: element.getAttribute('aria-hidden'),
        alt: element.getAttribute('alt'),
      })),
    );
    expect(imageAttributes).toEqual([
      { ariaHidden: 'true', alt: '' },
      { ariaHidden: 'true', alt: '' },
    ]);
    await expect(page.locator('[data-painted-stage="tortoise-and-hare-library"]')).toHaveCount(1);
    await expect(page.locator('[data-painted-stage="tortoise-and-hare-cover"]')).toHaveCount(1);
    expect(await page.locator('svg text').count()).toBe(0);
    await expect(page.locator('.production-scene-art')).toHaveCount(0);
    await expect(page.locator('.reader-stage-art')).toHaveCount(0);
    await expect(page.locator('.library-nook')).toHaveCount(0);
    await expect(page.locator('.book-cover-art')).toHaveCount(0);

    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    const fonts = await page.evaluate(() => ({
      body: getComputedStyle(document.body).fontFamily,
      heading: getComputedStyle(document.querySelector('h1') ?? document.body).fontFamily,
      loaded: [...document.fonts]
        .filter((font) => font.status === 'loaded')
        .map((font) => font.family),
    }));
    expect(fonts.heading).toContain('Fredoka');
    expect(fonts.body).toContain('Andika');
    expect(fonts.loaded).toContain('Fredoka');
    expect(fonts.loaded).toContain('Andika');

    await expectMinimumTargetSizes(page);
    await expectNoHorizontalOverflow(page);
    expect(health.thirdPartyRequests).toEqual([]);
    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });
});

test.describe('client-side reader journey', () => {
  test('keeps Back and Next fixed while narration status appears and clears on Page 3', async ({
    page,
  }) => {
    await installAudioStub(page);
    await page.goto(storyPagePath(3));
    await expectStoryPage(page, 3);
    const next = page.getByRole('link', { name: 'Next', exact: true });
    const before = await next.boundingBox();
    expect(before).not.toBeNull();

    await installDeferredNarrationPlay(page);
    await page.getByRole('button', { name: 'Listen to this page', exact: true }).click();
    const loading = page.locator('.narration-status');
    await expect(loading).toBeVisible();

    const whileLoading = await next.boundingBox();
    expect(whileLoading).not.toBeNull();
    expect(Math.abs((whileLoading?.x ?? 0) - (before?.x ?? 0))).toBeLessThanOrEqual(0.5);
    expect(Math.abs((whileLoading?.y ?? 0) - (before?.y ?? 0))).toBeLessThanOrEqual(0.5);

    expect(await releaseDeferredNarrationPlay(page)).toBeGreaterThan(0);
    await expect(loading).toHaveCount(0);
    const after = await next.boundingBox();
    expect(after).not.toBeNull();
    expect(Math.abs((after?.x ?? 0) - (before?.x ?? 0))).toBeLessThanOrEqual(0.5);
    expect(Math.abs((after?.y ?? 0) - (before?.y ?? 0))).toBeLessThanOrEqual(0.5);

    await next.click();
    await expectStoryPage(page, 4);
  });

  test('library → cover → every story page → end with Next, ArrowRight and swipe', async ({
    page,
    baseURL,
  }) => {
    const health = trackPageHealth(page, baseURL);
    await page.goto('/');
    await setMarker(page);
    await page.getByRole('link', { name: /Open/ }).click();

    await expectCover(page);
    await expect(page.getByRole('link', { name: 'Start story' })).toHaveAttribute(
      'href',
      storyPagePath(1),
    );
    await expect(page.getByRole('link', { name: 'Continue reading' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Back to library' })).toHaveAttribute('href', '/');
    expect(await marker(page)).toBe('kept');
    await expect.poll(() => page.evaluate(() => document.activeElement?.id)).toBe('reader-main');
    expect(await readProgress(page)).toBeNull();
    await expectMinimumTargetSizes(page);
    await expectNoHorizontalOverflow(page);

    await page.getByRole('link', { name: 'Start story' }).click();
    await expectStoryPage(page, 1);
    await expect(page.getByRole('link', { name: 'Back', exact: true })).toHaveAttribute(
      'href',
      storyPath,
    );
    await expect(page.getByRole('link', { name: 'Next', exact: true })).toHaveAttribute(
      'href',
      storyPagePath(2),
    );
    await expectMinimumTargetSizes(page);
    expect((await readProgress(page))?.lastPageByStory?.[STORY_ID]).toBe('page-1');

    for (let pageNumber = 2; pageNumber <= 8; pageNumber += 1) {
      if (pageNumber === 2 || pageNumber === 4 || pageNumber === 6 || pageNumber === 7) {
        await page.getByRole('link', { name: 'Next', exact: true }).click();
      } else if (pageNumber === 3 || pageNumber === 5) {
        await page.keyboard.press('ArrowRight');
      } else {
        await swipeStageLeft(page);
      }
      await expectStoryPage(page, pageNumber);
      await expect.poll(() => page.evaluate(() => document.activeElement?.id)).toBe('reader-main');
      expect((await readProgress(page))?.lastPageByStory?.[STORY_ID]).toBe(`page-${pageNumber}`);
    }

    expect(await marker(page)).toBe('kept');
    await page.getByRole('link', { name: 'Next', exact: true }).click();
    await expectEnd(page);
    await expect.poll(() => page.evaluate(() => document.activeElement?.id)).toBe('reader-main');
    await expect(page.getByText(storyBook.credit, { exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Read again' })).toHaveAttribute('href', storyPath);
    await expect(page.getByRole('link', { name: 'Back to library' })).toHaveAttribute('href', '/');
    expect(endClosingLine).not.toContain(endMoral);
    expect((await readProgress(page))?.lastPageByStory?.[STORY_ID]).toBe('end');
    await expectMinimumTargetSizes(page);
    await expectNoHorizontalOverflow(page);
    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
    expect(health.thirdPartyRequests).toEqual([]);
  });

  test('Back, ArrowLeft, swipe right, browser Back/Forward and deep-link reload restore pages', async ({
    page,
    baseURL,
  }) => {
    const health = trackPageHealth(page, baseURL);
    await page.goto(storyPagePath(3));
    await setMarker(page);
    await expectStoryPage(page, 3);

    await page.getByRole('link', { name: 'Back', exact: true }).click();
    await expectStoryPage(page, 2);
    await page.keyboard.press('ArrowLeft');
    await expectStoryPage(page, 1);
    await swipeStageRight(page);

    await expectCover(page);
    await expect(page.getByRole('link', { name: 'Continue reading' })).toHaveAttribute(
      'href',
      storyPagePath(1),
    );
    expect(await marker(page)).toBe('kept');

    await page.evaluate(() => window.history.back());
    await expectStoryPage(page, 1);
    expect(await marker(page)).toBe('kept');

    await page.evaluate(() => window.history.forward());
    await expectCover(page);
    expect(await marker(page)).toBe('kept');

    await page.goto(storyPagePath(4));
    await expectStoryPage(page, 4);
    await expect(page).toHaveTitle(`${storyBook.title} · Page 4 of 8 · Little Library`);
    await page.reload();
    await expectStoryPage(page, 4);
    expect((await readProgress(page))?.lastPageByStory?.[STORY_ID]).toBe('page-4');

    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
    expect(health.thirdPartyRequests).toEqual([]);
  });

  test('Continue reading restores saved progress and visiting the cover never clears it', async ({
    page,
    baseURL,
  }) => {
    const health = trackPageHealth(page, baseURL);
    await page.goto('/');
    await page.evaluate(
      ({ key, storyId }) => {
        localStorage.setItem(
          key,
          JSON.stringify({ version: 1, lastPageByStory: { [storyId]: 'page-3' } }),
        );
      },
      { key: PROGRESS_KEY, storyId: STORY_ID },
    );

    await page.getByRole('link', { name: /Open/ }).click();
    await expectCover(page);
    const continueLink = page.getByRole('link', { name: 'Continue reading' });
    await expect(continueLink).toHaveAttribute('href', storyPagePath(3));
    expect((await readProgress(page))?.lastPageByStory?.[STORY_ID]).toBe('page-3');

    await page.reload();
    await expectCover(page);
    await expect(page.getByRole('link', { name: 'Continue reading' })).toHaveAttribute(
      'href',
      storyPagePath(3),
    );
    expect((await readProgress(page))?.lastPageByStory?.[STORY_ID]).toBe('page-3');

    await page.getByRole('link', { name: 'Continue reading' }).click();
    await expectStoryPage(page, 3);
    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  test('corrupt, outdated or unknown saved progress falls back safely with no Continue action', async ({
    page,
    baseURL,
  }) => {
    const health = trackPageHealth(page, baseURL);
    await page.goto('/');
    const invalidPayloads: string[] = [
      'not-json',
      'null',
      '[]',
      JSON.stringify({ version: 0, lastPageByStory: { [STORY_ID]: 'page-3' } }),
      JSON.stringify({ version: 1, lastPageByStory: { [STORY_ID]: 'cover' } }),
      JSON.stringify({ version: 1, lastPageByStory: { [STORY_ID]: 'page-9' } }),
      JSON.stringify({ version: 1, lastPageByStory: { [STORY_ID]: 42 } }),
      JSON.stringify({ version: 1, lastPageByStory: { 'unknown-story': 'page-2' } }),
    ];

    for (const payload of invalidPayloads) {
      await page.evaluate(
        ({ key, raw }) => {
          localStorage.setItem(key, raw);
        },
        { key: PROGRESS_KEY, raw: payload },
      );
      await page.goto(storyPath);
      await expectCover(page);
      await expect(page.getByRole('link', { name: 'Continue reading' })).toHaveCount(0);
      await expect(page.getByRole('link', { name: 'Start story' })).toBeVisible();
      const storedAfterVisit = await page.evaluate(
        (key) => localStorage.getItem(key),
        PROGRESS_KEY,
      );
      expect(storedAfterVisit).toBe(payload);
    }

    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  test('Read again clears only the current story and returns to its cover', async ({
    page,
    baseURL,
  }) => {
    const health = trackPageHealth(page, baseURL);
    await page.goto(storyPagePath(3));
    await page.evaluate(
      ({ key, storyId }) => {
        localStorage.setItem(
          key,
          JSON.stringify({
            version: 1,
            lastPageByStory: { [storyId]: 'page-3', 'other-story': 'page-2' },
          }),
        );
      },
      { key: PROGRESS_KEY, storyId: STORY_ID },
    );
    await page.goto(endPath);
    await expectEnd(page);
    let stored = await readProgress(page);
    expect(stored?.lastPageByStory?.[STORY_ID]).toBe('end');
    expect(stored?.lastPageByStory?.['other-story']).toBe('page-2');

    await setMarker(page);
    await page.getByRole('link', { name: 'Read again' }).click();
    await expectCover(page);
    await expect(page.getByRole('link', { name: 'Continue reading' })).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => document.activeElement?.id)).toBe('reader-main');
    stored = await readProgress(page);
    expect(stored?.lastPageByStory?.[STORY_ID]).toBeUndefined();
    expect(stored?.lastPageByStory?.['other-story']).toBe('page-2');
    expect(await marker(page)).toBe('kept');

    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });
});

test.describe('friendly not-found and canonical routes', () => {
  test('unknown stories, pages and paths render friendly not-found with a way back to the library', async ({
    page,
    baseURL,
  }) => {
    const health = trackPageHealth(page, baseURL);
    const missingPaths = [
      '/stories/unknown-story',
      '/stories/unknown-story/cover',
      '/stories/unknown-story/page-2',
      '/stories/unknown-story/end',
      `${storyPath}/page-9`,
      `${storyPath}/page-1/extra`,
      `${storyPath}/end/extra`,
      '/not-a-reader-route',
    ];

    for (const path of missingPaths) {
      await page.goto(path);
      await expect(page).toHaveTitle('Page not found · Little Library');
      await expect(page.getByText('Little Library', { exact: true })).toBeVisible();
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(
        page.getByText(
          'We could not find that story or page. Head back to the library and pick a book to read.',
        ),
      ).toBeVisible();
      const backLink = page.getByRole('link', { name: 'Back to library' });
      await expect(backLink).toHaveAttribute('href', '/');
      await expectMinimumTargetSizes(page);
      await expectNoHorizontalOverflow(page);
    }

    await page.goto('/stories/unknown-story');
    await setMarker(page);
    await page.getByRole('link', { name: 'Back to library' }).click();
    await expectPathname(page, '/');
    await expect(page).toHaveTitle('Little Library');
    await expect(page.getByRole('heading', { level: 1, name: 'Little Library' })).toBeVisible();
    expect(await marker(page)).toBe('kept');

    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
    expect(health.thirdPartyRequests).toEqual([]);
  });

  test('normalizes cover aliases, trailing slashes and ignores query/hash without reload', async ({
    page,
    baseURL,
  }) => {
    const health = trackPageHealth(page, baseURL);
    const navigationEntries = () =>
      page.evaluate(() => performance.getEntriesByType('navigation').length);

    await page.goto(`${storyPath}/cover/`);
    await expectCover(page);
    expect(await navigationEntries()).toBe(1);

    await page.goto(`${storyPath}/page-3/`);
    await expectStoryPage(page, 3);
    expect(await navigationEntries()).toBe(1);

    await page.goto(`${storyPath}/`);
    await expectCover(page);
    await expect(page).toHaveTitle(`${storyBook.title} · Little Library`);

    await page.goto('/?shelf=front#top');
    await expect(page).toHaveTitle('Little Library');
    await expect(page.getByRole('heading', { level: 1, name: 'Little Library' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Open/ })).toBeVisible();

    await page.goto(`${storyPath}/cover`);
    await expectPathname(page, storyPath);

    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  test('ignores modified, non-primary, download, new-tab and cross-origin clicks', async ({
    page,
    baseURL,
  }) => {
    const health = trackPageHealth(page, baseURL);
    await page.goto(storyPagePath(3));
    await expectStoryPage(page, 3);

    const outcomes = await page.evaluate(() => {
      const link = [...document.querySelectorAll('a')].find(
        (candidate) => candidate.textContent?.trim() === 'Next',
      );
      if (link === undefined) {
        return { error: 'Next link not found', results: [] };
      }

      const results: Array<{ label: string; preventedByApp: boolean }> = [];
      const guard = (event: Event): void => {
        const entry = results[results.length - 1];
        if (entry !== undefined) {
          entry.preventedByApp = event.defaultPrevented;
        }
        event.preventDefault();
      };
      window.addEventListener('click', guard);

      const clicks: Array<{ label: string; init: MouseEventInit }> = [
        { label: 'ctrl', init: { button: 0, ctrlKey: true } },
        { label: 'meta', init: { button: 0, metaKey: true } },
        { label: 'shift', init: { button: 0, shiftKey: true } },
        { label: 'alt', init: { button: 0, altKey: true } },
        { label: 'middle', init: { button: 1 } },
      ];

      const dispatch = (label: string, element: Element, init: MouseEventInit): void => {
        results.push({ label, preventedByApp: false });
        element.dispatchEvent(
          new MouseEvent('click', {
            bubbles: true,
            button: 0,
            cancelable: true,
            view: window,
            ...init,
          }),
        );
      };

      for (const click of clicks) {
        dispatch(click.label, link, click.init);
      }

      link.setAttribute('download', 'chapter.html');
      dispatch('download', link, {});
      link.removeAttribute('download');

      link.setAttribute('target', '_blank');
      dispatch('new-tab', link, {});
      link.removeAttribute('target');

      const crossOrigin = document.createElement('a');
      crossOrigin.href = 'https://example.com/stories';
      crossOrigin.textContent = 'Elsewhere';
      document.body.append(crossOrigin);
      dispatch('cross-origin', crossOrigin, {});
      crossOrigin.remove();

      window.removeEventListener('click', guard);
      return { error: null, results };
    });

    expect(outcomes.error).toBeNull();
    expect(outcomes.results.map((entry) => entry.label)).toEqual([
      'ctrl',
      'meta',
      'shift',
      'alt',
      'middle',
      'download',
      'new-tab',
      'cross-origin',
    ]);
    for (const result of outcomes.results) {
      expect(result.preventedByApp, result.label).toBe(false);
    }
    await expectStoryPage(page, 3);
    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });
});

test.describe('keyboard, focus and swipe behavior', () => {
  test('ignores modifier and editing-context arrow keys and keyboard navigation does not hijack unrelated keys', async ({
    page,
    baseURL,
  }) => {
    const health = trackPageHealth(page, baseURL);
    await page.goto(storyPagePath(3));
    await expectStoryPage(page, 3);

    let reachedNext = false;
    for (let step = 0; step < 8; step += 1) {
      await page.keyboard.press('Tab');
      const activeText = await page.evaluate(() =>
        (document.activeElement?.textContent ?? '').trim(),
      );
      if (activeText === 'Next') {
        reachedNext = true;
        break;
      }
    }
    expect(reachedNext).toBe(true);
    const focused = await page.evaluate(() => {
      const element = document.activeElement;
      if (!(element instanceof HTMLElement)) {
        return null;
      }
      const style = getComputedStyle(element);
      return {
        outlineStyle: style.outlineStyle,
        outlineWidth: Number.parseFloat(style.outlineWidth),
        tagName: element.tagName,
        text: (element.textContent ?? '').trim(),
      };
    });
    expect(focused?.tagName).toBe('A');
    expect(focused?.text).toBe('Next');
    expect(focused?.outlineStyle).toBe('solid');
    expect(focused?.outlineWidth ?? 0).toBeGreaterThanOrEqual(3);

    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expectStoryPage(page, 4);
    await expect.poll(() => page.evaluate(() => document.activeElement?.id)).toBe('reader-main');

    await page.keyboard.press('Control+ArrowRight');
    await page.keyboard.press('Meta+ArrowRight');
    await page.keyboard.press('Alt+ArrowRight');
    await page.keyboard.press('Shift+ArrowRight');
    await expectStoryPage(page, 4);

    const editedArrowHandled = await page.evaluate(() => {
      const input = document.createElement('input');
      document.body.append(input);
      input.focus();
      const event = new KeyboardEvent('keydown', {
        bubbles: true,
        cancelable: true,
        key: 'ArrowRight',
      });
      const dispatchResult = input.dispatchEvent(event);
      const handled = event.defaultPrevented || !dispatchResult;
      input.remove();
      document.querySelector<HTMLElement>('#reader-main')?.focus();
      return handled;
    });
    expect(editedArrowHandled).toBe(false);
    await expectStoryPage(page, 4);

    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  test('swipe ignores interactive starts, vertical/short/diagonal drags and navigates once per valid swipe', async ({
    page,
    baseURL,
  }) => {
    const health = trackPageHealth(page, baseURL);
    await page.goto(storyPagePath(3));
    await expectStoryPage(page, 3);

    const nextBox = await page.getByRole('link', { name: 'Next', exact: true }).boundingBox();
    expect(nextBox).not.toBeNull();
    if (nextBox !== null) {
      const centerX = nextBox.x + nextBox.width / 2;
      const centerY = nextBox.y + nextBox.height / 2;
      await page.mouse.move(centerX, centerY);
      await page.mouse.down();
      await page.mouse.move(centerX - 150, centerY + 4, { steps: 8 });
      await page.mouse.up();
    }
    await expectPathname(page, storyPagePath(3));

    const readAloudBox = await page.locator('.story-read-aloud').boundingBox();
    expect(readAloudBox).not.toBeNull();
    if (readAloudBox !== null) {
      const startX = readAloudBox.x + readAloudBox.width / 2;
      const startY = readAloudBox.y + readAloudBox.height / 2;
      await page.mouse.move(startX, startY);
      await page.mouse.down();
      await page.mouse.move(startX - 180, startY + 4, { steps: 10 });
      await page.mouse.up();
    }
    await expectPathname(page, storyPagePath(3));

    await dragFromStage(page, 0.5, 0.78, 4, 190);
    await expectPathname(page, storyPagePath(3));

    await dragFromStage(page, 0.8, 0.78, -30, 2);
    await expectPathname(page, storyPagePath(3));

    await dragFromStage(page, 0.8, 0.78, -120, 90);
    await expectPathname(page, storyPagePath(3));

    // A drag released outside the viewport can lose pointerup; a stale press
    // must not turn the next short drag into a swipe.
    await page.evaluate(() => {
      const stage = document.querySelector('.reader-stage');
      if (stage === null) {
        throw new Error('Stage is missing');
      }
      stage.dispatchEvent(
        new PointerEvent('pointerdown', {
          bubbles: true,
          button: 0,
          clientX: 200,
          clientY: 200,
          isPrimary: true,
          pointerId: 1,
          pointerType: 'mouse',
        }),
      );
    });
    await dragFromStage(page, 0.8, 0.78, -30, 2);
    await expectPathname(page, storyPagePath(3));

    await swipeStageLeft(page);
    await expectStoryPage(page, 4);

    const historyBefore = await page.evaluate(() => window.history.length);
    await page.evaluate(() => {
      const link = [...document.querySelectorAll('a')].find(
        (candidate) => candidate.textContent?.trim() === 'Next',
      );
      if (link !== undefined) {
        for (let index = 0; index < 2; index += 1) {
          link.dispatchEvent(
            new MouseEvent('click', {
              bubbles: true,
              button: 0,
              cancelable: true,
              view: window,
            }),
          );
        }
      }
    });
    await expectStoryPage(page, 5);
    const historyAfter = await page.evaluate(() => window.history.length);
    expect(historyAfter - historyBefore).toBe(1);

    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  test('direct first-load deep links render pages and end with progress and boundary actions', async ({
    page,
    baseURL,
  }) => {
    const health = trackPageHealth(page, baseURL);

    for (const pageNumber of [1, 4, 8]) {
      await page.goto(storyPagePath(pageNumber));
      await expectStoryPage(page, pageNumber);
      expect((await readProgress(page))?.lastPageByStory?.[STORY_ID]).toBe(`page-${pageNumber}`);
      await expect(page.getByRole('link', { name: 'Back', exact: true })).toHaveAttribute(
        'href',
        pageNumber === 1 ? storyPath : storyPagePath(pageNumber - 1),
      );
      await expect(page.getByRole('link', { name: 'Next', exact: true })).toHaveAttribute(
        'href',
        pageNumber === 8 ? endPath : storyPagePath(pageNumber + 1),
      );
    }

    await page.goto(endPath);
    await expectEnd(page);
    expect((await readProgress(page))?.lastPageByStory?.[STORY_ID]).toBe('end');
    await expect(page.getByRole('link', { name: 'Read again' })).toHaveAttribute('href', storyPath);
    await page.getByRole('link', { name: 'Back to library' }).click();
    await expectPathname(page, '/');
    await expect(page.getByRole('heading', { level: 1, name: 'Little Library' })).toBeVisible();
    expect((await readProgress(page))?.lastPageByStory?.[STORY_ID]).toBe('end');

    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
    expect(health.thirdPartyRequests).toEqual([]);
  });

  test('rapid repeated Enter navigates once without duplicate history entries or focus loss', async ({
    page,
    baseURL,
  }) => {
    const health = trackPageHealth(page, baseURL);
    await page.goto(storyPagePath(3));
    await expectStoryPage(page, 3);
    const historyBefore = await page.evaluate(() => window.history.length);

    await page.getByRole('link', { name: 'Next', exact: true }).focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');

    await expectStoryPage(page, 4);
    await expect.poll(() => page.evaluate(() => document.activeElement?.id)).toBe('reader-main');
    expect((await page.evaluate(() => window.history.length)) - historyBefore).toBe(1);
    expect((await readProgress(page))?.lastPageByStory?.[STORY_ID]).toBe('page-4');

    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  test('never auto-advances pages or leaves the end page without reader input', async ({
    page,
    baseURL,
  }) => {
    const health = trackPageHealth(page, baseURL);
    await page.goto(storyPagePath(2));
    await expectStoryPage(page, 2);
    const historyBefore = await page.evaluate(() => window.history.length);

    await page.waitForTimeout(1_200);
    await expectStoryPage(page, 2);
    expect((await readProgress(page))?.lastPageByStory?.[STORY_ID]).toBe('page-2');
    expect(await page.evaluate(() => window.history.length)).toBe(historyBefore);

    await page.goto(endPath);
    await expectEnd(page);
    await page.waitForTimeout(1_200);
    await expectEnd(page);
    expect((await readProgress(page))?.lastPageByStory?.[STORY_ID]).toBe('end');

    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  test('keeps reading and navigating when storage quota rejects progress writes', async ({
    page,
    baseURL,
  }) => {
    const health = trackPageHealth(page, baseURL);
    await page.addInitScript((key) => {
      const state = window as unknown as Record<string, unknown>;
      state.readerQuotaRejections = 0;
      const originalSetItem = Storage.prototype.setItem;
      Storage.prototype.setItem = function (name: string, value: string) {
        if (name === key) {
          state.readerQuotaRejections = Number(state.readerQuotaRejections) + 1;
          throw new DOMException('quota exceeded', 'QuotaExceededError');
        }
        return originalSetItem.call(this, name, value);
      };
    }, PROGRESS_KEY);

    await page.goto('/');
    await page.getByRole('link', { name: /Open/ }).click();
    await expectCover(page);
    await page.getByRole('link', { name: 'Start story' }).click();
    await expectStoryPage(page, 1);
    await page.getByRole('link', { name: 'Next', exact: true }).click();
    await expectStoryPage(page, 2);
    await expect.poll(() => page.evaluate(() => document.activeElement?.id)).toBe('reader-main');
    await page.keyboard.press('ArrowRight');
    await expectStoryPage(page, 3);
    expect(await page.evaluate((key) => localStorage.getItem(key), PROGRESS_KEY)).toBeNull();
    expect(
      await page.evaluate(
        () => (window as unknown as Record<string, unknown>).readerQuotaRejections,
      ),
    ).toBeGreaterThan(0);

    await page.goto(endPath);
    await expectEnd(page);
    await page.getByRole('link', { name: 'Read again' }).click();
    await expectCover(page);
    await expect(page.getByRole('link', { name: 'Continue reading' })).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => document.activeElement?.id)).toBe('reader-main');
    expect(await page.evaluate((key) => localStorage.getItem(key), PROGRESS_KEY)).toBeNull();

    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  test('library and cover visits preserve saved progress while Start story begins at page 1', async ({
    page,
    baseURL,
  }) => {
    const health = trackPageHealth(page, baseURL);
    await page.goto('/');
    await page.evaluate(
      ({ key, storyId }) => {
        localStorage.setItem(
          key,
          JSON.stringify({ version: 1, lastPageByStory: { [storyId]: 'page-3' } }),
        );
      },
      { key: PROGRESS_KEY, storyId: STORY_ID },
    );
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: 'Little Library' })).toBeVisible();
    expect((await readProgress(page))?.lastPageByStory?.[STORY_ID]).toBe('page-3');

    await page.getByRole('link', { name: /Open/ }).click();
    await expectCover(page);
    await expect(page.getByRole('link', { name: 'Continue reading' })).toHaveAttribute(
      'href',
      storyPagePath(3),
    );
    expect((await readProgress(page))?.lastPageByStory?.[STORY_ID]).toBe('page-3');

    await page.goto('/');
    expect((await readProgress(page))?.lastPageByStory?.[STORY_ID]).toBe('page-3');
    await page.getByRole('link', { name: /Open/ }).click();
    await expectCover(page);
    await page.getByRole('link', { name: 'Start story' }).click();
    await expectStoryPage(page, 1);
    expect((await readProgress(page))?.lastPageByStory?.[STORY_ID]).toBe('page-1');

    await page.getByRole('link', { name: 'Next', exact: true }).click();
    await expectStoryPage(page, 2);
    expect((await readProgress(page))?.lastPageByStory?.[STORY_ID]).toBe('page-2');

    await page.goto(storyPath);
    await expectCover(page);
    await expect(page.getByRole('link', { name: 'Continue reading' })).toHaveAttribute(
      'href',
      storyPagePath(2),
    );
    await page.getByRole('link', { name: 'Back to library' }).click();
    await expectPathname(page, '/');
    await expect(page.getByRole('heading', { level: 1, name: 'Little Library' })).toBeVisible();
    expect((await readProgress(page))?.lastPageByStory?.[STORY_ID]).toBe('page-2');

    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });
});
