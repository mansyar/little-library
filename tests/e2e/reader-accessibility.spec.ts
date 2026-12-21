import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import {
  advanceAudio,
  getAudioSnapshot,
  installAudioStub,
  midWordMs,
  queueAudioPlayFailure,
  sentencesForPage,
  SOUND_KEY,
} from './audio-fixtures';
import {
  HOTSPOT_SAFE_INSET,
  HOTSPOT_STAGE_HEIGHT,
  HOTSPOT_STAGE_WIDTH,
  getHotspotPreset,
} from '../../src/lib/reader/hotspots';

const HOTSPOT_TARGET_SIZE = 72;
const HOTSPOT_VIEWPORT_MARGIN = 8;
const HOTSPOT_SAFE_AREA_CLEARANCE = 70;
const HOTSPOT_CUE_VIEWPORT_RADIUS = 79;
import {
  expectMinimumTargetSizes,
  expectNoHorizontalOverflow,
  storyBook,
  storyPath,
  stretchHotspotResponseTimers,
  trackPageHealth,
} from './reader-fixtures';
import { UI_STRINGS } from '../../src/lib/ui-strings';

interface HotspotBookFixture {
  readonly pages: readonly {
    readonly id: string;
    readonly tapMoment?: { readonly caption: string; readonly accessibleLabel: string };
  }[];
}

const hotspotBook = JSON.parse(
  readFileSync(join(process.cwd(), 'stories', 'tortoise-and-hare', 'book.json'), 'utf8'),
) as HotspotBookFixture;

const paintedArtManifest = JSON.parse(
  readFileSync(join(process.cwd(), 'stories', 'tortoise-and-hare', 'art.json'), 'utf8'),
) as {
  readonly scenes: readonly {
    readonly sceneKey: string;
    readonly hotspot?: { readonly x: number; readonly y: number };
  }[];
};

function tapMomentFor(pageNumber: number) {
  const page = hotspotBook.pages.find((entry) => entry.id === `page-${pageNumber}`);
  if (page?.tapMoment === undefined) {
    throw new Error(`Missing tap moment for page-${pageNumber}`);
  }
  return page.tapMoment;
}

function hotspotPositionFor(
  pageNumber: number,
  preset: { readonly position: { readonly x: number; readonly y: number } },
): { readonly x: number; readonly y: number } {
  const scene = paintedArtManifest.scenes.find(
    (entry) => entry.sceneKey === `tortoise-and-hare-page-${pageNumber}`,
  );
  if (scene?.hotspot === undefined) {
    return preset.position;
  }
  return { x: scene.hotspot.x, y: scene.hotspot.y };
}

const WCAG_2_2_AA_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'];

const readerViews = [
  { name: 'library', path: '/' },
  { name: 'cover', path: storyPath },
  ...[1, 2, 3, 4, 5, 6, 7, 8].map((pageNumber) => ({
    name: `story page ${pageNumber}`,
    path: `${storyPath}/page-${pageNumber}`,
  })),
  { name: 'end page', path: `${storyPath}/end` },
  { name: 'not-found', path: '/stories/unknown-story' },
] as const;

test.describe('reader accessibility and responsive layout', () => {
  test.describe.configure({ timeout: 300_000 });

  for (const view of readerViews) {
    test(`has zero WCAG 2.2 A/AA axe violations on the ${view.name} in normal and calm modes`, async ({
      page,
    }) => {
      const modes = [
        { calm: false, name: 'normal', reducedMotion: 'no-preference' as const },
        { calm: true, name: 'calm', reducedMotion: 'reduce' as const },
      ];
      const violations: Array<{
        page: string;
        id: string;
        impact: string | null;
        nodes: string[];
      }> = [];

      for (const mode of modes) {
        await page.emulateMedia({ reducedMotion: mode.reducedMotion });
        await page.goto(view.path);
        await expect(page.locator('html')).toHaveAttribute(
          'data-calm',
          mode.calm ? 'true' : 'false',
        );
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        const results = await new AxeBuilder({ page }).withTags(WCAG_2_2_AA_TAGS).analyze();
        for (const violation of results.violations) {
          violations.push({
            id: violation.id,
            impact: violation.impact,
            nodes: violation.nodes.map((node) => node.target.join(' ')),
            page: `${view.name} (${mode.name})`,
          });
        }
      }

      expect(violations).toEqual([]);
    });
  }

  for (const viewport of [
    { height: 800, width: 1280 },
    { height: 768, width: 1024 },
    { height: 390, width: 844 },
    { height: 375, width: 667 },
  ]) {
    for (const mode of [
      { calm: false, name: 'normal', reducedMotion: 'no-preference' as const },
      { calm: true, name: 'calm', reducedMotion: 'reduce' as const },
    ]) {
      test(`never overflows horizontally and keeps 64px targets at ${viewport.width}x${viewport.height} in ${mode.name} mode`, async ({
        page,
      }) => {
        await page.emulateMedia({ reducedMotion: mode.reducedMotion });
        await page.setViewportSize(viewport);
        for (const view of readerViews) {
          await page.goto(view.path);
          await expect(page.locator('html')).toHaveAttribute(
            'data-calm',
            mode.calm ? 'true' : 'false',
          );
          await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
          await expectNoHorizontalOverflow(page);
          await expectMinimumTargetSizes(page);
        }
      });
    }
  }

  for (const viewport of [
    { height: 800, width: 1280 },
    { height: 768, width: 1024 },
    { height: 390, width: 844 },
    { height: 375, width: 667 },
  ]) {
    for (const mode of [
      { calm: false, name: 'normal', reducedMotion: 'no-preference' as const },
      { calm: true, name: 'calm', reducedMotion: 'reduce' as const },
    ]) {
      test(`keeps hotspot cue, caption, response and Sound-off states axe-clean at ${viewport.width}x${viewport.height} in ${mode.name} mode`, async ({
        page,
      }) => {
        test.setTimeout(300_000);
        await stretchHotspotResponseTimers(page);
        await page.addInitScript((key) => {
          window.localStorage.removeItem(key);
        }, SOUND_KEY);
        const violations: Array<{
          state: string;
          id: string;
          impact: string | null;
          nodes: string[];
        }> = [];
        const analyzeState = async (state: string): Promise<void> => {
          const results = await new AxeBuilder({ page }).withTags(WCAG_2_2_AA_TAGS).analyze();
          for (const violation of results.violations) {
            violations.push({
              id: violation.id,
              impact: violation.impact,
              nodes: violation.nodes.map((node) => node.target.join(' ')),
              state,
            });
          }
        };

        await page.emulateMedia({ reducedMotion: mode.reducedMotion });
        await page.setViewportSize(viewport);
        const context = `${viewport.width}x${viewport.height} ${mode.name}`;
        await page.goto(`${storyPath}/page-3`);
        await expect(page.locator('html'), context).toHaveAttribute(
          'data-calm',
          mode.calm ? 'true' : 'false',
        );
        const hotspot = page.locator('[data-hotspot-button]');
        await expect(hotspot, context).toHaveCount(1);
        await expect(hotspot, context).toBeVisible();
        await expect(page.locator('.story-tap-caption'), context).toBeVisible();
        await expect(page.locator('.story-tap-caption'), context).toHaveText(
          'The daisies wave hello!',
        );
        const box = await hotspot.boundingBox();
        expect(box, context).not.toBeNull();
        expect(box?.width ?? 0, context).toBeGreaterThanOrEqual(64);
        expect(box?.height ?? 0, context).toBeGreaterThanOrEqual(64);
        expect(box?.x ?? -1, context).toBeGreaterThanOrEqual(-1);
        expect(box?.y ?? -1, context).toBeGreaterThanOrEqual(-1);
        expect((box?.x ?? 0) + (box?.width ?? 0), context).toBeLessThanOrEqual(viewport.width + 1);
        expect((box?.y ?? 0) + (box?.height ?? 0), context).toBeLessThanOrEqual(
          viewport.height + 1,
        );
        await expectNoHorizontalOverflow(page);
        await expectMinimumTargetSizes(page);
        await analyzeState(`hotspot idle (${context})`);

        await hotspot.click();
        if (!mode.calm) {
          await expect(hotspot, context).toHaveAttribute('data-hotspot-active', 'true');
          await expect(page.locator('[data-hotspot-response]'), context).toHaveCount(1);
        }
        await expect(page.locator('[data-story-tap-status]'), context).toHaveText(
          'The daisies wave hello!',
        );
        await analyzeState(`hotspot responding (${context})`);

        const soundOn = page.getByRole('button', { name: 'Sound On', exact: true });
        await soundOn.click();
        const soundOff = page.getByRole('button', { name: 'Sound Off', exact: true });
        await expect(soundOff, context).toHaveAttribute('aria-pressed', 'false');
        await analyzeState(`hotspot sound-off (${context})`);

        expect(violations).toEqual([]);
      });
    }
  }

  test('keeps visible focus styles and moves focus to the main landmark after navigation', async ({
    page,
    baseURL,
  }) => {
    const health = trackPageHealth(page, baseURL);
    await page.goto(`${storyPath}/page-3`);

    await page.keyboard.press('Tab');
    const firstFocus = await page.evaluate(() => {
      const element = document.activeElement;
      if (!(element instanceof HTMLElement)) {
        return null;
      }
      const style = getComputedStyle(element);
      return {
        outlineColor: style.outlineColor,
        outlineStyle: style.outlineStyle,
        outlineWidth: Number.parseFloat(style.outlineWidth),
      };
    });
    expect(firstFocus?.outlineStyle).toBe('solid');
    expect(firstFocus?.outlineWidth ?? 0).toBeGreaterThanOrEqual(3);
    expect(firstFocus?.outlineColor).not.toBe('rgba(0, 0, 0, 0)');

    let reachedNext = false;
    for (let step = 0; step < 8; step += 1) {
      await page.keyboard.press('Tab');
      const label = await page.evaluate(() =>
        (document.activeElement?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      );
      if (label === 'Next') {
        reachedNext = true;
        break;
      }
    }
    expect(reachedNext).toBe(true);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL((url) => url.pathname === `${storyPath}/page-4`);
    await expect(page.getByText('Page 4 of 8', { exact: true })).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.activeElement?.id)).toBe('reader-main');

    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  for (const view of readerViews) {
    test(`titles the ${view.name} and makes every interactive control keyboard reachable with visible focus`, async ({
      page,
    }) => {
      const titles = new Map<string, string>([
        ['/', 'Little Library'],
        [storyPath, `${storyBook.title} · Little Library`],
        ...[1, 2, 3, 4, 5, 6, 7, 8].map(
          (pageNumber) =>
            [
              `${storyPath}/page-${pageNumber}`,
              `${storyBook.title} · Page ${pageNumber} of 8 · Little Library`,
            ] as const,
        ),
        [`${storyPath}/end`, `${storyBook.title} · The End · Little Library`],
        ['/stories/unknown-story', 'Page not found · Little Library'],
      ]);

      const expectedTitle = titles.get(view.path);
      if (expectedTitle === undefined) {
        throw new Error(`Missing expected title for ${view.name}`);
      }
      await page.goto(view.path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(page).toHaveTitle(expectedTitle);

      const controls = await page
        .locator('a, button')
        .evaluateAll((elements) =>
          elements
            .filter((element) => element.getClientRects().length > 0)
            .map((element) => (element.textContent ?? '').replace(/\s+/g, ' ').trim()),
        );
      expect(controls.length, view.name).toBeGreaterThan(0);

      const focusedLabels: string[] = [];
      for (let index = 0; index < controls.length; index += 1) {
        await page.keyboard.press('Tab');
        const focus = await page.evaluate(() => {
          const element = document.activeElement;
          if (!(element instanceof HTMLElement)) {
            return null;
          }
          const style = getComputedStyle(element);
          return {
            label: (element.textContent ?? '').replace(/\s+/g, ' ').trim(),
            outlineColor: style.outlineColor,
            outlineStyle: style.outlineStyle,
            outlineWidth: Number.parseFloat(style.outlineWidth),
          };
        });
        expect(focus, view.name).not.toBeNull();
        if (focus === null) {
          throw new Error(`No focused control for ${view.name}`);
        }
        expect(focus.outlineStyle, view.name).toBe('solid');
        expect(focus.outlineWidth, view.name).toBeGreaterThanOrEqual(3);
        expect(focus.outlineColor, view.name).not.toBe('rgba(0, 0, 0, 0)');
        focusedLabels.push(focus.label);
      }
      expect(focusedLabels, view.name).toEqual(controls);
    });
  }

  for (const view of readerViews) {
    test(`exposes calm toggle state, accessible name, 64px target, visible focus and keyboard operation on the ${view.name} in normal and calm modes`, async ({
      page,
    }) => {
      test.setTimeout(300_000);
      const modes = [
        {
          forced: false,
          label: 'Calm mode off',
          name: 'normal',
          pressed: 'false',
          reducedMotion: 'no-preference' as const,
          stateCalm: 'false',
        },
        {
          forced: true,
          label: 'Calm mode on — Reduced motion from device settings',
          name: 'calm',
          pressed: 'true',
          reducedMotion: 'reduce' as const,
          stateCalm: 'true',
        },
      ];

      for (const mode of modes) {
        await page.emulateMedia({ reducedMotion: mode.reducedMotion });
        const context = `${view.name} (${mode.name})`;
        await page.goto(view.path);
        await expect(page.locator('html')).toHaveAttribute('data-calm', mode.stateCalm);
        const toggle = page.locator('[data-calm-toggle]');
        await expect(toggle, context).toHaveCount(1);
        await expect(toggle, context).toHaveAttribute('aria-label', mode.label);
        await expect(toggle, context).toHaveAttribute('aria-pressed', mode.pressed);
        await expect(toggle, context).toHaveAttribute(
          'data-forced-by-system',
          mode.forced ? 'true' : 'false',
        );
        await expect(toggle, context).toContainText(mode.forced ? 'Calm mode on' : 'Calm mode off');
        if (mode.forced) {
          await expect(toggle, context).toContainText('Reduced motion from device settings');
        } else {
          await expect(toggle, context).not.toContainText('Reduced motion from device settings');
        }

        const box = await toggle.boundingBox();
        expect(box, context).not.toBeNull();
        expect(box?.width ?? 0, context).toBeGreaterThanOrEqual(64);
        expect(box?.height ?? 0, context).toBeGreaterThanOrEqual(64);

        let focusInfo: {
          isToggle: boolean;
          outlineColor: string;
          outlineStyle: string;
          outlineWidth: number;
        } | null = null;
        for (let attempt = 0; attempt < 12; attempt += 1) {
          await page.keyboard.press('Tab');
          focusInfo = await page.evaluate(() => {
            const element = document.activeElement;
            if (!(element instanceof HTMLElement)) {
              return null;
            }
            const style = getComputedStyle(element);
            return {
              isToggle: element.hasAttribute('data-calm-toggle'),
              outlineColor: style.outlineColor,
              outlineStyle: style.outlineStyle,
              outlineWidth: Number.parseFloat(style.outlineWidth),
            };
          });
          if (focusInfo?.isToggle === true) {
            break;
          }
        }
        expect(focusInfo?.isToggle, context).toBe(true);
        expect(focusInfo?.outlineStyle, context).toBe('solid');
        expect(focusInfo?.outlineWidth ?? 0, context).toBeGreaterThanOrEqual(3);
        expect(focusInfo?.outlineColor, context).not.toBe('rgba(0, 0, 0, 0)');

        await page.keyboard.press('Enter');
        await expect(page.locator('html'), context).toHaveAttribute('data-calm', 'true');
        await expect(toggle, context).toHaveAttribute('aria-pressed', 'true');
        await page.keyboard.press('Space');
        await expect(page.locator('html'), context).toHaveAttribute('data-calm', mode.stateCalm);
        await expect(toggle, context).toHaveAttribute('aria-pressed', mode.pressed);
        expect(
          JSON.parse(
            (await page.evaluate(() => localStorage.getItem('little-library.motion.calm.v1'))) ??
              'null',
          ) as unknown,
          context,
        ).toEqual({ calm: false, version: 1 });
      }
    });
  }

  test('exposes narration names and states and keeps axe clean through playback, highlight, muted and error states', async ({
    page,
  }) => {
    await installAudioStub(page);
    const narrationPages = [
      { name: 'cover', path: storyPath },
      { name: 'story page', path: `${storyPath}/page-3` },
      { name: 'end page', path: `${storyPath}/end` },
    ];

    for (const view of narrationPages) {
      await page.goto(view.path);
      await expect(page.getByRole('group', { name: 'Read-aloud controls' })).toBeVisible();
      await expect(
        page.getByRole('button', { name: 'Listen to this page', exact: true }),
      ).toBeEnabled();
      await expect(
        page.getByRole('button', { name: 'Replay this page from the start', exact: true }),
      ).toBeEnabled();
      const sound = page.getByRole('button', { name: 'Sound On', exact: true });
      await expect(sound).toHaveAttribute('aria-pressed', 'true');
      await expect(sound).toContainText('On');
    }
    expect((await getAudioSnapshot(page)).playCalls).toBe(0);

    const violations: Array<{
      state: string;
      id: string;
      impact: string | null;
      nodes: string[];
    }> = [];
    const analyzeState = async (state: string): Promise<void> => {
      const results = await new AxeBuilder({ page }).withTags(WCAG_2_2_AA_TAGS).analyze();
      for (const violation of results.violations) {
        violations.push({
          id: violation.id,
          impact: violation.impact,
          nodes: violation.nodes.map((node) => node.target.join(' ')),
          state,
        });
      }
    };

    await page.goto(`${storyPath}/page-3`);
    await expect(page.getByText('Page 3 of 8', { exact: true })).toBeVisible();
    const page3First = sentencesForPage('page-3')[0];
    if (page3First === undefined) {
      throw new Error('Fixture narration is missing page-3 first sentence');
    }
    await analyzeState('idle');

    await page.getByRole('button', { name: 'Listen to this page', exact: true }).click();
    const pause = page.getByRole('button', { name: 'Pause narration', exact: true });
    await expect(pause).toBeVisible();
    await advanceAudio(page, midWordMs(page3First, 2));
    await expect(page.locator('.story-read-aloud__word--active')).toHaveText(
      page3First.words[2]?.text ?? '',
    );
    await analyzeState('playing-highlighted');

    await pause.click();
    const resume = page.getByRole('button', { name: 'Resume narration', exact: true });
    await expect(resume).toBeVisible();
    await analyzeState('paused');

    await resume.click();
    await expect(page.getByRole('button', { name: 'Pause narration', exact: true })).toBeVisible();

    const soundOn = page.getByRole('button', { name: 'Sound On', exact: true });
    await soundOn.click();
    const soundOff = page.getByRole('button', { name: 'Sound Off', exact: true });
    await expect(soundOff).toHaveAttribute('aria-pressed', 'false');
    await expect(soundOff).toContainText('Off');
    await expect(
      page.getByRole('button', { name: 'Listen to this page', exact: true }),
    ).toBeDisabled();
    await expect(
      page.getByRole('button', { name: 'Replay this page from the start', exact: true }),
    ).toBeDisabled();
    await analyzeState('muted');

    await soundOff.click();
    const soundRestored = page.getByRole('button', { name: 'Sound On', exact: true });
    await expect(soundRestored).toHaveAttribute('aria-pressed', 'true');
    await expect(
      page.getByRole('button', { name: 'Listen to this page', exact: true }),
    ).toBeEnabled();
    const playbackTransitionProperties = await page
      .locator('.narration-action--playback')
      .evaluate((element) =>
        getComputedStyle(element)
          .transitionProperty.split(',')
          .map((property) => property.trim()),
      );
    expect(playbackTransitionProperties).not.toContain('background-color');
    expect(playbackTransitionProperties).not.toContain('color');
    await queueAudioPlayFailure(page, { kind: 'reject', name: 'NotAllowedError' });
    await page.getByRole('button', { name: 'Listen to this page', exact: true }).click();
    await expect(page.getByRole('status')).toHaveText(
      'Narration could not play right now. Tap Listen to try again.',
    );
    await analyzeState('error');

    expect(violations).toEqual([]);
  });

  test('disables control transitions and painted art motion under reduced motion', async ({
    page,
  }) => {
    await page.goto('/');
    const stage = page.locator('[data-painted-stage="tortoise-and-hare-library"]');
    await expect(stage).toBeVisible();
    await expect(page.locator('.production-scene-art')).toHaveCount(0);
    await expect
      .poll(() =>
        stage.evaluate((element) => {
          const drift = element.querySelector('[data-painted-drift]');
          return drift === null ? 0 : drift.getAnimations().length;
        }),
      )
      .toBeGreaterThan(0);
    const running = await page.evaluate(() => {
      const card = document.querySelector('.library-card');
      return {
        cardTransition: card ? getComputedStyle(card).transitionDuration : '',
      };
    });
    expect(running.cardTransition).not.toBe('0s');

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect
      .poll(() => page.evaluate(() => document.querySelector('html')?.dataset.calm))
      .toBe('true');
    await expect
      .poll(() =>
        page.evaluate(() => {
          const card = document.querySelector('.library-card');
          return card ? getComputedStyle(card).transitionDuration : '';
        }),
      )
      .toBe('0s');
    await expect(stage).toHaveAttribute('data-painted-calm', 'true');
    const calmPainted = await stage.evaluate((element) => {
      const drift = element.querySelector('[data-painted-drift]');
      const parallax = element.querySelector('[data-painted-parallax]');
      const overlayItem = element.querySelector('[data-painted-overlay] > *');
      return {
        driftAnimations: drift === null ? 0 : drift.getAnimations().length,
        driftTransform: drift instanceof HTMLElement ? drift.style.transform : '',
        overlayAnimation:
          overlayItem === null ? 'none' : getComputedStyle(overlayItem).animationName,
        parallaxTransform: parallax instanceof HTMLElement ? parallax.style.transform : '',
      };
    });
    expect(calmPainted).toEqual({
      driftAnimations: 0,
      driftTransform: '',
      overlayAnimation: 'none',
      parallaxTransform: '',
    });

    const reduced = await page.evaluate(() => {
      const card = document.querySelector('.library-card');
      const action = document.querySelector('.reader-action');
      return {
        actionTransition: action ? getComputedStyle(action).transitionDuration : '',
        cardTransition: card ? getComputedStyle(card).transitionDuration : '',
        matches: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      };
    });
    expect(reduced.matches).toBe(true);
    expect(reduced.cardTransition).toBe('0s');
    expect(reduced.actionTransition).toBe('0s');
  });

  test('decorative reader SVGs never embed text elements', async ({ page }) => {
    for (const view of readerViews) {
      await page.goto(view.path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      expect(await page.locator('svg text').count(), view.name).toBe(0);
    }
  });

  for (const mode of [
    { calm: false, name: 'normal', reducedMotion: 'no-preference' as const },
    { calm: true, name: 'calm', reducedMotion: 'reduce' as const },
  ]) {
    test(`keeps library, cover, end and Sound-off/responding story states axe-clean in ${mode.name} mode`, async ({
      page,
    }) => {
      test.setTimeout(300_000);
      await stretchHotspotResponseTimers(page);
      await stretchHotspotResponseTimers(page, { delayMs: 140, stretchMs: 30_000 });
      await page.addInitScript((key) => {
        window.localStorage.removeItem(key);
      }, SOUND_KEY);
      const staticViews = [
        { name: 'library', path: '/', hasSound: false },
        { name: 'cover', path: storyPath, hasSound: true },
        { name: 'end page', path: `${storyPath}/end`, hasSound: true },
      ];
      const violations: Array<{
        state: string;
        id: string;
        impact: string | null;
        nodes: string[];
      }> = [];
      const analyzeState = async (state: string): Promise<void> => {
        const results = await new AxeBuilder({ page }).withTags(WCAG_2_2_AA_TAGS).analyze();
        for (const violation of results.violations) {
          violations.push({
            id: violation.id,
            impact: violation.impact,
            nodes: violation.nodes.map((node) => node.target.join(' ')),
            state,
          });
        }
      };

      await page.emulateMedia({ reducedMotion: mode.reducedMotion });
      for (const view of staticViews) {
        const context = `${view.name} (${mode.name})`;
        await page.goto(view.path);
        await expect(page.locator('html'), context).toHaveAttribute(
          'data-calm',
          mode.calm ? 'true' : 'false',
        );
        await expect(page.getByRole('heading', { level: 1 }), context).toBeVisible();
        await analyzeState(`${context} idle`);
        if (view.hasSound) {
          await page.getByRole('button', { name: 'Sound On', exact: true }).click();
          await expect(
            page.getByRole('button', { name: 'Sound Off', exact: true }),
            context,
          ).toHaveAttribute('aria-pressed', 'false');
          await analyzeState(`${context} sound-off`);
        }
      }

      const context = `story page (${mode.name})`;
      await page.goto(`${storyPath}/page-3`);
      await expect(page.locator('html'), context).toHaveAttribute(
        'data-calm',
        mode.calm ? 'true' : 'false',
      );
      const hotspotGroup = page.locator('.tap-hotspot-layer');
      await expect(hotspotGroup, context).toHaveAccessibleName('Story hotspot');
      const hotspot = page.locator('[data-hotspot-button]');
      await expect(hotspot, context).toHaveCount(1);
      await expect(hotspot, context).toHaveAccessibleName('Daisies beside the path');
      await expect(hotspot, context).toHaveAccessibleDescription('The daisies wave hello!');
      await expect(hotspot, context).toHaveAttribute(
        'aria-describedby',
        'story-tap-caption-page-3',
      );
      const caption = page.locator('#story-tap-caption-page-3');
      await expect(caption, context).toHaveText('The daisies wave hello!');
      await expect(caption, context).toBeVisible();
      const status = page.locator('[data-story-tap-status]');
      await expect(status, context).toHaveAttribute('aria-live', 'polite');
      await expect(status, context).toHaveAttribute('aria-atomic', 'true');
      await expect(status, context).toHaveAttribute('data-status-label', 'Story hotspot update');
      await expect(status, context).not.toHaveAttribute('role', 'status');
      await expect(page.getByRole('status'), context).toHaveCount(0);
      await analyzeState(`${context} idle`);

      await page.getByRole('button', { name: 'Sound On', exact: true }).click();
      await expect(
        page.getByRole('button', { name: 'Sound Off', exact: true }),
        context,
      ).toHaveAttribute('aria-pressed', 'false');
      await analyzeState(`${context} sound-off`);

      await hotspot.click();
      await expect(status, context).toHaveText('The daisies wave hello!');
      if (!mode.calm) {
        await expect(hotspot, context).toHaveAttribute('data-hotspot-active', 'true');
        await expect(page.locator('[data-hotspot-response]'), context).toHaveCount(1);
      } else {
        await expect(page.locator('[data-hotspot-response]'), context).toHaveClass(
          /hotspot-response--calm-static/,
        );
      }
      await analyzeState(`${context} sound-off responding`);

      expect(violations).toEqual([]);
    });
  }

  for (const viewport of [
    { height: 800, width: 1280 },
    { height: 768, width: 1024 },
    { height: 390, width: 844 },
    { height: 375, width: 667 },
  ]) {
    test(`aligns cue and response over the story stage safe zone, wraps captions and keeps focus order at ${viewport.width}x${viewport.height}`, async ({
      page,
    }) => {
      test.setTimeout(300_000);
      await stretchHotspotResponseTimers(page);
      const pageNumbers = [1, 2, 3, 4, 5, 6, 7, 8] as const;
      const expectedFocusLabels = [
        'Calm mode off',
        'Listen to this page',
        'Replay this page from the start',
        'Sound On',
        'Back',
        'Next',
        tapMomentFor(3).accessibleLabel,
      ];

      await page.setViewportSize(viewport);
      for (const pageNumber of pageNumbers) {
        const context = `${viewport.width}x${viewport.height} page-${pageNumber}`;
        const preset = getHotspotPreset(`page-${pageNumber}`);
        if (preset === undefined) {
          throw new Error(`Missing hotspot preset for page-${pageNumber}`);
        }
        const stagePosition = hotspotPositionFor(pageNumber, preset);
        await page.goto(`${storyPath}/page-${pageNumber}`);
        await expect(page.getByRole('heading', { level: 1 }), context).toBeVisible();
        await page.addStyleTag({
          content:
            '.hotspot-cue__glow, .hotspot-cue__shimmer { animation: none !important; transform: none !important; }',
        });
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
        await expectNoHorizontalOverflow(page);
        await expectMinimumTargetSizes(page);

        const button = page.locator('[data-hotspot-button]');
        const tapMoment = tapMomentFor(pageNumber);
        await expect(button, context).toHaveAccessibleName(tapMoment.accessibleLabel);
        await expect(button, context).toHaveAccessibleDescription(tapMoment.caption);
        const caption = page.locator('.story-tap-caption');
        const captionMetrics = await caption.evaluate((element) => {
          const style = getComputedStyle(element);
          const rect = element.getBoundingClientRect();
          return {
            clientWidth: element.clientWidth,
            left: rect.left,
            right: rect.right,
            scrollWidth: element.scrollWidth,
            text: (element.textContent ?? '').trim(),
            whiteSpace: style.whiteSpace,
          };
        });
        expect(captionMetrics.text, context).toBe(tapMoment.caption);
        expect(captionMetrics.whiteSpace, context).not.toBe('nowrap');
        expect(captionMetrics.left, context).toBeGreaterThanOrEqual(-1);
        expect(captionMetrics.right, context).toBeLessThanOrEqual(viewport.width + 1);
        expect(captionMetrics.scrollWidth, context).toBeLessThanOrEqual(
          captionMetrics.clientWidth + 1,
        );

        const box = await button.boundingBox();
        expect(box, context).not.toBeNull();
        if (box === null) {
          throw new Error(`Hotspot target has no bounding box at ${context}`);
        }
        expect(box.width, context).toBeGreaterThanOrEqual(64);
        expect(box.height, context).toBeGreaterThanOrEqual(64);
        expect(box.x, context).toBeGreaterThanOrEqual(-1);
        expect(box.y, context).toBeGreaterThanOrEqual(-1);
        expect(box.x + box.width, context).toBeLessThanOrEqual(viewport.width + 1);
        expect(box.y + box.height, context).toBeLessThanOrEqual(viewport.height + 1);

        const alignment = await page.evaluate(() => {
          const layer = document.querySelector('.tap-hotspot-layer');
          const cue = document.querySelector('[data-hotspot-cue]');
          const buttonElement = document.querySelector('[data-hotspot-button]');
          const panel = document.querySelector('.reader-panel');
          const topbar = document.querySelector('.reader-topbar');
          const captionElement = document.querySelector('.story-tap-caption');
          if (
            !(layer instanceof HTMLElement) ||
            !(cue instanceof SVGElement) ||
            !(buttonElement instanceof HTMLElement) ||
            !(panel instanceof HTMLElement) ||
            !(topbar instanceof HTMLElement) ||
            !(captionElement instanceof HTMLElement)
          ) {
            throw new Error('Hotspot alignment elements are missing');
          }
          const rectOf = (element: Element) => {
            const rect = element.getBoundingClientRect();
            return {
              bottom: rect.bottom,
              height: rect.height,
              left: rect.left,
              right: rect.right,
              top: rect.top,
              width: rect.width,
            };
          };
          const layerRect = layer.getBoundingClientRect();
          const cueRect = cue.getBoundingClientRect();
          const buttonRect = buttonElement.getBoundingClientRect();
          const panelRect = panel.getBoundingClientRect();
          const topbarRect = topbar.getBoundingClientRect();
          return {
            bundle: rectOf(cue),
            bundleCenterX: cueRect.left + cueRect.width / 2,
            bundleCenterY: cueRect.top + cueRect.height / 2,
            button: rectOf(buttonElement),
            buttonCenterX: buttonRect.left + buttonRect.width / 2,
            buttonCenterY: buttonRect.top + buttonRect.height / 2,
            caption: rectOf(captionElement),
            cueTransform: cue.getAttribute('transform') ?? '',
            layerHeight: layerRect.height,
            layerLeft: layerRect.left,
            layerTop: layerRect.top,
            layerWidth: layerRect.width,
            panel: {
              bottom: panelRect.bottom - layerRect.top,
              left: panelRect.left - layerRect.left,
              right: panelRect.right - layerRect.left,
              top: panelRect.top - layerRect.top,
            },
            panelViewport: rectOf(panel),
            topbar: {
              bottom: topbarRect.bottom - layerRect.top,
              left: topbarRect.left - layerRect.left,
              right: topbarRect.right - layerRect.left,
              top: topbarRect.top - layerRect.top,
            },
          };
        });
        expect(stagePosition.x, context).toBeGreaterThanOrEqual(HOTSPOT_SAFE_INSET);
        expect(stagePosition.x, context).toBeLessThanOrEqual(
          HOTSPOT_STAGE_WIDTH - HOTSPOT_SAFE_INSET,
        );
        // Production anchors live in the art safe zone (x inset, full stage
        // height): page 8 anchors at y=905, so only the stage bounds apply.
        expect(stagePosition.y, context).toBeGreaterThanOrEqual(0);
        expect(stagePosition.y, context).toBeLessThanOrEqual(HOTSPOT_STAGE_HEIGHT);
        const scale = Math.max(
          alignment.layerWidth / HOTSPOT_STAGE_WIDTH,
          alignment.layerHeight / HOTSPOT_STAGE_HEIGHT,
        );
        const rawX =
          alignment.layerLeft +
          (alignment.layerWidth - HOTSPOT_STAGE_WIDTH * scale) / 2 +
          stagePosition.x * scale;
        const rawY =
          alignment.layerTop +
          (alignment.layerHeight - HOTSPOT_STAGE_HEIGHT * scale) / 2 +
          stagePosition.y * scale;
        const half = HOTSPOT_TARGET_SIZE / 2;
        const cueMargin = Math.max(
          half + HOTSPOT_VIEWPORT_MARGIN,
          HOTSPOT_CUE_VIEWPORT_RADIUS * scale + HOTSPOT_VIEWPORT_MARGIN,
        );
        const minX = cueMargin;
        const maxX = Math.max(minX, viewport.width - cueMargin);
        const minY = half + HOTSPOT_VIEWPORT_MARGIN;
        const maxY = Math.max(minY, viewport.height - half - HOTSPOT_VIEWPORT_MARGIN);
        if (viewport.width >= 1024) {
          // Primary tablet story-page anchors must sit near their declared painted
          // point; a declared anchor colliding with panel/topbar clearance is
          // displaced hundreds of pixels onto unrelated artwork.
          expect(
            Math.hypot(alignment.buttonCenterX - rawX, alignment.buttonCenterY - rawY),
            `${context} declared painted anchor displacement`,
          ).toBeLessThanOrEqual(HOTSPOT_SAFE_AREA_CLEARANCE);
        }
        let expectedCenterX = Math.min(Math.max(rawX, minX), maxX);
        let expectedCenterY = Math.min(Math.max(rawY, minY), maxY);
        const avoidRects = [alignment.panel, alignment.topbar];
        const avoids = [
          alignment.panelViewport,
          await page
            .locator('.reader-topbar')
            .boundingBox()
            .then((box) => {
              if (box === null) {
                throw new Error('Missing topbar box');
              }
              return {
                bottom: box.y + box.height,
                left: box.x,
                right: box.x + box.width,
                top: box.y,
              };
            }),
        ];
        const overlaps = (x: number, y: number): boolean =>
          avoidRects.some(
            (rect) =>
              x > rect.left - HOTSPOT_SAFE_AREA_CLEARANCE &&
              x < rect.right + HOTSPOT_SAFE_AREA_CLEARANCE &&
              y > rect.top - HOTSPOT_SAFE_AREA_CLEARANCE &&
              y < rect.bottom + HOTSPOT_SAFE_AREA_CLEARANCE,
          );
        if (overlaps(expectedCenterX, expectedCenterY)) {
          const candidates = avoidRects.flatMap((rect) => [
            { x: rect.right + HOTSPOT_SAFE_AREA_CLEARANCE, y: expectedCenterY },
            { x: rect.left - HOTSPOT_SAFE_AREA_CLEARANCE, y: expectedCenterY },
            { x: expectedCenterX, y: rect.bottom + HOTSPOT_SAFE_AREA_CLEARANCE },
            { x: expectedCenterX, y: rect.top - HOTSPOT_SAFE_AREA_CLEARANCE },
          ]);
          const safe = candidates.find(
            (candidate) =>
              candidate.x >= minX &&
              candidate.x <= maxX &&
              candidate.y >= minY &&
              candidate.y <= maxY &&
              !overlaps(candidate.x, candidate.y),
          );
          if (safe !== undefined) {
            expectedCenterX = safe.x;
            expectedCenterY = safe.y;
          }
        }
        expect(Math.abs(alignment.buttonCenterX - expectedCenterX), context).toBeLessThanOrEqual(
          1.5,
        );
        expect(Math.abs(alignment.buttonCenterY - expectedCenterY), context).toBeLessThanOrEqual(
          1.5,
        );
        expect(
          Math.abs(alignment.bundleCenterX - alignment.buttonCenterX),
          context,
        ).toBeLessThanOrEqual(1.5);
        expect(
          Math.abs(alignment.bundleCenterY - alignment.buttonCenterY),
          context,
        ).toBeLessThanOrEqual(1.5);
        const cueNumbers = (alignment.cueTransform.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
        const expectedStageX = stagePosition.x + (expectedCenterX - rawX) / scale;
        const expectedStageY = stagePosition.y + (expectedCenterY - rawY) / scale;
        expect(cueNumbers[0], context).toBeCloseTo(expectedStageX, 1);
        expect(cueNumbers[1], context).toBeCloseTo(expectedStageY, 1);
        const intersects = (
          a: { left: number; right: number; top: number; bottom: number },
          b: { left: number; right: number; top: number; bottom: number },
        ): boolean => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        for (const obstacle of avoids) {
          expect(intersects(alignment.bundle, obstacle), context).toBe(false);
          expect(intersects(alignment.button, obstacle), context).toBe(false);
        }
        expect(intersects(alignment.bundle, alignment.caption), context).toBe(false);
        expect(intersects(alignment.button, alignment.caption), context).toBe(false);

        await button.click();
        await expect(page.locator('[data-hotspot-response]'), context).toHaveCount(1);
        const responseAlignment = await page.evaluate(() => {
          const cue = document.querySelector('[data-hotspot-cue]');
          const response = document.querySelector('[data-hotspot-response]');
          if (!(cue instanceof SVGElement) || !(response instanceof SVGElement)) {
            throw new Error('Hotspot cue or response is missing');
          }
          return {
            cueTransform: cue.getAttribute('transform') ?? '',
            responseTransform: response.getAttribute('transform') ?? '',
            visualPart: response.getAttribute('data-hotspot-visual-part'),
          };
        });
        expect(responseAlignment.responseTransform, context).toBe(responseAlignment.cueTransform);
        expect(responseAlignment.visualPart, context).toBe(preset.visualKey);
      }

      const context = `${viewport.width}x${viewport.height}`;
      await page.goto(`${storyPath}/page-3`);
      await expect(page.getByRole('heading', { level: 1 }), context).toBeVisible();
      const domOrder = await page
        .locator('a, button')
        .evaluateAll((elements) =>
          elements
            .filter((element) => element.getClientRects().length > 0)
            .map(
              (element) =>
                element.getAttribute('aria-label') ??
                (element.textContent ?? '').replace(/\s+/g, ' ').trim(),
            ),
        );
      expect(domOrder, context).toEqual(expectedFocusLabels);
      const tabOrder: string[] = [];
      for (let index = 0; index < expectedFocusLabels.length; index += 1) {
        await page.keyboard.press('Tab');
        const focus = await page.evaluate(() => {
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
        expect(focus, `${context} tab ${index + 1}`).not.toBeNull();
        if (focus === null) {
          throw new Error(`No focused control at ${context} tab ${index + 1}`);
        }
        expect(focus.outlineStyle, `${context} tab ${index + 1}`).toBe('solid');
        expect(focus.outlineWidth, `${context} tab ${index + 1}`).toBeGreaterThanOrEqual(3);
        expect(focus.outlineColor, `${context} tab ${index + 1}`).not.toBe('rgba(0, 0, 0, 0)');
        tabOrder.push(focus.label);
      }
      expect(tabOrder, context).toEqual(expectedFocusLabels);
    });
  }

  test('names every reader view as a labelled region landmark', async ({ page }) => {
    const expectedRegions = [
      { name: UI_STRINGS.library.regionLabel, path: '/' },
      { name: UI_STRINGS.cover.regionLabel(storyBook.title), path: storyPath },
      ...[1, 2, 3, 4, 5, 6, 7, 8].map((pageNumber) => ({
        name: UI_STRINGS.storyPage.regionLabel(
          storyBook.title,
          UI_STRINGS.storyPage.pageIndicator(pageNumber, 8),
        ),
        path: `${storyPath}/page-${pageNumber}`,
      })),
      { name: UI_STRINGS.endPage.regionLabel(storyBook.title), path: `${storyPath}/end` },
      { name: UI_STRINGS.notFound.regionLabel, path: '/stories/unknown-story' },
    ];

    for (const region of expectedRegions) {
      await page.goto(region.path);
      const landmark = page.getByRole('region', { name: region.name, exact: true });
      await expect(landmark, region.path).toHaveCount(1);
      await expect(landmark, region.path).toHaveClass(/reader-view/);
    }
  });

  test('stacks compact-viewport hotspots clear of the story panel and caption while keeping them keyboard reachable', async ({
    page,
  }) => {
    test.setTimeout(300_000);
    await stretchHotspotResponseTimers(page);
    const compactViewports = [
      { height: 400, width: 640 },
      { height: 375, width: 667 },
    ];
    const violations: Array<{
      state: string;
      id: string;
      impact: string | null;
      nodes: string[];
    }> = [];
    const analyzeState = async (state: string): Promise<void> => {
      const results = await new AxeBuilder({ page }).withTags(WCAG_2_2_AA_TAGS).analyze();
      for (const violation of results.violations) {
        violations.push({
          id: violation.id,
          impact: violation.impact,
          nodes: violation.nodes.map((node) => node.target.join(' ')),
          state,
        });
      }
    };

    for (const viewport of compactViewports) {
      await page.setViewportSize(viewport);
      for (const pageNumber of [1, 2, 3, 4, 5, 6, 7, 8] as const) {
        const context = `${viewport.width}x${viewport.height} page-${pageNumber}`;
        await page.goto(`${storyPath}/page-${pageNumber}`);
        await expect(page.getByRole('heading', { level: 1 }), context).toBeVisible();
        await page.addStyleTag({
          content:
            '.hotspot-cue__glow, .hotspot-cue__shimmer { animation: none !important; transform: none !important; }',
        });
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
        await expectNoHorizontalOverflow(page);
        await expectMinimumTargetSizes(page);

        const tapMoment = tapMomentFor(pageNumber);
        const button = page.locator('[data-hotspot-button]');
        await expect(button, context).toHaveAccessibleName(tapMoment.accessibleLabel);
        const geometry = await page.evaluate(() => {
          const buttonElement = document.querySelector('[data-hotspot-button]');
          const cue = document.querySelector('[data-hotspot-cue]');
          const panel = document.querySelector('.story-panel');
          const caption = document.querySelector('.story-tap-caption');
          if (
            !(buttonElement instanceof HTMLElement) ||
            !(cue instanceof SVGElement) ||
            !(panel instanceof HTMLElement) ||
            !(caption instanceof HTMLElement)
          ) {
            throw new Error('Compact hotspot elements are missing');
          }
          const rectOf = (element: Element) => {
            const rect = element.getBoundingClientRect();
            return {
              bottom: rect.bottom,
              height: rect.height,
              left: rect.left,
              right: rect.right,
              top: rect.top,
              width: rect.width,
            };
          };
          const intersects = (
            a: { left: number; right: number; top: number; bottom: number },
            b: { left: number; right: number; top: number; bottom: number },
          ): boolean =>
            a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
          const boxes = {
            button: rectOf(buttonElement),
            caption: rectOf(caption),
            cue: rectOf(cue),
            panel: rectOf(panel),
          };
          return {
            ...boxes,
            buttonOverlapsCaption: intersects(boxes.button, boxes.caption),
            buttonOverlapsPanel: intersects(boxes.button, boxes.panel),
            cueOverlapsCaption: intersects(boxes.cue, boxes.caption),
            cueOverlapsPanel: intersects(boxes.cue, boxes.panel),
          };
        });
        expect(geometry.button.width, context).toBeGreaterThanOrEqual(64);
        expect(geometry.button.height, context).toBeGreaterThanOrEqual(64);
        expect(geometry.button.left, context).toBeGreaterThanOrEqual(-1);
        expect(geometry.button.right, context).toBeLessThanOrEqual(viewport.width + 1);
        expect(geometry.button.top, context).toBeGreaterThanOrEqual(-1);
        expect(geometry.buttonOverlapsCaption, context).toBe(false);
        expect(geometry.buttonOverlapsPanel, context).toBe(false);
        expect(geometry.cueOverlapsCaption, context).toBe(false);
        expect(geometry.cueOverlapsPanel, context).toBe(false);

        if (pageNumber === 3) {
          await analyzeState(`${context} idle`);
        }

        let reachedHotspot = false;
        for (let step = 0; step < 16; step += 1) {
          await page.keyboard.press('Tab');
          const focusedHotspot = await page.evaluate(
            () => document.activeElement?.hasAttribute('data-hotspot-button') ?? false,
          );
          if (focusedHotspot) {
            reachedHotspot = true;
            break;
          }
        }
        expect(reachedHotspot, `${context} keyboard reachable`).toBe(true);
        await expect(button, context).toBeFocused();
        await expect
          .poll(
            () =>
              page.evaluate(() => {
                const element = document.activeElement;
                if (!(element instanceof HTMLElement)) {
                  return false;
                }
                const rect = element.getBoundingClientRect();
                return (
                  rect.top >= -1 &&
                  rect.bottom <= window.innerHeight + 1 &&
                  rect.left >= -1 &&
                  rect.right <= window.innerWidth + 1
                );
              }),
            { message: `${context} focused hotspot settles inside viewport` },
          )
          .toBe(true);
        const focusState = await page.evaluate(() => {
          const element = document.activeElement;
          if (!(element instanceof HTMLElement)) {
            return null;
          }
          const style = getComputedStyle(element);
          return {
            outlineColor: style.outlineColor,
            outlineStyle: style.outlineStyle,
            outlineWidth: Number.parseFloat(style.outlineWidth),
          };
        });
        expect(focusState, context).not.toBeNull();
        if (focusState === null) {
          throw new Error(`Hotspot focus state missing at ${context}`);
        }
        expect(focusState.outlineStyle, context).toBe('solid');
        expect(focusState.outlineWidth, context).toBeGreaterThanOrEqual(3);
        expect(focusState.outlineColor, context).not.toBe('rgba(0, 0, 0, 0)');

        await page.keyboard.press('Enter');
        await expect(page.locator('[data-story-tap-status]'), context).toHaveText(
          tapMoment.caption,
        );
        if (pageNumber === 3) {
          await analyzeState(`${context} responding`);
        }
      }
    }

    expect(violations).toEqual([]);
  });

  test('keeps compact landscape calm-toggle semantics and the reading-chrome navigation pattern consistent', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 667, height: 375 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const forcedLabel = 'Calm mode on — Reduced motion from device settings';
    for (const view of readerViews) {
      await page.goto(view.path);
      const toggle = page.locator('[data-calm-toggle]');
      await expect(toggle, view.name).toHaveAttribute('aria-label', forcedLabel);
      await expect(toggle, view.name).toHaveAttribute('aria-pressed', 'true');
      await expect(toggle, view.name).toContainText('Calm mode on');
      const meta = toggle.locator('.reader-calm-toggle__meta');
      await expect(meta, view.name).toHaveCount(1);
      expect(await meta.evaluate((element) => getComputedStyle(element).display), view.name).toBe(
        'none',
      );
      const box = await toggle.boundingBox();
      expect(box?.width ?? 0, view.name).toBeGreaterThanOrEqual(64);
      expect(box?.height ?? 0, view.name).toBeGreaterThanOrEqual(64);
    }
    await page.goto(`${storyPath}/page-3`);
    await expect(page.getByRole('link', { name: 'For grown-ups', exact: true })).toHaveCount(0);
    await expect(page.getByRole('group', { name: 'Read-aloud controls' })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Page navigation' })).toBeVisible();
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`${storyPath}/page-3`);
    const desktopMeta = page.locator('.reader-calm-toggle__meta');
    expect(await desktopMeta.evaluate((element) => getComputedStyle(element).display)).not.toBe(
      'none',
    );
  });

  test('reflows without clipping or horizontal overflow across zoom-equivalent viewports and WCAG text spacing', async ({
    page,
  }) => {
    test.setTimeout(300_000);
    const compactReflowViewports = [
      { height: 400, width: 640 },
      { height: 375, width: 667 },
      { height: 390, width: 844 },
    ];
    for (const viewport of compactReflowViewports) {
      await page.setViewportSize(viewport);
      for (const view of readerViews) {
        await page.goto(view.path);
        await expect(page.getByRole('heading', { level: 1 }), view.name).toBeVisible();
        await expectNoHorizontalOverflow(page);
      }
    }

    const textSpacingCss =
      '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }';
    for (const viewport of [
      { height: 800, width: 1280 },
      { height: 390, width: 844 },
    ]) {
      await page.setViewportSize(viewport);
      for (const view of readerViews) {
        await page.goto(view.path);
        await page.addStyleTag({ content: textSpacingCss });
        await expect(page.getByRole('heading', { level: 1 }), view.name).toBeVisible();
        await expectNoHorizontalOverflow(page);
      }
    }
  });

  for (const viewport of [
    { height: 844, width: 390 },
    { height: 1024, width: 768 },
  ]) {
    for (const mode of [
      { calm: false, name: 'normal', reducedMotion: 'no-preference' as const },
      { calm: true, name: 'calm', reducedMotion: 'reduce' as const },
    ]) {
      test(`keeps the portrait rotate gate axe-clean in ${mode.name} mode at ${viewport.width}x${viewport.height}`, async ({
        page,
      }) => {
        await page.emulateMedia({ reducedMotion: mode.reducedMotion });
        await page.setViewportSize(viewport);
        const violations: Array<{
          path: string;
          id: string;
          impact: string | null;
          nodes: string[];
        }> = [];
        for (const route of [
          '/',
          storyPath,
          `${storyPath}/page-3`,
          `${storyPath}/end`,
          '/grown-ups',
          '/stories/unknown-story',
        ]) {
          await page.goto(route);
          await expect(page.locator('html')).toHaveAttribute(
            'data-calm',
            mode.calm ? 'true' : 'false',
          );
          const gate = page.getByRole('region', {
            name: UI_STRINGS.orientationGate.regionLabel,
            exact: true,
          });
          await expect(gate, route).toBeVisible();
          await expect(
            page.getByRole('heading', {
              level: 1,
              name: UI_STRINGS.orientationGate.heading,
              exact: true,
            }),
            route,
          ).toBeFocused();
          await expect(page.locator('#reader-main'), route).toBeHidden();
          const results = await new AxeBuilder({ page }).withTags(WCAG_2_2_AA_TAGS).analyze();
          for (const violation of results.violations) {
            violations.push({
              id: violation.id,
              impact: violation.impact,
              nodes: violation.nodes.map((node) => node.target.join(' ')),
              path: route,
            });
          }
        }
        expect(violations).toEqual([]);
      });
    }
  }
});
