import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { coverTitle, endClosingLine, storyBook, storyPath } from '../e2e/reader-fixtures';

async function waitForFonts(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => resolve());
      });
    });
  });
  const fonts = await page.evaluate(() => ({
    andika: document.fonts.check('400 16px Andika'),
    fredoka: document.fonts.check('600 16px Fredoka'),
    loaded: [...document.fonts]
      .filter((font) => font.status === 'loaded')
      .map((font) => font.family),
    status: document.fonts.status,
  }));
  expect(fonts.status).toBe('loaded');
  expect(fonts.andika).toBe(true);
  expect(fonts.fredoka).toBe(true);
  expect(fonts.loaded).toContain('Fredoka');
  expect(fonts.loaded).toContain('Andika');
}

/*
 * Linux (FreeType) and Windows (DirectWrite) rasterise webfont edges and round
 * glyph advances differently, which exceeds the repo's 0.2% pixel budget on
 * copy-heavy screens. Text stays in the layout for wrapping and geometry, while
 * ink fills are hidden for the pixel capture only; E2E asserts the real copy.
 */
async function hideGlyphRasterisation(page: Page): Promise<void> {
  await page.addStyleTag({
    content:
      '.reader-main, .reader-main * { -webkit-text-fill-color: transparent !important; color: transparent !important; text-shadow: none !important; }',
  });
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => resolve());
        });
      }),
  );
}

test.describe('Little Library reader-shell visual baselines', () => {
  test('library entry at tablet landscape', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: 'Little Library' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Open/ })).toBeVisible();
    await waitForFonts(page);
    await hideGlyphRasterisation(page);
    await expect(page).toHaveScreenshot('library.png', {
      animations: 'disabled',
      caret: 'hide',
      fullPage: true,
    });
  });

  test('book cover with start action', async ({ page }) => {
    await page.goto(storyPath);
    await expect(page.getByRole('heading', { level: 1, name: coverTitle })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Start story' })).toBeVisible();
    await waitForFonts(page);
    await hideGlyphRasterisation(page);
    await expect(page).toHaveScreenshot('cover.png', {
      animations: 'disabled',
      caret: 'hide',
      fullPage: true,
    });
  });

  test('story page with read-aloud copy and navigation', async ({ page }) => {
    await page.goto(`${storyPath}/page-3`);
    await expect(page.getByText('Page 3 of 8', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { level: 1, name: storyBook.title })).toBeVisible();
    await waitForFonts(page);
    await hideGlyphRasterisation(page);
    await expect(page).toHaveScreenshot('story-page.png', {
      animations: 'disabled',
      caret: 'hide',
      fullPage: true,
    });
  });

  test('end page with closing copy, moral callout and actions', async ({ page }) => {
    await page.goto(`${storyPath}/end`);
    await expect(page.getByText(endClosingLine, { exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Read again' })).toBeVisible();
    await waitForFonts(page);
    await hideGlyphRasterisation(page);
    await expect(page).toHaveScreenshot('end-page.png', {
      animations: 'disabled',
      caret: 'hide',
      fullPage: true,
    });
  });
});
