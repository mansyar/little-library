import { expect, test } from '@playwright/test';
import { installAudioStub } from './audio-fixtures';
import {
  expectMinimumTargetSizes,
  expectNoHorizontalOverflow,
  storyPath,
  stretchHotspotResponseTimers,
  trackPageHealth,
} from './reader-fixtures';

const productionLayers = [
  'sky',
  'far',
  'mid',
  'cast',
  'interactive',
  'foreground',
  'light-atmosphere',
];

const productionViews = [
  { label: 'cover', path: storyPath, sceneKey: 'tortoise-and-hare-cover' },
  ...[1, 2, 4, 5, 6, 7, 8].map((page) => ({
    label: `page ${page}`,
    path: `${storyPath}/page-${page}`,
    sceneKey: `tortoise-and-hare-page-${page}`,
  })),
  { label: 'end', path: `${storyPath}/end`, sceneKey: 'tortoise-and-hare-end' },
];

const productionHotspotAnchors: Record<number, string> = {
  1: 'butterfly-on-wildflower',
  2: 'bluebird-on-signpost',
  3: 'daisy-patch',
  4: 'oak-leaves-above-hare',
  5: 'snail-on-leaf',
  6: 'bell-flower',
  7: 'daisy-basket',
  8: 'shared-clover',
};

async function expectProductionSceneBudgets(
  page: import('@playwright/test').Page,
  sceneKey: string,
  context: string,
) {
  const scene = page.locator(`.production-scene-art[data-production-scene="${sceneKey}"]`);
  await expect(scene, context).toHaveCount(1);
  await expect(scene, context).toHaveAttribute('role', 'presentation');
  await expect(scene, context).toHaveAttribute('aria-hidden', 'true');
  await expect(scene, context).toHaveAttribute('focusable', 'false');
  await expect(scene, context).toHaveAttribute('viewBox', '0 0 1600 1000');
  const geometry = await scene.evaluate((svg) => ({
    layers: Array.from(svg.querySelectorAll(':scope > [data-scene-layer]')).map((layer) => ({
      layer: layer.getAttribute('data-scene-layer'),
      parallax: layer.getAttribute('data-parallax'),
    })),
    domNodes: svg.querySelectorAll('*').length + 1,
    animatedPlacements: svg.querySelectorAll('[data-scene-animated="true"]').length,
    rigGroups: svg.querySelectorAll('[data-rig-group]').length,
    activeRigGroups: svg.querySelectorAll('[data-rig-group][data-rig-active="true"]').length,
    textNodes: svg.querySelectorAll('text').length,
    imageNodes: svg.querySelectorAll('image').length,
  }));
  expect(geometry.layers, context).toEqual(
    productionLayers.map((layer) => ({ layer, parallax: layer })),
  );
  expect(geometry.domNodes, context).toBeGreaterThan(0);
  expect(geometry.domNodes, context).toBeLessThanOrEqual(1500);
  expect(geometry.animatedPlacements, context).toBeLessThanOrEqual(6);
  expect(geometry.rigGroups, context).toBeGreaterThan(0);
  expect(geometry.activeRigGroups, context).toBeLessThanOrEqual(1);
  expect(geometry.textNodes, context).toBe(0);
  expect(geometry.imageNodes, context).toBe(0);
}

test.describe('painted and legacy story page art', () => {
  test('renders the painted Page 3 stage, requests only its WebP and keeps later pages as legacy production art', async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(120_000);
    const health = trackPageHealth(page, baseURL);
    const requests: string[] = [];
    page.on('request', (request) => requests.push(request.url()));

    await page.goto(`${storyPath}/page-3`);
    await expect(page).toHaveURL((url) => url.pathname === `${storyPath}/page-3`);
    await expect(page.locator('[data-painted-stage="true"]')).toHaveCount(1);
    await expect(page.locator('[data-production-stage="true"]')).toHaveCount(0);
    const stage = page.locator('[data-painted-stage="tortoise-and-hare-page-3"]');
    await expect(stage).toHaveCount(1);
    await expect(page.locator('.production-scene-art')).toHaveCount(0);
    const image = page.locator('.painted-stage__image');
    await expect(image).toHaveCount(1);
    await expect(image).toHaveAttribute('src', '/art/tortoise-and-hare/page-3.webp');
    await expect(image).toHaveAttribute('alt', '');
    await expect(image).toHaveAttribute('aria-hidden', 'true');
    await expect(image).toHaveAttribute('width', '1600');
    await expect(image).toHaveAttribute('height', '1000');
    await expect(image).toHaveAttribute('loading', 'eager');
    await expect(image).toHaveAttribute('draggable', 'false');

    const geometry = await stage.evaluate((element) => {
      const img = element.querySelector('img');
      const rect = element.getBoundingClientRect();
      const overlays = Array.from(element.querySelectorAll('[data-painted-overlay]'));
      return {
        fallbackCount: element.querySelectorAll('[data-painted-fallback]').length,
        naturalHeight: img?.naturalHeight ?? 0,
        naturalWidth: img?.naturalWidth ?? 0,
        objectFit: img === null ? '' : getComputedStyle(img).objectFit,
        overlayAriaHidden: overlays.every(
          (overlay) => overlay.getAttribute('aria-hidden') === 'true',
        ),
        overlayCount: overlays.length,
        pointerEvents: getComputedStyle(element).pointerEvents,
        stageHeight: rect.height,
        stageWidth: rect.width,
      };
    });
    expect(geometry.naturalWidth).toBe(1600);
    expect(geometry.naturalHeight).toBe(1000);
    expect(geometry.objectFit).toBe('cover');
    expect(geometry.stageWidth).toBe(1280);
    expect(geometry.stageHeight).toBe(800);
    expect(geometry.pointerEvents).toBe('none');
    expect(geometry.overlayCount).toBe(1);
    expect(geometry.overlayAriaHidden).toBe(true);
    expect(geometry.fallbackCount).toBe(0);

    const origin = new URL(baseURL ?? page.url()).origin;
    const paintedImageRequests = requests.filter((url) => /\/art\/.+\.webp(?:\?|$)/.test(url));
    expect(paintedImageRequests).toEqual([`${origin}/art/tortoise-and-hare/page-3.webp`]);
    const runtimeArtRequests = requests.filter((url) =>
      /\.svg(?:\?|$)|\/kits\/|kit\.json|gallery/i.test(url),
    );
    expect(runtimeArtRequests).toEqual([]);
    expect(requests.filter((url) => new URL(url).origin !== origin)).toEqual([]);
    const storageKeys = await page.evaluate(() => Object.keys(localStorage).toSorted());
    expect(
      storageKeys.filter(
        (key) => !/^little-library\.(reader\.(sound|progress)|motion\.calm\.v1)$/.test(key),
      ),
    ).toEqual([]);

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
    await expect(stage).toHaveCount(1);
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

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'true');
    await expect(page.locator('[data-painted-stage="tortoise-and-hare-page-3"]')).toHaveCount(1);
    await expect(page.locator('[data-painted-stage="tortoise-and-hare-page-3"]')).toHaveAttribute(
      'data-painted-calm',
      'true',
    );
    await page.locator('[data-calm-toggle]').click();
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'false');

    await page.getByRole('link', { name: 'Next', exact: true }).click();
    await expect(page).toHaveURL((url) => url.pathname === `${storyPath}/page-4`);
    await expect(page.locator('[data-production-stage="true"]')).toHaveCount(1);
    await expect(page.locator('.production-scene-art')).toHaveCount(1);
    await expect(page.locator('.production-scene-art')).toHaveAttribute(
      'data-production-scene',
      'tortoise-and-hare-page-4',
    );
    await expect(page.locator('.painted-stage')).toHaveCount(0);
    await expect(page.locator('.reader-stage-art')).toHaveCount(0);
    await expect(page.locator('.tap-hotspot-layer')).toHaveAttribute(
      'data-hotspot-production',
      'true',
    );
    await expect(page.locator('.tap-hotspot-layer')).toHaveAttribute(
      'data-hotspot-anchor',
      productionHotspotAnchors[4] ?? '',
    );

    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
    expect(health.thirdPartyRequests).toEqual([]);
  });

  test('falls back to the calm token/paper stage on painted image error without a broken image or layout jump', async ({
    page,
  }) => {
    await page.route('**/art/tortoise-and-hare/page-3.webp', (route) => route.abort());
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));
    await page.goto(`${storyPath}/page-3`);
    const stage = page.locator('[data-painted-stage="tortoise-and-hare-page-3"]');
    await expect(stage).toHaveCount(1);
    await expect(page.locator('[data-painted-fallback]')).toHaveCount(1);
    await expect(page.locator('.painted-stage__image')).toHaveCount(0);
    await expect(page.locator('img')).toHaveCount(0);
    const bounds = await stage.boundingBox();
    expect(bounds).not.toBeNull();
    expect(bounds?.width ?? 0).toBeGreaterThanOrEqual(1279);
    expect(bounds?.height ?? 0).toBeGreaterThanOrEqual(799);
    await expect(page.locator('[data-hotspot-button]')).toHaveCount(1);
    await expect(page.getByRole('link', { name: 'Next', exact: true })).toBeVisible();
    expect(pageErrors).toEqual([]);
  });

  test('supports Page 3 hotspot cue and response by pointer, keyboard, repeat, Sound toggle, calm and route teardown', async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(120_000);
    await installAudioStub(page);
    await stretchHotspotResponseTimers(page, { delayMs: 1440, stretchMs: 30_000 });
    await stretchHotspotResponseTimers(page, { delayMs: 140, stretchMs: 30_000 });
    const health = trackPageHealth(page, baseURL);

    await page.goto(`${storyPath}/page-3`);
    const button = page.locator('[data-hotspot-button]');
    await expect(button).toHaveCount(1);
    await expect(button).toHaveAccessibleName('Daisies beside the path');
    await expect(page.locator('[data-hotspot-cue]')).toHaveCount(1);
    await expect(page.locator('[data-hotspot-response]')).toHaveCount(0);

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

    await expect(page.locator('.tap-hotspot-layer')).toHaveAttribute(
      'data-hotspot-production',
      'true',
    );
    await expect(page.locator('.tap-hotspot-layer')).toHaveAttribute(
      'data-hotspot-anchor',
      productionHotspotAnchors[3] ?? '',
    );

    await expect(page.locator('[data-painted-stage="tortoise-and-hare-page-3"]')).toHaveCount(1);
    await expect(page.locator('.production-scene-art')).toHaveCount(0);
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

    await button.focus();
    await page.keyboard.press('Enter');
    await expect(button).toHaveAttribute('data-hotspot-active', 'true');
    await expect(response).toHaveCount(1);

    await page.getByRole('link', { name: 'Next', exact: true }).click();
    await expect(page).toHaveURL((url) => url.pathname === `${storyPath}/page-4`);
    await expect(response).toHaveCount(0);
    await expect(page.locator('[data-production-stage="true"]')).toHaveCount(1);
    await expect(page.locator('.production-scene-art')).toHaveAttribute(
      'data-production-scene',
      'tortoise-and-hare-page-4',
    );

    await page.goBack();
    await expect(page).toHaveURL((url) => url.pathname === `${storyPath}/page-3`);
    await expect(page.locator('[data-painted-stage="tortoise-and-hare-page-3"]')).toHaveCount(1);
    await expect(page.locator('.production-scene-art')).toHaveCount(0);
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

  test('keeps tablet and phone layouts overflow-free with clear controls, 64px targets, logical focus order and swipe-ignore', async ({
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
      { width: 768, height: 1024 },
      { width: 390, height: 844 },
    ];

    for (const viewport of viewports) {
      const context = `${viewport.width}x${viewport.height}`;
      await page.setViewportSize(viewport);
      await page.goto(`${storyPath}/page-3`);
      await expect(
        page.locator('[data-painted-stage="tortoise-and-hare-page-3"]'),
        context,
      ).toHaveCount(1);
      await expect(page.locator('.production-scene-art'), context).toHaveCount(0);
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
    await expect(page.locator('[data-production-stage="true"]')).toHaveCount(1);
    await expect(page.locator('.reader-stage-art')).toHaveCount(0);
    await expect(page.locator('.production-scene-art')).toHaveAttribute(
      'data-production-scene',
      'tortoise-and-hare-page-4',
    );
    await page.getByRole('link', { name: 'Next', exact: true }).click();
    await expect(page).toHaveURL((url) => url.pathname === `${storyPath}/page-5`);
    await expect(page.locator('[data-production-stage="true"]')).toHaveCount(1);
    await expect(page.locator('.reader-stage-art')).toHaveCount(0);
    await expect(page.locator('.production-scene-art')).toHaveAttribute(
      'data-production-scene',
      'tortoise-and-hare-page-5',
    );
  });

  test('renders legacy production scenes within budgets on cover, the remaining story pages, and end', async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(300_000);
    const health = trackPageHealth(page, baseURL);

    for (const view of productionViews) {
      await page.goto(view.path);
      await expect(page, view.label).toHaveURL((url) => url.pathname === view.path);
      await expectProductionSceneBudgets(page, view.sceneKey, view.label);
      expect(await page.locator('.reader-stage-art').count(), view.label).toBe(0);
    }

    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
    expect(health.thirdPartyRequests).toEqual([]);
  });

  test('anchors every story page hotspot to its production placement', async ({ page }) => {
    test.setTimeout(300_000);

    for (const pageNumber of [1, 2, 3, 4, 5, 6, 7, 8]) {
      await page.goto(`${storyPath}/page-${pageNumber}`);
      await expect(page.locator('.tap-hotspot-layer'), `page ${pageNumber}`).toHaveAttribute(
        'data-hotspot-production',
        'true',
      );
      await expect(page.locator('.tap-hotspot-layer'), `page ${pageNumber}`).toHaveAttribute(
        'data-hotspot-anchor',
        productionHotspotAnchors[pageNumber] ?? '',
      );
      await expect(page.locator('[data-hotspot-button]'), `page ${pageNumber}`).toHaveCount(1);
    }
  });

  test('scopes library SVG ids per scene and renders no production art on the not-found fallback', async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(300_000);
    const health = trackPageHealth(page, baseURL);

    await page.goto('/');
    const libraryScenes = page.locator('.production-scene-art');
    await expect(libraryScenes).toHaveCount(2);
    await expect(
      page.locator('.production-scene-art[data-production-scene="tortoise-and-hare-library"]'),
    ).toHaveCount(1);
    await expect(
      page.locator('.production-scene-art[data-production-scene="tortoise-and-hare-cover"]'),
    ).toHaveCount(1);
    const idAudit = await page.evaluate(() => {
      const scenes = Array.from(document.querySelectorAll('.production-scene-art'));
      const allIds = scenes.flatMap((svg) =>
        Array.from(svg.querySelectorAll('[id]')).map((element) => element.getAttribute('id')),
      );
      const duplicateIds = allIds.filter(
        (id, index) => id !== null && allIds.indexOf(id) !== index,
      );
      const unresolvedRefs = scenes.flatMap((svg) =>
        Array.from(
          svg.querySelectorAll('[href], [fill], [stroke], [filter], [clip-path], [mask]'),
        ).flatMap((element) =>
          ['href', 'xlink:href', 'fill', 'stroke', 'filter', 'clip-path', 'mask']
            .map((attribute) => element.getAttribute(attribute))
            .filter((value): value is string => value !== null)
            .flatMap((value) => {
              const fromUrl = [...value.matchAll(/url\(#([^)]+)\)/g)].map(
                (match) => match[1] ?? '',
              );
              const fromHref = value.startsWith('#') ? [value.slice(1)] : [];
              return [...fromUrl, ...fromHref];
            })
            .filter(
              (id) => id.length > 0 && svg.querySelector(`[id="${CSS.escape(id)}"]`) === null,
            ),
        ),
      );
      return {
        sceneKeys: scenes.map((svg) => svg.getAttribute('data-production-scene')),
        duplicateIds,
        unresolvedRefs,
      };
    });
    expect(idAudit.sceneKeys).toEqual(
      expect.arrayContaining(['tortoise-and-hare-library', 'tortoise-and-hare-cover']),
    );
    expect(idAudit.duplicateIds).toEqual([]);
    expect(idAudit.unresolvedRefs).toEqual([]);

    await page.goto('/definitely-not-a-library-page');
    await expect(page.locator('.production-scene-art')).toHaveCount(0);
    await expect(page.locator('[data-production-stage="true"]')).toHaveCount(0);

    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
    expect(health.thirdPartyRequests).toEqual([]);
  });
});
