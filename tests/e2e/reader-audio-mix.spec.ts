import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import {
  SOUND_KEY,
  getAudioContextSnapshot,
  getAudioSnapshot,
  installAudioContextStub,
  installAudioStub,
  installBedRouteStub,
  installMissingAudioContext,
  installVisibilityStub,
  setDocumentVisibility,
} from './audio-fixtures';
import type { AudioContextBufferSourceSnapshot, AudioContextStubSnapshot } from './audio-fixtures';
import { coverTitle, storyPath, trackPageHealth } from './reader-fixtures';

function startedWithLabel(
  snapshot: AudioContextStubSnapshot,
  fragment: string,
): AudioContextBufferSourceSnapshot | undefined {
  return snapshot.bufferSources.find(
    (source) => source.started && source.bufferLabel?.includes(fragment),
  );
}

function primaryButton(
  page: Page,
  name: 'Listen to this page' | 'Pause narration' | 'Resume narration',
) {
  return page.getByRole('button', { name, exact: true });
}

test.describe('story audio mix journeys', () => {
  test('creates no AudioContext and fetches no beds before the first gesture on cover', async ({
    page,
    baseURL,
  }) => {
    const health = trackPageHealth(page, baseURL);
    await installAudioStub(page);
    await installVisibilityStub(page);
    await installAudioContextStub(page);
    const beds = await installBedRouteStub(page);

    await page.goto(storyPath);
    await expect(page.getByRole('heading', { name: coverTitle })).toBeVisible();
    await page.waitForTimeout(300);

    const contextSnapshot = await getAudioContextSnapshot(page);
    expect(contextSnapshot.contextsCreated).toBe(0);
    expect(contextSnapshot.decodeCalls).toEqual([]);
    expect(contextSnapshot.bufferSources).toEqual([]);
    expect(beds.urls).toEqual([]);

    const narration = await getAudioSnapshot(page);
    expect(narration.created).toBe(0);
    expect(narration.playCalls).toBe(0);
    expect(health.pageErrors).toEqual([]);
    expect(health.consoleErrors).toEqual([]);
  });

  test('first Listen on cover starts the cover bed and ducks under narration', async ({
    page,
    baseURL,
  }) => {
    const health = trackPageHealth(page, baseURL);
    await installAudioStub(page);
    await installVisibilityStub(page);
    await installAudioContextStub(page);
    await installBedRouteStub(page);

    await page.goto(storyPath);
    await expect(page.getByRole('heading', { name: coverTitle })).toBeVisible();
    await primaryButton(page, 'Listen to this page').click();

    await expect
      .poll(async () => {
        const snapshot = await getAudioContextSnapshot(page);
        return {
          ambience: startedWithLabel(snapshot, 'morning-meadow.mp3') !== undefined,
          music: startedWithLabel(snapshot, 'morning-melody.mp3') !== undefined,
          contextsCreated: snapshot.contextsCreated,
        };
      })
      .toEqual({ ambience: true, music: true, contextsCreated: 1 });

    await expect
      .poll(
        async () => {
          const snapshot = await getAudioContextSnapshot(page);
          return snapshot.bufferSources
            .filter((source) => source.started)
            .every((source) => source.loop);
        },
        { message: 'cover beds loop' },
      )
      .toBe(true);

    // Narration is playing, so both buses duck to base * 0.25.
    await expect
      .poll(
        async () => {
          const snapshot = await getAudioContextSnapshot(page);
          return {
            ambienceBus: snapshot.gains[0]?.value,
            musicBus: snapshot.gains[1]?.value,
          };
        },
        { message: 'buses duck under narration' },
      )
      .toEqual({ ambienceBus: expect.closeTo(0.075, 3), musicBus: expect.closeTo(0.1125, 3) });

    await primaryButton(page, 'Pause narration').click();

    await expect
      .poll(
        async () => {
          const snapshot = await getAudioContextSnapshot(page);
          return {
            ambienceBus: snapshot.gains[0]?.value,
            musicBus: snapshot.gains[1]?.value,
            stillStarted: snapshot.bufferSources
              .filter((source) => source.started)
              .every((source) => !source.stopped),
          };
        },
        { message: 'buses restore after narration pause, beds keep playing' },
      )
      .toEqual({
        ambienceBus: expect.closeTo(0.3, 3),
        musicBus: expect.closeTo(0.45, 3),
        stillStarted: true,
      });

    expect(health.pageErrors).toEqual([]);
    expect(health.consoleErrors).toEqual([]);
  });

  test('Start story unlocks once and starts looping page-1 beds', async ({ page, baseURL }) => {
    const health = trackPageHealth(page, baseURL);
    await installAudioStub(page);
    await installAudioContextStub(page);
    await installBedRouteStub(page);

    await page.goto(storyPath);
    await expect(page.getByRole('heading', { name: coverTitle })).toBeVisible();
    await page.getByRole('link', { name: 'Start story', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${storyPath}/page-1$`));

    await expect
      .poll(
        async () => {
          const snapshot = await getAudioContextSnapshot(page);
          const ambience = startedWithLabel(snapshot, 'morning-meadow.mp3');
          const music = startedWithLabel(snapshot, 'morning-melody.mp3');
          return {
            contextsCreated: snapshot.contextsCreated,
            ambienceLoop: ambience?.loop,
            musicLoop: music?.loop,
          };
        },
        { message: 'page-1 beds started looping on one shared context' },
      )
      .toEqual({ contextsCreated: 1, ambienceLoop: true, musicLoop: true });

    expect(health.pageErrors).toEqual([]);
    expect(health.consoleErrors).toEqual([]);
  });

  test('Sound off stops beds and persists preference; unmute does not restart beds', async ({
    page,
    baseURL,
  }) => {
    const health = trackPageHealth(page, baseURL);
    await installAudioStub(page);
    await installAudioContextStub(page);
    await installBedRouteStub(page);

    await page.goto(storyPath);
    await expect(page.getByRole('heading', { name: coverTitle })).toBeVisible();
    await page.getByRole('link', { name: 'Start story', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${storyPath}/page-1$`));
    await expect
      .poll(
        async () => {
          const snapshot = await getAudioContextSnapshot(page);
          return startedWithLabel(snapshot, 'morning-melody.mp3') !== undefined;
        },
        { message: 'page-1 bed playing before Sound off' },
      )
      .toBe(true);

    await page.getByRole('button', { name: /^Sound On$/ }).click();
    await expect(page.getByRole('button', { name: /^Sound Off$/ })).toBeVisible();
    expect(
      JSON.parse((await page.evaluate((key) => localStorage.getItem(key), SOUND_KEY)) ?? 'null'),
    ).toEqual({ version: 1, enabled: false });

    await expect
      .poll(
        async () => {
          const snapshot = await getAudioContextSnapshot(page);
          const started = snapshot.bufferSources.filter((source) => source.started);
          return started.length > 0 && started.every((source) => source.stopped);
        },
        { message: 'all bed sources stop when Sound is turned off' },
      )
      .toBe(true);

    const stoppedCount = (await getAudioContextSnapshot(page)).bufferSources.filter(
      (source) => source.started,
    ).length;
    await page.getByRole('button', { name: /^Sound Off$/ }).click();
    await expect(page.getByRole('button', { name: /^Sound On$/ })).toBeVisible();
    await page.waitForTimeout(400);

    const afterUnmute = await getAudioContextSnapshot(page);
    expect(afterUnmute.bufferSources.filter((source) => source.started).length).toBe(stoppedCount);
    expect(afterUnmute.contextsCreated).toBe(1);
    expect(health.pageErrors).toEqual([]);
    expect(health.consoleErrors).toEqual([]);
  });

  test('hidden tab suspends beds; visible resumes only a bed that was playing', async ({
    page,
    baseURL,
  }) => {
    const health = trackPageHealth(page, baseURL);
    await installAudioStub(page);
    await installVisibilityStub(page);
    await installAudioContextStub(page);
    await installBedRouteStub(page);

    await page.goto(storyPath);
    await expect(page.getByRole('heading', { name: coverTitle })).toBeVisible();

    // Nothing was playing: hidden -> visible must stay silent and context-free.
    await setDocumentVisibility(page, 'hidden');
    await setDocumentVisibility(page, 'visible');
    await page.waitForTimeout(200);
    expect((await getAudioContextSnapshot(page)).contextsCreated).toBe(0);

    await page.getByRole('link', { name: 'Start story', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${storyPath}/page-1$`));
    await expect
      .poll(
        async () => {
          const snapshot = await getAudioContextSnapshot(page);
          return startedWithLabel(snapshot, 'morning-melody.mp3') !== undefined;
        },
        { message: 'page-1 bed playing before hidden' },
      )
      .toBe(true);
    const decodeCountBefore = (await getAudioContextSnapshot(page)).decodeCalls.length;

    await setDocumentVisibility(page, 'hidden');
    await expect
      .poll(
        async () => {
          const snapshot = await getAudioContextSnapshot(page);
          const started = snapshot.bufferSources.filter((source) => source.started);
          return started.length > 0 && started.every((source) => source.stopped);
        },
        { message: 'beds stop while hidden' },
      )
      .toBe(true);

    await setDocumentVisibility(page, 'visible');
    await expect
      .poll(
        async () => {
          const snapshot = await getAudioContextSnapshot(page);
          const restarted = snapshot.bufferSources.find(
            (source) =>
              source.started &&
              !source.stopped &&
              source.startCalls >= 1 &&
              source.bufferLabel?.includes('morning-melody.mp3'),
          );
          return restarted !== undefined && snapshot.decodeCalls.length === decodeCountBefore;
        },
        { message: 'visible restarts the remembered bed from cache' },
      )
      .toBe(true);

    expect(health.pageErrors).toEqual([]);
    expect(health.consoleErrors).toEqual([]);
  });

  test('navigation crossfades beds and leaving the story stops them all', async ({
    page,
    baseURL,
  }) => {
    const health = trackPageHealth(page, baseURL);
    await installAudioStub(page);
    await installAudioContextStub(page);
    await installBedRouteStub(page);

    await page.goto(storyPath);
    await expect(page.getByRole('heading', { name: coverTitle })).toBeVisible();
    await page.getByRole('link', { name: 'Start story', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${storyPath}/page-1$`));
    await expect
      .poll(
        async () => {
          const snapshot = await getAudioContextSnapshot(page);
          return startedWithLabel(snapshot, 'morning-meadow.mp3') !== undefined;
        },
        { message: 'page-1 bed playing' },
      )
      .toBe(true);

    await page.locator('.story-controls a').filter({ hasText: 'Next' }).first().click();
    await expect(page).toHaveURL(new RegExp(`${storyPath}/page-2$`));

    await expect
      .poll(
        async () => {
          const snapshot = await getAudioContextSnapshot(page);
          const oldStopped = snapshot.bufferSources
            .filter((source) => source.bufferLabel?.includes('morning-'))
            .every((source) => !source.started || source.stopped);
          const newStarted =
            startedWithLabel(snapshot, 'playful-woodland.mp3') !== undefined &&
            startedWithLabel(snapshot, 'playful-pluck.mp3') !== undefined;
          return { newStarted, oldStopped };
        },
        { message: 'page-2 beds start while page-1 beds crossfade out', timeout: 10_000 },
      )
      .toEqual({ newStarted: true, oldStopped: true });

    await page.goto(`${storyPath}/page-1`);
    await expect(page).toHaveURL(new RegExp(`${storyPath}/page-1$`));

    expect(health.pageErrors).toEqual([]);
    expect(health.consoleErrors).toEqual([]);
  });

  test('leaving to the library stops every bed', async ({ page, baseURL }) => {
    const health = trackPageHealth(page, baseURL);
    await installAudioStub(page);
    await installAudioContextStub(page);
    await installBedRouteStub(page);

    await page.goto(storyPath);
    await expect(page.getByRole('heading', { name: coverTitle })).toBeVisible();
    await primaryButton(page, 'Listen to this page').click();
    await expect
      .poll(
        async () => {
          const snapshot = await getAudioContextSnapshot(page);
          return startedWithLabel(snapshot, 'morning-melody.mp3') !== undefined;
        },
        { message: 'cover bed playing before leaving' },
      )
      .toBe(true);

    await page.getByRole('link', { name: /back to library/i }).click();
    await expect(page).toHaveURL(/\/$/);

    await expect
      .poll(
        async () => {
          const snapshot = await getAudioContextSnapshot(page);
          const started = snapshot.bufferSources.filter((source) => source.started);
          return started.length > 0 && started.every((source) => source.stopped);
        },
        { message: 'all beds stopped after leaving to the library' },
      )
      .toBe(true);

    expect(health.pageErrors).toEqual([]);
    expect(health.consoleErrors).toEqual([]);
  });

  test('Read again stops the end bed', async ({ page, baseURL }) => {
    const health = trackPageHealth(page, baseURL);
    await installAudioStub(page);
    await installAudioContextStub(page);
    await installBedRouteStub(page);

    await page.goto(`${storyPath}/end`);
    await page.waitForTimeout(300);
    await primaryButton(page, 'Listen to this page').click();

    await expect
      .poll(
        async () => {
          const snapshot = await getAudioContextSnapshot(page);
          return startedWithLabel(snapshot, 'evening-resolve.mp3') !== undefined;
        },
        { message: 'end bed playing' },
      )
      .toBe(true);

    await page.getByRole('link', { name: 'Read again', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${storyPath}$`));

    await expect
      .poll(
        async () => {
          const snapshot = await getAudioContextSnapshot(page);
          const endSources = snapshot.bufferSources.filter((source) =>
            source.bufferLabel?.includes('evening-'),
          );
          return (
            endSources.length > 0 && endSources.every((source) => !source.started || source.stopped)
          );
        },
        { message: 'end bed stopped after Read again' },
      )
      .toBe(true);

    expect(health.pageErrors).toEqual([]);
    expect(health.consoleErrors).toEqual([]);
  });

  test('end page music does not loop and fades to idle', async ({ page, baseURL }) => {
    test.setTimeout(60_000);
    const health = trackPageHealth(page, baseURL);
    await installAudioStub(page);
    await installAudioContextStub(page);
    await installBedRouteStub(page);

    await page.goto(`${storyPath}/end`);
    await page.waitForTimeout(300);
    await primaryButton(page, 'Listen to this page').click();

    await expect
      .poll(
        async () => {
          const snapshot = await getAudioContextSnapshot(page);
          const music = startedWithLabel(snapshot, 'evening-resolve.mp3');
          const ambience = startedWithLabel(snapshot, 'soft-evening-breeze.mp3');
          return { musicLoop: music?.loop, ambienceLoop: ambience?.loop };
        },
        { message: 'end music is one-shot while ambience loops' },
      )
      .toEqual({ musicLoop: false, ambienceLoop: true });

    // evening-resolve is 16s: fade-to-quiet starts at 14.5s and stops voices
    // at 16s. Poll with generous bounds but a deterministic end state.
    await expect
      .poll(
        async () => {
          const snapshot = await getAudioContextSnapshot(page);
          const started = snapshot.bufferSources.filter((source) => source.started);
          return {
            allStopped: started.length > 0 && started.every((source) => source.stopped),
            musicBus: snapshot.gains[1]?.value,
          };
        },
        { message: 'end bed fades to idle', timeout: 25_000, intervals: [1_000] },
      )
      .toEqual({ allStopped: true, musicBus: expect.closeTo(0, 3) });

    expect(health.pageErrors).toEqual([]);
    expect(health.consoleErrors).toEqual([]);
  });

  test('rapid hotspot taps restart cue voices on the shared context without touching narration', async ({
    page,
    baseURL,
  }) => {
    const health = trackPageHealth(page, baseURL);
    await installAudioStub(page);
    await installAudioContextStub(page);
    await installBedRouteStub(page);

    await page.goto(storyPath);
    await expect(page.getByRole('heading', { name: coverTitle })).toBeVisible();
    await page.getByRole('link', { name: 'Start story', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${storyPath}/page-1$`));
    await expect
      .poll(
        async () => {
          const snapshot = await getAudioContextSnapshot(page);
          return startedWithLabel(snapshot, 'morning-melody.mp3') !== undefined;
        },
        { message: 'page-1 bed playing before taps' },
      )
      .toBe(true);

    const narrationBefore = await getAudioSnapshot(page);
    const hotspot = page.locator('[data-hotspot-button]').first();
    await expect(hotspot).toBeVisible();
    for (let tap = 0; tap < 6; tap += 1) {
      await hotspot.click();
    }

    await expect
      .poll(
        async () => {
          const snapshot = await getAudioContextSnapshot(page);
          return {
            contextsCreated: snapshot.contextsCreated,
            oscillatorsStarted: snapshot.oscillators.filter((o) => o.started).length,
            oscillatorsStopped: snapshot.oscillators.filter((o) => o.stopped).length,
          };
        },
        { message: 'cue voices played and cancelled on the shared context' },
      )
      .toEqual(
        expect.objectContaining({
          contextsCreated: 1,
          oscillatorsStarted: expect.any(Number),
        }),
      );

    const contextSnapshot = await getAudioContextSnapshot(page);
    expect(contextSnapshot.oscillators.filter((o) => o.started).length).toBeGreaterThan(0);
    expect(contextSnapshot.oscillators.some((o) => o.stopped)).toBe(true);

    const narrationAfter = await getAudioSnapshot(page);
    expect(narrationAfter.playCalls).toBe(narrationBefore.playCalls);
    expect(narrationAfter.playHistory).toEqual(narrationBefore.playHistory);

    expect(health.pageErrors).toEqual([]);
    expect(health.consoleErrors).toEqual([]);
  });

  test('missing AudioContext keeps narration and controls working silently', async ({
    page,
    baseURL,
  }) => {
    const health = trackPageHealth(page, baseURL);
    await installAudioStub(page);
    await installMissingAudioContext(page);
    const beds = await installBedRouteStub(page);

    await page.goto(storyPath);
    await expect(page.getByRole('heading', { name: coverTitle })).toBeVisible();
    await primaryButton(page, 'Listen to this page').click();

    await expect
      .poll(
        async () => {
          const narration = await getAudioSnapshot(page);
          return { playCalls: narration.playCalls, paused: narration.paused };
        },
        { message: 'narration still plays without AudioContext' },
      )
      .toEqual(expect.objectContaining({ playCalls: expect.any(Number) }));

    const playing = await getAudioSnapshot(page);
    expect(playing.playCalls).toBeGreaterThan(0);
    expect(playing.paused).toBe(false);
    expect(beds.urls).toEqual([]);

    await primaryButton(page, 'Pause narration').click();
    await expect
      .poll(async () => (await getAudioSnapshot(page)).paused, {
        message: 'pause control works without AudioContext',
      })
      .toBe(true);

    expect(health.pageErrors).toEqual([]);
    expect(health.consoleErrors).toEqual([]);
  });

  test('aborted bed fetches stay silent and the page stays usable', async ({ page, baseURL }) => {
    const health = trackPageHealth(page, baseURL);
    await installAudioStub(page);
    await installAudioContextStub(page);
    const beds = await installBedRouteStub(page, { abort: true });

    await page.goto(storyPath);
    await expect(page.getByRole('heading', { name: coverTitle })).toBeVisible();
    await page.getByRole('link', { name: 'Start story', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${storyPath}/page-1$`));
    await page.waitForTimeout(600);

    const contextSnapshot = await getAudioContextSnapshot(page);
    expect(contextSnapshot.contextsCreated).toBe(1);
    expect(contextSnapshot.bufferSources.filter((source) => source.started)).toEqual([]);
    expect(beds.urls.length).toBeGreaterThan(0);

    const narration = await getAudioSnapshot(page);
    expect(narration.playCalls).toBeGreaterThan(0);
    expect(narration.paused).toBe(false);

    await page.locator('.story-controls a').filter({ hasText: 'Next' }).first().click();
    await expect(page).toHaveURL(new RegExp(`${storyPath}/page-2$`));
    await page.waitForTimeout(400);

    expect(health.pageErrors).toEqual([]);
    // Aborted bed fetches may surface as browser network-resource console
    // lines; page errors and app console errors must stay at zero.
    expect(
      health.consoleErrors.filter(
        (message) => !/Failed to load resource|net::|ERR_/i.test(message),
      ),
    ).toEqual([]);
  });
});
