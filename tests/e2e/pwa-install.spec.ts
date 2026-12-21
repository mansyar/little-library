import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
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

test('keeps the built manifest landscape-oriented with existing fields, icons, precache and CSP', () => {
  const dist = join(process.cwd(), 'dist');
  const manifest = JSON.parse(readFileSync(join(dist, 'manifest.webmanifest'), 'utf8')) as Record<
    string,
    unknown
  >;
  expect(manifest.name).toBe('Little Library');
  expect(manifest.short_name).toBe('Little Library');
  expect(typeof manifest.description).toBe('string');
  expect(manifest.lang).toBe('en');
  expect(manifest.start_url).toBe('/');
  expect(manifest.scope).toBe('/');
  expect(manifest.display).toBe('standalone');
  expect(manifest.orientation).toBe('landscape');
  expect(manifest.theme_color).toBe('#a6432a');
  expect(manifest.background_color).toBe('#fbf3e4');

  const icons = manifest.icons as Array<Record<string, string>>;
  expect(icons).toEqual([
    {
      purpose: 'any',
      sizes: '192x192',
      src: 'icons/icon-192.png',
      type: 'image/png',
    },
    {
      purpose: 'any',
      sizes: '512x512',
      src: 'icons/icon-512.png',
      type: 'image/png',
    },
    {
      purpose: 'maskable',
      sizes: '512x512',
      src: 'icons/icon-maskable-512.png',
      type: 'image/png',
    },
  ]);
  for (const icon of icons) {
    expect(existsSync(join(dist, 'icons', icon.src.replace('icons/', '')))).toBe(true);
  }

  const sw = readFileSync(join(dist, 'sw.js'), 'utf8');
  const precacheUrls = [...sw.matchAll(/url:"([^"]+)"/g)].map((match) => match[1] ?? '');
  expect(precacheUrls).toHaveLength(70);
  expect(new Set(precacheUrls).size).toBe(precacheUrls.length);
  expect(precacheUrls).toContain('index.html');
  expect(precacheUrls).toContain('manifest.webmanifest');

  const headers = readFileSync(join(dist, '_headers'), 'utf8');
  const cspLine = headers
    .split(/\r?\n/)
    .find((line) => line.trimStart().startsWith('Content-Security-Policy:'));
  expect(cspLine).toBeDefined();
  expect(cspLine).toContain("default-src 'self'");
  expect(cspLine).toContain("script-src 'self'");
  expect(cspLine).toContain("img-src 'self'");
  expect(cspLine).toContain("connect-src 'self'");
  expect(cspLine).not.toMatch(/https?:/);
  expect(cspLine).not.toContain("'unsafe-eval'");
});
