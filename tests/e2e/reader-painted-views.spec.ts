import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { installAudioStub } from './audio-fixtures';
import {
  expectMinimumTargetSizes,
  expectNoHorizontalOverflow,
  storyPath,
  stretchHotspotResponseTimers,
  trackPageHealth,
} from './reader-fixtures';

const paintedHotspotAnchors: Record<number, string> = {
  1: 'butterfly-on-wildflower',
  2: 'bluebird-on-signpost',
  3: 'daisy-patch',
  4: 'oak-leaves-above-hare',
  5: 'snail-on-leaf',
  6: 'bell-flower',
  7: 'daisy-basket',
  8: 'shared-clover',
};

const paintedViews = [
  {
    images: ['library.webp', 'cover.webp'],
    label: 'library',
    path: '/',
    scenes: ['tortoise-and-hare-library', 'tortoise-and-hare-cover'],
  },
  {
    images: ['cover.webp'],
    label: 'cover',
    path: storyPath,
    scenes: ['tortoise-and-hare-cover'],
  },
  ...[1, 2, 3, 4, 5, 6, 7, 8].map((pageNumber) => ({
    images: [`page-${pageNumber}.webp`],
    label: `page ${pageNumber}`,
    path: `${storyPath}/page-${pageNumber}`,
    scenes: [`tortoise-and-hare-page-${pageNumber}`],
  })),
  {
    images: ['end.webp'],
    label: 'end',
    path: `${storyPath}/end`,
    scenes: ['tortoise-and-hare-end'],
  },
] as const;

const LEGACY_ART_SELECTOR = [
  '.production-scene-art',
  '.production-scene',
  '[data-production-scene]',
  '[data-production-stage]',
  '[data-rig-group]',
].join(', ');

async function expectNoLegacyArtMarkup(page: Page, context: string): Promise<void> {
  await expect(page.locator(LEGACY_ART_SELECTOR), context).toHaveCount(0);
  const legacyCounts = await page.evaluate(() => ({
    sceneLayers: document.querySelectorAll('[data-scene-layer]').length,
    templates: document.querySelectorAll('template[data-production-scene-template]').length,
    metaScripts: document.querySelectorAll('script[data-production-scene-meta]').length,
  }));
  expect(legacyCounts, context).toEqual({ metaScripts: 0, sceneLayers: 0, templates: 0 });
}

async function expectPaintedImageLoaded(
  page: Page,
  sceneKey: string,
  context: string,
  fullBleed = true,
): Promise<void> {
  const viewport = page.viewportSize();
  if (viewport === null) {
    throw new Error(`Missing viewport size for ${context}`);
  }
  const stage = page.locator(`[data-painted-stage="${sceneKey}"]`);
  await expect(stage, context).toHaveCount(1);
  const image = stage.locator('.painted-stage__image');
  await expect(image, context).toHaveCount(1);
  await expect(image, context).toHaveAttribute('alt', '');
  await expect(image, context).toHaveAttribute('aria-hidden', 'true');
  await expect(image, context).toHaveAttribute('width', '1600');
  await expect(image, context).toHaveAttribute('height', '1000');
  await expect(image, context).toHaveAttribute('loading', 'eager');
  await expect(image, context).toHaveAttribute('draggable', 'false');
  await expect
    .poll(
      async () =>
        image.evaluate((node) => (node instanceof HTMLImageElement ? node.naturalWidth : 0)),
      {
        timeout: 10_000,
      },
    )
    .toBe(1600);
  const geometry = await stage.evaluate((element) => {
    const img = element.querySelector('.painted-stage__image');
    const rect = element.getBoundingClientRect();
    const viewRect = element.closest('.reader-view')?.getBoundingClientRect() ?? rect;
    const overlays = Array.from(element.querySelectorAll('[data-painted-overlay]'));
    return {
      fallbackCount: element.querySelectorAll('[data-painted-fallback]').length,
      naturalHeight: img instanceof HTMLImageElement ? img.naturalHeight : 0,
      objectFit: img instanceof HTMLImageElement ? getComputedStyle(img).objectFit : '',
      overlayAriaHidden: overlays.every(
        (overlay) => overlay.getAttribute('aria-hidden') === 'true',
      ),
      pointerEvents: getComputedStyle(element).pointerEvents,
      stageHeight: rect.height,
      stageWidth: rect.width,
      viewHeight: viewRect.height,
      viewWidth: viewRect.width,
    };
  });
  expect(geometry.naturalHeight, context).toBe(1000);
  expect(geometry.objectFit, context).toBe('cover');
  expect(geometry.pointerEvents, context).toBe('none');
  expect(geometry.overlayAriaHidden, context).toBe(true);
  expect(geometry.fallbackCount, context).toBe(0);
  if (fullBleed) {
    expect(geometry.stageWidth, context).toBe(viewport.width);
    expect(geometry.stageWidth, context).toBe(geometry.viewWidth);
    expect(geometry.stageHeight, context).toBe(geometry.viewHeight);
    expect(geometry.stageHeight, context).toBeGreaterThanOrEqual(viewport.height);
  } else {
    expect(geometry.stageWidth, context).toBeGreaterThan(0);
    expect(geometry.stageHeight, context).toBeGreaterThan(0);
  }
}

test.describe('painted reader views', () => {
  test('renders painted art for all 11 views with only their WebPs, no legacy SVG production markup and no external requests', async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(300_000);
    const health = trackPageHealth(page, baseURL);
    const origin = new URL(baseURL ?? page.url()).origin;

    const shellHtml = await (await page.request.get('/')).text();
    expect(shellHtml).not.toContain('data-production-scene-template');
    expect(shellHtml).not.toContain('data-production-scene-meta');
    expect(shellHtml).not.toContain('production-scene');
    expect(shellHtml).not.toContain('data-production-scene');

    for (const view of paintedViews) {
      const requests: string[] = [];
      const onRequest = (request: { url(): string }) => requests.push(request.url());
      page.on('request', onRequest);
      await page.goto(view.path);
      await expect(page).toHaveURL((url) => url.pathname === view.path);

      for (const sceneKey of view.scenes) {
        const fullBleed = !(view.label === 'library' && sceneKey === 'tortoise-and-hare-cover');
        await expectPaintedImageLoaded(page, sceneKey, `${view.label} ${sceneKey}`, fullBleed);
      }
      await expect(page.locator('.painted-stage')).toHaveCount(view.scenes.length);
      await expect(page.locator('[data-painted-stage]')).toHaveCount(view.scenes.length);
      await expect(page.locator('.reader-stage-art')).toHaveCount(0);
      await expect(page.locator('.book-cover-art')).toHaveCount(0);
      await expect(page.locator('.library-nook')).toHaveCount(0);
      await expectNoLegacyArtMarkup(page, view.label);

      const paintedImageRequests = requests.filter((url) => /\/art\/.+\.webp(?:\?|$)/.test(url));
      expect(paintedImageRequests.toSorted(), view.label).toEqual(
        view.images.map((image) => `${origin}/art/tortoise-and-hare/${image}`).toSorted(),
      );
      const runtimeArtRequests = requests.filter((url) =>
        /\.svg(?:\?|$)|\/kits\/|kit\.json|gallery/i.test(url),
      );
      expect(runtimeArtRequests, view.label).toEqual([]);
      expect(
        requests.filter((url) => new URL(url).origin !== origin),
        view.label,
      ).toEqual([]);
      page.off('request', onRequest);

      if (view.label === 'library') {
        await expect(
          page.locator('[data-painted-stage="tortoise-and-hare-library"]'),
        ).toHaveAttribute('data-painted-calm', 'false');
        await expect(
          page.locator('[data-painted-stage="tortoise-and-hare-cover"]'),
        ).toHaveAttribute('data-painted-calm', 'true');
      }
      if (view.scenes[0]?.includes('-page-')) {
        const pageNumber = Number(view.scenes[0].split('-page-')[1]);
        await expect(page.locator('.tap-hotspot-layer')).toHaveAttribute(
          'data-hotspot-production',
          'true',
        );
        await expect(page.locator('.tap-hotspot-layer')).toHaveAttribute(
          'data-hotspot-anchor',
          paintedHotspotAnchors[pageNumber] ?? '',
        );
        await expect(page.locator('[data-hotspot-button]')).toHaveCount(1);
        await expect(page.locator('[data-hotspot-cue]')).toHaveCount(1);
      } else {
        await expect(page.locator('[data-hotspot-button]')).toHaveCount(0);
      }

      const storageKeys = await page.evaluate(() => Object.keys(localStorage).toSorted());
      expect(
        storageKeys.filter(
          (key) => !/^little-library\.(reader\.(sound|progress)|motion\.calm\.v1)$/.test(key),
        ),
        view.label,
      ).toEqual([]);
    }

    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
    expect(health.thirdPartyRequests).toEqual([]);
  });

  test('anchors every story page hotspot to its painted placement and activates by pointer and keyboard', async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(300_000);
    await installAudioStub(page);
    const health = trackPageHealth(page, baseURL);

    for (const pageNumber of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const context = `page ${pageNumber}`;
      await page.goto(`${storyPath}/page-${pageNumber}`);
      const layer = page.locator('.tap-hotspot-layer');
      await expect(layer, context).toHaveAttribute('data-hotspot-production', 'true');
      await expect(layer, context).toHaveAttribute(
        'data-hotspot-anchor',
        paintedHotspotAnchors[pageNumber] ?? '',
      );
      const button = page.locator('[data-hotspot-button]');
      await expect(button, context).toHaveCount(1);
      const caption = page.locator('.story-tap-caption');
      await expect(caption, context).toBeVisible();
      await expect(page.locator('[data-hotspot-cue]'), context).toHaveCount(1);

      await button.click();
      await expect(button, context).toHaveAttribute('data-hotspot-active', 'true');
      const response = page.locator('[data-hotspot-response]');
      await expect(response, context).toHaveCount(1);
      await expect(page.locator('[data-story-tap-status]'), context).toHaveText(
        await caption.innerText(),
      );

      await button.focus();
      await page.keyboard.press('Enter');
      await expect(button, context).toHaveAttribute('data-hotspot-active', 'true');
      await expect(response, context).toHaveCount(1);
    }

    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
    expect(health.thirdPartyRequests).toEqual([]);
  });

  test('keeps the Story Page 7 daisy-basket cue and response on the painted basket at both tablet sizes in normal and calm modes', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await installAudioStub(page);
    const basketAnchor = { x: 365, y: 920 };

    for (const viewport of [
      { height: 800, width: 1280 },
      { height: 768, width: 1024 },
    ]) {
      for (const reducedMotion of ['no-preference', 'reduce'] as const) {
        const context = `page 7 ${viewport.width}x${viewport.height} ${reducedMotion}`;
        await page.emulateMedia({ reducedMotion });
        await page.setViewportSize(viewport);
        await page.goto(`${storyPath}/page-7`);
        await expect(page.locator('.tap-hotspot-layer'), context).toHaveAttribute(
          'data-hotspot-anchor',
          'daisy-basket',
        );
        await expect(page.locator('[data-hotspot-button]'), context).toHaveCount(1);
        await page.evaluate(async () => {
          await document.fonts.ready;
          await new Promise<void>((resolve) => {
            requestAnimationFrame(() => {
              requestAnimationFrame(() => {
                resolve();
              });
            });
          });
        });

        const alignment = await page.evaluate(() => {
          const layer = document.querySelector('.tap-hotspot-layer');
          const cue = document.querySelector('[data-hotspot-cue]');
          const cueMark = cue?.querySelector('.hotspot-cue__mark') ?? null;
          const button = document.querySelector('[data-hotspot-button]');
          if (
            !(layer instanceof HTMLElement) ||
            !(cue instanceof SVGElement) ||
            !(cueMark instanceof SVGElement) ||
            !(button instanceof HTMLElement)
          ) {
            throw new Error('Page 7 hotspot elements are missing');
          }
          const layerRect = layer.getBoundingClientRect();
          // Firefox shifts a <g> rect when its children animate with
          // transform-box: fill-box; the static centered mark reflects the cue.
          const cueRect = cueMark.getBoundingClientRect();
          const buttonRect = button.getBoundingClientRect();
          const scale = Math.max(layerRect.width / 1600, layerRect.height / 1000);
          const offsetX = (layerRect.width - 1600 * scale) / 2;
          const offsetY = (layerRect.height - 1000 * scale) / 2;
          const project = (x: number, y: number) => ({
            x: layerRect.left + offsetX + x * scale,
            y: layerRect.top + offsetY + y * scale,
          });
          return {
            basketBox: {
              bottom: project(291, 940).y,
              left: project(291, 777).x,
              right: project(437, 777).x,
              top: project(291, 777).y,
            },
            buttonCenter: {
              x: buttonRect.left + buttonRect.width / 2,
              y: buttonRect.top + buttonRect.height / 2,
            },
            cueCenter: {
              x: cueRect.left + cueRect.width / 2,
              y: cueRect.top + cueRect.height / 2,
            },
            cueTransform: cue.getAttribute('transform') ?? '',
            rawAnchor: project(365, 920),
          };
        });
        expect(alignment.buttonCenter.x, context).toBeCloseTo(alignment.rawAnchor.x, 1);
        expect(alignment.buttonCenter.y, context).toBeCloseTo(alignment.rawAnchor.y, 1);
        expect(alignment.cueCenter.x, context).toBeCloseTo(alignment.rawAnchor.x, 0);
        expect(alignment.cueCenter.y, context).toBeCloseTo(alignment.rawAnchor.y, 0);
        const cueNumbers = (alignment.cueTransform.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
        expect(cueNumbers[0], context).toBeCloseTo(basketAnchor.x, 0);
        expect(cueNumbers[1], context).toBeCloseTo(basketAnchor.y, 0);
        expect(alignment.buttonCenter.x, context).toBeGreaterThan(alignment.basketBox.left);
        expect(alignment.buttonCenter.x, context).toBeLessThan(alignment.basketBox.right);
        expect(alignment.buttonCenter.y, context).toBeGreaterThan(alignment.basketBox.top);
        expect(alignment.buttonCenter.y, context).toBeLessThan(alignment.basketBox.bottom);

        await page.locator('[data-hotspot-button]').click();
        const responseTransform = await page
          .locator('[data-hotspot-response]')
          .getAttribute('transform');
        expect(responseTransform, context).toBe(alignment.cueTransform);
      }
    }
  });

  test('supports Page 3 hotspot response repeat, Sound, calm, route teardown and freeze on calm toggle', async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(120_000);
    await installAudioStub(page);
    await stretchHotspotResponseTimers(page, { delayMs: 1440, stretchMs: 30_000 });
    await stretchHotspotResponseTimers(page, { delayMs: 140, stretchMs: 30_000 });
    const health = trackPageHealth(page, baseURL);

    await page.goto(`${storyPath}/page-3`);
    const stage = page.locator('[data-painted-stage="tortoise-and-hare-page-3"]');
    await expect(stage).toHaveCount(1);
    await expect(page.locator('[data-hotspot-button]')).toHaveAccessibleName(
      'Daisies beside the path',
    );
    await expectNoLegacyArtMarkup(page, 'page 3');

    await expect
      .poll(() =>
        stage.evaluate((element) => {
          const drift = element.querySelector('[data-painted-drift]');
          return drift === null ? 0 : drift.getAnimations().length;
        }),
      )
      .toBeGreaterThan(0);

    await page.locator('[data-calm-toggle]').click();
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'true');
    await expect(stage).toHaveAttribute('data-painted-calm', 'true');
    const calmState = await stage.evaluate((element) => {
      const drift = element.querySelector('[data-painted-drift]');
      const parallax = element.querySelector('[data-painted-parallax]');
      const overlayItem = element.querySelector('[data-painted-overlay] > *');
      return {
        driftAnimations: drift === null ? -1 : drift.getAnimations().length,
        driftTransform: drift instanceof HTMLElement ? drift.style.transform : 'none',
        overlayAnimation:
          overlayItem === null ? 'none' : getComputedStyle(overlayItem).animationName,
        parallaxTransform: parallax instanceof HTMLElement ? parallax.style.transform : 'none',
      };
    });
    expect(calmState.driftAnimations).toBe(0);
    expect(calmState.driftTransform).toBe('');
    expect(calmState.parallaxTransform).toBe('');
    expect(calmState.overlayAnimation).toBe('none');

    // Calm persists across reload and freezes reduced-motion painted art.
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'true');
    await expect(stage).toHaveAttribute('data-painted-calm', 'true');
    await page.locator('[data-calm-toggle]').click();
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'false');
    await expect(stage).toHaveAttribute('data-painted-calm', 'false');
    await expect
      .poll(() =>
        stage.evaluate((element) => {
          const drift = element.querySelector('[data-painted-drift]');
          return drift === null ? 0 : drift.getAnimations().length;
        }),
      )
      .toBeGreaterThan(0);

    const button = page.locator('[data-hotspot-button]');
    await page.getByRole('button', { name: 'Sound On', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Sound Off', exact: true })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    await page.getByRole('button', { name: 'Sound Off', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Sound On', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await button.click();
    await expect(button).toHaveAttribute('data-hotspot-active', 'true');
    const response = page.locator('[data-hotspot-response]');
    await expect(response).toHaveCount(1);
    await expect(response).toHaveClass(/hotspot-response--daisy-sway-petals/);
    await expect(response).toHaveClass(/hotspot-response--running/);
    await expect(page.locator('[data-story-tap-status]')).toHaveText('The daisies wave hello!');

    await button.click();
    await expect(button).toHaveAttribute('data-hotspot-active', 'true');
    await expect(response).toHaveCount(1);

    await page.getByRole('link', { name: 'Next', exact: true }).click();
    await expect(page).toHaveURL((url) => url.pathname === `${storyPath}/page-4`);
    await expect(response).toHaveCount(0);
    await expectPaintedImageLoaded(page, 'tortoise-and-hare-page-4', 'page 4');
    await expectNoLegacyArtMarkup(page, 'page 4');

    await page.goBack();
    await expect(page).toHaveURL((url) => url.pathname === `${storyPath}/page-3`);
    await expect(stage).toHaveCount(1);
    await expect(response).toHaveCount(0);

    await page.locator('[data-calm-toggle]').click();
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'true');
    await button.focus();
    await page.keyboard.press('Enter');
    await expect(button).toHaveAttribute('data-hotspot-active', 'true');
    await expect(response).toHaveCount(1);
    await expect(response).toHaveClass(/hotspot-response--calm-static/);

    await page.getByRole('link', { name: 'Next', exact: true }).click();
    await expect(page).toHaveURL((url) => url.pathname === `${storyPath}/page-4`);
    await expect(response).toHaveCount(0);
    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  test('falls back to the calm token/paper stage on painted image error without a broken image or layout jump', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const recorded: Animation[] = [];
      (
        window as unknown as {
          paintedStageAnimations?: Animation[];
        }
      ).paintedStageAnimations = recorded;
      const originalAnimate = Element.prototype.animate;
      Element.prototype.animate = function (
        this: Element,
        ...args: Parameters<Element['animate']>
      ) {
        const animation = originalAnimate.apply(this, args);
        recorded.push(animation);
        return animation;
      };
      const OriginalAnimation = window.Animation;
      window.Animation = new Proxy(OriginalAnimation, {
        construct(target, args, newTarget) {
          const animation = Reflect.construct(target, args, newTarget) as Animation;
          recorded.push(animation);
          return animation;
        },
      }) as typeof Animation;
    });
    await page.route('**/art/tortoise-and-hare/page-3.webp', (route) => route.abort());
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));
    await page.goto(`${storyPath}/page-3`);
    const stage = page.locator('[data-painted-stage="tortoise-and-hare-page-3"]');
    await expect(stage).toHaveCount(1);
    await expect(page.locator('[data-painted-fallback]')).toHaveCount(1);
    await expect(stage).toHaveAttribute('data-painted-calm', 'true');
    await expect(page.locator('.painted-stage__image')).toHaveCount(0);
    await expect(page.locator('img')).toHaveCount(0);
    const animationStates = () =>
      page.evaluate(() =>
        (
          (
            window as unknown as {
              paintedStageAnimations?: Animation[];
            }
          ).paintedStageAnimations ?? []
        ).map((animation) => animation.playState),
      );
    const recordedAfterError = await animationStates();
    expect(recordedAfterError.length).toBeGreaterThan(0);
    expect(recordedAfterError.filter((state) => state === 'running')).toHaveLength(0);
    const bounds = await stage.boundingBox();
    const viewport = page.viewportSize();
    expect(bounds).not.toBeNull();
    expect(viewport).not.toBeNull();
    expect(bounds?.width ?? 0).toBeGreaterThanOrEqual((viewport?.width ?? 1280) - 1);
    expect(bounds?.height ?? 0).toBeGreaterThanOrEqual((viewport?.height ?? 800) - 1);
    const recordedCount = recordedAfterError.length;
    await page.evaluate(async () => {
      window.dispatchEvent(
        new PointerEvent('pointermove', {
          clientX: 900,
          clientY: 400,
          pointerType: 'mouse',
        }),
      );
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            resolve();
          });
        });
      });
    });
    const recordedAfterPointerMove = await animationStates();
    expect(recordedAfterPointerMove).toHaveLength(recordedCount);
    expect(recordedAfterPointerMove.filter((state) => state === 'running')).toHaveLength(0);
    await expect(page.locator('[data-hotspot-button]')).toHaveCount(1);
    await expect(page.getByRole('link', { name: 'Next', exact: true })).toBeVisible();
    expect(pageErrors).toEqual([]);
  });

  test('keeps tablet and phone landscape layouts overflow-free with clear controls, 64px targets, logical focus order and swipe-ignore', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const expectedFocusLabels = [
      'Calm mode off',
      'Listen to this page',
      'Replay this page from the start',
      'Sound On',
      'Back',
      'Next',
      'Daisies beside the path',
    ];
    const viewports = [
      { width: 1024, height: 768 },
      { width: 844, height: 390 },
      { width: 667, height: 375 },
    ];

    for (const viewport of viewports) {
      const context = `${viewport.width}x${viewport.height}`;
      await page.setViewportSize(viewport);
      await page.goto(`${storyPath}/page-3`);
      await expect(
        page.locator('[data-painted-stage="tortoise-and-hare-page-3"]'),
        context,
      ).toHaveCount(1);
      await expect(page.locator('.painted-stage__image'), context).toHaveCount(1);
      await expectNoLegacyArtMarkup(page, context);
      await expectNoHorizontalOverflow(page);
      await expectMinimumTargetSizes(page);

      const controls = await page.locator('a, button').evaluateAll((elements) =>
        elements
          .filter((element) => element.getClientRects().length > 0)
          .map((element) => {
            const box = element.getBoundingClientRect();
            return {
              label:
                element.getAttribute('aria-label') ??
                (element.textContent ?? '').replace(/\s+/g, ' ').trim(),
              left: box.left,
              right: box.right,
              top: box.top,
              bottom: box.bottom,
            };
          }),
      );
      expect(
        controls.map((control) => control.label),
        context,
      ).toEqual(expectedFocusLabels);
      for (const control of controls) {
        expect(control.left, `${context} ${control.label}`).toBeGreaterThanOrEqual(-0.5);
        expect(control.top, `${context} ${control.label}`).toBeGreaterThanOrEqual(-0.5);
        expect(control.right, `${context} ${control.label}`).toBeLessThanOrEqual(
          viewport.width + 0.5,
        );
        expect(control.bottom, `${context} ${control.label}`).toBeLessThanOrEqual(
          viewport.height + 0.5,
        );
      }
      for (let first = 0; first < controls.length; first += 1) {
        for (let second = first + 1; second < controls.length; second += 1) {
          const a = controls[first];
          const b = controls[second];
          if (a === undefined || b === undefined) {
            continue;
          }
          const overlaps =
            a.left < b.right - 0.5 &&
            b.left < a.right - 0.5 &&
            a.top < b.bottom - 0.5 &&
            b.top < a.bottom - 0.5;
          expect(overlaps, `${context} overlap ${a.label} / ${b.label}`).toBe(false);
        }
      }

      const tabOrder: string[] = [];
      for (let index = 0; index < expectedFocusLabels.length; index += 1) {
        await page.keyboard.press('Tab');
        const focused = await page.evaluate(() => {
          const element = document.activeElement;
          if (!(element instanceof HTMLElement)) {
            return null;
          }
          const style = getComputedStyle(element);
          return {
            label:
              element.getAttribute('aria-label') ??
              (element.textContent ?? '').replace(/\s+/g, ' ').trim(),
            outlineColor: style.outlineColor,
            outlineStyle: style.outlineStyle,
            outlineWidth: Number.parseFloat(style.outlineWidth),
          };
        });
        expect(focused, `${context} tab ${index + 1}`).not.toBeNull();
        if (focused === null) {
          throw new Error(`No focused control at ${context} tab ${index + 1}`);
        }
        expect(focused.outlineStyle, `${context} tab ${index + 1}`).toBe('solid');
        expect(focused.outlineWidth, `${context} tab ${index + 1}`).toBeGreaterThanOrEqual(3);
        expect(focused.outlineColor, `${context} tab ${index + 1}`).not.toBe('rgba(0, 0, 0, 0)');
        tabOrder.push(focused.label);
      }
      expect(tabOrder, context).toEqual(expectedFocusLabels);

      const hotspot = page.locator('[data-hotspot-button]');
      const box = await hotspot.boundingBox();
      expect(box, context).not.toBeNull();
      if (box === null) {
        throw new Error(`Missing hotspot box at ${context}`);
      }
      const startX = box.x + box.width / 2;
      const startY = box.y + box.height / 2;
      await page.mouse.move(startX, startY);
      await page.mouse.down();
      await page.mouse.move(startX - 180, startY, { steps: 8 });
      await page.mouse.up();
      await expect(page, context).toHaveURL((url) => url.pathname === `${storyPath}/page-3`);
      await expect(
        page.locator('[data-painted-stage="tortoise-and-hare-page-3"]'),
        context,
      ).toHaveCount(1);
    }

    await page.goto(`${storyPath}/page-4`);
    await expect(page.locator('[data-painted-stage="tortoise-and-hare-page-4"]')).toHaveCount(1);
    await expectNoLegacyArtMarkup(page, 'page 4');
    await page.getByRole('link', { name: 'Next', exact: true }).click();
    await expect(page).toHaveURL((url) => url.pathname === `${storyPath}/page-5`);
    await expect(page.locator('[data-painted-stage="tortoise-and-hare-page-5"]')).toHaveCount(1);
    await expectNoLegacyArtMarkup(page, 'page 5');
  });

  test('renders the painted library nook and card, and no production art on the not-found fallback', async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(120_000);
    const health = trackPageHealth(page, baseURL);

    await page.goto('/');
    await expect(page.locator('[data-painted-stage="tortoise-and-hare-library"]')).toHaveCount(1);
    await expect(page.locator('[data-painted-stage="tortoise-and-hare-cover"]')).toHaveCount(1);
    await expect(page.locator('.painted-stage')).toHaveCount(2);
    await expectNoLegacyArtMarkup(page, 'library');
    await expect(page.locator('.library-nook')).toHaveCount(0);
    await expect(page.locator('.book-cover-art')).toHaveCount(0);

    await page.goto('/definitely-not-a-library-page');
    await expect(page.locator('.painted-stage')).toHaveCount(0);
    await expectNoLegacyArtMarkup(page, 'not-found');

    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
    expect(health.thirdPartyRequests).toEqual([]);
  });
});
