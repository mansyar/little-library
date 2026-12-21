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
import {
  expectMinimumTargetSizes,
  expectNoHorizontalOverflow,
  storyPath,
  trackPageHealth,
} from './reader-fixtures';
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

const paintedEdgeViews = [
  {
    name: 'story',
    path: `${storyPath}/page-3`,
    sceneKey: 'tortoise-and-hare-page-3',
    artFile: 'page-3',
    hasHotspot: true,
  },
  {
    name: 'cover',
    path: storyPath,
    sceneKey: 'tortoise-and-hare-cover',
    artFile: 'cover',
    hasHotspot: false,
  },
  {
    name: 'end',
    path: `${storyPath}/end`,
    sceneKey: 'tortoise-and-hare-end',
    artFile: 'end',
    hasHotspot: false,
  },
  {
    name: 'library',
    path: '/',
    sceneKey: 'tortoise-and-hare-library',
    artFile: 'library',
    hasHotspot: false,
  },
] as const;

interface Box {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly width: number;
  readonly height: number;
}

async function expectNoticeUnoccluded(
  page: Page,
  context: string,
  options: { readonly expectRetry: boolean; readonly expectHotspot: boolean },
): Promise<void> {
  const result = await page.evaluate(() => {
    const notice = document.querySelector('.painted-stage__notice');
    if (!(notice instanceof HTMLElement)) {
      return { error: 'missing notice' };
    }
    // oxlint-disable-next-line unicorn/consistent-function-scoping
    const toBox = (element: Element): Box => {
      const rect = element.getBoundingClientRect();
      return {
        bottom: rect.bottom,
        height: rect.height,
        left: rect.left,
        right: rect.right,
        top: rect.top,
        width: rect.width,
      };
    };
    // oxlint-disable-next-line unicorn/consistent-function-scoping
    const intersects = (first: Box, second: Box): boolean =>
      first.left < second.right - 0.5 &&
      first.right > second.left + 0.5 &&
      first.top < second.bottom - 0.5 &&
      first.bottom > second.top + 0.5;
    // oxlint-disable-next-line unicorn/consistent-function-scoping
    const isVisible = (element: Element): boolean => {
      const style = getComputedStyle(element);
      if (style.display === 'none' || style.visibility === 'hidden') {
        return false;
      }
      const box = element.getBoundingClientRect();
      return box.width > 0 && box.height > 0;
    };
    const selectors = [
      '.reader-topbar',
      '.library-topbar',
      '.reader-panel',
      '.story-tap-caption',
      '.library-cards',
      '.library-wordmark',
      '[data-hotspot-button]',
    ];
    const foreground = Array.from(document.querySelectorAll(selectors.join(',')))
      .filter(isVisible)
      .map((element) => ({
        box: toBox(element),
        selector:
          selectors.find((candidate) => element.matches(candidate)) ?? element.className.toString(),
      }));
    const noticeBox = toBox(notice);
    const retry = notice.querySelector('button');
    const retryBox = retry instanceof HTMLElement && isVisible(retry) ? toBox(retry) : null;
    // oxlint-disable-next-line unicorn/consistent-function-scoping
    const insideViewport = (box: Box): boolean =>
      box.left >= -0.5 &&
      box.top >= -0.5 &&
      box.right <= window.innerWidth + 0.5 &&
      box.bottom <= window.innerHeight + 0.5;
    const isNoticeHit = (box: Box): boolean => {
      const top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      return top instanceof Element && (top === notice || notice.contains(top));
    };
    const overlaps = foreground.flatMap((entry) => {
      const hits: string[] = [];
      if (intersects(noticeBox, entry.box)) {
        hits.push(`notice:${entry.selector}`);
      }
      if (retryBox !== null && intersects(retryBox, entry.box)) {
        hits.push(`retry:${entry.selector}`);
      }
      return hits;
    });
    const libraryCardsElement = document.querySelector('.library-cards');
    const libraryWordmarkElement = document.querySelector('.library-wordmark');
    const libraryCardElement = document.querySelector('.library-card');
    let libraryLayout: {
      readonly cardsInsideViewport: boolean;
      readonly cardsWordmarkOverlap: boolean;
      readonly visibleCardBox: Box | null;
      readonly visibleCardInsideViewport: boolean;
      readonly visibleCardTopUnclipped: boolean;
      readonly visibleCardWordmarkOverlap: boolean;
      readonly visibleCardNoticeOverlap: boolean;
      readonly wordmarkInsideViewport: boolean;
    } | null = null;
    if (libraryCardsElement instanceof HTMLElement) {
      const cardsBox = toBox(libraryCardsElement);
      const wordmarkBox =
        libraryWordmarkElement instanceof HTMLElement ? toBox(libraryWordmarkElement) : null;
      let visibleCardBox: Box | null = null;
      if (libraryCardElement instanceof HTMLElement) {
        const cardBox = toBox(libraryCardElement);
        const cardsStyle = getComputedStyle(libraryCardsElement);
        const clips = ['auto', 'scroll', 'hidden', 'clip'].includes(cardsStyle.overflowY);
        const left = clips ? Math.max(cardBox.left, cardsBox.left) : cardBox.left;
        const right = clips ? Math.min(cardBox.right, cardsBox.right) : cardBox.right;
        const top = clips ? Math.max(cardBox.top, cardsBox.top) : cardBox.top;
        const bottom = clips ? Math.min(cardBox.bottom, cardsBox.bottom) : cardBox.bottom;
        if (right - left > 0.5 && bottom - top > 0.5) {
          visibleCardBox = { bottom, height: bottom - top, left, right, top, width: right - left };
        }
      }
      libraryLayout = {
        cardsInsideViewport: insideViewport(cardsBox),
        cardsWordmarkOverlap: wordmarkBox !== null && intersects(cardsBox, wordmarkBox),
        visibleCardBox,
        visibleCardInsideViewport: visibleCardBox !== null && insideViewport(visibleCardBox),
        visibleCardTopUnclipped:
          libraryCardElement instanceof HTMLElement && visibleCardBox !== null
            ? visibleCardBox.top >= toBox(libraryCardElement).top - 0.5
            : false,
        visibleCardWordmarkOverlap:
          visibleCardBox !== null &&
          wordmarkBox !== null &&
          intersects(visibleCardBox, wordmarkBox),
        visibleCardNoticeOverlap: visibleCardBox !== null && intersects(visibleCardBox, noticeBox),
        wordmarkInsideViewport: wordmarkBox !== null && insideViewport(wordmarkBox),
      };
    }
    return {
      error: null,
      foreground,
      hotspotCount: document.querySelectorAll('[data-hotspot-button]').length,
      libraryLayout,
      noticeBox,
      noticeInsideViewport: insideViewport(noticeBox),
      noticeHit: isNoticeHit(noticeBox),
      overlaps,
      retryBox,
      retryHit: retryBox === null ? null : isNoticeHit(retryBox),
      retryInsideViewport: retryBox === null ? null : insideViewport(retryBox),
    };
  });

  expect(result.error, context).toBeNull();
  if (result.error !== null) {
    return;
  }
  expect(result.noticeInsideViewport, `${context} notice in viewport`).toBe(true);
  expect(result.noticeHit, `${context} notice hit-test`).toBe(true);
  expect(result.overlaps, `${context} notice overlaps`).toEqual([]);
  if (result.libraryLayout !== null) {
    expect(
      result.libraryLayout.wordmarkInsideViewport,
      `${context} library wordmark in viewport`,
    ).toBe(true);
    expect(result.libraryLayout.cardsInsideViewport, `${context} library cards in viewport`).toBe(
      true,
    );
    expect(
      result.libraryLayout.cardsWordmarkOverlap,
      `${context} library cards overlap wordmark`,
    ).toBe(false);
    expect(result.libraryLayout.visibleCardBox, `${context} visible library card`).not.toBeNull();
    expect(
      result.libraryLayout.visibleCardInsideViewport,
      `${context} library card in viewport`,
    ).toBe(true);
    expect(
      result.libraryLayout.visibleCardTopUnclipped,
      `${context} library card not clipped above`,
    ).toBe(true);
    expect(
      result.libraryLayout.visibleCardWordmarkOverlap,
      `${context} library card overlaps wordmark`,
    ).toBe(false);
    expect(
      result.libraryLayout.visibleCardNoticeOverlap,
      `${context} library card overlaps notice`,
    ).toBe(false);
  }
  if (options.expectRetry) {
    expect(result.retryBox, `${context} retry box`).not.toBeNull();
    expect(result.retryInsideViewport, `${context} retry in viewport`).toBe(true);
    expect(result.retryHit, `${context} retry hit-test`).toBe(true);
  }
  if (options.expectHotspot) {
    expect(result.hotspotCount, `${context} hotspot present`).toBe(1);
  }
}

type LibraryNoticeState = 'failed' | 'loading' | 'none';

async function expectLibraryLayoutClean(
  page: Page,
  context: string,
  noticeState: LibraryNoticeState,
): Promise<void> {
  const result = await page.evaluate((expectedNotice) => {
    // oxlint-disable-next-line unicorn/consistent-function-scoping
    const toBox = (element: Element): Box => {
      const rect = element.getBoundingClientRect();
      return {
        bottom: rect.bottom,
        height: rect.height,
        left: rect.left,
        right: rect.right,
        top: rect.top,
        width: rect.width,
      };
    };
    // oxlint-disable-next-line unicorn/consistent-function-scoping
    const intersects = (first: Box, second: Box): boolean =>
      first.left < second.right - 0.5 &&
      first.right > second.left + 0.5 &&
      first.top < second.bottom - 0.5 &&
      first.bottom > second.top + 0.5;
    // oxlint-disable-next-line unicorn/consistent-function-scoping
    const insideViewport = (box: Box): boolean =>
      box.left >= -0.5 &&
      box.top >= -0.5 &&
      box.right <= window.innerWidth + 0.5 &&
      box.bottom <= window.innerHeight + 0.5;
    // oxlint-disable-next-line unicorn/consistent-function-scoping
    const isVisible = (element: Element): boolean => {
      const style = getComputedStyle(element);
      if (style.display === 'none' || style.visibility === 'hidden') {
        return false;
      }
      const box = element.getBoundingClientRect();
      return box.width > 0 && box.height > 0;
    };
    const selectors = {
      action: '.library-card__action',
      card: '.library-card',
      cards: '.library-cards',
      cover: '.library-card__cover',
      label: '.library-card__label',
      notice: '.painted-stage__notice',
      subtitle: '.library-card__subtitle',
      title: '.library-card__title',
      topbar: '.library-topbar',
      wordmark: '.library-wordmark',
    } as const;
    const elements = Object.fromEntries(
      Object.entries(selectors).map(([name, selector]) => [name, document.querySelector(selector)]),
    ) as Record<keyof typeof selectors, Element | null>;
    const missing = Object.entries(elements)
      .filter(([name, element]) => (name === 'notice' ? false : element === null))
      .map(([name]) => name);
    if (missing.length > 0) {
      return { error: `missing ${missing.join(', ')}` };
    }
    const topbar = elements.topbar;
    const wordmark = elements.wordmark;
    const cards = elements.cards;
    const card = elements.card;
    const cover = elements.cover;
    const label = elements.label;
    const title = elements.title;
    const subtitle = elements.subtitle;
    const action = elements.action;
    const notice = elements.notice;
    if (
      !(topbar instanceof HTMLElement) ||
      !(wordmark instanceof HTMLElement) ||
      !(cards instanceof HTMLElement) ||
      !(card instanceof HTMLElement) ||
      !(cover instanceof HTMLElement) ||
      !(label instanceof HTMLElement) ||
      !(title instanceof HTMLElement) ||
      !(subtitle instanceof HTMLElement) ||
      !(action instanceof HTMLElement)
    ) {
      return { error: 'library layout elements are not visible' };
    }
    if (![topbar, wordmark, cards, card, cover, label, title, subtitle, action].every(isVisible)) {
      return { error: 'library layout element is not visible' };
    }
    const noticeBox =
      expectedNotice !== 'none' && notice instanceof HTMLElement && isVisible(notice)
        ? toBox(notice)
        : null;
    if (expectedNotice !== 'none' && noticeBox === null) {
      return { error: `missing visible ${expectedNotice} notice` };
    }
    const noticeUnexpected =
      expectedNotice === 'none' && notice instanceof HTMLElement && isVisible(notice);
    const topbarBox = toBox(topbar);
    const wordmarkBox = toBox(wordmark);
    const cardsBox = toBox(cards);
    const cardBox = toBox(card);
    const coverBox = toBox(cover);
    const labelBox = toBox(label);
    const titleBox = toBox(title);
    const subtitleBox = toBox(subtitle);
    const actionBox = toBox(action);
    const visibleCardTop = Math.max(cardBox.top, cardsBox.top);
    const visibleCardBottom = Math.min(cardBox.bottom, cardsBox.bottom);
    const actionInsideVisibleCard =
      actionBox.top >= visibleCardTop - 0.5 && actionBox.bottom <= visibleCardBottom + 0.5;
    const actionHit =
      actionInsideVisibleCard && insideViewport(actionBox)
        ? (() => {
            const hit = document.elementFromPoint(
              actionBox.left + actionBox.width / 2,
              actionBox.top + actionBox.height / 2,
            );
            return hit instanceof Element && card.contains(hit);
          })()
        : null;
    return {
      actionInsideVisibleCard,
      actionHit,
      cardFullyInsideCards:
        cardBox.top >= cardsBox.top - 0.5 && cardBox.bottom <= cardsBox.bottom + 0.5,
      cardsScrollable: cards.scrollHeight > cards.clientHeight + 1,
      error: null,
      checks: {
        actionInsideCard:
          actionBox.left >= cardBox.left - 0.5 &&
          actionBox.right <= cardBox.right + 0.5 &&
          actionBox.top >= cardBox.top - 0.5 &&
          actionBox.bottom <= cardBox.bottom + 0.5,
        actionInsideViewport: insideViewport(actionBox),
        actionOverlapsCover: !intersects(actionBox, coverBox),
        actionOverlapsLabel: !intersects(actionBox, labelBox),
        cardInsideViewport: insideViewport(cardBox),
        cardsInsideViewport: insideViewport(cardsBox),
        cardsWordmarkSeparate: !intersects(cardsBox, wordmarkBox),
        coverActionSeparate: !intersects(coverBox, actionBox),
        docNoOverflow: document.documentElement.scrollWidth <= window.innerWidth + 0.5,
        labelClipped: !(
          labelBox.top < coverBox.top - 0.5 ||
          labelBox.bottom > coverBox.bottom + 0.5 ||
          label.scrollHeight > label.clientHeight + 1
        ),
        labelInsideCover:
          labelBox.top >= coverBox.top - 0.5 && labelBox.bottom <= coverBox.bottom + 0.5,
        labelOverlapsAction: !intersects(labelBox, actionBox),
        noticeOverlapsCards: noticeBox === null || !intersects(cardsBox, noticeBox),
        noticeOverlapsTopbar: noticeBox === null || !intersects(topbarBox, noticeBox),
        noticeOverlapsVisibleCard:
          noticeBox === null ||
          !(
            visibleCardBottom > noticeBox.top + 0.5 &&
            cardBox.left < noticeBox.right - 0.5 &&
            cardBox.right > noticeBox.left + 0.5
          ),
        noticeOverlapsWordmark: noticeBox === null || !intersects(wordmarkBox, noticeBox),
        noticeUnexpected: !noticeUnexpected,
        subtitleInsideLabel:
          subtitleBox.top >= labelBox.top - 0.5 && subtitleBox.bottom <= labelBox.bottom + 0.5,
        titleInsideLabel:
          titleBox.top >= labelBox.top - 0.5 && titleBox.bottom <= labelBox.bottom + 0.5,
        topbarCardSeparate: !intersects(topbarBox, cardBox),
        topbarCardsSeparate: !intersects(topbarBox, cardsBox),
        topbarInsideViewport: insideViewport(topbarBox),
        topbarWordmarkSeparate: !intersects(topbarBox, wordmarkBox),
        visibleCardHasLabel: visibleCardBottom >= labelBox.bottom - 0.5,
        visibleCardTopUnclipped: cardBox.top >= cardsBox.top - 0.5,
        wordmarkCardSeparate: !intersects(wordmarkBox, cardBox),
        wordmarkInsideViewport: insideViewport(wordmarkBox),
      },
      needsScrollForAction: expectedNotice !== 'none' && !actionInsideVisibleCard,
      overflowY: getComputedStyle(cards).overflowY,
    };
  }, noticeState);

  expect(result.error, context).toBeNull();
  if (result.error !== null) {
    return;
  }
  for (const [name, passed] of Object.entries(result.checks)) {
    expect(passed, `${context} ${name}`).toBe(true);
  }
  expect(result.cardFullyInsideCards, `${context} card fits within scroller`).toBe(
    !result.needsScrollForAction,
  );
  expect(result.cardsScrollable, `${context} card scroller overflow state`).toBe(
    noticeState !== 'none' && result.needsScrollForAction,
  );
  expect(result.overflowY, `${context} library card scroller`).toBe('auto');

  expect(result.actionInsideVisibleCard, `${context} Open action visible without scroll`).toBe(
    !result.needsScrollForAction,
  );
  if (result.actionHit !== null) {
    expect(result.actionHit, `${context} visible Open action hit-test`).toBe(true);
  }
  if (!result.needsScrollForAction) {
    return;
  }

  await page.locator('.library-cards').evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });
  const afterScroll = await page.evaluate(() => {
    const cards = document.querySelector('.library-cards');
    const card = document.querySelector('.library-card');
    const action = document.querySelector('.library-card__action');
    const notice = document.querySelector('.painted-stage__notice');
    const topbar = document.querySelector('.library-topbar');
    const wordmark = document.querySelector('.library-wordmark');
    if (
      !(cards instanceof HTMLElement) ||
      !(card instanceof HTMLElement) ||
      !(action instanceof HTMLElement) ||
      !(notice instanceof HTMLElement) ||
      !(topbar instanceof HTMLElement) ||
      !(wordmark instanceof HTMLElement)
    ) {
      return { error: 'missing scrolled library layout elements' };
    }
    const cardsRect = cards.getBoundingClientRect();
    const actionRect = action.getBoundingClientRect();
    const noticeRect = notice.getBoundingClientRect();
    const topbarRect = topbar.getBoundingClientRect();
    const wordmarkRect = wordmark.getBoundingClientRect();
    const centerX = actionRect.left + actionRect.width / 2;
    const centerY = actionRect.top + actionRect.height / 2;
    const hit = document.elementFromPoint(centerX, centerY);
    return {
      error: null,
      actionHit: hit instanceof Element && card.contains(hit),
      actionInsideCards:
        actionRect.left >= cardsRect.left - 1 &&
        actionRect.right <= cardsRect.right + 1 &&
        actionRect.top >= cardsRect.top - 1 &&
        actionRect.bottom <= cardsRect.bottom + 1,
      actionInsideViewport:
        actionRect.left >= -0.5 &&
        actionRect.top >= -0.5 &&
        actionRect.right <= window.innerWidth + 0.5 &&
        actionRect.bottom <= window.innerHeight + 0.5,
      actionNoticeSeparate: actionRect.bottom <= noticeRect.top + 0.5,
      actionTopbarSeparate: actionRect.top >= topbarRect.bottom - 0.5,
      actionWordmarkSeparate: actionRect.top >= wordmarkRect.bottom - 0.5,
      scrolled: cards.scrollTop > 0,
    };
  });
  expect(afterScroll.error, `${context} after scrolling to Open`).toBeNull();
  if (afterScroll.error !== null) {
    return;
  }
  expect(afterScroll.scrolled, `${context} cards scrolled`).toBe(true);
  expect(afterScroll.actionHit, `${context} scrolled Open action hit-test`).toBe(true);
  expect(afterScroll.actionInsideCards, `${context} scrolled Open action inside scroller`).toBe(
    true,
  );
  expect(afterScroll.actionInsideViewport, `${context} scrolled Open action inside viewport`).toBe(
    true,
  );
  expect(afterScroll.actionNoticeSeparate, `${context} scrolled Open action above notice`).toBe(
    true,
  );
  expect(afterScroll.actionTopbarSeparate, `${context} scrolled Open action below topbar`).toBe(
    true,
  );
  expect(afterScroll.actionWordmarkSeparate, `${context} scrolled Open action below wordmark`).toBe(
    true,
  );
}

const edgeViewports = [
  { width: 667, height: 375 },
  { width: 844, height: 390 },
  { width: 1024, height: 768 },
  { width: 1280, height: 800 },
] as const;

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
      const host = window as unknown as { decodeFailureAttempts?: number };
      host.decodeFailureAttempts = 0;
      contextPrototype.decodeAudioData = () => {
        host.decodeFailureAttempts = (host.decodeFailureAttempts ?? 0) + 1;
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
            (window as unknown as { decodeFailureAttempts?: number }).decodeFailureAttempts ?? 0,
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

  test('keeps painted-art loading and failure notices unoccluded across views and viewports', async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(240_000);
    const health = trackPageHealth(page, baseURL);

    for (const viewport of edgeViewports) {
      await page.setViewportSize(viewport);
      for (const view of paintedEdgeViews) {
        const pattern = `**/art/tortoise-and-hare/${view.artFile}.webp`;
        await page.route(pattern, async (route) => {
          await route.fulfill({ status: 404, contentType: 'text/plain', body: 'missing art' });
        });
        await page.goto(view.path);
        const stage = page.locator(`[data-painted-stage="${view.sceneKey}"]`);
        await expect(stage).toHaveAttribute('data-painted-state', 'failed');
        const context = `${view.name} failure ${viewport.width}x${viewport.height}`;
        await expectNoticeUnoccluded(page, context, {
          expectHotspot: view.hasHotspot,
          expectRetry: true,
        });
        await expectZeroSeriousAxe(page, context);
        await page.unroute(pattern);
      }
    }

    for (const viewport of edgeViewports) {
      await page.setViewportSize(viewport);
      for (const view of paintedEdgeViews) {
        const pattern = `**/art/tortoise-and-hare/${view.artFile}.webp`;
        let releaseArtwork: (() => void) | undefined;
        const heldArtwork = new Promise<void>((resolve) => {
          releaseArtwork = resolve;
        });
        let markRequestSeen: (() => void) | undefined;
        const artworkSeen = new Promise<void>((resolve) => {
          markRequestSeen = resolve;
        });
        await page.route(pattern, async (route) => {
          markRequestSeen?.();
          await heldArtwork;
          await route.continue().catch(() => undefined);
        });
        await page.goto(view.path, { waitUntil: 'domcontentloaded' });
        await artworkSeen;
        const stage = page.locator(`[data-painted-stage="${view.sceneKey}"]`);
        await expect(stage).toHaveAttribute('data-painted-state', 'loading');
        const context = `${view.name} loading ${viewport.width}x${viewport.height}`;
        await expect(stage.locator('.painted-stage__notice')).toBeVisible();
        await expectNoticeUnoccluded(page, context, {
          expectHotspot: view.hasHotspot,
          expectRetry: false,
        });
        releaseArtwork?.();
        await expect(stage).toHaveAttribute('data-painted-state', 'loaded');
        await page.unroute(pattern);
      }
    }

    expect(health.pageErrors).toEqual([]);
    expect(
      health.consoleErrors.filter(
        (message) =>
          !/Failed to load resource|net::|ERR_|404|Image corrupt or truncated/i.test(message),
      ),
    ).toEqual([]);
    expect(health.thirdPartyRequests).toEqual([]);
  });

  test('keeps default and painted-notice library layouts unclipped across compact and short landscape viewports', async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(240_000);
    const health = trackPageHealth(page, baseURL);
    const libraryStageSelector = '[data-painted-stage="tortoise-and-hare-library"]';
    const defaultViewports = [
      { width: 844, height: 390 },
      { width: 1024, height: 600 },
      { width: 1280, height: 600 },
      { width: 1280, height: 720 },
      { width: 667, height: 375 },
      { width: 640, height: 400 },
      { width: 568, height: 320 },
      { width: 480, height: 320 },
    ] as const;

    for (const viewport of defaultViewports) {
      await page.setViewportSize(viewport);
      await page.goto('/');
      await expect(page.locator(libraryStageSelector)).toHaveAttribute(
        'data-painted-state',
        'loaded',
      );
      const context = `library default ${viewport.width}x${viewport.height}`;
      await expectNoHorizontalOverflow(page);
      await expectMinimumTargetSizes(page);
      await expectLibraryLayoutClean(page, context, 'none');
      await expectZeroSeriousAxe(page, context);
    }

    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto('/');
    await expect(page.locator(libraryStageSelector)).toHaveAttribute(
      'data-painted-state',
      'loaded',
    );
    const cardLink = page.locator('.library-card');
    await cardLink.focus();
    await expect(cardLink).toBeFocused();
    await cardLink.press('Enter');
    await expect(page).toHaveURL((url) => url.pathname === storyPath);

    const noticeViewports = [
      { width: 844, height: 390 },
      { width: 1024, height: 600 },
      { width: 1280, height: 600 },
      { width: 667, height: 375 },
      { width: 640, height: 400 },
      { width: 568, height: 320 },
      { width: 480, height: 320 },
    ] as const;
    const pattern = '**/art/tortoise-and-hare/library.webp';

    for (const viewport of noticeViewports) {
      await page.setViewportSize(viewport);
      await page.route(pattern, async (route) => {
        await route.fulfill({ status: 404, contentType: 'text/plain', body: 'missing art' });
      });
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      await expect(page.locator(libraryStageSelector)).toHaveAttribute(
        'data-painted-state',
        'failed',
      );
      const context = `library failed notice ${viewport.width}x${viewport.height}`;
      await expectNoHorizontalOverflow(page);
      await expectMinimumTargetSizes(page);
      await expectNoticeUnoccluded(page, context, { expectHotspot: false, expectRetry: true });
      await expectLibraryLayoutClean(page, context, 'failed');
      await expectZeroSeriousAxe(page, context);
      await page.unroute(pattern);
    }

    for (const viewport of [
      { width: 844, height: 390 },
      { width: 1024, height: 600 },
      { width: 1280, height: 600 },
      { width: 480, height: 320 },
    ] as const) {
      await page.setViewportSize(viewport);
      let releaseArtwork: (() => void) | undefined;
      const heldArtwork = new Promise<void>((resolve) => {
        releaseArtwork = resolve;
      });
      let markRequestSeen: (() => void) | undefined;
      const artworkSeen = new Promise<void>((resolve) => {
        markRequestSeen = resolve;
      });
      await page.route(pattern, async (route) => {
        markRequestSeen?.();
        await heldArtwork;
        await route.continue().catch(() => undefined);
      });
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      await artworkSeen;
      const stage = page.locator(libraryStageSelector);
      await expect(stage).toHaveAttribute('data-painted-state', 'loading');
      const context = `library loading notice ${viewport.width}x${viewport.height}`;
      await expect(stage.locator('.painted-stage__notice')).toBeVisible();
      await expectNoHorizontalOverflow(page);
      await expectMinimumTargetSizes(page);
      await expectNoticeUnoccluded(page, context, { expectHotspot: false, expectRetry: false });
      await expectLibraryLayoutClean(page, context, 'loading');
      releaseArtwork?.();
      await expect(stage).toHaveAttribute('data-painted-state', 'loaded');
      await page.unroute(pattern);
    }

    expect(health.pageErrors).toEqual([]);
    expect(
      health.consoleErrors.filter(
        (message) =>
          !/Failed to load resource|net::|ERR_|404|Image corrupt or truncated/i.test(message),
      ),
    ).toEqual([]);
    expect(health.thirdPartyRequests).toEqual([]);
  });

  test('delayed and interrupted route transitions never blank and keep controls usable', async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(60_000);
    const health = trackPageHealth(page, baseURL);
    await installAudioStub(page);
    let releasePageFour: (() => void) | undefined;
    const heldPageFour = new Promise<void>((resolve) => {
      releasePageFour = resolve;
    });
    let markPageFourSeen: (() => void) | undefined;
    const pageFourSeen = new Promise<void>((resolve) => {
      markPageFourSeen = resolve;
    });
    const pageFourPattern = '**/art/tortoise-and-hare/page-4.webp';
    await page.route(pageFourPattern, async (route) => {
      markPageFourSeen?.();
      await heldPageFour;
      await route.abort('failed').catch(() => undefined);
    });

    await page.goto(`${storyPath}/page-3`);
    await expect(page.locator('[data-painted-stage="tortoise-and-hare-page-3"]')).toHaveAttribute(
      'data-painted-state',
      'loaded',
    );

    await page.getByRole('link', { name: 'Next', exact: true }).click();
    await expect(page).toHaveURL((url) => url.pathname === `${storyPath}/page-4`);
    await pageFourSeen;
    await expect(page.locator('[data-painted-stage="tortoise-and-hare-page-4"]')).toHaveAttribute(
      'data-painted-state',
      'loading',
    );
    await expect(page.locator('.reader-shell')).toBeVisible();
    await expect(page.locator('#reader-main')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('.error-boundary')).toHaveCount(0);

    await page.getByRole('link', { name: 'Back', exact: true }).click();
    await expect(page).toHaveURL((url) => url.pathname === `${storyPath}/page-3`);
    await expect(page.locator('[data-painted-stage="tortoise-and-hare-page-3"]')).toHaveAttribute(
      'data-painted-state',
      'loaded',
    );
    await expect(page.locator('#reader-main')).toBeVisible();
    await expect(page.locator('.error-boundary')).toHaveCount(0);

    releasePageFour?.();
    await page.unroute(pageFourPattern);
    await page.getByRole('link', { name: 'Next', exact: true }).click();
    await expect(page).toHaveURL((url) => url.pathname === `${storyPath}/page-4`);
    await expect(page.locator('[data-painted-stage="tortoise-and-hare-page-4"]')).toHaveAttribute(
      'data-painted-state',
      'loaded',
    );

    await page.goBack();
    await expect(page).toHaveURL((url) => url.pathname === `${storyPath}/page-3`);
    await expect(page.locator('[data-painted-stage="tortoise-and-hare-page-3"]')).toHaveAttribute(
      'data-painted-state',
      'loaded',
    );
    await page.goForward();
    await expect(page).toHaveURL((url) => url.pathname === `${storyPath}/page-4`);
    await expect(page.locator('[data-painted-stage="tortoise-and-hare-page-4"]')).toHaveAttribute(
      'data-painted-state',
      'loaded',
    );
    await expect(page.locator('#reader-main')).toBeVisible();
    await expect(page.locator('.error-boundary')).toHaveCount(0);
    await expect
      .poll(() =>
        page.evaluate(() => {
          const route = document.querySelector('[data-reader-route]');
          if (!(route instanceof HTMLElement)) {
            return 'missing';
          }
          const style = getComputedStyle(route);
          return `${style.opacity}|${style.transform}`;
        }),
      )
      .toBe('1|none');
    await expectZeroSeriousAxe(page, 'route transitions settled');
    expect(health.pageErrors).toEqual([]);
    expect(
      health.consoleErrors.filter(
        (message) =>
          !/Failed to load resource|net::|ERR_|404|Image corrupt or truncated/i.test(message),
      ),
    ).toEqual([]);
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
