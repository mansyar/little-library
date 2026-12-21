import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { UI_STRINGS } from '../../src/lib/ui-strings.ts';
import {
  SOUND_KEY,
  advanceAudio,
  clipUrlForSentence,
  getAudioContextSnapshot,
  getAudioSnapshot,
  installAudioContextStub,
  installAudioStub,
  installBedRouteStub,
  midWordMs,
  sentencesForPage,
  triggerAudioEnded,
} from './audio-fixtures';
import {
  PROGRESS_KEY,
  expectMinimumTargetSizes,
  expectNoHorizontalOverflow,
  storyPath,
  stretchHotspotResponseTimers,
  trackPageHealth,
} from './reader-fixtures';

const CALM_KEY = 'little-library.motion.calm.v1';

interface Viewport {
  readonly width: number;
  readonly height: number;
}

const portraitViewports: readonly Viewport[] = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
];

const routeViews = [
  { name: 'library', path: '/' },
  { name: 'cover', path: storyPath },
  { name: 'story page', path: `${storyPath}/page-3` },
  { name: 'ending', path: `${storyPath}/end` },
  { name: 'grown-ups', path: '/grown-ups' },
  { name: 'not found', path: '/stories/missing-story/page-3' },
] as const;

async function expectRotateGate(page: Page, viewport: Viewport): Promise<void> {
  const gate = page.locator('[data-orientation-gate]');
  const heading = page.getByRole('heading', {
    level: 1,
    name: UI_STRINGS.orientationGate.heading,
  });
  const content = page.locator('.reader-shell__content');

  await expect(page.locator('.reader-shell')).toHaveAttribute('data-orientation', 'portrait');
  await expect(gate).toBeVisible();
  await expect(
    page.getByRole('region', { name: UI_STRINGS.orientationGate.regionLabel }),
  ).toBeVisible();
  await expect(heading).toBeVisible();
  await expect(heading).toBeFocused();
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  await expect(page.getByText(UI_STRINGS.orientationGate.body, { exact: true })).toBeVisible();
  await expect(page.locator('#reader-main')).toBeHidden();
  await expect(content).toHaveAttribute('aria-hidden', 'true');
  expect(
    await content.evaluate((element) => (element as HTMLElement & { inert: boolean }).inert),
  ).toBe(true);

  const metrics = await page.evaluate(() => {
    const gateElement = document.querySelector('[data-orientation-gate]');
    const headingElement = document.getElementById('orientation-gate-heading');
    const gateRect = gateElement?.getBoundingClientRect();
    const headingStyle = headingElement === null ? null : getComputedStyle(headingElement);
    return {
      bodyScrollWidth: document.body.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      gateLeft: gateRect?.left ?? -1,
      gateRight: gateRect?.right ?? -1,
      headingOutlineStyle: headingStyle?.outlineStyle ?? 'none',
      innerWidth: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
    };
  });
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth);
  expect(metrics.bodyScrollWidth).toBeLessThanOrEqual(metrics.innerWidth);
  expect(metrics.gateLeft).toBeGreaterThanOrEqual(-1);
  expect(metrics.gateRight).toBeLessThanOrEqual(viewport.width + 1);
  expect(metrics.headingOutlineStyle).toBe('solid');

  const card = await page.locator('.orientation-gate__card').boundingBox();
  expect(card).not.toBeNull();
  if (card === null) {
    return;
  }
  expect(card.x).toBeGreaterThanOrEqual(0);
  expect(card.x + card.width).toBeLessThanOrEqual(viewport.width + 1);
  expect(card.y).toBeGreaterThanOrEqual(0);
  expect(card.y + card.height).toBeLessThanOrEqual(viewport.height + 1);

  const motion = await page.locator('.orientation-gate__card').evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      animationName: style.animationName,
      transitionDuration: style.transitionDuration,
    };
  });
  expect(motion.animationName).toBe('none');
  expect(motion.transitionDuration).toBe('0s');
}

test.describe('portrait rotate gate', () => {
  test.describe.configure({ timeout: 240_000 });

  for (const viewport of portraitViewports) {
    test(`shows a calm, accessible gate and blocks the reader on every route at ${viewport.width}x${viewport.height}`, async ({
      page,
      baseURL,
    }) => {
      const health = trackPageHealth(page, baseURL);
      await page.setViewportSize(viewport);

      for (const mode of [
        { calm: false, label: 'normal' },
        { calm: true, label: 'calm' },
      ] as const) {
        await page.emulateMedia({ reducedMotion: mode.calm ? 'reduce' : 'no-preference' });

        for (const view of routeViews) {
          await page.goto(view.path);
          await expect(page.locator('html')).toHaveAttribute(
            'data-calm',
            mode.calm ? 'true' : 'false',
          );
          await expectRotateGate(page, viewport);
          await expectNoHorizontalOverflow(page);

          const underlyingFocus = await page.evaluate(() => {
            const content = document.querySelector('.reader-shell__content');
            if (!(content instanceof HTMLElement)) {
              return 'missing-content';
            }
            const focusables = content.querySelectorAll<HTMLElement>(
              'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])',
            );
            let hasEnabledControl = false;
            for (const control of focusables) {
              if (control.hasAttribute('disabled')) {
                continue;
              }
              hasEnabledControl = true;
              control.focus();
              if (document.activeElement === control) {
                return `focusable:${control.tagName}`;
              }
            }
            return hasEnabledControl ? 'blocked' : 'no-controls';
          });
          expect(underlyingFocus).not.toMatch(/^focusable/u);
          expect(underlyingFocus).not.toBe('missing-content');

          const gateOwnsCenter = await page.evaluate(() => {
            const topElement = document.elementFromPoint(
              window.innerWidth / 2,
              window.innerHeight / 2,
            );
            return (
              topElement instanceof Element &&
              topElement.closest('[data-orientation-gate]') !== null
            );
          });
          expect(gateOwnsCenter).toBe(true);

          await page.keyboard.press('Tab');
          const focusInsideContent = await page.evaluate(() => {
            const active = document.activeElement;
            return active instanceof Element && active.closest('.reader-shell__content') !== null;
          });
          expect(focusInsideContent).toBe(false);

          const axe = await new AxeBuilder({ page }).analyze();
          const serious = axe.violations
            .filter(
              (violation) => violation.impact === 'serious' || violation.impact === 'critical',
            )
            .map((violation) => `${view.name}:${mode.label}:${violation.id}`);
          expect(serious).toEqual([]);
        }
      }

      expect(health.consoleErrors).toEqual([]);
      expect(health.pageErrors).toEqual([]);
      expect(health.thirdPartyRequests).toEqual([]);
    });
  }

  test('preserves route, calm, sound, progress, hotspot response and paused narration across rotation', async ({
    page,
    baseURL,
  }) => {
    const health = trackPageHealth(page, baseURL);
    await stretchHotspotResponseTimers(page);
    await stretchHotspotResponseTimers(page, { delayMs: 140, stretchMs: 30_000 });
    await installAudioStub(page);
    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto(`${storyPath}/page-3`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await expectMinimumTargetSizes(page);

    await page.getByRole('button', { name: 'Calm mode off', exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'true');
    await page.getByRole('button', { name: 'Sound On', exact: true }).click();
    const soundOffButton = page.getByRole('button', { name: 'Sound Off', exact: true });
    await expect(soundOffButton).toHaveAttribute('aria-pressed', 'false');

    const storageKeys = {
      calm: CALM_KEY,
      progress: PROGRESS_KEY,
      sound: SOUND_KEY,
    };
    const readStorage = () =>
      page.evaluate((keys) => {
        return {
          calm: localStorage.getItem(keys.calm),
          keys: Object.keys(localStorage).toSorted(),
          progress: localStorage.getItem(keys.progress),
          sessionKeys: Object.keys(sessionStorage),
          sound: localStorage.getItem(keys.sound),
        };
      }, storageKeys);
    const soundOnlyStorage = await readStorage();
    expect(soundOnlyStorage.progress).toContain('page-3');
    expect(soundOnlyStorage.calm).not.toBeNull();
    expect(soundOnlyStorage.sound).not.toBeNull();

    const portrait = { width: 390, height: 844 };
    await page.setViewportSize(portrait);
    await expectRotateGate(page, portrait);
    await expect(page.locator('.narration-action--sound')).toHaveAttribute('aria-pressed', 'false');
    expect(await readStorage()).toEqual(soundOnlyStorage);
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(page.locator('[data-orientation-gate]')).toHaveCount(0);
    await expect(page.locator('#reader-main')).toBeFocused();
    await expect(soundOffButton).toHaveAttribute('aria-pressed', 'false');
    expect(await readStorage()).toEqual(soundOnlyStorage);

    await soundOffButton.click();
    const soundOnButton = page.getByRole('button', { name: 'Sound On', exact: true });
    await expect(soundOnButton).toHaveAttribute('aria-pressed', 'true');

    const hotspot = page.locator('[data-hotspot-button]');
    await hotspot.click();
    await expect(hotspot).toHaveAttribute('data-hotspot-active', 'true');
    const response = page.locator('[data-hotspot-response]');
    await expect(response).toBeVisible();
    const calmVariant = await response.getAttribute('data-hotspot-calm-variant');
    expect(calmVariant).not.toBeNull();
    expect(calmVariant).not.toBe('none');
    const tapStatus = await page.locator('[data-story-tap-status]').textContent();
    expect(tapStatus).not.toBeNull();

    await page.getByRole('button', { name: 'Listen to this page', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Pause narration', exact: true })).toBeVisible();
    const pageSentences = sentencesForPage('page-3');
    const first = pageSentences[0];
    const second = pageSentences[1];
    if (first === undefined || second === undefined) {
      throw new Error('Expected two narration sentences on page 3');
    }
    const secondWord = second.words[3];
    if (secondWord === undefined) {
      throw new Error('Expected a fourth word in the second sentence');
    }

    await triggerAudioEnded(page);
    await expect
      .poll(async () => (await getAudioSnapshot(page)).src)
      .toBe(clipUrlForSentence(second));
    const positionMs = midWordMs(second, 3);
    await advanceAudio(page, positionMs);
    await expect
      .poll(() => page.locator('.story-read-aloud__word--active').textContent())
      .toBe(secondWord.text);

    const beforeRotation = await getAudioSnapshot(page);
    expect(beforeRotation.paused).toBe(false);
    expect(beforeRotation.src).toBe(clipUrlForSentence(second));
    expect(Math.abs(beforeRotation.currentTimeMs - positionMs)).toBeLessThanOrEqual(5);

    const beforeStorage = await readStorage();
    expect(beforeStorage.progress).toContain('page-3');
    expect(beforeStorage.calm).not.toBeNull();
    expect(beforeStorage.sound).toContain('"enabled":true');

    await page.evaluate(() => {
      (window as unknown as { rotationMarker: string }).rotationMarker = 'preserved';
    });
    const urlBefore = page.url();

    await page.setViewportSize(portrait);
    await expectRotateGate(page, portrait);
    await page.keyboard.press('ArrowRight');
    await expect(page).toHaveURL(urlBefore);

    const during = await getAudioSnapshot(page);
    expect(during.paused).toBe(true);
    expect(during.src).toBe(clipUrlForSentence(second));
    expect(during.playCalls).toBe(beforeRotation.playCalls);
    expect(during.pauseCalls).toBeGreaterThan(beforeRotation.pauseCalls);
    expect(Math.abs(during.currentTimeMs - positionMs)).toBeLessThanOrEqual(5);
    expect(await page.locator('.story-read-aloud__word--active').textContent()).toBe(
      secondWord.text,
    );
    expect(await hotspot.getAttribute('data-hotspot-active')).toBe('true');
    expect(await page.locator('[data-story-tap-status]').textContent()).toBe(tapStatus);
    expect(
      await page.evaluate(() => (window as unknown as { rotationMarker: string }).rotationMarker),
    ).toBe('preserved');
    expect(await page.locator('html').getAttribute('data-calm')).toBe('true');
    expect(await readStorage()).toEqual(beforeStorage);

    await page.setViewportSize({ width: 844, height: 390 });
    await expect(page.locator('[data-orientation-gate]')).toHaveCount(0);
    await expect(page.locator('#reader-main')).toBeVisible();
    await expect(page.locator('#reader-main')).toBeFocused();
    const resumeButton = page.getByRole('button', { name: 'Resume narration', exact: true });
    await expect(resumeButton).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'true');
    await expect(soundOnButton).toHaveAttribute('aria-pressed', 'true');
    await expect(hotspot).toHaveAttribute('data-hotspot-active', 'true');
    expect(await page.locator('[data-story-tap-status]').textContent()).toBe(tapStatus);

    const waiting = await getAudioSnapshot(page);
    expect(waiting.paused).toBe(true);
    expect(waiting.playCalls).toBe(beforeRotation.playCalls);
    expect(waiting.src).toBe(clipUrlForSentence(second));
    expect(Math.abs(waiting.currentTimeMs - positionMs)).toBeLessThanOrEqual(5);
    expect(await page.locator('.story-read-aloud__word--active').textContent()).toBe(
      secondWord.text,
    );

    await resumeButton.click();
    await expect
      .poll(async () => (await getAudioSnapshot(page)).playCalls)
      .toBeGreaterThan(beforeRotation.playCalls);
    const resumed = await getAudioSnapshot(page);
    expect(resumed.paused).toBe(false);
    expect(resumed.src).toBe(clipUrlForSentence(second));
    expect(await page.locator('html').getAttribute('data-calm')).toBe('true');
    expect(await hotspot.getAttribute('data-hotspot-active')).toBe('true');
    expect(
      await page.evaluate(() => (window as unknown as { rotationMarker: string }).rotationMarker),
    ).toBe('preserved');
    expect(await readStorage()).toEqual(beforeStorage);
    await expectNoHorizontalOverflow(page);

    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
    expect(health.thirdPartyRequests).toEqual([]);
  });

  test('keeps the landscape reader clean across compact and wide viewports with narration and hotspots', async ({
    page,
    baseURL,
  }) => {
    const health = trackPageHealth(page, baseURL);
    await installAudioStub(page);
    const landscapeViewports: readonly Viewport[] = [
      { width: 667, height: 375 },
      { width: 844, height: 390 },
      { width: 1024, height: 768 },
      { width: 1280, height: 800 },
    ];

    for (const viewport of landscapeViewports) {
      await page.setViewportSize(viewport);
      for (const calm of [false, true]) {
        await page.emulateMedia({ reducedMotion: calm ? 'reduce' : 'no-preference' });

        for (const view of routeViews) {
          await page.goto(view.path);
          await expect(page.locator('html')).toHaveAttribute('data-calm', calm ? 'true' : 'false');
          await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
          await expect(page.locator('[data-orientation-gate]')).toHaveCount(0);
          await expectNoHorizontalOverflow(page);
          await expectMinimumTargetSizes(page);
        }

        await page.goto(`${storyPath}/page-3`);
        const hotspot = page.locator('[data-hotspot-button]');
        await hotspot.click();
        await expect(hotspot).toHaveAttribute('data-hotspot-active', 'true');
        await expect(page.locator('[data-hotspot-response]')).toBeVisible();

        await page.getByRole('button', { name: 'Listen to this page', exact: true }).click();
        await expect(
          page.getByRole('button', { name: 'Pause narration', exact: true }),
        ).toBeVisible();
        await page.getByRole('button', { name: 'Pause narration', exact: true }).click();
        await expect(
          page.getByRole('button', { name: 'Resume narration', exact: true }),
        ).toBeVisible();
      }
    }

    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
    expect(health.thirdPartyRequests).toEqual([]);
  });

  test('stops narration and bed playback when history navigates in portrait', async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(120_000);
    const health = trackPageHealth(page, baseURL);
    await installAudioStub(page);
    await installAudioContextStub(page);
    await installBedRouteStub(page);
    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto(`${storyPath}/page-3`);
    await expect(page.locator('[data-painted-stage="tortoise-and-hare-page-3"]')).toHaveAttribute(
      'data-painted-state',
      'loaded',
    );
    await page.getByRole('link', { name: 'Next', exact: true }).click();
    await expect(page).toHaveURL((url) => url.pathname === `${storyPath}/page-4`);
    await expect(page.locator('[data-painted-stage="tortoise-and-hare-page-4"]')).toHaveAttribute(
      'data-painted-state',
      'loaded',
    );

    await page.getByRole('button', { name: 'Listen to this page', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Pause narration', exact: true })).toBeVisible();
    await expect
      .poll(async () => (await getAudioSnapshot(page)).playCalls)
      .toBeGreaterThanOrEqual(1);
    await expect
      .poll(async () =>
        (await getAudioContextSnapshot(page)).bufferSources.reduce(
          (total, source) => total + source.startCalls,
          0,
        ),
      )
      .toBeGreaterThanOrEqual(1);

    const beforePortrait = await getAudioSnapshot(page);
    const portrait = { width: 390, height: 844 };
    await page.setViewportSize(portrait);
    await expectRotateGate(page, portrait);
    const duringGate = await getAudioSnapshot(page);
    expect(duringGate.paused).toBe(true);
    const startsDuringGate = (await getAudioContextSnapshot(page)).bufferSources.reduce(
      (total, source) => total + source.startCalls,
      0,
    );

    await page.goBack();
    await expect(page).toHaveURL((url) => url.pathname === `${storyPath}/page-3`);
    await expectRotateGate(page, portrait);
    const afterBack = await getAudioSnapshot(page);
    expect(afterBack.playCalls).toBe(beforePortrait.playCalls);
    expect(afterBack.paused).toBe(true);
    const startsAfterBack = (await getAudioContextSnapshot(page)).bufferSources.reduce(
      (total, source) => total + source.startCalls,
      0,
    );
    expect(startsAfterBack).toBe(startsDuringGate);

    await page.goForward();
    await expect(page).toHaveURL((url) => url.pathname === `${storyPath}/page-4`);
    await expectRotateGate(page, portrait);
    const afterForward = await getAudioSnapshot(page);
    expect(afterForward.playCalls).toBe(beforePortrait.playCalls);
    expect(afterForward.paused).toBe(true);
    const startsAfterForward = (await getAudioContextSnapshot(page)).bufferSources.reduce(
      (total, source) => total + source.startCalls,
      0,
    );
    expect(startsAfterForward).toBe(startsDuringGate);

    await page.setViewportSize({ width: 844, height: 390 });
    await expect(page.locator('[data-orientation-gate]')).toHaveCount(0);
    await expect(page.locator('#reader-main')).toBeVisible();
    await expect(page.locator('#reader-main')).toBeFocused();
    await expect(page).toHaveURL((url) => url.pathname === `${storyPath}/page-4`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('[data-painted-stage="tortoise-and-hare-page-4"]')).toHaveAttribute(
      'data-painted-state',
      'loaded',
    );
    const afterLandscape = await getAudioSnapshot(page);
    expect(afterLandscape.playCalls).toBe(beforePortrait.playCalls);
    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
    expect(health.thirdPartyRequests).toEqual([]);
  });

  test('switches the gate exactly at the portrait boundary and restores reader focus', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto(storyPath);
    await expect(page.locator('#reader-main')).toBeVisible();
    await expect(page.locator('[data-orientation-gate]')).toHaveCount(0);

    await page.setViewportSize({ width: 800, height: 800 });
    await expect(page.locator('[data-orientation-gate]')).toHaveCount(0);
    await expect(page.locator('#reader-main')).toBeVisible();

    const portrait = { width: 800, height: 801 };
    await page.setViewportSize(portrait);
    await expectRotateGate(page, portrait);

    await page.setViewportSize({ width: 801, height: 801 });
    await expect(page.locator('[data-orientation-gate]')).toHaveCount(0);
    await expect(page.locator('#reader-main')).toBeVisible();
    await expect(page.locator('#reader-main')).toBeFocused();
  });
});
