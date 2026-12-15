import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('Little Library start screen', () => {
  test('renders branded content with clean console and no third-party requests', async ({
    page,
    baseURL,
  }) => {
    const origin = new URL(baseURL ?? 'http://127.0.0.1:4173').origin;
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    const thirdPartyRequests: string[] = [];
    const fontRequests: string[] = [];

    page.on('console', (message) => {
      if (message.type() === 'error') {
        consoleErrors.push(message.text());
      }
    });
    page.on('pageerror', (error) => {
      pageErrors.push(error.message);
    });
    page.on('request', (request) => {
      const url = request.url();
      if (url.startsWith('data:') || url.startsWith('blob:')) {
        return;
      }
      const parsed = new URL(url);
      if (parsed.origin !== origin) {
        thirdPartyRequests.push(url);
      }
      if (parsed.pathname.endsWith('.woff2')) {
        fontRequests.push(url);
      }
    });

    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page).toHaveTitle('Little Library');
    await expect(page.locator('h1')).toHaveText('Little Library');
    await expect(page.getByText('A quiet corner for stories.')).toBeVisible();
    await expect(page.locator('button, a, input, select, textarea, [role="button"]')).toHaveCount(
      0,
    );

    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    const headingFont = await page
      .locator('h1')
      .evaluate((element) => getComputedStyle(element).fontFamily);
    const bodyFont = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
    const fontsLoaded = await page.evaluate(() =>
      [...document.fonts].filter((font) => font.status === 'loaded').map((font) => font.family),
    );
    const description = await page.locator('meta[name="description"]').getAttribute('content');

    expect(headingFont).toContain('Fredoka');
    expect(bodyFont).toContain('Andika');
    expect(fontsLoaded).toContain('Fredoka');
    expect(fontsLoaded).toContain('Andika');
    expect(description).toBeTruthy();
    expect(fontRequests.length).toBeGreaterThan(0);
    expect(thirdPartyRequests).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('has zero serious or critical axe violations', async ({ page }) => {
    await page.goto('/');
    const results = await new AxeBuilder({ page }).analyze();
    const seriousOrCritical = results.violations.filter(
      (violation) => violation.impact === 'serious' || violation.impact === 'critical',
    );
    expect(seriousOrCritical).toEqual([]);
  });

  test('has no horizontal overflow at tablet landscape and phone portrait', async ({ page }) => {
    const viewports = [
      { height: 800, width: 1280 },
      { height: 844, width: 390 },
    ];

    for (const viewport of viewports) {
      await page.setViewportSize(viewport);
      await page.goto('/');
      const metrics = await page.evaluate(() => ({
        bodyScrollWidth: document.body.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
        innerWidth: window.innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
      }));
      expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth);
      expect(metrics.bodyScrollWidth).toBeLessThanOrEqual(metrics.innerWidth);
    }
  });

  test('serves both OFL font licence files from the same origin', async ({ page }) => {
    for (const file of ['Andika-OFL.txt', 'Fredoka-OFL.txt']) {
      const response = await page.request.get(`/fonts/licenses/${file}`);
      expect(response.status()).toBe(200);
      expect(await response.text()).toContain('SIL Open Font License');
    }
  });

  test('honours reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const state = await page.locator('.start-screen__emblem').evaluate((element) => ({
      animationName: getComputedStyle(element).animationName,
      prefersReducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    }));
    expect(state.prefersReducedMotion).toBe(true);
    expect(state.animationName).toBe('none');
  });

  test('applies a theme override without editing components', async ({ page }) => {
    await page.goto('/');
    const readTheme = () =>
      page.evaluate(() => {
        const heading = document.querySelector('h1');
        return {
          background: getComputedStyle(document.body).backgroundColor,
          color: getComputedStyle(document.body).color,
          headingFont: heading ? getComputedStyle(heading).fontFamily : '',
        };
      });

    const before = await readTheme();
    await page.evaluate(() => {
      document.documentElement.setAttribute('data-theme', 'dusk');
    });
    const after = await readTheme();

    expect(before.headingFont).toContain('Fredoka');
    expect(after.headingFont).toBe(before.headingFont);
    expect(after.background).not.toBe(before.background);
    expect(after.color).not.toBe(before.color);
  });
});
