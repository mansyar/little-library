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
  expectMinimumTargetSizes,
  expectNoHorizontalOverflow,
  storyBook,
  storyPath,
  trackPageHealth,
} from './reader-fixtures';

const readerViews = [
  { name: 'library', path: '/' },
  { name: 'cover', path: storyPath },
  { name: 'story page', path: `${storyPath}/page-3` },
  { name: 'end page', path: `${storyPath}/end` },
  { name: 'not-found', path: '/stories/unknown-story' },
] as const;

test.describe('reader accessibility and responsive layout', () => {
  test.describe.configure({ timeout: 300_000 });

  test('has zero serious or critical axe violations on every reader view in normal and calm modes', async ({
    page,
  }) => {
    test.setTimeout(300_000);
    const modes = [
      { calm: false, name: 'normal', reducedMotion: 'no-preference' as const },
      { calm: true, name: 'calm', reducedMotion: 'reduce' as const },
    ];
    const seriousViolations: Array<{
      page: string;
      id: string;
      impact: string | null;
      nodes: string[];
    }> = [];

    for (const mode of modes) {
      await page.emulateMedia({ reducedMotion: mode.reducedMotion });
      for (const view of readerViews) {
        await page.goto(view.path);
        await expect(page.locator('html')).toHaveAttribute(
          'data-calm',
          mode.calm ? 'true' : 'false',
        );
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        const results = await new AxeBuilder({ page }).analyze();
        for (const violation of results.violations) {
          if (violation.impact === 'serious' || violation.impact === 'critical') {
            seriousViolations.push({
              id: violation.id,
              impact: violation.impact,
              nodes: violation.nodes.map((node) => node.target.join(' ')),
              page: `${view.name} (${mode.name})`,
            });
          }
        }
      }
    }

    expect(seriousViolations).toEqual([]);
  });

  test('never overflows horizontally and keeps 64px targets across tablet and phone viewports in normal and calm modes', async ({
    page,
  }) => {
    test.setTimeout(300_000);
    const viewports = [
      { height: 800, width: 1280 },
      { height: 768, width: 1024 },
      { height: 844, width: 390 },
    ];
    const modes = [
      { calm: false, reducedMotion: 'no-preference' as const },
      { calm: true, reducedMotion: 'reduce' as const },
    ];

    for (const mode of modes) {
      await page.emulateMedia({ reducedMotion: mode.reducedMotion });
      for (const viewport of viewports) {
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
      }
    }
  });

  test('keeps hotspot cue, caption, response and Sound-off states axe-clean across viewports and modes', async ({
    page,
  }) => {
    test.setTimeout(300_000);
    await page.addInitScript((key) => {
      window.localStorage.removeItem(key);
    }, SOUND_KEY);
    const viewports = [
      { height: 800, width: 1280 },
      { height: 768, width: 1024 },
      { height: 844, width: 390 },
    ];
    const modes = [
      { calm: false, name: 'normal', reducedMotion: 'no-preference' as const },
      { calm: true, name: 'calm', reducedMotion: 'reduce' as const },
    ];
    const seriousViolations: Array<{
      state: string;
      id: string;
      impact: string | null;
      nodes: string[];
    }> = [];
    const analyzeState = async (state: string): Promise<void> => {
      const results = await new AxeBuilder({ page }).analyze();
      for (const violation of results.violations) {
        if (violation.impact === 'serious' || violation.impact === 'critical') {
          seriousViolations.push({
            id: violation.id,
            impact: violation.impact,
            nodes: violation.nodes.map((node) => node.target.join(' ')),
            state,
          });
        }
      }
    };

    for (const mode of modes) {
      await page.emulateMedia({ reducedMotion: mode.reducedMotion });
      for (const viewport of viewports) {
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
      }
    }

    expect(seriousViolations).toEqual([]);
  });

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

  test('titles every view and makes every interactive control keyboard reachable with visible focus', async ({
    page,
  }) => {
    const titles = new Map<string, string>([
      ['/', 'Little Library'],
      [storyPath, `${storyBook.title} · Little Library`],
      [`${storyPath}/page-3`, `${storyBook.title} · Page 3 of 8 · Little Library`],
      [`${storyPath}/end`, `${storyBook.title} · The End · Little Library`],
      ['/stories/unknown-story', 'Page not found · Little Library'],
    ]);

    for (const view of readerViews) {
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
    }
  });

  test('exposes calm toggle state, accessible name, 64px target, visible focus and keyboard operation in normal and calm modes', async ({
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
      for (const view of readerViews) {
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
    }
  });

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

    const seriousViolations: Array<{
      state: string;
      id: string;
      impact: string | null;
      nodes: string[];
    }> = [];
    const analyzeState = async (state: string): Promise<void> => {
      const results = await new AxeBuilder({ page }).analyze();
      for (const violation of results.violations) {
        if (violation.impact === 'serious' || violation.impact === 'critical') {
          seriousViolations.push({
            id: violation.id,
            impact: violation.impact,
            nodes: violation.nodes.map((node) => node.target.join(' ')),
            state,
          });
        }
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

    expect(seriousViolations).toEqual([]);
  });

  test('disables nook breathing and control transitions under reduced motion', async ({ page }) => {
    await page.goto('/');
    const running = await page.evaluate(() => {
      const beam = document.querySelector('.library-nook__beam');
      const card = document.querySelector('.library-card');
      return {
        beamAnimation: beam ? getComputedStyle(beam).animationName : '',
        cardTransition: card ? getComputedStyle(card).transitionDuration : '',
      };
    });
    expect(running.beamAnimation).toBe('library-nook-breathe');
    expect(running.cardTransition).not.toBe('0s');

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect
      .poll(() =>
        page.evaluate(() => {
          const beam = document.querySelector('.library-nook__beam');
          return beam ? getComputedStyle(beam).animationName : '';
        }),
      )
      .toBe('none');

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
});
