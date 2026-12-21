import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

import { getAudioSnapshot, installAudioStub, SOUND_KEY } from './audio-fixtures.ts';
import {
  expectMinimumTargetSizes,
  expectNoHorizontalOverflow,
  PROGRESS_KEY,
  STORY_ID,
  storyBook,
  storyPath,
  trackPageHealth,
} from './reader-fixtures.ts';
import { UI_STRINGS } from '../../src/lib/ui-strings.ts';
import {
  LICENCE_LEDGER,
  NARRATION_DISCLOSURE,
  PRIVACY_NOTE,
} from '../../src/lib/grown-ups/index.ts';

const GROWN_UPS_PATH = '/grown-ups';
const CALM_STORAGE_KEY = 'little-library.motion.calm.v1';
const ALLOWED_STORAGE_KEYS = [PROGRESS_KEY, SOUND_KEY, CALM_STORAGE_KEY];
const WCAG_2_2_AA_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'];

function grownUpsLink(page: Page) {
  return page.getByRole('link', { name: UI_STRINGS.grownUps.linkLabel, exact: true });
}

async function expectNoWcagAxeViolations(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(WCAG_2_2_AA_TAGS).analyze();
  expect(results.violations).toEqual([]);
}

async function tabToLink(page: Page, pathname: string): Promise<void> {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    await page.keyboard.press('Tab');
    const focusedPathname = await page.evaluate(() => {
      const active = document.activeElement;
      return active instanceof HTMLAnchorElement ? active.pathname : null;
    });
    if (focusedPathname === pathname) {
      return;
    }
  }
  throw new Error(`Keyboard focus never reached a link to ${pathname}`);
}

async function expectVisibleFocusOutline(page: Page): Promise<void> {
  const outline = await page.evaluate(() => {
    const active = document.activeElement;
    if (active === null) {
      return null;
    }
    const style = getComputedStyle(active);
    return {
      style: style.outlineStyle,
      width: Number.parseFloat(style.outlineWidth),
      color: style.outlineColor,
    };
  });
  expect(outline?.style).toBe('solid');
  expect(outline?.width).toBeGreaterThanOrEqual(3);
  expect(outline?.color).not.toBe('transparent');
  expect(outline?.color).not.toBe('rgba(0, 0, 0, 0)');
}

test.describe('For grown-ups panel', () => {
  test('serves panel with credits, disclosure, privacy and licences', async ({ page, baseURL }) => {
    const health = trackPageHealth(page, baseURL);
    await page.goto(GROWN_UPS_PATH);

    await expect(page).toHaveTitle(UI_STRINGS.documentTitles.grownUps);
    await expect(page.getByRole('region', { name: UI_STRINGS.grownUps.regionLabel })).toBeVisible();
    await expect(
      page.getByRole('heading', { level: 1, name: UI_STRINGS.grownUps.heading }),
    ).toBeVisible();
    await expect(page.locator('.grown-ups-view h1')).toHaveCount(1);

    expect(await page.locator('.grown-ups-view h2').allTextContents()).toEqual([
      UI_STRINGS.grownUps.installHeading,
      'Story credits',
      NARRATION_DISCLOSURE.heading,
      PRIVACY_NOTE.heading,
      UI_STRINGS.grownUps.licenceLedgerHeading,
    ]);

    const view = page.locator('.grown-ups-view');
    await expect(view).toContainText(UI_STRINGS.grownUps.introduction);
    await expect(view).toContainText(UI_STRINGS.grownUps.installIntro);
    for (const step of UI_STRINGS.grownUps.installSteps) {
      await expect(view).toContainText(step);
    }
    await expect(view.locator('a')).toHaveCount(1);
    await expect(view.locator('img, svg')).toHaveCount(0);
    await expect(view).toContainText(storyBook.title);
    await expect(view).toContainText(NARRATION_DISCLOSURE.summary);
    await expect(view).toContainText('computer-generated speech, not a recording of a person');
    await expect(view).toContainText('does not contact a speech service');
    await expect(view).toContainText(NARRATION_DISCLOSURE.voiceStatus);
    await expect(view).toContainText(PRIVACY_NOTE.summary);
    for (const statement of PRIVACY_NOTE.statements) {
      await expect(view).toContainText(statement);
    }
    for (const entry of PRIVACY_NOTE.storageEntries) {
      await expect(view).toContainText(entry.storageKey);
    }
    for (const category of LICENCE_LEDGER) {
      await expect(page.getByRole('heading', { name: category.title })).toBeVisible();
    }

    await expect(page.locator('.grown-ups-back-link')).toBeVisible();
    await expect(page.locator('.grown-ups-back-link')).toHaveAttribute('href', '/');

    const storageKeys = await page.evaluate(() => Object.keys(window.localStorage));
    for (const key of storageKeys) {
      expect(ALLOWED_STORAGE_KEYS).toContain(key);
    }
    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
    expect(health.thirdPartyRequests).toEqual([]);
  });

  test('shows one entry link on Library, Cover and End only', async ({ page }) => {
    for (const route of ['/', storyPath, `${storyPath}/end`]) {
      await page.goto(route);
      await expect(grownUpsLink(page)).toHaveCount(1);
      await expect(grownUpsLink(page)).toHaveAttribute('href', GROWN_UPS_PATH);
      const box = await grownUpsLink(page).boundingBox();
      expect(box?.width).toBeGreaterThanOrEqual(64);
      expect(box?.height).toBeGreaterThanOrEqual(64);
    }

    await page.goto(`${storyPath}/page-1`);
    await expect(grownUpsLink(page)).toHaveCount(0);

    await page.goto('/no-such-story-or-page');
    await expect(grownUpsLink(page)).toHaveCount(0);
  });

  test('supports Back and Forward history and the Back to library link', async ({ page }) => {
    await page.goto('/');
    await grownUpsLink(page).click();
    await expect(page).toHaveURL((url) => url.pathname === GROWN_UPS_PATH);
    await expect(
      page.getByRole('heading', { level: 1, name: UI_STRINGS.grownUps.heading }),
    ).toBeVisible();

    await page.goBack();
    await expect(page).toHaveURL((url) => url.pathname === '/');
    await expect(grownUpsLink(page)).toBeVisible();

    await page.goForward();
    await expect(page).toHaveURL((url) => url.pathname === GROWN_UPS_PATH);

    await page.locator('.grown-ups-back-link').click();
    await expect(page).toHaveURL((url) => url.pathname === '/');
    await expect(grownUpsLink(page)).toBeVisible();
  });

  const narrationScenarios = [
    {
      name: 'stops playing narration when leaving Cover for grown-ups',
      route: storyPath,
      pauseFirst: false,
    },
    {
      name: 'keeps paused narration paused when leaving Cover for grown-ups',
      route: storyPath,
      pauseFirst: true,
    },
    {
      name: 'stops playing narration when leaving End for grown-ups',
      route: `${storyPath}/end`,
      pauseFirst: false,
    },
    {
      name: 'keeps paused narration paused when leaving End for grown-ups',
      route: `${storyPath}/end`,
      pauseFirst: true,
    },
  ];

  for (const scenario of narrationScenarios) {
    test(scenario.name, async ({ page, baseURL }) => {
      const health = trackPageHealth(page, baseURL);
      await installAudioStub(page);
      await page.goto(scenario.route);

      const listen = page.getByRole('button', { name: 'Listen to this page', exact: true });
      await expect(listen).toBeVisible();
      await listen.click();
      await expect(
        page.getByRole('button', { name: 'Pause narration', exact: true }),
      ).toBeVisible();

      if (scenario.pauseFirst) {
        await page.getByRole('button', { name: 'Pause narration', exact: true }).click();
        await expect(
          page.getByRole('button', { name: 'Resume narration', exact: true }),
        ).toBeVisible();
      }

      const before = await getAudioSnapshot(page);
      expect(before.paused).toBe(scenario.pauseFirst);
      const progressBefore = await page.evaluate(
        (key) => window.localStorage.getItem(key),
        PROGRESS_KEY,
      );

      await grownUpsLink(page).click();
      await expect(page).toHaveURL((url) => url.pathname === GROWN_UPS_PATH);
      await expect(
        page.getByRole('heading', { level: 1, name: UI_STRINGS.grownUps.heading }),
      ).toBeVisible();

      const after = await getAudioSnapshot(page);
      expect(after.paused).toBe(true);
      expect(after.playCalls).toBe(before.playCalls);
      if (scenario.pauseFirst) {
        expect(after.pauseCalls).toBeGreaterThanOrEqual(before.pauseCalls);
      } else {
        expect(after.pauseCalls).toBeGreaterThan(before.pauseCalls);
      }
      const progressAfter = await page.evaluate(
        (key) => window.localStorage.getItem(key),
        PROGRESS_KEY,
      );
      expect(progressAfter).toBe(progressBefore);
      expect(health.pageErrors).toEqual([]);
      expect(health.thirdPartyRequests).toEqual([]);
    });
  }

  test('child reading flow still works after visiting grown-ups', async ({ page }) => {
    await page.goto('/');
    await grownUpsLink(page).click();
    await expect(page).toHaveURL((url) => url.pathname === GROWN_UPS_PATH);
    await page.locator('.grown-ups-back-link').click();

    await page.getByRole('link', { name: /Open/ }).click();
    await expect(page.getByRole('heading', { level: 1, name: storyBook.title })).toBeVisible();
    await page.getByRole('link', { name: 'Start story', exact: true }).click();
    await expect(page).toHaveURL((url) => url.pathname === `${storyPath}/page-1`);
    await expect(page.getByText('Page 1 of 8', { exact: true })).toBeVisible();
    const progress = await page.evaluate((key) => window.localStorage.getItem(key), PROGRESS_KEY);
    expect(progress).toContain('page-1');
    expect(progress).toContain(STORY_ID);
  });

  for (const mode of [
    { name: 'normal motion', reducedMotion: 'no-preference', calm: 'false' },
    { name: 'calm mode', reducedMotion: 'reduce', calm: 'true' },
  ] as const) {
    test(`has no WCAG 2.2 A/AA axe violations in ${mode.name}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: mode.reducedMotion });
      await page.goto(GROWN_UPS_PATH);
      await expect(page.locator('html')).toHaveAttribute('data-calm', mode.calm);
      await expect(
        page.getByRole('heading', { level: 1, name: UI_STRINGS.grownUps.heading }),
      ).toBeVisible();
      await expectNoWcagAxeViolations(page);

      if (mode.reducedMotion === 'reduce') {
        const animated = await page.evaluate(
          () =>
            [...document.querySelectorAll('.grown-ups-view *')].filter(
              (element) => getComputedStyle(element).animationName !== 'none',
            ).length,
        );
        expect(animated).toBe(0);
      }
    });
  }

  test('entry-link views are axe clean', async ({ page }) => {
    for (const route of ['/', storyPath, `${storyPath}/end`]) {
      await page.goto(route);
      await expect(grownUpsLink(page)).toBeVisible();
      await expectNoWcagAxeViolations(page);
    }
  });

  test('entry and back links are keyboard reachable with visible focus', async ({ page }) => {
    await page.goto('/');
    await tabToLink(page, GROWN_UPS_PATH);
    await expect(grownUpsLink(page)).toBeFocused();
    await expectVisibleFocusOutline(page);

    await page.keyboard.press('Enter');
    await expect(page).toHaveURL((url) => url.pathname === GROWN_UPS_PATH);

    await tabToLink(page, '/');
    await expect(page.locator('.grown-ups-back-link')).toBeFocused();
    await expectVisibleFocusOutline(page);

    await page.keyboard.press('Enter');
    await expect(page).toHaveURL((url) => url.pathname === '/');
  });

  test('keeps 64px targets and no overflow at viewports and 200% zoom', async ({ page }) => {
    const viewports = [
      { width: 1280, height: 800 },
      { width: 1024, height: 768 },
      { width: 844, height: 390 },
      { width: 640, height: 400 },
      { width: 667, height: 375 },
    ];
    for (const viewport of viewports) {
      await page.setViewportSize(viewport);
      await page.goto(GROWN_UPS_PATH);
      await expect(
        page.getByRole('heading', { level: 1, name: UI_STRINGS.grownUps.heading }),
      ).toBeVisible();
      await expectNoHorizontalOverflow(page);
      await expectMinimumTargetSizes(page);
    }

    // The library topbar must stay usable at the narrowest landscape viewport too:
    // the grown-ups link and calm toggle wrap instead of clipping off-screen.
    await page.setViewportSize({ width: 667, height: 375 });
    await page.goto('/');
    await expectNoHorizontalOverflow(page);
    const topbarControls = [grownUpsLink(page), page.getByRole('button', { name: /Calm mode/ })];
    for (const control of topbarControls) {
      await expect(control).toBeVisible();
      const box = await control.boundingBox();
      expect(box).not.toBeNull();
      expect(box?.width ?? 0).toBeGreaterThanOrEqual(64);
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(64);
      expect(box?.x ?? -1).toBeGreaterThanOrEqual(0);
      expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(668);
    }
  });

  test('text on the panel meets 4.5:1 contrast against its rendered background', async ({
    page,
  }) => {
    await page.goto(GROWN_UPS_PATH);
    const ratios = await page.evaluate(() => {
      const luminance = (rgb: string): number => {
        const channels = rgb
          .match(/[\d.]+/g)
          ?.slice(0, 3)
          .map(Number)
          .map((channel) => {
            const scaled = channel / 255;
            return scaled <= 0.03928 ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4;
          });
        if (!channels || channels.length !== 3) {
          return 0;
        }
        return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
      };
      const effectiveBackground = (start: Element): string => {
        let current: Element | null = start;
        while (current !== null) {
          const background = getComputedStyle(current).backgroundColor;
          if (background !== 'transparent' && !background.endsWith(', 0)')) {
            return background;
          }
          current = current.parentElement;
        }
        return 'rgb(255, 255, 255)';
      };
      const ratioFor = (element: Element): number => {
        const foreground = luminance(getComputedStyle(element).color);
        const background = luminance(effectiveBackground(element));
        const lighter = Math.max(foreground, background);
        const darker = Math.min(foreground, background);
        return (lighter + 0.05) / (darker + 0.05);
      };
      const view = document.querySelector('.grown-ups-view');
      const samples: Array<[string, Element | null]> = [
        ['heading', view?.querySelector('h1') ?? null],
        ['intro', view?.querySelector('p') ?? null],
        ['section heading', view?.querySelector('h2') ?? null],
        ['term', view?.querySelector('dt') ?? null],
        ['definition', view?.querySelector('dd') ?? null],
        ['list item', view?.querySelector('li') ?? null],
        ['back link', view?.querySelector('.grown-ups-back-link') ?? null],
      ];
      return samples.map(([label, element]) => ({
        label,
        ratio: element === null ? 0 : ratioFor(element),
      }));
    });

    expect(ratios.map((sample) => sample.label)).toEqual([
      'heading',
      'intro',
      'section heading',
      'term',
      'definition',
      'list item',
      'back link',
    ]);
    for (const sample of ratios) {
      expect(sample.ratio, `${sample.label} contrast`).toBeGreaterThanOrEqual(4.5);
    }
  });
});

test.describe('For grown-ups panel offline', () => {
  test.use({ serviceWorkers: 'allow' });

  test('deep-links to /grown-ups offline from the shell precache', async ({
    page,
    context,
    browserName,
  }) => {
    test.skip(
      browserName !== 'chromium',
      'Playwright service-worker offline automation is Chromium-only: /grown-ups offline deep link',
    );

    await page.goto('/');
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Little Library' })).toBeVisible();
    expect(await page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);

    await context.setOffline(true);
    try {
      const response = await page.goto(GROWN_UPS_PATH);
      expect(response?.ok()).toBe(true);
      expect(response?.fromServiceWorker()).toBe(true);
      await expect(
        page.getByRole('heading', { level: 1, name: UI_STRINGS.grownUps.heading }),
      ).toBeVisible();
      await page.locator('.grown-ups-back-link').click();
      await expect(page).toHaveURL((url) => url.pathname === '/');
    } finally {
      await context.setOffline(false);
    }
  });
});
