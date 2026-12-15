import { expect, test } from '@playwright/test';

test.describe('Little Library start screen visual baseline', () => {
  test('matches the tablet-landscape reference frame', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: 'Little Library' })).toBeVisible();

    const fonts = await page.evaluate(async () => {
      await document.fonts.ready;
      const loaded = [...document.fonts]
        .filter((font) => font.status === 'loaded')
        .map((font) => font.family);
      return {
        andika: document.fonts.check('400 16px Andika'),
        fredoka: document.fonts.check('600 16px Fredoka'),
        loaded,
        status: document.fonts.status,
      };
    });

    expect(fonts.status).toBe('loaded');
    expect(fonts.fredoka).toBe(true);
    expect(fonts.andika).toBe(true);
    expect(fonts.loaded).toContain('Fredoka');
    expect(fonts.loaded).toContain('Andika');

    // Freeze every ambient animation at a deterministic state before capture.
    await page.addStyleTag({
      content:
        '*, *::before, *::after { animation: none !important; transition: none !important; caret-color: transparent !important; }',
    });
    const animationName = await page
      .locator('.start-screen__emblem')
      .evaluate((element) => getComputedStyle(element).animationName);
    expect(animationName).toBe('none');
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => {
            requestAnimationFrame(() => resolve());
          });
        }),
    );

    await expect(page).toHaveScreenshot('start-screen.png', {
      animations: 'disabled',
      caret: 'hide',
      fullPage: true,
    });
  });
});
