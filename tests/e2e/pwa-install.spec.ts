import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { UI_STRINGS } from '../../src/lib/ui-strings.ts';
import { expectMinimumTargetSizes, storyPath } from './reader-fixtures';

declare global {
  interface Window {
    __installProbe?: {
      promptCalls: number;
      resolve: ((choice: { outcome: 'accepted' | 'dismissed' }) => void) | null;
    };
    __installEvent?: Event;
  }
}

const installButton = (page: Page) =>
  page.getByRole('button', { name: UI_STRINGS.install.actionLabel, exact: true });

async function dispatchInstallPrompt(page: Page): Promise<void> {
  await page.evaluate(() => {
    const probe: NonNullable<Window['__installProbe']> = { promptCalls: 0, resolve: null };
    window.__installProbe = probe;
    const event = new Event('beforeinstallprompt', { cancelable: true }) as Event & {
      prompt: () => Promise<void>;
      userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
    };
    event.prompt = () => {
      probe.promptCalls += 1;
      return Promise.resolve();
    };
    event.userChoice = new Promise((resolve) => {
      probe.resolve = resolve;
    });
    window.__installEvent = event;
    window.dispatchEvent(event);
  });
}

async function resolveInstallChoice(page: Page, outcome: 'accepted' | 'dismissed'): Promise<void> {
  await page.evaluate((choice) => {
    window.__installProbe?.resolve?.({ outcome: choice });
  }, outcome);
}

test('keeps the Install control absent until a supported prompt event arrives', async ({
  page,
}) => {
  await page.goto('/');
  await expect(installButton(page)).toHaveCount(0);

  await page.evaluate(() => {
    window.dispatchEvent(new Event('beforeinstallprompt', { cancelable: true }));
    window.dispatchEvent(new Event('appinstalled'));
  });
  await expect(installButton(page)).toHaveCount(0);
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
  expect(await page.evaluate(() => Object.keys(sessionStorage))).toEqual([]);
});

test('calls prompt(), hides after acceptance and does not loop after use', async ({ page }) => {
  await page.goto('/');
  await dispatchInstallPrompt(page);

  const button = installButton(page);
  await expect(button).toBeVisible();
  await expect(button).toHaveAccessibleName(UI_STRINGS.install.actionLabel);
  expect(await page.evaluate(() => window.__installEvent?.defaultPrevented)).toBe(true);
  await expectMinimumTargetSizes(page);
  const box = await button.boundingBox();
  expect(box?.width).toBeGreaterThanOrEqual(64);
  expect(box?.height).toBeGreaterThanOrEqual(64);

  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual(
    [],
  );

  await button.click();
  expect(await page.evaluate(() => window.__installProbe?.promptCalls)).toBe(1);
  await resolveInstallChoice(page, 'accepted');
  await expect(installButton(page)).toHaveCount(0);

  await dispatchInstallPrompt(page);
  await expect(installButton(page)).toHaveCount(0);
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
  expect(await page.evaluate(() => Object.keys(sessionStorage))).toEqual([]);
});

test('hides after dismissal and after appinstalled without adding a storage key', async ({
  page,
}) => {
  await page.goto('/');
  await dispatchInstallPrompt(page);
  await expect(installButton(page)).toBeVisible();
  await installButton(page).click();
  await resolveInstallChoice(page, 'dismissed');
  await expect(installButton(page)).toHaveCount(0);
  await dispatchInstallPrompt(page);
  await expect(installButton(page)).toHaveCount(0);
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
  expect(await page.evaluate(() => Object.keys(sessionStorage))).toEqual([]);

  await page.reload();
  await dispatchInstallPrompt(page);
  await expect(installButton(page)).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')));
  await expect(installButton(page)).toHaveCount(0);
  await dispatchInstallPrompt(page);
  await expect(installButton(page)).toHaveCount(0);
});

test('keeps the deferred prompt across SPA navigation to a story and back', async ({ page }) => {
  await page.goto('/');
  await dispatchInstallPrompt(page);
  await expect(installButton(page)).toBeVisible();

  await page.getByRole('link', { name: /Open/ }).click();
  await expect(page).toHaveURL((url) => url.pathname === storyPath);
  await expect(installButton(page)).toHaveCount(0);

  await page.getByRole('link', { name: UI_STRINGS.cover.backToLibrary, exact: true }).click();
  await expect(page).toHaveURL((url) => url.pathname === '/');
  const button = installButton(page);
  await expect(button).toBeVisible();
  await button.click();
  expect(await page.evaluate(() => window.__installProbe?.promptCalls)).toBe(1);
  await resolveInstallChoice(page, 'accepted');
  await expect(installButton(page)).toHaveCount(0);
});

test('keeps session dismissal across grown-ups navigation without adding a storage key', async ({
  page,
}) => {
  await page.goto('/');
  await dispatchInstallPrompt(page);
  await expect(installButton(page)).toBeVisible();
  await installButton(page).click();
  await resolveInstallChoice(page, 'dismissed');
  await expect(installButton(page)).toHaveCount(0);

  await page.getByRole('link', { name: UI_STRINGS.grownUps.linkLabel, exact: true }).click();
  await expect(page).toHaveURL((url) => url.pathname === '/grown-ups');
  await expect(installButton(page)).toHaveCount(0);

  await page.locator('.grown-ups-back-link').click();
  await expect(page).toHaveURL((url) => url.pathname === '/');
  await dispatchInstallPrompt(page);
  await expect(installButton(page)).toHaveCount(0);
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
  expect(await page.evaluate(() => Object.keys(sessionStorage))).toEqual([]);
});

test('captures a deep-link install prompt on a story route for the later Library visit', async ({
  page,
}) => {
  await page.goto(storyPath);
  await dispatchInstallPrompt(page);
  await expect(installButton(page)).toHaveCount(0);
  expect(await page.evaluate(() => window.__installEvent?.defaultPrevented)).toBe(true);

  await page.getByRole('link', { name: UI_STRINGS.cover.backToLibrary, exact: true }).click();
  await expect(page).toHaveURL((url) => url.pathname === '/');
  const button = installButton(page);
  await expect(button).toBeVisible();
  await button.click();
  expect(await page.evaluate(() => window.__installProbe?.promptCalls)).toBe(1);
});

test('never renders the Install control on story, grown-ups or missing views', async ({ page }) => {
  for (const route of [
    storyPath,
    `${storyPath}/page-1`,
    `${storyPath}/end`,
    '/grown-ups',
    '/no-such-story-or-page',
  ]) {
    await page.goto(route);
    await dispatchInstallPrompt(page);
    await expect(installButton(page)).toHaveCount(0);
  }
});
