import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import {
  SOUND_KEY,
  advanceAudio,
  clipUrlForSentence,
  clearAudioPlayFailures,
  getAudioSnapshot,
  installAudioStub,
  installVisibilityStub,
  midWordMs,
  queueAudioPlayFailure,
  sentencesForPage,
  setDocumentVisibility,
  triggerAudioEnded,
} from './audio-fixtures';
import { coverTitle, storyBook, storyPath, trackPageHealth } from './reader-fixtures';

const ERROR_COPY = 'Narration could not play right now. Tap Listen to try again.';
const page1Sentences = sentencesForPage('page-1');
const page1First = page1Sentences[0];
const page1Second = page1Sentences[1];
const coverSentences = sentencesForPage('cover');
const endSentences = sentencesForPage('end');
const page2First = sentencesForPage('page-2')[0];

if (
  page1First === undefined ||
  page1Second === undefined ||
  coverSentences[0] === undefined ||
  coverSentences[2] === undefined ||
  endSentences[0] === undefined ||
  page2First === undefined
) {
  throw new Error('Fixture narration is missing expected page sentences');
}

function primaryButton(
  page: Page,
  name: 'Listen to this page' | 'Pause narration' | 'Resume narration',
) {
  return page.getByRole('button', { name, exact: true });
}

function activeWord(page: Page) {
  return page.locator('.story-read-aloud__word--active');
}

test.describe('reader narration playback and read-along journeys', () => {
  test.beforeEach(async ({ page }) => {
    await installAudioStub(page);
  });

  test('does not play before a gesture and unlocks story auto-play from Start story', async ({
    page,
    baseURL,
  }) => {
    const health = trackPageHealth(page, baseURL);
    await page.goto(storyPath);
    await expect(page.getByRole('heading', { level: 1, name: coverTitle })).toBeVisible();
    await expect(page.getByRole('group', { name: 'Read-aloud controls' })).toBeVisible();
    await expect(primaryButton(page, 'Listen to this page')).toBeVisible();
    await page.waitForTimeout(150);

    const beforeGesture = await getAudioSnapshot(page);
    expect(beforeGesture).toMatchObject({
      created: 0,
      playCalls: 0,
      src: '',
      srcHistory: [],
    });
    expect(beforeGesture.paused).toBe(true);

    await page.getByRole('link', { name: 'Start story', exact: true }).click();
    await expect(page).toHaveURL((url) => url.pathname === `${storyPath}/page-1`);
    await expect(primaryButton(page, 'Pause narration')).toBeVisible();

    await expect
      .poll(async () => (await getAudioSnapshot(page)).src)
      .toBe(clipUrlForSentence(page1First));
    await expect(activeWord(page)).toHaveText(page1First.words[0]?.text ?? '');

    const afterStart = await getAudioSnapshot(page);
    expect(afterStart).toMatchObject({
      created: 1,
      playCalls: 1,
      muted: false,
      paused: false,
      currentTimeMs: 0,
    });
    expect(afterStart.srcHistory).toEqual([clipUrlForSentence(page1First)]);
    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
    expect(health.thirdPartyRequests).toEqual([]);
  });

  test('plays cover narration only from explicit Listen and never auto-advances the page', async ({
    page,
    baseURL,
  }) => {
    const health = trackPageHealth(page, baseURL);
    await page.goto(storyPath);
    await expect(page.getByRole('heading', { level: 1, name: coverTitle })).toBeVisible();
    await page.waitForTimeout(150);
    expect((await getAudioSnapshot(page)).playCalls).toBe(0);

    await primaryButton(page, 'Listen to this page').click();
    await expect(primaryButton(page, 'Pause narration')).toBeVisible();
    await expect
      .poll(async () => (await getAudioSnapshot(page)).src)
      .toBe(clipUrlForSentence(coverSentences[0]));
    await expect(page).toHaveURL((url) => url.pathname === storyPath);

    await triggerAudioEnded(page);
    await expect
      .poll(async () => (await getAudioSnapshot(page)).src)
      .toBe(clipUrlForSentence(coverSentences[1]));
    await expect(primaryButton(page, 'Pause narration')).toBeVisible();
    await expect(page).toHaveURL((url) => url.pathname === storyPath);

    await triggerAudioEnded(page);
    await expect
      .poll(async () => (await getAudioSnapshot(page)).src)
      .toBe(clipUrlForSentence(coverSentences[2]));
    await triggerAudioEnded(page);
    await expect(primaryButton(page, 'Listen to this page')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Pause narration' })).toHaveCount(0);

    const ended = await getAudioSnapshot(page);
    expect(ended).toMatchObject({
      created: 1,
      playCalls: 3,
      paused: true,
    });
    await expect(page).toHaveURL((url) => url.pathname === storyPath);
    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  test('plays end narration only from explicit Listen and Read again stops audio', async ({
    page,
    baseURL,
  }) => {
    const health = trackPageHealth(page, baseURL);
    await page.goto(`${storyPath}/end`);
    await expect(page.getByRole('link', { name: 'Read again', exact: true })).toBeVisible();
    await page.waitForTimeout(150);
    expect((await getAudioSnapshot(page)).playCalls).toBe(0);

    await primaryButton(page, 'Listen to this page').click();
    await expect(primaryButton(page, 'Pause narration')).toBeVisible();
    await expect
      .poll(async () => (await getAudioSnapshot(page)).src)
      .toBe(clipUrlForSentence(endSentences[0]));
    const playing = await getAudioSnapshot(page);
    expect(playing.playCalls).toBe(1);
    expect(playing.paused).toBe(false);

    await page.getByRole('link', { name: 'Read again', exact: true }).click();
    await expect(page).toHaveURL((url) => url.pathname === storyPath);
    await expect(page.getByRole('heading', { level: 1, name: coverTitle })).toBeVisible();
    await expect(primaryButton(page, 'Listen to this page')).toBeVisible();

    const stopped = await getAudioSnapshot(page);
    expect(stopped).toMatchObject({
      playCalls: 1,
      paused: true,
      src: '',
      currentTimeMs: 0,
    });
    expect(stopped.srcHistory).toEqual([clipUrlForSentence(endSentences[0])]);
    expect(stopped.removedSrcAttributes).toBeGreaterThanOrEqual(1);
    await page.waitForTimeout(150);
    expect((await getAudioSnapshot(page)).playCalls).toBe(1);
    await expect(activeWord(page)).toHaveCount(0);
    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  test('advances, holds, resumes and restarts word highlighting; clip end does not auto-advance', async ({
    page,
    baseURL,
  }) => {
    const health = trackPageHealth(page, baseURL);
    await page.goto(`${storyPath}/page-1`);
    await expect(page.getByText('Page 1 of 8', { exact: true })).toBeVisible();
    await page.waitForTimeout(150);
    expect((await getAudioSnapshot(page)).playCalls).toBe(0);

    await primaryButton(page, 'Listen to this page').click();
    await expect(primaryButton(page, 'Pause narration')).toBeVisible();
    const firstWords = page1First.words;
    const secondWords = page1Second.words;
    await expect(activeWord(page)).toHaveText(firstWords[0]?.text ?? '');

    await advanceAudio(page, midWordMs(page1First, 2));
    await expect(activeWord(page)).toHaveText(firstWords[2]?.text ?? '');
    await expect(activeWord(page)).toHaveCount(1);

    await advanceAudio(page, midWordMs(page1First, 6));
    await expect(activeWord(page)).toHaveText(firstWords[6]?.text ?? '');
    const pausedWord = firstWords[6]?.text ?? '';

    await primaryButton(page, 'Pause narration').click();
    await expect(primaryButton(page, 'Resume narration')).toBeVisible();
    const paused = await getAudioSnapshot(page);
    expect(paused.paused).toBe(true);
    expect(paused.pauseCalls).toBeGreaterThanOrEqual(1);
    await page.waitForTimeout(120);
    await expect(activeWord(page)).toHaveText(pausedWord);

    await primaryButton(page, 'Resume narration').click();
    await expect(primaryButton(page, 'Pause narration')).toBeVisible();
    await expect
      .poll(async () => (await getAudioSnapshot(page)).playCalls)
      .toBeGreaterThanOrEqual(2);
    await expect(activeWord(page)).toHaveText(pausedWord);

    await advanceAudio(page, midWordMs(page1First, 8));
    await expect(activeWord(page)).toHaveText(firstWords[8]?.text ?? '');
    const heldWord = firstWords[8]?.text ?? '';

    await primaryButton(page, 'Pause narration').click();
    await expect(primaryButton(page, 'Resume narration')).toBeVisible();
    const pauseCallsAtHold = (await getAudioSnapshot(page)).pauseCalls;
    await advanceAudio(page, midWordMs(page1First, 9));
    await page.waitForTimeout(120);
    await expect(activeWord(page)).toHaveText(heldWord);
    expect((await getAudioSnapshot(page)).pauseCalls).toBe(pauseCallsAtHold);

    await page
      .getByRole('button', { name: 'Replay this page from the start', exact: true })
      .click();
    await expect
      .poll(async () => (await getAudioSnapshot(page)).playCalls)
      .toBeGreaterThanOrEqual(3);
    await expect(activeWord(page)).toHaveText(firstWords[0]?.text ?? '');
    await expect
      .poll(async () => (await getAudioSnapshot(page)).src)
      .toBe(clipUrlForSentence(page1First));
    const replayed = await getAudioSnapshot(page);
    expect(replayed.currentTimeMs).toBe(0);

    await triggerAudioEnded(page);
    await expect
      .poll(async () => (await getAudioSnapshot(page)).src)
      .toBe(clipUrlForSentence(page1Second));
    await expect(activeWord(page)).toHaveText(secondWords[0]?.text ?? '');
    await advanceAudio(page, midWordMs(page1Second, 2));
    await expect(activeWord(page)).toHaveText(secondWords[2]?.text ?? '');

    const beforeEnd = await getAudioSnapshot(page);
    await triggerAudioEnded(page);
    await expect(primaryButton(page, 'Listen to this page')).toBeVisible();
    await expect(activeWord(page)).toHaveCount(0);
    const ended = await getAudioSnapshot(page);
    expect(ended).toMatchObject({
      playCalls: beforeEnd.playCalls,
      paused: true,
    });
    await expect(page).toHaveURL((url) => url.pathname === `${storyPath}/page-1`);
    await expect(page).toHaveTitle(`${storyBook.title} · Page 1 of 8 · Little Library`);
    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  test('pauses when the tab is hidden and stays paused on return until resumed', async ({
    page,
    baseURL,
  }) => {
    await installVisibilityStub(page);
    const health = trackPageHealth(page, baseURL);
    await page.goto(`${storyPath}/page-1`);
    await expect(page.getByText('Page 1 of 8', { exact: true })).toBeVisible();

    await primaryButton(page, 'Listen to this page').click();
    await expect(primaryButton(page, 'Pause narration')).toBeVisible();
    await advanceAudio(page, midWordMs(page1First, 3));
    const expectedWord = page1First.words[3]?.text ?? '';
    await expect(activeWord(page)).toHaveText(expectedWord);
    const beforeHide = await getAudioSnapshot(page);
    expect(beforeHide.paused).toBe(false);

    await setDocumentVisibility(page, 'hidden');
    await expect(primaryButton(page, 'Resume narration')).toBeVisible();
    const hidden = await getAudioSnapshot(page);
    expect(hidden.paused).toBe(true);
    expect(hidden.playCalls).toBe(beforeHide.playCalls);
    expect(hidden.pauseCalls).toBeGreaterThan(beforeHide.pauseCalls);
    await expect(activeWord(page)).toHaveText(expectedWord);

    await setDocumentVisibility(page, 'visible');
    await page.waitForTimeout(150);
    await expect(primaryButton(page, 'Resume narration')).toBeVisible();
    const returned = await getAudioSnapshot(page);
    expect(returned.paused).toBe(true);
    expect(returned.playCalls).toBe(beforeHide.playCalls);
    await expect(activeWord(page)).toHaveText(expectedWord);

    await primaryButton(page, 'Resume narration').click();
    await expect(primaryButton(page, 'Pause narration')).toBeVisible();
    await expect
      .poll(async () => (await getAudioSnapshot(page)).playCalls)
      .toBe(beforeHide.playCalls + 1);
    const resumed = await getAudioSnapshot(page);
    expect(resumed.paused).toBe(false);
    await expect(activeWord(page)).toHaveText(expectedWord);
    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  test('Sound mutes and stops playback, persists across reload, and unmute does not auto-start', async ({
    page,
    baseURL,
  }) => {
    const health = trackPageHealth(page, baseURL);
    await page.goto(`${storyPath}/page-1`);
    await expect(page.getByText('Page 1 of 8', { exact: true })).toBeVisible();
    await expect(primaryButton(page, 'Listen to this page')).toBeEnabled();

    await primaryButton(page, 'Listen to this page').click();
    await expect(primaryButton(page, 'Pause narration')).toBeVisible();
    await advanceAudio(page, midWordMs(page1First, 2));
    await expect(activeWord(page)).toHaveText(page1First.words[2]?.text ?? '');

    const soundButton = page.getByRole('button', { name: /^Sound (On|Off)$/ });
    await expect(soundButton).toHaveAttribute('aria-pressed', 'true');
    await soundButton.click();
    await expect(soundButton).toHaveAttribute('aria-pressed', 'false');
    await expect(soundButton).toContainText('Off');
    await expect(primaryButton(page, 'Listen to this page')).toBeDisabled();
    await expect(
      page.getByRole('button', { name: 'Replay this page from the start', exact: true }),
    ).toBeDisabled();
    await expect(activeWord(page)).toHaveCount(0);

    const muted = await getAudioSnapshot(page);
    expect(muted.paused).toBe(true);
    expect(muted.muted).toBe(true);
    expect(muted.playCalls).toBe(1);
    expect(await page.evaluate((key) => localStorage.getItem(key), SOUND_KEY)).toBe(
      '{"version":1,"enabled":false}',
    );

    await page.reload();
    await expect(page.getByText('Page 1 of 8', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Sound (On|Off)$/ })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    await expect(primaryButton(page, 'Listen to this page')).toBeDisabled();
    await page.waitForTimeout(150);
    expect(await getAudioSnapshot(page)).toMatchObject({
      created: 0,
      playCalls: 0,
      src: '',
    });

    await page.getByRole('button', { name: /^Sound (On|Off)$/ }).click();
    await expect(page.getByRole('button', { name: /^Sound (On|Off)$/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(primaryButton(page, 'Listen to this page')).toBeEnabled();
    await page.waitForTimeout(150);
    const unmuted = await getAudioSnapshot(page);
    expect(unmuted).toMatchObject({
      created: 1,
      playCalls: 0,
      paused: true,
      muted: false,
      src: '',
    });
    await expect(primaryButton(page, 'Listen to this page')).toBeVisible();
    expect(await page.evaluate((key) => localStorage.getItem(key), SOUND_KEY)).toBe(
      '{"version":1,"enabled":true}',
    );

    await primaryButton(page, 'Listen to this page').click();
    await expect(primaryButton(page, 'Pause narration')).toBeVisible();
    await expect
      .poll(async () => (await getAudioSnapshot(page)).src)
      .toBe(clipUrlForSentence(page1First));
    expect((await getAudioSnapshot(page)).playCalls).toBe(1);
    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  test('navigation and browser history stop old narration and reset highlights', async ({
    page,
    baseURL,
  }) => {
    const health = trackPageHealth(page, baseURL);
    await page.goto(`${storyPath}/page-1`);
    await expect(page.getByText('Page 1 of 8', { exact: true })).toBeVisible();

    await primaryButton(page, 'Listen to this page').click();
    await expect(primaryButton(page, 'Pause narration')).toBeVisible();
    await advanceAudio(page, midWordMs(page1First, 3));
    await expect(activeWord(page)).toHaveText(page1First.words[3]?.text ?? '');
    const firstPlay = await getAudioSnapshot(page);

    await page.getByRole('link', { name: 'Next', exact: true }).click();
    await expect(page).toHaveURL((url) => url.pathname === `${storyPath}/page-2`);
    await expect(page.getByText('Page 2 of 8', { exact: true })).toBeVisible();
    await expect
      .poll(async () => (await getAudioSnapshot(page)).src)
      .toBe(clipUrlForSentence(page2First));
    await expect(activeWord(page)).toHaveText(page2First.words[0]?.text ?? '');
    const afterNext = await getAudioSnapshot(page);
    expect(afterNext.playCalls).toBe(firstPlay.playCalls + 1);
    expect(afterNext.pauseCalls).toBeGreaterThan(firstPlay.pauseCalls);
    expect(afterNext.currentTimeMs).toBe(0);

    await page.getByRole('link', { name: 'Back', exact: true }).click();
    await expect(page).toHaveURL((url) => url.pathname === `${storyPath}/page-1`);
    await expect
      .poll(async () => (await getAudioSnapshot(page)).src)
      .toBe(clipUrlForSentence(page1First));
    await expect(activeWord(page)).toHaveText(page1First.words[0]?.text ?? '');
    const afterBack = await getAudioSnapshot(page);
    expect(afterBack.playCalls).toBe(afterNext.playCalls + 1);

    await page.goBack();
    await expect(page).toHaveURL((url) => url.pathname === `${storyPath}/page-2`);
    await expect
      .poll(async () => (await getAudioSnapshot(page)).src)
      .toBe(clipUrlForSentence(page2First));
    await expect(activeWord(page)).toHaveText(page2First.words[0]?.text ?? '');
    const afterHistoryBack = await getAudioSnapshot(page);
    expect(afterHistoryBack.playCalls).toBe(afterBack.playCalls + 1);

    await page.goForward();
    await expect(page).toHaveURL((url) => url.pathname === `${storyPath}/page-1`);
    await expect
      .poll(async () => (await getAudioSnapshot(page)).src)
      .toBe(clipUrlForSentence(page1First));
    await expect(activeWord(page)).toHaveText(page1First.words[0]?.text ?? '');
    const afterHistoryForward = await getAudioSnapshot(page);
    expect(afterHistoryForward.playCalls).toBe(afterHistoryBack.playCalls + 1);

    await page.getByRole('link', { name: 'Back', exact: true }).click();
    await expect(page).toHaveURL((url) => url.pathname === storyPath);
    await expect(page.getByRole('heading', { level: 1, name: coverTitle })).toBeVisible();
    await expect(primaryButton(page, 'Listen to this page')).toBeVisible();
    const onCover = await getAudioSnapshot(page);
    expect(onCover).toMatchObject({
      paused: true,
      src: '',
      currentTimeMs: 0,
    });
    expect(onCover.playCalls).toBe(afterHistoryForward.playCalls);
    await page.waitForTimeout(150);
    expect((await getAudioSnapshot(page)).playCalls).toBe(afterHistoryForward.playCalls);
    await expect(activeWord(page)).toHaveCount(0);

    await page.getByRole('link', { name: 'Back to library', exact: true }).click();
    await expect(page).toHaveURL((url) => url.pathname === '/');
    await expect(primaryButton(page, 'Listen to this page')).toHaveCount(0);
    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  test('shows calm status for blocked and missing clips and retries via Listen', async ({
    page,
    baseURL,
  }) => {
    const health = trackPageHealth(page, baseURL);
    await page.goto(`${storyPath}/page-1`);
    await expect(page.getByText('Page 1 of 8', { exact: true })).toBeVisible();

    await queueAudioPlayFailure(page, { kind: 'reject', name: 'NotAllowedError' });
    await primaryButton(page, 'Listen to this page').click();
    await expect(page.getByRole('status')).toHaveText(ERROR_COPY);
    await expect(primaryButton(page, 'Listen to this page')).toBeEnabled();
    await expect(page.getByRole('button', { name: 'Pause narration' })).toHaveCount(0);
    await expect(activeWord(page)).toHaveCount(0);
    const blocked = await getAudioSnapshot(page);
    expect(blocked.paused).toBe(true);
    expect(blocked.playCalls).toBe(1);
    expect(blocked.src).toBe(clipUrlForSentence(page1First));

    await primaryButton(page, 'Listen to this page').click();
    await expect(primaryButton(page, 'Pause narration')).toBeVisible();
    await expect(page.getByRole('status')).toHaveCount(0);
    await expect(activeWord(page)).toHaveText(page1First.words[0]?.text ?? '');
    expect((await getAudioSnapshot(page)).playCalls).toBe(2);

    await queueAudioPlayFailure(page, { kind: 'error', code: 4 });
    await page
      .getByRole('button', { name: 'Replay this page from the start', exact: true })
      .click();
    await expect(page.getByRole('status')).toHaveText(ERROR_COPY);
    await expect(primaryButton(page, 'Listen to this page')).toBeEnabled();
    await expect(activeWord(page)).toHaveCount(0);
    const missing = await getAudioSnapshot(page);
    expect(missing.error).toEqual({ code: 4 });
    expect(missing.paused).toBe(true);
    expect(missing.playCalls).toBe(3);

    await clearAudioPlayFailures(page);
    await primaryButton(page, 'Listen to this page').click();
    await expect(primaryButton(page, 'Pause narration')).toBeVisible();
    await expect(page.getByRole('status')).toHaveCount(0);
    await expect(activeWord(page)).toHaveText(page1First.words[0]?.text ?? '');
    await expect
      .poll(async () => (await getAudioSnapshot(page)).src)
      .toBe(clipUrlForSentence(page1First));
    const retried = await getAudioSnapshot(page);
    expect(retried.playCalls).toBe(4);
    expect(retried.paused).toBe(false);
    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
    expect(health.thirdPartyRequests).toEqual([]);
  });
});
