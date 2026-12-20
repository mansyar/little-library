import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { getHotspotPreset } from '../../src/lib/reader/hotspots';
import { advanceAudio, installAudioStub, midWordMs, sentencesForPage } from '../e2e/audio-fixtures';
import { coverTitle, endClosingLine, storyBook, storyPath } from '../e2e/reader-fixtures';

const additionalHotspotPages = [1, 2, 4, 5, 6, 7, 8] as const;

function hotspotPresetFor(pageNumber: number) {
  const preset = getHotspotPreset(`page-${pageNumber}`);
  if (preset === undefined) {
    throw new Error(`Missing hotspot preset for page-${pageNumber}`);
  }
  return preset;
}

const productionLayers = [
  'sky',
  'far',
  'mid',
  'cast',
  'interactive',
  'foreground',
  'light-atmosphere',
];

async function expectProductionScene(page: Page, sceneKey: string): Promise<void> {
  const scene = page.locator(`.production-scene-art[data-production-scene="${sceneKey}"]`);
  await expect(scene).toHaveCount(1);
  await expect(scene).toHaveAttribute('aria-hidden', 'true');
  await expect(scene).toHaveAttribute('focusable', 'false');
  const layers = await scene.evaluate((svg) =>
    Array.from(svg.querySelectorAll(':scope > [data-scene-layer]')).map((layer) =>
      layer.getAttribute('data-scene-layer'),
    ),
  );
  expect(layers).toEqual(productionLayers);
  const animatedCount = await scene.locator('[data-scene-animated="true"]').count();
  expect(animatedCount, `${sceneKey} animated placements`).toBeGreaterThan(0);
  expect(animatedCount, `${sceneKey} animated placements`).toBeLessThanOrEqual(6);
  expect(await scene.locator('[data-rig-group]').count()).toBeGreaterThan(0);
  if (sceneKey === 'tortoise-and-hare-page-3') {
    expect(animatedCount).toBe(6);
    expect(await scene.locator('[data-rig-group]').count()).toBe(36);
    expect(await scene.locator('[data-scene-animated="true"] [data-rig-group]').count()).toBe(30);
  }
}

async function expectPaintedCover(page: Page): Promise<void> {
  await expect(page.locator('[data-painted-stage="tortoise-and-hare-cover"]')).toHaveCount(1);
  await expect(page.locator('.production-scene-art')).toHaveCount(0);
  await expect(page.locator('.reader-stage-art')).toHaveCount(0);
}

async function expectProductionPageThree(page: Page): Promise<void> {
  await expect(page.locator('[data-production-stage="true"]')).toHaveCount(1);
  await expectProductionScene(page, 'tortoise-and-hare-page-3');
}

async function expectProductionStoryPage(page: Page, pageNumber: number): Promise<void> {
  await expect(page.locator('[data-production-stage="true"]')).toHaveCount(1);
  await expectProductionScene(page, `tortoise-and-hare-page-${pageNumber}`);
  await expect(page.locator('.reader-stage-art')).toHaveCount(0);
  await expect(page.locator('.tap-hotspot-layer')).toHaveAttribute(
    'data-hotspot-production',
    'true',
  );
}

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

async function freezeHotspotTimers(page: Page): Promise<void> {
  await page.evaluate(() => {
    window.setTimeout = ((_handler: TimerHandler, _timeout?: number, ..._args: unknown[]) =>
      0) as unknown as typeof setTimeout;
    window.clearTimeout = (() => {}) as typeof clearTimeout;
  });
}

async function captureActivatedReaderScreen(
  page: Page,
  name: string,
  pageNumber = 3,
  calm = false,
): Promise<void> {
  const preset = hotspotPresetFor(pageNumber);
  await waitForFonts(page);
  await freezeMotion(page);
  await hideGlyphRasterisation(page);
  await freezeHotspotTimers(page);
  const hotspot = page.locator('[data-hotspot-button]');
  await expect(hotspot).toHaveCount(1);
  await hotspot.click();
  await expect(hotspot).toHaveAttribute('data-hotspot-active', 'true');
  const response = page.locator('[data-hotspot-response]');
  await expect(response).toHaveCount(1);
  await expect(response).toHaveClass(new RegExp(`hotspot-response--${preset.visualKey}`));
  await expect(response).toHaveAttribute('data-hotspot-visual-part', preset.visualKey);
  await expect(response).toHaveAttribute(
    'data-hotspot-calm-variant',
    calm ? preset.calm.kind : 'none',
  );
  if (calm) {
    await expect(response).toHaveClass(new RegExp(`hotspot-response--calm-${preset.calm.kind}`));
  }
  await expect(page).toHaveScreenshot(name, {
    animations: 'disabled',
    caret: 'hide',
    fullPage: true,
  });
}

test.describe('Little Library reader-shell visual baselines - normal motion', () => {
  test.use({ reducedMotion: 'no-preference' });

  test.beforeEach(async ({ page }) => {
    await installAudioStub(page);
  });

  test('library entry at tablet landscape', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'false');
    await expect(page.getByRole('heading', { level: 1, name: 'Little Library' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Open/ })).toBeVisible();
    await expect(page.locator('[data-calm-toggle]')).toHaveAttribute('aria-pressed', 'false');
    await expectProductionScene(page, 'tortoise-and-hare-library');
    await expectProductionScene(page, 'tortoise-and-hare-cover');
    await captureReaderScreen(page, 'library.png');
  });

  test('book cover with start action', async ({ page }) => {
    await page.goto(storyPath);
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'false');
    await expect(page.getByRole('heading', { level: 1, name: coverTitle })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Start story' })).toBeVisible();
    await expectPaintedCover(page);
    await captureReaderScreen(page, 'cover.png');
  });

  test('story page with read-aloud copy and navigation', async ({ page }) => {
    await page.goto(`${storyPath}/page-3`);
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'false');
    await expect(page.getByText('Page 3 of 8', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { level: 1, name: storyBook.title })).toBeVisible();
    await expectProductionPageThree(page);
    await captureReaderScreen(page, 'story-page.png');
  });

  test('story page with activated hotspot response', async ({ page }) => {
    await page.goto(`${storyPath}/page-3`);
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'false');
    await expect(page.getByText('Page 3 of 8', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { level: 1, name: storyBook.title })).toBeVisible();
    await expectProductionPageThree(page);
    await captureActivatedReaderScreen(page, 'story-page-hotspot-activated.png');
  });

  for (const pageNumber of additionalHotspotPages) {
    const preset = hotspotPresetFor(pageNumber);
    test(`story page ${pageNumber} cue, caption and ${preset.visualKey} response`, async ({
      page,
    }) => {
      await page.goto(`${storyPath}/page-${pageNumber}`);
      await expect(page.locator('html')).toHaveAttribute('data-calm', 'false');
      await expect(page.getByText(`Page ${pageNumber} of 8`, { exact: true })).toBeVisible();
      await expect(page.getByRole('heading', { level: 1, name: storyBook.title })).toBeVisible();
      await expect(page.locator('[data-hotspot-button]')).toHaveCount(1);
      await expectProductionStoryPage(page, pageNumber);
      await captureReaderScreen(page, `story-page-${pageNumber}.png`);
      await captureActivatedReaderScreen(
        page,
        `story-page-${pageNumber}-hotspot-activated.png`,
        pageNumber,
      );
    });
  }

  test('story page with active narration highlight while playing', async ({ page }) => {
    await page.goto(`${storyPath}/page-3`);
    await expect(page.getByText('Page 3 of 8', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { level: 1, name: storyBook.title })).toBeVisible();
    await expectProductionPageThree(page);
    const firstSentence = sentencesForPage('page-3')[0];
    if (firstSentence === undefined) {
      throw new Error('Fixture narration is missing page-3 first sentence');
    }
    await page.getByRole('button', { name: 'Listen to this page', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Pause narration', exact: true })).toBeVisible();
    await advanceAudio(page, midWordMs(firstSentence, 2));
    await expect(page.locator('.story-read-aloud__word--active')).toHaveText(
      firstSentence.words[2]?.text ?? '',
    );
    await waitForFonts(page);
    await freezeMotion(page);
    await hideGlyphRasterisation(page);
    await expect(page.locator('.story-read-aloud__word--active')).toHaveText(
      firstSentence.words[2]?.text ?? '',
    );
    await expect(page).toHaveScreenshot('story-page-highlighted.png', {
      animations: 'disabled',
      caret: 'hide',
      fullPage: true,
    });
  });

  test('story page with sound off and playback controls disabled', async ({ page }) => {
    await page.goto(`${storyPath}/page-3`);
    await expect(page.getByText('Page 3 of 8', { exact: true })).toBeVisible();
    await expectProductionPageThree(page);
    const sound = page.getByRole('button', { name: 'Sound On', exact: true });
    await sound.click();
    const soundOff = page.getByRole('button', { name: 'Sound Off', exact: true });
    await expect(soundOff).toHaveAttribute('aria-pressed', 'false');
    await expect(
      page.getByRole('button', { name: 'Listen to this page', exact: true }),
    ).toBeDisabled();
    await waitForFonts(page);
    await freezeMotion(page);
    await hideGlyphRasterisation(page);
    await expect(page).toHaveScreenshot('story-page-sound-off.png', {
      animations: 'disabled',
      caret: 'hide',
      fullPage: true,
    });
  });

  test('end page with closing copy, moral callout and actions', async ({ page }) => {
    await page.goto(`${storyPath}/end`);
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'false');
    await expect(page.getByText(endClosingLine, { exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Read again' })).toBeVisible();
    await expectProductionScene(page, 'tortoise-and-hare-end');
    await captureReaderScreen(page, 'end-page.png');
  });

  test('for grown-ups panel with credits, narration disclosure, privacy and licences', async ({
    page,
  }) => {
    await page.goto('/grown-ups');
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'false');
    await expect(page.getByRole('heading', { level: 1, name: 'For grown-ups' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Back to library' })).toBeVisible();
    await captureReaderScreen(page, 'grown-ups.png');
  });
});

test.describe('Little Library reader-shell visual baselines - calm mode', () => {
  test.use({ reducedMotion: 'reduce' });

  test.beforeEach(async ({ page }) => {
    await installAudioStub(page);
  });

  test('library entry at tablet landscape in calm mode', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'true');
    await expect(page.getByRole('heading', { level: 1, name: 'Little Library' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Open/ })).toBeVisible();
    await expect(page.locator('[data-calm-toggle]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-calm-toggle]')).toContainText(
      'Reduced motion from device settings',
    );
    await expectProductionScene(page, 'tortoise-and-hare-library');
    await expectProductionScene(page, 'tortoise-and-hare-cover');
    await captureReaderScreen(page, 'library-calm.png');
  });

  test('book cover with start action in calm mode', async ({ page }) => {
    await page.goto(storyPath);
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'true');
    await expect(page.getByRole('heading', { level: 1, name: coverTitle })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Start story' })).toBeVisible();
    await expectPaintedCover(page);
    await captureReaderScreen(page, 'cover-calm.png');
  });

  test('story page with read-aloud copy and navigation in calm mode', async ({ page }) => {
    await page.goto(`${storyPath}/page-3`);
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'true');
    await expect(page.getByText('Page 3 of 8', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { level: 1, name: storyBook.title })).toBeVisible();
    await expectProductionPageThree(page);
    await captureReaderScreen(page, 'story-page-calm.png');
  });

  test('story page with activated hotspot response in calm mode', async ({ page }) => {
    await page.goto(`${storyPath}/page-3`);
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'true');
    await expect(page.getByText('Page 3 of 8', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { level: 1, name: storyBook.title })).toBeVisible();
    await expectProductionPageThree(page);
    await captureActivatedReaderScreen(page, 'story-page-hotspot-calm-activated.png', 3, true);
  });

  for (const pageNumber of additionalHotspotPages) {
    const preset = hotspotPresetFor(pageNumber);
    test(`story page ${pageNumber} cue, caption and calm ${preset.visualKey} response`, async ({
      page,
    }) => {
      await page.goto(`${storyPath}/page-${pageNumber}`);
      await expect(page.locator('html')).toHaveAttribute('data-calm', 'true');
      await expect(page.getByText(`Page ${pageNumber} of 8`, { exact: true })).toBeVisible();
      await expect(page.getByRole('heading', { level: 1, name: storyBook.title })).toBeVisible();
      await expect(page.locator('[data-hotspot-button]')).toHaveCount(1);
      await expectProductionStoryPage(page, pageNumber);
      await captureReaderScreen(page, `story-page-${pageNumber}-calm.png`);
      await captureActivatedReaderScreen(
        page,
        `story-page-${pageNumber}-hotspot-calm-activated.png`,
        pageNumber,
        true,
      );
    });
  }

  test('end page with closing copy, moral callout and actions in calm mode', async ({ page }) => {
    await page.goto(`${storyPath}/end`);
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'true');
    await expect(page.getByText(endClosingLine, { exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Read again' })).toBeVisible();
    await expectProductionScene(page, 'tortoise-and-hare-end');
    await captureReaderScreen(page, 'end-page-calm.png');
  });

  test('for grown-ups panel in calm mode', async ({ page }) => {
    await page.goto('/grown-ups');
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'true');
    await expect(page.getByRole('heading', { level: 1, name: 'For grown-ups' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Back to library' })).toBeVisible();
    await captureReaderScreen(page, 'grown-ups-calm.png');
  });
});
