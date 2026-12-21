import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { installAudioStub } from '../e2e/audio-fixtures';
import { storyPath } from '../e2e/reader-fixtures';

async function captureEdgeStateScreen(page: Page, name: string): Promise<void> {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => resolve());
      });
    });
  });
  await page.addStyleTag({
    content: '*, *::before, *::after { animation: none !important; transition: none !important; }',
  });
  await page.evaluate(async () => {
    for (const animation of document.getAnimations()) {
      try {
        animation.cancel();
      } catch {
        // Already-cancelled animations need no action.
      }
    }
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => resolve());
      });
    });
  });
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
  await expect(page).toHaveScreenshot(name, {
    animations: 'disabled',
    caret: 'hide',
    fullPage: true,
  });
}

test.describe('Little Library painted-art loading and retry baselines', () => {
  test.beforeEach(async ({ page }) => {
    await installAudioStub(page);
  });

  test('calm loading notice while painted art is still arriving', async ({ page }) => {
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
      await route.abort().catch(() => undefined);
    });

    await page.goto(`${storyPath}/page-3`, { waitUntil: 'domcontentloaded' });
    await artworkSeen;
    const stage = page.locator('[data-painted-stage="tortoise-and-hare-page-3"]');
    await expect(stage).toHaveAttribute('data-painted-state', 'loading');
    await expect(stage.locator('.painted-stage__notice')).toBeVisible();
    await captureEdgeStateScreen(page, 'painted-loading.png');
    releaseArtwork?.();
  });

  test('friendly unavailable state with Retry when painted art is missing', async ({ page }) => {
    await page.route('**/art/tortoise-and-hare/page-3.webp', async (route) => {
      await route.fulfill({ status: 404, contentType: 'text/plain', body: 'missing art' });
    });
    await page.goto(`${storyPath}/page-3`);
    const stage = page.locator('[data-painted-stage="tortoise-and-hare-page-3"]');
    await expect(stage).toHaveAttribute('data-painted-state', 'failed');
    await expect(stage.locator('.painted-stage__notice')).toBeVisible();
    await expect(stage.getByRole('button', { name: 'Retry' })).toBeVisible();
    await captureEdgeStateScreen(page, 'painted-unavailable-retry.png');
  });
});
