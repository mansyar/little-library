import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import {
  coverCredit,
  coverTitle,
  expectNoHorizontalOverflow,
  storyPath,
  trackPageHealth,
} from './reader-fixtures';

// Recomposed cover art safe zone for Tortoise and Hare on the 1600x1000 stage.
// Characters occupy art x 680..1380, y 330..800; the panel must stay in the
// quiet left meadow and never overlap the mapped character box.
const COVER_ART_WIDTH = 1600;
const COVER_ART_HEIGHT = 1000;
const COVER_CHARACTER_ZONE = { left: 680, right: 1380, top: 330, bottom: 800 } as const;
const COVER_DRIFT_ALLOWANCE_PX = 5;
const COVER_PANEL_CLEARANCE_PX = 12;
const WCAG_2_2_AA_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'];

async function measureCoverLayout(page: import('@playwright/test').Page) {
  return page.evaluate(
    ({ artWidth, artHeight, zone }) => {
      const stage = document.querySelector('[data-painted-stage="tortoise-and-hare-cover"]');
      const image = stage?.querySelector('.painted-stage__image');
      const panel = document.querySelector('.cover-panel');
      const topbar = document.querySelector('.reader-topbar');
      if (
        !(stage instanceof HTMLElement) ||
        !(image instanceof HTMLImageElement) ||
        !(panel instanceof HTMLElement) ||
        !(topbar instanceof HTMLElement)
      ) {
        throw new Error('Cover layout elements are missing');
      }
      const width = window.innerWidth;
      const height = window.innerHeight;
      const coverScale = Math.max(width / artWidth, height / artHeight);
      const drawnWidth = artWidth * coverScale;
      const drawnHeight = artHeight * coverScale;
      const cropX = (drawnWidth - width) / 2;
      const cropY = (drawnHeight - height) / 2;
      const transform = getComputedStyle(image).transform;
      const matrix =
        transform === 'none' ? new DOMMatrixReadOnly() : new DOMMatrixReadOnly(transform);
      const mapArtPoint = (artX: number, artY: number) => ({
        x: width / 2 + (artX * coverScale - cropX - width / 2) * matrix.a,
        y: height / 2 + (artY * coverScale - cropY - height / 2) * matrix.d,
      });
      const panelRect = panel.getBoundingClientRect();
      const topbarRect = topbar.getBoundingClientRect();
      const characterTopLeft = mapArtPoint(zone.left, zone.top);
      const characterBottomRight = mapArtPoint(zone.right, zone.bottom);
      const controls = [
        ...document.querySelectorAll(
          '.cover-overlay a, .cover-overlay button, .cover-overlay [role="button"]',
        ),
      ]
        .filter((element) => element.getClientRects().length > 0)
        .map((element) => {
          const rect = element.getBoundingClientRect();
          return {
            label:
              element.getAttribute('aria-label') ??
              (element.textContent ?? '').replace(/\s+/g, ' ').trim(),
            rect: {
              bottom: rect.bottom,
              height: rect.height,
              left: rect.left,
              right: rect.right,
              top: rect.top,
              width: rect.width,
            },
          };
        });
      return {
        characterBox: {
          bottom: characterBottomRight.y,
          left: characterTopLeft.x,
          right: characterBottomRight.x,
          top: characterTopLeft.y,
        },
        controls,
        imageFit: getComputedStyle(image).objectFit,
        imageNaturalHeight: image.naturalHeight,
        imageNaturalWidth: image.naturalWidth,
        imageSrc: image.getAttribute('src'),
        panel: {
          bottom: panelRect.bottom,
          height: panelRect.height,
          left: panelRect.left,
          right: panelRect.right,
          top: panelRect.top,
          width: panelRect.width,
        },
        scrollHeight: document.documentElement.scrollHeight,
        scrollWidth: document.documentElement.scrollWidth,
        topbar: {
          bottom: topbarRect.bottom,
          height: topbarRect.height,
          left: topbarRect.left,
          right: topbarRect.right,
          top: topbarRect.top,
          width: topbarRect.width,
        },
        viewport: { height, width },
      };
    },
    { artHeight: COVER_ART_HEIGHT, artWidth: COVER_ART_WIDTH, zone: COVER_CHARACTER_ZONE },
  );
}

test.describe('painted cover safe zone, panel and accessibility', () => {
  test.describe.configure({ timeout: 180_000 });

  for (const viewport of [
    { height: 800, width: 1280 },
    { height: 768, width: 1024 },
  ]) {
    for (const mode of [
      { calm: false, name: 'normal', reducedMotion: 'no-preference' as const },
      { calm: true, name: 'calm', reducedMotion: 'reduce' as const },
    ]) {
      test(`keeps Tortoise and Hare fully visible beside the cover panel at ${viewport.width}x${viewport.height} in ${mode.name} mode`, async ({
        page,
        baseURL,
      }) => {
        const health = trackPageHealth(page, baseURL);
        await page.emulateMedia({ reducedMotion: mode.reducedMotion });
        await page.setViewportSize(viewport);
        await page.goto(storyPath, { waitUntil: 'load' });
        await expect(page.locator('html')).toHaveAttribute(
          'data-calm',
          mode.calm ? 'true' : 'false',
        );
        await expect(page.locator('[data-painted-stage="tortoise-and-hare-cover"]')).toHaveCount(1);
        await expect(page.locator('.production-scene-art')).toHaveCount(0);
        await expect(page.locator('.reader-stage-art')).toHaveCount(0);
        await expect(page.locator('.book-cover-art')).toHaveCount(0);
        await expect(page.getByRole('heading', { level: 1, name: coverTitle })).toBeVisible();
        await expect(page.getByText(coverCredit, { exact: true })).toBeVisible();
        await expect(page.getByRole('link', { name: 'Start story' })).toBeVisible();
        await expect(page.getByRole('link', { name: 'Back to library' })).toBeVisible();
        await expect(page.getByRole('link', { name: 'For grown-ups' })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Listen to this page' })).toBeVisible();
        await expect(
          page.getByRole('button', { name: 'Replay this page from the start' }),
        ).toBeVisible();
        await expect(page.getByRole('button', { name: 'Sound On' })).toBeVisible();
        await expect(page.locator('[data-calm-toggle]')).toBeVisible();
        await expect
          .poll(() =>
            page.evaluate(() => {
              const image = document.querySelector('.painted-stage__image');
              return image instanceof HTMLImageElement && image.complete ? image.naturalWidth : 0;
            }),
          )
          .toBe(1600);

        const layout = await measureCoverLayout(page);
        const context = `${viewport.width}x${viewport.height} ${mode.name}`;
        expect(layout.imageSrc, context).toBe('/art/tortoise-and-hare/cover.webp');
        expect(layout.imageNaturalWidth, context).toBe(1600);
        expect(layout.imageNaturalHeight, context).toBe(1000);
        expect(layout.imageFit, context).toBe('cover');
        expect(layout.scrollWidth, context).toBeLessThanOrEqual(viewport.width);

        // Tortoise and Hare are fully inside the viewport even at max drift.
        expect(layout.characterBox.left, context).toBeGreaterThanOrEqual(COVER_DRIFT_ALLOWANCE_PX);
        expect(layout.characterBox.top, context).toBeGreaterThanOrEqual(COVER_DRIFT_ALLOWANCE_PX);
        expect(layout.characterBox.right, context).toBeLessThanOrEqual(
          viewport.width - COVER_DRIFT_ALLOWANCE_PX,
        );
        expect(layout.characterBox.bottom, context).toBeLessThanOrEqual(
          viewport.height - COVER_DRIFT_ALLOWANCE_PX,
        );

        // The panel stays inside the quiet left safe zone and clear of the cast.
        expect(layout.panel.left, context).toBeGreaterThanOrEqual(0);
        expect(layout.panel.top, context).toBeGreaterThanOrEqual(layout.topbar.bottom);
        expect(layout.panel.right, context).toBeLessThanOrEqual(viewport.width);
        expect(layout.panel.bottom, context).toBeLessThanOrEqual(viewport.height);
        expect(
          layout.panel.right + COVER_PANEL_CLEARANCE_PX,
          `${context} panel/cast overlap`,
        ).toBeLessThanOrEqual(layout.characterBox.left - COVER_DRIFT_ALLOWANCE_PX);

        for (const control of layout.controls) {
          expect(control.rect.left, `${context} ${control.label}`).toBeGreaterThanOrEqual(0);
          expect(control.rect.top, `${context} ${control.label}`).toBeGreaterThanOrEqual(0);
          expect(control.rect.right, `${context} ${control.label}`).toBeLessThanOrEqual(
            viewport.width,
          );
          expect(control.rect.bottom, `${context} ${control.label}`).toBeLessThanOrEqual(
            viewport.height,
          );
        }

        const results = await new AxeBuilder({ page }).withTags(WCAG_2_2_AA_TAGS).analyze();
        const wcagViolations = results.violations.map((violation) => ({
          id: violation.id,
          impact: violation.impact,
          nodes: violation.nodes.map((node) => node.target.join(' ')),
        }));
        expect(wcagViolations, context).toEqual([]);
        expect(
          results.violations.filter((violation) => violation.id === 'color-contrast'),
          context,
        ).toEqual([]);

        expect(health.consoleErrors).toEqual([]);
        expect(health.pageErrors).toEqual([]);
        expect(health.thirdPartyRequests).toEqual([]);
      });
    }
  }

  test('keeps the phone portrait cover best-effort layout scrollable and unclipped in calm mode', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ height: 844, width: 390 });
    await page.goto(storyPath, { waitUntil: 'load' });
    await expect(page.locator('[data-painted-stage="tortoise-and-hare-cover"]')).toHaveCount(1);
    await expect(page.getByRole('heading', { level: 1, name: coverTitle })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Start story' })).toBeVisible();
    await expect(page.locator('[data-calm-toggle]')).toBeVisible();
    await expectNoHorizontalOverflow(page);

    const layout = await measureCoverLayout(page);
    expect(layout.scrollWidth).toBeLessThanOrEqual(390);
    expect(layout.panel.left).toBeGreaterThanOrEqual(0);
    expect(layout.panel.right).toBeLessThanOrEqual(390);
    expect(layout.panel.bottom).toBeLessThanOrEqual(layout.scrollHeight);
    for (const control of layout.controls) {
      expect(control.rect.left, control.label).toBeGreaterThanOrEqual(0);
      expect(control.rect.right, control.label).toBeLessThanOrEqual(390);
      expect(control.rect.bottom, control.label).toBeLessThanOrEqual(844);
    }

    const results = await new AxeBuilder({ page }).withTags(WCAG_2_2_AA_TAGS).analyze();
    const wcagViolations = results.violations.map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      nodes: violation.nodes.map((node) => node.target.join(' ')),
    }));
    expect(wcagViolations).toEqual([]);
  });
});
