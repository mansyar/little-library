import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import {
  getAudioSnapshot,
  installAudioStub,
  installVisibilityStub,
  setDocumentVisibility,
} from './audio-fixtures';
import {
  PROGRESS_KEY,
  expectMinimumTargetSizes,
  expectNoHorizontalOverflow,
  swipeStageLeft,
  storyPath,
  trackPageHealth,
} from './reader-fixtures';

interface TapMomentFixture {
  readonly id: string;
  readonly cue: string;
  readonly response: string;
  readonly caption: string;
  readonly accessibleLabel: string;
}

interface ManifestPageFixture {
  readonly kind: 'cover' | 'story' | 'end';
  readonly id: string;
  readonly tapMoment?: TapMomentFixture;
}

interface StoryManifestFixture {
  readonly pages: readonly ManifestPageFixture[];
}

const storyManifest = JSON.parse(
  readFileSync(join(process.cwd(), 'stories', 'tortoise-and-hare', 'book.json'), 'utf8'),
) as StoryManifestFixture;
const storyPageFixtures = storyManifest.pages.filter((entry) => entry.kind === 'story');

const visualKeysByPage = [
  'butterfly-flutter',
  'bluebird-bob-notes',
  'daisy-sway-petals',
  'oak-leaf-drift',
  'snail-peek-sparkles',
  'bell-flower-swing-rings',
  'daisy-basket-shower',
  'clover-glow-sparkles',
] as const;

const calmKindsByPage = [
  'static',
  'held',
  'static',
  'held',
  'held',
  'held',
  'static',
  'held',
] as const;

function tapMomentFor(pageNumber: number): TapMomentFixture {
  const fixture = storyPageFixtures[pageNumber - 1];
  if (fixture?.tapMoment === undefined) {
    throw new Error(`Fixture manifest is missing tapMoment for page ${pageNumber}`);
  }
  return fixture.tapMoment;
}

function pagePath(pageNumber: number): string {
  return `${storyPath}/page-${pageNumber}`;
}

type CueAudioMode = 'ok' | 'throw' | 'reject-resume';

interface CueAudioStubSnapshot {
  readonly created: number;
  readonly resumeCalls: number;
  readonly oscillatorCalls: number;
  readonly gainCalls: number;
  readonly starts: number;
  readonly scheduledStops: number;
  readonly cancelStops: number;
  readonly connects: number;
  readonly disconnects: number;
  readonly closeCalls: number;
}

interface CueAudioStubApi {
  snapshot(): CueAudioStubSnapshot;
  setMode(mode: CueAudioMode): void;
}

/**
 * Deterministic Web Audio stand-in installed before app code runs. The cue
 * engine's AudioContext is created lazily on tap and resumes asynchronously
 * from its initial suspended state, mirroring a browser gesture unlock.
 */
function installCueAudioStubScript(): void {
  const state = {
    mode: 'ok' as CueAudioMode,
    created: 0,
    resumeCalls: 0,
    oscillatorCalls: 0,
    gainCalls: 0,
    starts: 0,
    scheduledStops: 0,
    cancelStops: 0,
    connects: 0,
    disconnects: 0,
    closeCalls: 0,
  };

  class FakeCueParam {
    value = 0;

    setValueAtTime(value: number): void {
      this.value = value;
    }

    linearRampToValueAtTime(value: number): void {
      this.value = value;
    }
  }

  class FakeCueGain {
    readonly gain = new FakeCueParam();

    connect(): void {
      state.connects += 1;
    }

    disconnect(): void {
      state.disconnects += 1;
    }
  }

  class FakeCueOscillator {
    readonly frequency = new FakeCueParam();
    type = 'sine';

    connect(): void {
      state.connects += 1;
    }

    disconnect(): void {
      state.disconnects += 1;
    }

    start(): void {
      state.starts += 1;
    }

    stop(when?: number): void {
      if (typeof when === 'number') {
        state.scheduledStops += 1;
      } else {
        state.cancelStops += 1;
      }
    }
  }

  class FakeAudioContext {
    currentTime = 0;
    state: 'suspended' | 'running' | 'closed' = 'suspended';
    readonly destination = {};

    constructor() {
      if (state.mode === 'throw') {
        throw new Error('AudioContext unavailable');
      }
      state.created += 1;
    }

    resume(): Promise<void> {
      state.resumeCalls += 1;
      if (state.mode === 'reject-resume') {
        return Promise.reject(new Error('AudioContext resume rejected'));
      }
      this.state = 'running';
      return Promise.resolve();
    }

    createOscillator(): FakeCueOscillator {
      state.oscillatorCalls += 1;
      return new FakeCueOscillator();
    }

    createGain(): FakeCueGain {
      state.gainCalls += 1;
      return new FakeCueGain();
    }

    close(): Promise<void> {
      state.closeCalls += 1;
      this.state = 'closed';
      return Promise.resolve();
    }
  }

  Object.defineProperty(window, 'AudioContext', {
    configurable: true,
    writable: true,
    value: FakeAudioContext,
  });

  const api: CueAudioStubApi = {
    snapshot() {
      return {
        created: state.created,
        resumeCalls: state.resumeCalls,
        oscillatorCalls: state.oscillatorCalls,
        gainCalls: state.gainCalls,
        starts: state.starts,
        scheduledStops: state.scheduledStops,
        cancelStops: state.cancelStops,
        connects: state.connects,
        disconnects: state.disconnects,
        closeCalls: state.closeCalls,
      };
    },
    setMode(mode) {
      state.mode = mode;
    },
  };
  (window as unknown as { __cueAudioStub: CueAudioStubApi }).__cueAudioStub = api;
}

async function installCueAudioStub(page: Page): Promise<void> {
  await page.addInitScript(installCueAudioStubScript);
}

async function getCueSnapshot(page: Page): Promise<CueAudioStubSnapshot> {
  return page.evaluate(() =>
    (window as unknown as { __cueAudioStub: CueAudioStubApi }).__cueAudioStub.snapshot(),
  );
}

async function setCueMode(page: Page, mode: CueAudioMode): Promise<void> {
  await page.evaluate(
    (nextMode) =>
      (window as unknown as { __cueAudioStub: CueAudioStubApi }).__cueAudioStub.setMode(nextMode),
    mode,
  );
}

async function observeStatusMutations(page: Page): Promise<void> {
  await page.evaluate(() => {
    const target = document.querySelector('[data-story-tap-status]');
    if (!(target instanceof HTMLElement)) {
      throw new Error('Story tap status region is missing');
    }
    const store = window as unknown as {
      __statusMutations?: number;
      __statusObserver?: MutationObserver;
    };
    store.__statusObserver?.disconnect();
    store.__statusMutations = 0;
    const observer = new MutationObserver((records) => {
      store.__statusMutations = (store.__statusMutations ?? 0) + records.length;
    });
    observer.observe(target, {
      characterData: true,
      childList: true,
      subtree: true,
    });
    store.__statusObserver = observer;
  });
}

async function readStatusMutations(page: Page): Promise<number> {
  return page.evaluate(
    () => (window as unknown as { __statusMutations?: number }).__statusMutations ?? 0,
  );
}

interface HotspotActivationSnapshot {
  readonly active: string | null;
  readonly calmVariant: string | null;
  readonly className: string | null;
  readonly visualPart: string | null;
}

async function activateHotspotSynchronously(page: Page): Promise<HotspotActivationSnapshot> {
  return page.locator('[data-hotspot-button]').evaluate(async (element) => {
    const button = element as HTMLElement;
    button.click();
    await Promise.resolve();
    await Promise.resolve();
    const response = document.querySelector('[data-hotspot-response]');
    return {
      active: button.getAttribute('data-hotspot-active'),
      calmVariant: response?.getAttribute('data-hotspot-calm-variant') ?? null,
      className: response?.getAttribute('class') ?? null,
      visualPart: response?.getAttribute('data-hotspot-visual-part') ?? null,
    };
  });
}

async function activateHotspotTwiceSynchronously(
  page: Page,
): Promise<{ first: CueAudioStubSnapshot; second: CueAudioStubSnapshot }> {
  return page.locator('[data-hotspot-button]').evaluate(async (element) => {
    const button = element as HTMLElement;
    const stub = (window as unknown as { __cueAudioStub: CueAudioStubApi }).__cueAudioStub;
    const flush = async (): Promise<void> => {
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    };
    button.click();
    await flush();
    const first = stub.snapshot();
    button.click();
    await flush();
    const second = stub.snapshot();
    return { first, second };
  });
}

async function activateHotspotThenNavigate(
  page: Page,
): Promise<{ before: CueAudioStubSnapshot; active: string | null }> {
  return page.locator('[data-hotspot-button]').evaluate(async (element) => {
    const button = element as HTMLElement;
    const stub = (window as unknown as { __cueAudioStub: CueAudioStubApi }).__cueAudioStub;
    const flush = async (): Promise<void> => {
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    };
    button.click();
    await flush();
    const before = stub.snapshot();
    const active = button.getAttribute('data-hotspot-active');
    const next = [...document.querySelectorAll('.story-controls a')].find(
      (link) => link.textContent?.trim() === 'Next',
    );
    if (!(next instanceof HTMLElement)) {
      throw new Error('Next control is missing');
    }
    next.click();
    await flush();
    return { before, active };
  });
}

test.describe('tap-to-discover hotspots', () => {
  test.beforeEach(async ({ page }) => {
    await installCueAudioStub(page);
  });

  test('renders one labelled native hotspot and caption on every story page, none on cover or end', async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(120_000);
    const health = trackPageHealth(page, baseURL);

    for (let pageNumber = 1; pageNumber <= 8; pageNumber += 1) {
      const tapMoment = tapMomentFor(pageNumber);
      const pageId = `page-${pageNumber}`;
      await page.goto(pagePath(pageNumber));
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

      const button = page.locator('[data-hotspot-button]');
      await expect(button, pageId).toHaveCount(1);
      await expect(button, pageId).toHaveAttribute('type', 'button');
      await expect(button, pageId).toHaveAttribute('aria-label', tapMoment.accessibleLabel);
      await expect(button, pageId).toHaveAttribute(
        'aria-describedby',
        `story-tap-caption-${pageId}`,
      );
      await expect(button, pageId).toHaveAttribute('data-hotspot-page', pageId);
      await expect(page.locator(`#story-tap-caption-${pageId}`), pageId).toHaveText(
        tapMoment.caption,
      );
      await expect(page.locator(`#story-tap-caption-${pageId}`), pageId).toBeVisible();
      await expect(page.locator('.story-tap-caption'), pageId).toHaveCount(1);
      await expect(page.locator('[data-hotspot-button]'), pageId).toHaveAttribute(
        'data-hotspot-active',
        'false',
      );
      await expect(page.locator('[data-hotspot-cue]'), pageId).toHaveCount(1);
      await expect(page.locator('.tap-hotspot-layer'), pageId).toHaveAttribute(
        'data-hotspot-visual',
        visualKeysByPage[pageNumber - 1],
      );

      const hotspotArt = page.locator('svg.tap-hotspot-art');
      await expect(hotspotArt).toHaveAttribute('viewBox', '0 0 1600 1000');
      await expect(hotspotArt).toHaveAttribute('preserveAspectRatio', 'xMidYMid slice');
      await expect(hotspotArt).toHaveAttribute('aria-hidden', 'true');
      await expect(hotspotArt).toHaveAttribute('focusable', 'false');

      const box = await button.boundingBox();
      expect(box, pageId).not.toBeNull();
      expect(box?.width ?? 0, pageId).toBeGreaterThanOrEqual(64);
      expect(box?.height ?? 0, pageId).toBeGreaterThanOrEqual(64);
      expect(box?.x ?? -1, pageId).toBeGreaterThanOrEqual(-1);
      expect(box?.y ?? -1, pageId).toBeGreaterThanOrEqual(-1);
      expect((box?.x ?? 0) + (box?.width ?? 0), pageId).toBeLessThanOrEqual(1281);
      expect((box?.y ?? 0) + (box?.height ?? 0), pageId).toBeLessThanOrEqual(801);
    }

    await page.goto(storyPath);
    await expect(page.locator('[data-hotspot-button]')).toHaveCount(0);
    await expect(page.locator('.story-tap-caption')).toHaveCount(0);
    await expect(page.locator('[data-story-tap-status]')).toHaveCount(0);

    await page.goto(`${storyPath}/end`);
    await expect(page.locator('[data-hotspot-button]')).toHaveCount(0);
    await expect(page.locator('.story-tap-caption')).toHaveCount(0);
    await expect(page.locator('[data-story-tap-status]')).toHaveCount(0);

    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  test('plays each page-specific response visual in normal and calm modes', async ({ page }) => {
    test.setTimeout(120_000);
    const health = trackPageHealth(page, undefined);

    for (let pageNumber = 1; pageNumber <= 8; pageNumber += 1) {
      const pageId = `page-${pageNumber}`;
      const visualKey = visualKeysByPage[pageNumber - 1] ?? '';
      await page.goto(pagePath(pageNumber));
      const button = page.locator('[data-hotspot-button]');
      await button.click();
      await expect(button, pageId).toHaveAttribute('data-hotspot-active', 'true');
      const response = page.locator('[data-hotspot-response]');
      await expect(response, pageId).toHaveCount(1);
      await expect(response, pageId).toHaveClass(new RegExp(`hotspot-response--${visualKey}\\b`));
      await expect(response, pageId).toHaveClass(/hotspot-response--running/);
      await expect(response, pageId).toHaveAttribute('data-hotspot-visual-part', visualKey);
      await expect(response, pageId).toHaveAttribute('data-hotspot-calm-variant', 'none');
      await expect(page.locator('[data-story-tap-status]'), pageId).toHaveText(
        tapMomentFor(pageNumber).caption,
      );
    }

    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (let pageNumber = 1; pageNumber <= 8; pageNumber += 1) {
      const pageId = `page-${pageNumber}`;
      const visualKey = visualKeysByPage[pageNumber - 1] ?? '';
      const calmKind = calmKindsByPage[pageNumber - 1] ?? 'static';
      await page.goto(pagePath(pageNumber));
      await expect(page.locator('html'), pageId).toHaveAttribute('data-calm', 'true');
      await expect(page.locator('.tap-hotspot-layer'), pageId).toHaveAttribute(
        'data-hotspot-calm',
        'true',
      );
      const activation = await activateHotspotSynchronously(page);
      expect(activation.active, pageId).toBe('true');
      expect(activation.className, pageId).toContain(`hotspot-response--${visualKey}`);
      expect(activation.className, pageId).toContain(`hotspot-response--calm-${calmKind}`);
      expect(activation.calmVariant, pageId).toBe(calmKind);
      expect(activation.visualPart, pageId).toBe(visualKey);
      await expect(page.locator('[data-hotspot-response]'), pageId).toHaveCount(0, {
        timeout: 1500,
      });
      await expect(page.locator('[data-hotspot-button]'), pageId).toHaveAttribute(
        'data-hotspot-active',
        'false',
      );
    }

    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  test('shows a visible cue with slow idle shimmer, focus ring and reduced-motion override', async ({
    page,
  }) => {
    const health = trackPageHealth(page, undefined);
    await page.goto(pagePath(3));
    const cue = page.locator('[data-hotspot-cue]');
    await expect(cue).toBeVisible();
    await expect(page.locator('[data-hotspot-cue] .hotspot-cue__mark')).toHaveCount(1);
    await expect(page.locator('[data-hotspot-cue] .hotspot-cue__ring')).toHaveCount(2);

    const cueMotion = await page.evaluate(() => {
      const glow = document.querySelector('.hotspot-cue__glow');
      const shimmer = document.querySelector('.hotspot-cue__shimmer');
      if (!(glow instanceof SVGElement) || !(shimmer instanceof SVGElement)) {
        throw new Error('Hotspot cue marks are missing');
      }
      const glowStyle = getComputedStyle(glow);
      const shimmerStyle = getComputedStyle(shimmer);
      return {
        glowDirection: glowStyle.animationDirection,
        glowDuration: glowStyle.animationDuration,
        glowIteration: glowStyle.animationIterationCount,
        glowName: glowStyle.animationName,
        shimmerName: shimmerStyle.animationName,
      };
    });
    expect(cueMotion.glowName).toBe('hotspot-cue-glow');
    expect(cueMotion.shimmerName).toBe('hotspot-cue-ring');
    expect(cueMotion.glowIteration).toBe('infinite');
    expect(cueMotion.glowDirection).toBe('alternate');
    expect(cueMotion.glowDuration).toBe('6s');

    let hotspotFocused = false;
    for (let attempt = 0; attempt < 12; attempt += 1) {
      await page.keyboard.press('Tab');
      hotspotFocused = await page.evaluate(
        () => document.activeElement?.hasAttribute('data-hotspot-button') === true,
      );
      if (hotspotFocused) {
        break;
      }
    }
    expect(hotspotFocused).toBe(true);
    const focusStyle = await page.evaluate(() => {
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
    expect(focusStyle?.outlineStyle).toBe('solid');
    expect(focusStyle?.outlineWidth ?? 0).toBeGreaterThanOrEqual(3);
    expect(focusStyle?.outlineColor).not.toBe('rgba(0, 0, 0, 0)');

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'true');
    await expect
      .poll(() =>
        page.evaluate(() => {
          const glow = document.querySelector('.hotspot-cue__glow');
          const shimmer = document.querySelector('.hotspot-cue__shimmer');
          if (!(glow instanceof SVGElement) || !(shimmer instanceof SVGElement)) {
            return '';
          }
          return `${getComputedStyle(glow).animationName}|${getComputedStyle(shimmer).animationName}`;
        }),
      )
      .toBe('none|none');

    const calmActivation = await activateHotspotSynchronously(page);
    expect(calmActivation.active).toBe('true');
    expect(calmActivation.className).toContain('hotspot-response--calm-static');
    expect(calmActivation.calmVariant).toBe('static');
    await expect(page.locator('[data-hotspot-response]')).toHaveCount(0, { timeout: 1500 });
    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  test('stops an active response when calm mode turns on without auto-replaying', async ({
    page,
  }) => {
    await page.goto(pagePath(3));
    const button = page.locator('[data-hotspot-button]');
    await button.click();
    await expect(button).toHaveAttribute('data-hotspot-active', 'true');
    await expect(page.locator('[data-hotspot-response]')).toHaveCount(1);

    const startsBeforeCalm = (await getCueSnapshot(page)).starts;
    await page.locator('[data-calm-toggle]').click();
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'true');
    await expect(page.locator('.tap-hotspot-layer')).toHaveAttribute('data-hotspot-calm', 'true');
    await expect(page.locator('[data-hotspot-response]')).toHaveCount(0);
    await expect(button).toHaveAttribute('data-hotspot-active', 'false');
    await page.waitForTimeout(200);
    await expect(page.locator('[data-hotspot-response]')).toHaveCount(0);
    expect((await getCueSnapshot(page)).starts).toBe(startsBeforeCalm);

    await button.click();
    await expect(page.locator('[data-hotspot-response]')).toHaveClass(
      /hotspot-response--calm-static/,
    );
    await expect(page.locator('[data-hotspot-response]')).toHaveCount(0, { timeout: 1500 });
  });

  test('re-announces the caption and restarts the response on repeat without route, progress or narration side effects', async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(60_000);
    await installAudioStub(page);
    const health = trackPageHealth(page, baseURL);
    await page.goto(pagePath(1));
    await expect(page.getByText('Page 1 of 8', { exact: true })).toBeVisible();

    const tapMoment = tapMomentFor(1);
    const caption = tapMoment.caption;
    const status = page.locator('[data-story-tap-status]');
    await expect(status).toHaveAttribute('aria-live', 'polite');
    await expect(status).toHaveAttribute('aria-atomic', 'true');
    await observeStatusMutations(page);

    const progressBefore = await page.evaluate((key) => localStorage.getItem(key), PROGRESS_KEY);
    const historyBefore = await page.evaluate(() => history.length);
    const button = page.locator('[data-hotspot-button]');
    const response = page.locator('[data-hotspot-response]');

    await button.click();
    await expect(status).toHaveText(caption);
    await expect(response).toHaveCount(1);
    await expect(button).toHaveAttribute('data-hotspot-active', 'true');

    await page.evaluate(() => {
      (window as unknown as { __statusMutations?: number }).__statusMutations = 0;
    });
    await button.click();
    await expect.poll(() => readStatusMutations(page), { timeout: 2000 }).toBeGreaterThanOrEqual(2);
    await expect(status).toHaveText(caption);
    await expect(response).toHaveCount(1);
    await expect(response).toHaveClass(/hotspot-response--butterfly-flutter/);
    await expect(button).toHaveAttribute('data-hotspot-active', 'true');

    await expect(response).toHaveCount(0, { timeout: 4000 });
    await expect(button).toHaveAttribute('data-hotspot-active', 'false');
    await button.click();
    await expect(response).toHaveCount(1);
    await expect(button).toHaveAttribute('data-hotspot-active', 'true');

    expect(page.url()).toContain(pagePath(1));
    expect(await page.evaluate(() => history.length)).toBe(historyBefore);
    expect(await page.evaluate((key) => localStorage.getItem(key), PROGRESS_KEY)).toBe(
      progressBefore,
    );
    expect((await getAudioSnapshot(page)).playCalls).toBe(0);
    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  test('gates the synthesized cue on Sound, unlocks it on tap and cancels it on repeat taps', async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(60_000);
    await installAudioStub(page);
    const health = trackPageHealth(page, baseURL);
    await page.goto(pagePath(3));
    let snapshot = await getCueSnapshot(page);
    expect(snapshot.created).toBe(0);
    expect(snapshot.starts).toBe(0);
    expect(snapshot.resumeCalls).toBe(0);

    const soundOn = page.getByRole('button', { name: 'Sound On', exact: true });
    await soundOn.click();
    const soundOff = page.getByRole('button', { name: 'Sound Off', exact: true });
    await expect(soundOff).toHaveAttribute('aria-pressed', 'false');

    const button = page.locator('[data-hotspot-button]');
    await button.click();
    await expect(button).toHaveAttribute('data-hotspot-active', 'true');
    await expect(page.locator('[data-hotspot-response]')).toHaveCount(1);
    await expect(page.locator('[data-story-tap-status]')).toHaveText(tapMomentFor(3).caption);
    snapshot = await getCueSnapshot(page);
    expect(snapshot.created).toBe(0);
    expect(snapshot.resumeCalls).toBe(0);
    expect(snapshot.oscillatorCalls).toBe(0);
    await expect(page.locator('[data-hotspot-response]')).toHaveCount(0, { timeout: 4000 });

    await soundOff.click();
    await expect(page.getByRole('button', { name: 'Sound On', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    const repeated = await activateHotspotTwiceSynchronously(page);
    expect(repeated.first.created).toBe(1);
    expect(repeated.first.resumeCalls).toBeGreaterThanOrEqual(1);
    expect(repeated.first.starts).toBeGreaterThan(0);
    expect(repeated.second.created).toBe(1);
    expect(repeated.second.starts).toBeGreaterThan(repeated.first.starts);
    expect(repeated.second.cancelStops).toBeGreaterThanOrEqual(repeated.first.starts);
    await expect(button).toHaveAttribute('data-hotspot-active', 'true');
    expect((await getAudioSnapshot(page)).playCalls).toBe(0);
    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  test('stays silent and error-free when AudioContext is missing', async ({ page, baseURL }) => {
    test.setTimeout(60_000);
    await page.addInitScript(() => {
      Object.defineProperty(window, 'AudioContext', {
        configurable: true,
        writable: true,
        value: undefined,
      });
    });
    const health = trackPageHealth(page, baseURL);
    await page.goto(pagePath(3));
    const button = page.locator('[data-hotspot-button]');
    await button.click();
    await expect(button).toHaveAttribute('data-hotspot-active', 'true');
    await expect(page.locator('[data-hotspot-response]')).toHaveCount(1);
    await expect(page.locator('[data-story-tap-status]')).toHaveText(tapMomentFor(3).caption);
    expect((await getCueSnapshot(page)).created).toBe(0);
    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  test('swallows AudioContext construction and resume failures', async ({ page, baseURL }) => {
    test.setTimeout(60_000);
    const health = trackPageHealth(page, baseURL);
    await page.goto(pagePath(3));
    await setCueMode(page, 'throw');
    await page.locator('[data-hotspot-button]').click();
    await expect(page.locator('[data-hotspot-button]')).toHaveAttribute(
      'data-hotspot-active',
      'true',
    );
    await expect(page.locator('[data-hotspot-response]')).toHaveCount(1);
    expect((await getCueSnapshot(page)).created).toBe(0);

    await page.goto(pagePath(3));
    await setCueMode(page, 'reject-resume');
    await page.locator('[data-hotspot-button]').click();
    await expect(page.locator('[data-hotspot-button]')).toHaveAttribute(
      'data-hotspot-active',
      'true',
    );
    await expect(page.locator('[data-hotspot-response]')).toHaveCount(1);
    await expect
      .poll(async () => (await getCueSnapshot(page)).resumeCalls, { timeout: 2000 })
      .toBeGreaterThanOrEqual(1);
    const rejected = await getCueSnapshot(page);
    expect(rejected.created).toBe(1);
    expect(rejected.starts).toBe(0);
    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  test('cancels cue and response on hidden tab, page change, history change and Read again', async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(60_000);
    await installVisibilityStub(page);
    const health = trackPageHealth(page, baseURL);
    await page.goto(pagePath(3));
    const button = page.locator('[data-hotspot-button]');
    const beforeHidden = await getCueSnapshot(page);
    const hiddenStart = await button.evaluate(async (element) => {
      const target = element as HTMLElement;
      const stub = (window as unknown as { __cueAudioStub: CueAudioStubApi }).__cueAudioStub;
      const visibility = (
        window as unknown as { __visibilityStub: { set(next: 'hidden' | 'visible'): void } }
      ).__visibilityStub;
      target.click();
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
      const before = stub.snapshot();
      visibility.set('hidden');
      return before;
    });
    expect(hiddenStart.starts).toBeGreaterThan(beforeHidden.starts);
    await expect(button).toHaveAttribute('data-hotspot-active', 'false');
    await expect(page.locator('[data-hotspot-response]')).toHaveCount(0);
    const hidden = await getCueSnapshot(page);
    expect(hidden.cancelStops).toBeGreaterThan(hiddenStart.cancelStops);

    await setDocumentVisibility(page, 'visible');
    await page.waitForTimeout(150);
    await expect(button).toHaveAttribute('data-hotspot-active', 'false');
    await expect(page.locator('[data-hotspot-response]')).toHaveCount(0);
    expect((await getCueSnapshot(page)).starts).toBe(hidden.starts);

    const navigationStart = await activateHotspotThenNavigate(page);
    expect(navigationStart.active).toBe('true');
    expect(navigationStart.before.starts).toBeGreaterThan(hidden.starts);
    await expect(page).toHaveURL(pagePath(4));
    await expect(page.locator('[data-hotspot-button]')).toHaveAttribute(
      'data-hotspot-page',
      'page-4',
    );
    await expect(page.locator('[data-hotspot-button]')).toHaveAttribute(
      'data-hotspot-active',
      'false',
    );
    await expect(page.locator('[data-hotspot-response]')).toHaveCount(0);
    const afterNext = await getCueSnapshot(page);
    expect(afterNext.cancelStops).toBeGreaterThan(navigationStart.before.cancelStops);
    expect(afterNext.closeCalls).toBeGreaterThan(navigationStart.before.closeCalls);

    const beforeBack = await getCueSnapshot(page);
    const backStart = await page.locator('[data-hotspot-button]').evaluate(async (element) => {
      const target = element as HTMLElement;
      const stub = (window as unknown as { __cueAudioStub: CueAudioStubApi }).__cueAudioStub;
      target.click();
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
      const before = stub.snapshot();
      window.history.back();
      return before;
    });
    expect(backStart.starts).toBeGreaterThan(beforeBack.starts);
    await expect(page).toHaveURL(pagePath(3));
    await expect(page.locator('[data-hotspot-button][data-hotspot-page="page-3"]')).toHaveCount(1);
    await expect(page.locator('[data-hotspot-response]')).toHaveCount(0);
    const afterBack = await getCueSnapshot(page);
    expect(afterBack.cancelStops).toBeGreaterThan(backStart.cancelStops);

    await page.goto(`${storyPath}/end`);
    await page.getByRole('link', { name: 'Read again' }).click();
    await expect(page).toHaveURL(storyPath);
    await expect(page.locator('[data-hotspot-button]')).toHaveCount(0);
    const progressAfterReadAgain = await page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key) ?? 'null') as unknown,
      PROGRESS_KEY,
    );
    const remainingStories =
      progressAfterReadAgain !== null &&
      typeof progressAfterReadAgain === 'object' &&
      'lastPageByStory' in progressAfterReadAgain &&
      typeof progressAfterReadAgain.lastPageByStory === 'object' &&
      progressAfterReadAgain.lastPageByStory !== null
        ? Object.keys(progressAfterReadAgain.lastPageByStory)
        : [];
    expect(remainingStories).toEqual([]);
    const afterReadAgain = await getCueSnapshot(page);
    expect(afterReadAgain.created).toBe(0);
    expect(afterReadAgain.starts).toBe(0);
    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  test('supports keyboard activation and arrow navigation, and ignores swipes starting on the hotspot', async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(60_000);
    const health = trackPageHealth(page, baseURL);
    await page.goto(pagePath(3));
    const button = page.locator('[data-hotspot-button]');
    await button.focus();
    await page.keyboard.press('Enter');
    await expect(button).toHaveAttribute('data-hotspot-active', 'true');
    await expect
      .poll(async () => (await getCueSnapshot(page)).starts, { timeout: 2000 })
      .toBeGreaterThan(0);
    const startsAfterEnter = (await getCueSnapshot(page)).starts;

    await page.keyboard.press('Space');
    await expect(button).toHaveAttribute('data-hotspot-active', 'true');
    await expect(page.locator('[data-hotspot-response]')).toHaveCount(1);
    await expect
      .poll(async () => (await getCueSnapshot(page)).starts, { timeout: 2000 })
      .toBeGreaterThan(startsAfterEnter);

    await page.keyboard.press('ArrowRight');
    await expect(page).toHaveURL(pagePath(4));
    await page.keyboard.press('ArrowLeft');
    await expect(page).toHaveURL(pagePath(3));

    await expect(page.locator('[data-hotspot-button][data-hotspot-page="page-3"]')).toHaveCount(1);
    const box = await page.locator('[data-hotspot-button]').boundingBox();
    expect(box).not.toBeNull();
    if (box === null) {
      throw new Error('Hotspot target has no bounding box');
    }
    const centerX = box.x + box.width / 2;
    const centerY = box.y + box.height / 2;
    await page.mouse.move(centerX, centerY);
    await page.mouse.down();
    await page.mouse.move(centerX - 170, centerY + 4, { steps: 10 });
    await page.mouse.up();
    await expect(page).toHaveURL(pagePath(3));

    await swipeStageLeft(page);
    await expect(page).toHaveURL(pagePath(4));
    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  test('keeps caption and hotspot target within budget across responsive viewports', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const viewports = [
      { height: 800, width: 1280 },
      { height: 768, width: 1024 },
      { height: 844, width: 390 },
    ];
    for (const viewport of viewports) {
      await page.setViewportSize(viewport);
      await page.goto(pagePath(3));
      await expectNoHorizontalOverflow(page);
      await expectMinimumTargetSizes(page);
      const box = await page.locator('[data-hotspot-button]').boundingBox();
      expect(box, `${viewport.width}x${viewport.height}`).not.toBeNull();
      expect(box?.width ?? 0).toBeGreaterThanOrEqual(64);
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(64);
      expect(box?.x ?? -1).toBeGreaterThanOrEqual(-1);
      expect(box?.y ?? -1).toBeGreaterThanOrEqual(-1);
      expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(viewport.width + 1);
      expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(viewport.height + 1);
    }
  });
});
