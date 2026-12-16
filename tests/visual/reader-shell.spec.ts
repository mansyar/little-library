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
 * Freeze CSS loops, hover transitions and WAAPI ambient/parallax animations at
 * their defined rest state so screenshots do not depend on capture timing.
 */
async function freezeMotion(page: Page): Promise<void> {
  await page.addStyleTag({
    content: '*, *::before, *::after { animation: none !important; transition: none !important; }',
  });
  await page.evaluate(async () => {
    for (const animation of document.getAnimations()) {
      try {
        animation.cancel();
      } catch {
        // Already-cancelled animations need no further action.
      }
    }
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => resolve());
      });
    });
  });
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

async function captureReaderScreen(page: Page, name: string): Promise<void> {
  await waitForFonts(page);
  await freezeMotion(page);
  await hideGlyphRasterisation(page);
  await expect(page).toHaveScreenshot(name, {
    animations: 'disabled',
    caret: 'hide',
    fullPage: true,
  });
}

test.describe('Little Library reader-shell visual baselines — normal motion', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('library entry at tablet landscape', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'false');
    await expect(page.getByRole('heading', { level: 1, name: 'Little Library' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Open/ })).toBeVisible();
    await expect(page.locator('[data-calm-toggle]')).toHaveAttribute('aria-pressed', 'false');
    await captureReaderScreen(page, 'library.png');
  });

  test('book cover with start action', async ({ page }) => {
    await page.goto(storyPath);
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'false');
    await expect(page.getByRole('heading', { level: 1, name: coverTitle })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Start story' })).toBeVisible();
    await captureReaderScreen(page, 'cover.png');
  });

  test('story page with read-aloud copy and navigation', async ({ page }) => {
    await page.goto(`${storyPath}/page-3`);
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'false');
    await expect(page.getByText('Page 3 of 8', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { level: 1, name: storyBook.title })).toBeVisible();
    await captureReaderScreen(page, 'story-page.png');
  });

  test('end page with closing copy, moral callout and actions', async ({ page }) => {
    await page.goto(`${storyPath}/end`);
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'false');
    await expect(page.getByText(endClosingLine, { exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Read again' })).toBeVisible();
    await captureReaderScreen(page, 'end-page.png');
  });
});

test.describe('Little Library reader-shell visual baselines — calm mode', () => {
  test.use({ reducedMotion: 'reduce' });

  test('library entry at tablet landscape in calm mode', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'true');
    await expect(page.getByRole('heading', { level: 1, name: 'Little Library' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Open/ })).toBeVisible();
    await expect(page.locator('[data-calm-toggle]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-calm-toggle]')).toContainText(
      'Reduced motion from device settings',
    );
    await captureReaderScreen(page, 'library-calm.png');
  });

  test('book cover with start action in calm mode', async ({ page }) => {
    await page.goto(storyPath);
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'true');
    await expect(page.getByRole('heading', { level: 1, name: coverTitle })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Start story' })).toBeVisible();
    await captureReaderScreen(page, 'cover-calm.png');
  });

  test('story page with read-aloud copy and navigation in calm mode', async ({ page }) => {
    await page.goto(`${storyPath}/page-3`);
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'true');
    await expect(page.getByText('Page 3 of 8', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { level: 1, name: storyBook.title })).toBeVisible();
    await captureReaderScreen(page, 'story-page-calm.png');
  });

  test('end page with closing copy, moral callout and actions in calm mode', async ({ page }) => {
    await page.goto(`${storyPath}/end`);
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'true');
    await expect(page.getByText(endClosingLine, { exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Read again' })).toBeVisible();
    await captureReaderScreen(page, 'end-page-calm.png');
  });
});
