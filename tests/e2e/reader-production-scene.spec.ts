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

test.describe('production story page 3', () => {
  test('renders the inline scene within DOM budgets, makes no art requests and preserves placeholder pages', async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(120_000);
    const health = trackPageHealth(page, baseURL);
    const requests: string[] = [];
    page.on('request', (request) => requests.push(request.url()));

    await page.goto(`${storyPath}/page-3`);
    await expect(page).toHaveURL((url) => url.pathname === `${storyPath}/page-3`);
    await expect(page.locator('[data-production-stage="true"]')).toHaveCount(1);
    const scene = page.locator('.production-scene-art');
    await expect(scene).toHaveCount(1);
    await expect(scene).toHaveAttribute('role', 'presentation');
    await expect(scene).toHaveAttribute('aria-hidden', 'true');
    await expect(scene).toHaveAttribute('focusable', 'false');
    await expect(scene).toHaveAttribute('viewBox', '0 0 1600 1000');
    await expect(scene).toHaveAttribute('data-production-scene', 'tortoise-and-hare-page-3');

    const geometry = await scene.evaluate((svg) => ({
      layers: Array.from(svg.querySelectorAll(':scope > [data-scene-layer]')).map((layer) => ({
        layer: layer.getAttribute('data-scene-layer'),
        parallax: layer.getAttribute('data-parallax'),
      })),
      domNodes: svg.querySelectorAll('*').length + 1,
      animatedPlacements: svg.querySelectorAll('[data-scene-animated="true"]').length,
      animatedRigGroups: svg.querySelectorAll('[data-scene-animated="true"] [data-rig-group]')
        .length,
      rigGroups: svg.querySelectorAll('[data-rig-group]').length,
      textNodes: svg.querySelectorAll('text').length,
      imageNodes: svg.querySelectorAll('image').length,
    }));
    expect(geometry.layers).toEqual(productionLayers.map((layer) => ({ layer, parallax: layer })));
    expect(geometry.domNodes).toBeGreaterThan(0);
    expect(geometry.domNodes).toBeLessThanOrEqual(1500);
    expect(geometry.animatedPlacements).toBe(6);
    expect(geometry.animatedRigGroups).toBe(30);
    expect(geometry.rigGroups).toBe(36);
    expect(geometry.textNodes).toBe(0);
    expect(geometry.imageNodes).toBe(0);

    const initialRigState = await scene.evaluate((svg) => {
      const groups = Array.from(svg.querySelectorAll('[data-rig-group]'));
      const active = groups.filter((group) => group.getAttribute('data-rig-active') === 'true');
      return {
        activeCount: active.length,
        activeWillChange: active.map((group) => getComputedStyle(group).willChange),
        inactiveWillChange: groups
          .filter((group) => group.getAttribute('data-rig-active') !== 'true')
          .map((group) => getComputedStyle(group).willChange),
      };
    });
    expect(initialRigState.activeCount).toBeLessThanOrEqual(1);
    expect(initialRigState.inactiveWillChange.every((value) => value === 'auto')).toBe(true);
    if (initialRigState.activeCount === 1) {
      expect(initialRigState.activeWillChange).toEqual(['transform']);
    }

    const origin = new URL(baseURL ?? page.url()).origin;
    const runtimeArtRequests = requests.filter((url) =>
      /\.svg(?:\?|$)|\/kits\/|kit\.json|\/art\/|gallery/i.test(url),
    );
    expect(runtimeArtRequests).toEqual([]);
    expect(requests.filter((url) => new URL(url).origin !== origin)).toEqual([]);
    const storageKeys = await page.evaluate(() => Object.keys(localStorage).toSorted());
    expect(
      storageKeys.filter(
        (key) => !/^little-library\.(reader\.(sound|progress)|motion\.calm\.v1)$/.test(key),
      ),
    ).toEqual([]);

    await page.getByRole('link', { name: 'Next', exact: true }).click();
    await expect(page).toHaveURL((url) => url.pathname === `${storyPath}/page-4`);
    await expect(page.locator('[data-production-stage="false"]')).toHaveCount(1);
    await expect(page.locator('.production-scene-art')).toHaveCount(0);
    await expect(page.locator('.reader-stage-art')).toHaveCount(1);
    await expect(page.locator('.tap-hotspot-layer')).toHaveAttribute(
      'data-hotspot-production',
      'false',
    );

    await page.goto(`${storyPath}/page-3`);
    await expect(page.locator('.production-scene-art')).toHaveCount(1);
    await page.locator('[data-calm-toggle]').click();
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'true');
    await expect(page.locator('.production-scene-art')).toHaveCount(1);
    await expect.poll(async () => page.locator('[data-rig-active="true"]').count()).toBe(0);
    const calmRigState = await page.locator('.production-scene-art').evaluate((svg) => ({
      activeCount: svg.querySelectorAll('[data-rig-group][data-rig-active="true"]').length,
      willChangeValues: Array.from(svg.querySelectorAll('[data-rig-group]')).map(
        (group) => getComputedStyle(group).willChange,
      ),
    }));
    expect(calmRigState.activeCount).toBe(0);
    expect(calmRigState.willChangeValues.every((value) => value === 'auto')).toBe(true);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'true');
    await expect(page.locator('.production-scene-art')).toHaveCount(1);
    await page.locator('[data-calm-toggle]').click();
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'false');

    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
    expect(health.thirdPartyRequests).toEqual([]);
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

    await button.click();
    await expect(button).toHaveAttribute('data-hotspot-active', 'true');
    const response = page.locator('[data-hotspot-response]');
    await expect(response).toHaveCount(1);
    await expect(response).toHaveClass(/hotspot-response--daisy-sway-petals/);
    await expect(response).toHaveClass(/hotspot-response--running/);
    await expect(page.locator('[data-story-tap-status]')).toHaveText('The daisies wave hello!');
    const responseRigState = await page.locator('.production-scene-art').evaluate((svg) => {
      const daisy = svg.querySelector('[data-rig-group="daisy-patch:bloom-center"]');
      const groups = Array.from(svg.querySelectorAll('[data-rig-group]'));
      return {
        active: daisy?.getAttribute('data-rig-active'),
        activeCount: groups.filter((group) => group.getAttribute('data-rig-active') === 'true')
          .length,
        daisyWillChange: daisy === null ? null : getComputedStyle(daisy).willChange,
        inactiveWillChange: groups
          .filter((group) => group !== daisy && group.getAttribute('data-rig-active') !== 'true')
          .map((group) => getComputedStyle(group).willChange),
      };
    });
    expect(responseRigState.active).toBe('true');
    expect(responseRigState.activeCount).toBe(1);
    expect(responseRigState.daisyWillChange).toBe('transform');
    expect(responseRigState.inactiveWillChange.every((value) => value === 'auto')).toBe(true);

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
    await expect(page.locator('[data-production-stage="false"]')).toHaveCount(1);

    await page.goBack();
    await expect(page).toHaveURL((url) => url.pathname === `${storyPath}/page-3`);
    await expect(page.locator('.production-scene-art')).toHaveCount(1);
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
      await expect(page.locator('.production-scene-art'), context).toHaveCount(1);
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
      await expect(page.locator('.production-scene-art'), context).toHaveCount(1);
    }

    await page.goto(`${storyPath}/page-4`);
    await expect(page.locator('[data-production-stage="false"]')).toHaveCount(1);
    await expect(page.locator('.reader-stage-art')).toHaveCount(1);
    await expect(page.locator('.production-scene-art')).toHaveCount(0);
    await page.getByRole('link', { name: 'Next', exact: true }).click();
    await expect(page).toHaveURL((url) => url.pathname === `${storyPath}/page-5`);
    await expect(page.locator('[data-production-stage="false"]')).toHaveCount(1);
    await expect(page.locator('.reader-stage-art')).toHaveCount(1);
  });
});
