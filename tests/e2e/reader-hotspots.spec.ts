import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import {
  advanceAudio,
  getAudioSnapshot,
  installAudioStub,
  installVisibilityStub,
  midWordMs,
  queueAudioPlayFailure,
  sentencesForPage,
  setDocumentVisibility,
  SOUND_KEY,
  triggerAudioEnded,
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

interface TimerProbeEntry {
  readonly delay: number;
  readonly cleared: boolean;
  readonly fired: boolean;
  readonly live: boolean;
}

interface TimerProbeApi {
  snapshot(): TimerProbeEntry[];
  reset(): void;
  hold(minimumMs: number | null): void;
  fire(delay: number): number;
}

function installTimerProbeScript(stalledDelays: readonly number[]): void {
  const entries: Array<{
    handle: number;
    delay: number;
    cleared: boolean;
    fired: boolean;
    stalled: boolean;
    pending: (() => void) | null;
  }> = [];
  let stalledHandles = 0;
  const originalSetTimeout = window.setTimeout.bind(window);
  const originalClearTimeout = window.clearTimeout.bind(window);
  let holdMinimum: number | null = null;
  window.setTimeout = ((handler: TimerHandler, timeout?: number, ...args: unknown[]): number => {
    const requested = typeof timeout === 'number' ? timeout : 0;
    const entry: {
      handle: number;
      delay: number;
      cleared: boolean;
      fired: boolean;
      stalled: boolean;
      pending: (() => void) | null;
    } = {
      handle: 0,
      delay: requested,
      cleared: false,
      fired: false,
      stalled: false,
      pending: null,
    };
    if (typeof handler === 'function' && stalledDelays.includes(requested)) {
      stalledHandles -= 1;
      entry.handle = stalledHandles;
      entry.stalled = true;
      entry.pending = () => {
        (handler as (...params: unknown[]) => void)(...args);
      };
      entries.push(entry);
      return entry.handle;
    }
    const wrapped =
      typeof handler === 'function'
        ? (...callbackArgs: unknown[]): void => {
            entry.fired = true;
            (handler as (...params: unknown[]) => void)(...callbackArgs);
          }
        : handler;
    const actualTimeout = holdMinimum === null ? timeout : Math.max(requested, holdMinimum);
    const handle = originalSetTimeout(wrapped, actualTimeout, ...args);
    entry.handle = handle;
    entries.push(entry);
    return handle;
  }) as typeof setTimeout;
  window.clearTimeout = ((handle?: number): void => {
    const entry = entries.find((candidate) => candidate.handle === handle);
    if (entry !== undefined) {
      entry.cleared = true;
      if (entry.stalled) {
        entry.pending = null;
        return;
      }
    }
    originalClearTimeout(handle);
  }) as typeof clearTimeout;
  const api: TimerProbeApi = {
    snapshot() {
      return entries.map((entry) => ({
        delay: entry.delay,
        cleared: entry.cleared,
        fired: entry.fired,
        live: !entry.cleared && !entry.fired,
      }));
    },
    reset() {
      entries.length = 0;
    },
    hold(minimumMs: number | null) {
      holdMinimum = minimumMs;
    },
    fire(delay: number) {
      let fired = 0;
      const pendingEntries = entries.length;
      for (let index = 0; index < pendingEntries; index += 1) {
        const entry = entries[index];
        if (
          entry === undefined ||
          entry.delay !== delay ||
          !entry.stalled ||
          entry.cleared ||
          entry.fired
        ) {
          continue;
        }
        entry.fired = true;
        const pending = entry.pending;
        entry.pending = null;
        fired += 1;
        pending?.();
      }
      return fired;
    },
  };
  (window as unknown as { __timerProbe: TimerProbeApi }).__timerProbe = api;
}

async function installTimerProbe(page: Page, stalledDelays: readonly number[] = []): Promise<void> {
  await page.addInitScript(installTimerProbeScript, [...stalledDelays]);
}

async function fireStalledTimers(page: Page, delay: number): Promise<number> {
  return page.evaluate(
    (targetDelay) =>
      (window as unknown as { __timerProbe: TimerProbeApi }).__timerProbe.fire(targetDelay),
    delay,
  );
}

/**
 * Stretches only the requested cue cleanup timers so assertions can inspect
 * their pending state without racing slower worker scheduling.
 */
async function extendCueCleanupTimers(
  page: Page,
  delays: readonly number[],
  extraMs = 30_000,
): Promise<void> {
  await page.addInitScript(
    ({ targetDelays, extensionMs }) => {
      const originalSetTimeout = window.setTimeout.bind(window);
      window.setTimeout = ((
        handler: TimerHandler,
        timeout?: number,
        ...args: unknown[]
      ): number => {
        const adjusted =
          typeof timeout === 'number' && targetDelays.includes(timeout)
            ? timeout + extensionMs
            : timeout;
        return originalSetTimeout(handler, adjusted, ...args);
      }) as typeof setTimeout;
    },
    { targetDelays: [...delays], extensionMs: extraMs },
  );
}

async function setTimerHold(page: Page, minimumMs: number | null): Promise<void> {
  await page.evaluate((value) => {
    (window as unknown as { __timerProbe: TimerProbeApi }).__timerProbe.hold(value);
  }, minimumMs);
}

async function getHotspotTimers(page: Page, delay: number): Promise<TimerProbeEntry[]> {
  return page.evaluate(
    (targetDelay) =>
      (window as unknown as { __timerProbe: TimerProbeApi }).__timerProbe
        .snapshot()
        .filter((entry) => entry.delay === targetDelay),
    delay,
  );
}

async function installDeferredNarrationPlay(page: Page): Promise<void> {
  await page.evaluate(() => {
    const pending: Array<() => void> = [];
    const proto = window.Audio.prototype as Audio & { play(this: Audio): Promise<void> };
    const originalPlay = proto.play;
    proto.play = function deferredPlay(this: Audio): Promise<void> {
      void originalPlay.call(this).catch(() => {});
      return new Promise<void>((resolve) => {
        pending.push(resolve);
      });
    };
    (
      window as unknown as {
        __deferredNarrationPlay: { release(): void; pending(): number };
      }
    ).__deferredNarrationPlay = {
      release() {
        for (const resolve of pending.splice(0)) {
          resolve();
        }
      },
      pending() {
        return pending.length;
      },
    };
  });
}

async function releaseDeferredNarrationPlay(page: Page): Promise<number> {
  return page.evaluate(() => {
    const deferred = (
      window as unknown as {
        __deferredNarrationPlay: { release(): void; pending(): number };
      }
    ).__deferredNarrationPlay;
    const count = deferred.pending();
    deferred.release();
    return count;
  });
}

interface NarrationIndependenceSnapshot {
  readonly audio: {
    readonly playCalls: number;
    readonly pauseCalls: number;
    readonly src: string;
    readonly currentTimeMs: number;
    readonly paused: boolean;
    readonly ended: boolean;
    readonly error: { readonly code: number } | null;
    readonly playHistory: readonly { readonly src: string; readonly atMs: number }[];
  };
  readonly cue: CueAudioStubSnapshot;
  readonly url: string;
  readonly historyLength: number;
  readonly progress: string | null;
  readonly soundPreference: string | null;
}

async function captureIndependenceSnapshot(page: Page): Promise<NarrationIndependenceSnapshot> {
  const audio = await getAudioSnapshot(page);
  const cue = await getCueSnapshot(page);
  return {
    audio: {
      playCalls: audio.playCalls,
      pauseCalls: audio.pauseCalls,
      src: audio.src,
      currentTimeMs: audio.currentTimeMs,
      paused: audio.paused,
      ended: audio.ended,
      error: audio.error,
      playHistory: audio.playHistory,
    },
    cue,
    url: page.url(),
    historyLength: await page.evaluate(() => history.length),
    progress: await page.evaluate((key) => localStorage.getItem(key), PROGRESS_KEY),
    soundPreference: await page.evaluate((key) => localStorage.getItem(key), SOUND_KEY),
  };
}

async function activateHotspotAndAssertIndependence(
  page: Page,
  pageNumber: number,
): Promise<{ before: NarrationIndependenceSnapshot; after: NarrationIndependenceSnapshot }> {
  const before = await captureIndependenceSnapshot(page);
  await page.locator('[data-hotspot-button]').click();
  await expect(page.locator('[data-hotspot-button]')).toHaveAttribute(
    'data-hotspot-active',
    'true',
  );
  await expect(page.locator('[data-hotspot-response]')).toHaveCount(1);
  await expect(page.locator('[data-story-tap-status]')).toHaveText(
    tapMomentFor(pageNumber).caption,
  );
  await expect
    .poll(async () => (await getCueSnapshot(page)).starts, { timeout: 2000 })
    .toBeGreaterThan(before.cue.starts);
  const after = await captureIndependenceSnapshot(page);
  expect(after.audio).toEqual(before.audio);
  expect(after.url).toBe(before.url);
  expect(after.historyLength).toBe(before.historyLength);
  expect(after.progress).toBe(before.progress);
  expect(after.soundPreference).toBe(before.soundPreference);
  expect(after.soundPreference).toBeNull();
  return { before, after };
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

async function observeResponseMounts(page: Page): Promise<void> {
  await page.evaluate(() => {
    const layer = document.querySelector('.tap-hotspot-layer');
    if (!(layer instanceof Element)) {
      throw new Error('Hotspot layer is missing');
    }
    const store = window as unknown as {
      __responseMounts?: number;
      __responseMountObserver?: MutationObserver;
    };
    store.__responseMountObserver?.disconnect();
    store.__responseMounts = 0;
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of Array.from(record.addedNodes)) {
          if (node instanceof Element && node.matches('[data-hotspot-response]')) {
            store.__responseMounts = (store.__responseMounts ?? 0) + 1;
          }
        }
      }
    });
    observer.observe(layer, { childList: true, subtree: true });
    store.__responseMountObserver = observer;
  });
}

async function readResponseMounts(page: Page): Promise<number> {
  return page.evaluate(
    () => (window as unknown as { __responseMounts?: number }).__responseMounts ?? 0,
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
    await extendCueCleanupTimers(page, [1440], 30_000);
    await installTimerProbe(page, [140]);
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
      expect(await fireStalledTimers(page, 140), pageId).toBe(1);
      await expect(page.locator('[data-hotspot-response]'), pageId).toHaveCount(0);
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
    await installTimerProbe(page, [140]);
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
    expect(await fireStalledTimers(page, 140)).toBe(1);
    await expect(page.locator('[data-hotspot-response]')).toHaveCount(0);
    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  test('stops an active response when calm mode turns on without auto-replaying', async ({
    page,
  }) => {
    await extendCueCleanupTimers(page, [1440], 30_000);
    await installTimerProbe(page, [140]);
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
    const response = page.locator('[data-hotspot-response]');
    await expect(response).toHaveCount(1);
    await expect(response).toHaveClass(/hotspot-response--calm-static/);
    expect(await fireStalledTimers(page, 140)).toBe(1);
    await expect(response).toHaveCount(0);
    await expect(button).toHaveAttribute('data-hotspot-active', 'false');
  });

  test('plays the full gentle cue motif in calm mode after the settle timer fires', async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(60_000);
    await installTimerProbe(page, [140, 600]);
    const health = trackPageHealth(page, baseURL);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(pagePath(6));
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'true');
    const button = page.locator('[data-hotspot-button]');
    const response = page.locator('[data-hotspot-response]');
    const before = await getCueSnapshot(page);

    const activation = await activateHotspotSynchronously(page);
    expect(activation.active).toBe('true');
    expect(activation.className).toContain('hotspot-response--calm-held');
    const started = await getCueSnapshot(page);
    expect(started.starts).toBeGreaterThan(before.starts);
    expect(started.oscillatorCalls).toBeGreaterThan(0);

    // Calm fade settles visuals at 140 ms; the 600 ms cue cleanup stays scheduled.
    expect(await fireStalledTimers(page, 140)).toBe(1);
    await expect(response).toHaveCount(0);
    await expect(button).toHaveAttribute('data-hotspot-active', 'false');
    const afterSettle = await getCueSnapshot(page);
    expect(afterSettle.cancelStops).toBe(started.cancelStops);
    expect(afterSettle.starts).toBe(started.starts);
    const cleanupTimers = await getHotspotTimers(page, 600);
    expect(cleanupTimers.length).toBe(1);
    expect(cleanupTimers[0]?.live).toBe(true);
    expect(cleanupTimers[0]?.cleared).toBe(false);

    // The cue's own cleanup timer completes the motif without cancel stops.
    expect(await fireStalledTimers(page, 600)).toBe(1);
    await expect
      .poll(async () => (await getCueSnapshot(page)).disconnects, { timeout: 2000 })
      .toBeGreaterThan(started.disconnects);
    const completed = await getCueSnapshot(page);
    expect(completed.cancelStops).toBe(started.cancelStops);
    const finishedTimers = await getHotspotTimers(page, 600);
    expect(finishedTimers[0]?.fired).toBe(true);
    expect(finishedTimers[0]?.live).toBe(false);
    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  test('stops the still-sounding calm cue tail on hidden without stale cleanup callbacks', async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(60_000);
    await installVisibilityStub(page);
    await installTimerProbe(page, [140, 600]);
    const health = trackPageHealth(page, baseURL);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(pagePath(6));
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'true');
    const button = page.locator('[data-hotspot-button]');
    const response = page.locator('[data-hotspot-response]');

    const activation = await activateHotspotSynchronously(page);
    expect(activation.active).toBe('true');
    const started = await getCueSnapshot(page);

    // Calm settle ends visuals at 140 ms while the 600 ms cue tail still sounds.
    expect(await fireStalledTimers(page, 140)).toBe(1);
    await expect(response).toHaveCount(0);
    await expect(button).toHaveAttribute('data-hotspot-active', 'false');
    const afterSettle = await getCueSnapshot(page);
    expect(afterSettle.cancelStops).toBe(started.cancelStops);
    const cleanupTimers = await getHotspotTimers(page, 600);
    expect(cleanupTimers).toHaveLength(1);
    expect(cleanupTimers[0]?.live).toBe(true);
    expect(cleanupTimers[0]?.cleared).toBe(false);

    await setDocumentVisibility(page, 'hidden');
    await expect
      .poll(async () => (await getCueSnapshot(page)).cancelStops, { timeout: 2000 })
      .toBeGreaterThan(afterSettle.cancelStops);
    const hidden = await getCueSnapshot(page);
    expect(hidden.starts).toBe(started.starts);
    expect(hidden.disconnects).toBeGreaterThan(afterSettle.disconnects);
    await expect(button).toHaveAttribute('data-hotspot-active', 'false');
    await expect(response).toHaveCount(0);
    await expect(page.locator('[data-story-tap-status]')).toHaveText('');
    const clearedTimers = await getHotspotTimers(page, 600);
    expect(clearedTimers[0]?.cleared).toBe(true);
    expect(clearedTimers[0]?.live).toBe(false);

    await page.waitForTimeout(700);
    expect((await getHotspotTimers(page, 600))[0]?.fired).toBe(false);

    await setDocumentVisibility(page, 'visible');
    await page.waitForTimeout(200);
    expect((await getCueSnapshot(page)).starts).toBe(started.starts);
    await button.click();
    await expect(button).toHaveAttribute('data-hotspot-active', 'true');
    await expect
      .poll(async () => (await getCueSnapshot(page)).starts, { timeout: 2000 })
      .toBeGreaterThan(started.starts);
    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  test('stops the calm cue tail on calm toggle, route change and repeat activation', async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(60_000);
    await extendCueCleanupTimers(page, [370, 460], 30_000);
    await installTimerProbe(page);
    const health = trackPageHealth(page, baseURL);
    await page.goto(pagePath(3));
    const button = page.locator('[data-hotspot-button]');
    const response = page.locator('[data-hotspot-response]');

    await page.locator('[data-calm-toggle]').click();
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'true');
    const beforeCalm = await getCueSnapshot(page);
    expect((await activateHotspotSynchronously(page)).active).toBe('true');
    const calmStart = await getCueSnapshot(page);
    expect(calmStart.starts).toBeGreaterThan(beforeCalm.starts);
    await expect(response).toHaveCount(0, { timeout: 5000 });
    await expect(button).toHaveAttribute('data-hotspot-active', 'false');
    const calmAfterSettle = await getCueSnapshot(page);
    expect(calmAfterSettle.cancelStops).toBe(calmStart.cancelStops);
    const calmTimers = await getHotspotTimers(page, 370);
    expect(calmTimers).toHaveLength(1);
    expect(calmTimers[0]?.live).toBe(true);

    // Turning calm off during the cue tail stops the tail without replaying.
    await page.locator('[data-calm-toggle]').click();
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'false');
    await expect
      .poll(async () => (await getCueSnapshot(page)).cancelStops, { timeout: 2000 })
      .toBeGreaterThan(calmAfterSettle.cancelStops);
    expect((await getCueSnapshot(page)).starts).toBe(calmAfterSettle.starts);
    const calmClearedTimers = await getHotspotTimers(page, 370);
    expect(calmClearedTimers[0]?.cleared).toBe(true);
    expect(calmClearedTimers[0]?.live).toBe(false);
    await page.waitForTimeout(400);
    expect((await getHotspotTimers(page, 370))[0]?.fired).toBe(false);

    // A route change during a fresh calm cue tail cancels it and clears cleanup.
    await page.locator('[data-calm-toggle]').click();
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'true');
    const beforeRoute = await getCueSnapshot(page);
    expect((await activateHotspotSynchronously(page)).active).toBe('true');
    const routeStart = await getCueSnapshot(page);
    expect(routeStart.starts).toBeGreaterThan(beforeRoute.starts);
    await expect(response).toHaveCount(0, { timeout: 5000 });
    await expect(button).toHaveAttribute('data-hotspot-active', 'false');
    const routeAfterSettle = await getCueSnapshot(page);
    expect(routeAfterSettle.cancelStops).toBe(routeStart.cancelStops);
    expect((await getHotspotTimers(page, 370)).at(-1)?.live).toBe(true);

    await page.locator('.story-controls a').filter({ hasText: 'Next' }).click();
    await expect(page).toHaveURL(pagePath(4));
    await expect(button).toHaveAttribute('data-hotspot-page', 'page-4');
    await expect
      .poll(async () => (await getCueSnapshot(page)).cancelStops, { timeout: 2000 })
      .toBeGreaterThan(routeAfterSettle.cancelStops);
    expect((await getCueSnapshot(page)).starts).toBe(routeAfterSettle.starts);
    expect((await getHotspotTimers(page, 370)).every((entry) => !entry.live)).toBe(true);

    // Repeat activation during the tail cancels the old motif and restarts cleanly.
    const beforeRepeat = await getCueSnapshot(page);
    expect((await activateHotspotSynchronously(page)).active).toBe('true');
    const repeatStart = await getCueSnapshot(page);
    expect(repeatStart.starts).toBeGreaterThan(beforeRepeat.starts);
    await expect(response).toHaveCount(0, { timeout: 5000 });
    await expect(button).toHaveAttribute('data-hotspot-active', 'false');
    const repeatAfterSettle = await getCueSnapshot(page);
    expect(repeatAfterSettle.cancelStops).toBe(repeatStart.cancelStops);
    const repeatTimers = await getHotspotTimers(page, 460);
    expect(repeatTimers).toHaveLength(1);
    expect(repeatTimers[0]?.live).toBe(true);

    expect((await activateHotspotSynchronously(page)).active).toBe('true');
    const repeatActive = await getCueSnapshot(page);
    expect(repeatActive.starts).toBeGreaterThan(repeatAfterSettle.starts);
    expect(repeatActive.cancelStops).toBeGreaterThan(repeatAfterSettle.cancelStops);
    const afterRepeatTimers = await getHotspotTimers(page, 460);
    expect(afterRepeatTimers).toHaveLength(2);
    expect(afterRepeatTimers[0]?.cleared).toBe(true);
    expect(afterRepeatTimers[0]?.live).toBe(false);
    expect(afterRepeatTimers[1]?.live).toBe(true);
    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  test('re-announces the caption and restarts the response on repeat without route, progress or narration side effects', async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(60_000);
    await installAudioStub(page);
    await installTimerProbe(page, [1440]);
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

    expect(await fireStalledTimers(page, 1440)).toBe(1);
    await expect(response).toHaveCount(0);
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
    await installTimerProbe(page, [1440]);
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
    expect(await fireStalledTimers(page, 1440)).toBe(1);
    await expect(page.locator('[data-hotspot-response]')).toHaveCount(0);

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
    await installTimerProbe(page, [1440]);
    const health = trackPageHealth(page, baseURL);
    await page.goto(pagePath(3));
    const button = page.locator('[data-hotspot-button]');
    await button.click();
    await expect(button).toHaveAttribute('data-hotspot-active', 'true');
    await expect(page.locator('[data-hotspot-response]')).toHaveCount(1);
    await expect(page.locator('[data-story-tap-status]')).toHaveText(tapMomentFor(3).caption);
    const cueSnapshot = await getCueSnapshot(page);
    expect(cueSnapshot.created).toBe(0);
    expect(cueSnapshot.resumeCalls).toBe(0);
    expect(cueSnapshot.oscillatorCalls).toBe(0);
    expect(cueSnapshot.starts).toBe(0);
    await page.locator('.story-controls a').filter({ hasText: 'Next' }).click();
    await expect(page).toHaveURL(pagePath(4));
    await expect(page.locator('[data-hotspot-response]')).toHaveCount(0);
    expect(
      (await getHotspotTimers(page, 1440)).every((entry) => entry.cleared && !entry.live),
    ).toBe(true);
    await page.waitForTimeout(1_500);
    expect((await getHotspotTimers(page, 1440)).some((entry) => entry.fired)).toBe(false);
    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  test('swallows AudioContext construction and resume failures', async ({ page, baseURL }) => {
    test.setTimeout(60_000);
    await extendCueCleanupTimers(page, [1440], 30_000);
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
      const statusBeforeHidden =
        document.querySelector('[data-story-tap-status]')?.textContent?.trim() ?? '';
      visibility.set('hidden');
      return { ...before, statusBeforeHidden };
    });
    expect(hiddenStart.statusBeforeHidden).toBe(tapMomentFor(3).caption);
    expect(hiddenStart.starts).toBeGreaterThan(beforeHidden.starts);
    await expect(button).toHaveAttribute('data-hotspot-active', 'false');
    await expect(page.locator('[data-hotspot-response]')).toHaveCount(0);
    await expect(page.locator('[data-story-tap-status]')).toHaveText('');
    const hidden = await getCueSnapshot(page);
    expect(hidden.cancelStops).toBeGreaterThan(hiddenStart.cancelStops);

    await setDocumentVisibility(page, 'visible');
    await page.waitForTimeout(150);
    await expect(button).toHaveAttribute('data-hotspot-active', 'false');
    await expect(page.locator('[data-hotspot-response]')).toHaveCount(0);
    await expect(page.locator('[data-story-tap-status]')).toHaveText('');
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
    await extendCueCleanupTimers(page, [1440], 30_000);
    const health = trackPageHealth(page, baseURL);
    await page.goto(pagePath(3));
    const button = page.locator('[data-hotspot-button]');
    const historyBefore = await page.evaluate(() => history.length);
    await observeResponseMounts(page);
    await button.focus();
    await page.keyboard.press('Enter');
    await expect(button).toHaveAttribute('data-hotspot-active', 'true');
    await expect
      .poll(async () => (await getCueSnapshot(page)).starts, { timeout: 2000 })
      .toBeGreaterThan(0);
    await expect.poll(() => readResponseMounts(page)).toBe(1);
    expect(
      await page.evaluate(() => document.activeElement?.hasAttribute('data-hotspot-button')),
    ).toBe(true);
    const startsAfterEnter = (await getCueSnapshot(page)).starts;
    expect(await page.evaluate(() => history.length)).toBe(historyBefore);

    await page.keyboard.press('Space');
    await expect(button).toHaveAttribute('data-hotspot-active', 'true');
    await expect(page.locator('[data-hotspot-response]')).toHaveCount(1);
    await expect
      .poll(async () => (await getCueSnapshot(page)).starts, { timeout: 2000 })
      .toBeGreaterThan(startsAfterEnter);
    await expect.poll(() => readResponseMounts(page)).toBe(2);
    expect(
      await page.evaluate(() => document.activeElement?.hasAttribute('data-hotspot-button')),
    ).toBe(true);
    expect(await page.evaluate(() => history.length)).toBe(historyBefore);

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
      { height: 390, width: 844 },
      { height: 375, width: 667 },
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

  test('activates during narration loading without pausing, restarting or ducking narration', async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(60_000);
    await extendCueCleanupTimers(page, [1440]);
    await installAudioStub(page);
    const health = trackPageHealth(page, baseURL);
    await page.goto(pagePath(1));
    await installDeferredNarrationPlay(page);
    await page.getByRole('button', { name: 'Listen to this page', exact: true }).click();
    const pause = page.getByRole('button', { name: 'Pause narration', exact: true });
    await expect(pause).toBeVisible();
    const loadingText = page.locator('.narration-status');
    await expect(loadingText).toHaveText('Getting the narration ready…');
    const loadingStatus = page.getByRole('status');
    await expect(loadingStatus).toHaveCount(1);
    await expect(loadingStatus).toHaveText('Getting the narration ready…');
    await expect(loadingStatus).toHaveAttribute('aria-atomic', 'true');

    const { before, after } = await activateHotspotAndAssertIndependence(page, 1);
    await expect(pause).toBeVisible();
    await expect(loadingText).toBeVisible();
    await expect(loadingStatus).toHaveCount(1);
    await expect(loadingStatus).toHaveText('Getting the narration ready…');
    expect(after.audio.playCalls).toBe(before.audio.playCalls);
    expect(after.audio.pauseCalls).toBe(before.audio.pauseCalls);
    expect(after.audio.currentTimeMs).toBe(before.audio.currentTimeMs);
    expect(await releaseDeferredNarrationPlay(page)).toBeGreaterThanOrEqual(1);
    await expect(loadingText).toHaveCount(0);
    await expect(pause).toBeVisible();
    await expect.poll(async () => (await getAudioSnapshot(page)).paused).toBe(false);
    const settled = await getAudioSnapshot(page);
    expect(settled.playCalls).toBe(1);
    expect(settled.paused).toBe(false);
    expect(settled.error).toBeNull();
    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  test('activates during narration playing without pausing, restarting or ducking narration', async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(60_000);
    await extendCueCleanupTimers(page, [1440]);
    await installAudioStub(page);
    const health = trackPageHealth(page, baseURL);
    await page.goto(pagePath(1));
    const firstSentence = sentencesForPage('page-1')[0];
    if (firstSentence === undefined) {
      throw new Error('Fixture narration is missing page-1 first sentence');
    }
    await page.getByRole('button', { name: 'Listen to this page', exact: true }).click();
    const pause = page.getByRole('button', { name: 'Pause narration', exact: true });
    await expect(pause).toBeVisible();
    await advanceAudio(page, midWordMs(firstSentence, 1));
    const activeWord = page.locator('.story-read-aloud__word--active');
    await expect(activeWord).toHaveText(firstSentence.words[1]?.text ?? '');

    const { before, after } = await activateHotspotAndAssertIndependence(page, 1);
    await expect(pause).toBeVisible();
    await expect(activeWord).toHaveText(firstSentence.words[1]?.text ?? '');
    expect(after.audio.playCalls).toBe(1);
    expect(after.audio.playCalls).toBe(before.audio.playCalls);
    expect(after.audio.pauseCalls).toBe(before.audio.pauseCalls);
    expect(after.audio.currentTimeMs).toBe(before.audio.currentTimeMs);
    expect(after.audio.playHistory).toEqual(before.audio.playHistory);
    expect(after.audio.paused).toBe(false);
    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  test('activates during paused and ended narration without resuming, pausing or restarting it', async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(60_000);
    await installTimerProbe(page, [1440]);
    await installAudioStub(page);
    const health = trackPageHealth(page, baseURL);
    await page.goto(pagePath(1));
    const sentences = sentencesForPage('page-1');
    const firstSentence = sentences[0];
    if (firstSentence === undefined) {
      throw new Error('Fixture narration is missing page-1 first sentence');
    }
    await page.getByRole('button', { name: 'Listen to this page', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Pause narration', exact: true })).toBeVisible();
    await advanceAudio(page, midWordMs(firstSentence, 1));
    await page.getByRole('button', { name: 'Pause narration', exact: true }).click();
    const resume = page.getByRole('button', { name: 'Resume narration', exact: true });
    await expect(resume).toBeVisible();

    await activateHotspotAndAssertIndependence(page, 1);
    await expect(resume).toBeVisible();
    const pausedSnapshot = await getAudioSnapshot(page);
    expect(pausedSnapshot.paused).toBe(true);
    expect(pausedSnapshot.playCalls).toBe(1);
    expect(await fireStalledTimers(page, 1440)).toBe(1);
    await expect(page.locator('[data-hotspot-response]')).toHaveCount(0);

    await page.reload();
    await page.getByRole('button', { name: 'Listen to this page', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Pause narration', exact: true })).toBeVisible();
    for (let index = 0; index < sentences.length; index += 1) {
      await triggerAudioEnded(page);
    }
    const listenAgain = page.getByRole('button', { name: 'Listen to this page', exact: true });
    await expect(listenAgain).toBeVisible();
    await expect(page.locator('.story-read-aloud__word--active')).toHaveCount(0);

    await activateHotspotAndAssertIndependence(page, 1);
    await expect(listenAgain).toBeVisible();
    const endedSnapshot = await getAudioSnapshot(page);
    expect(endedSnapshot.ended).toBe(true);
    expect(endedSnapshot.paused).toBe(true);
    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  test('activates during narration error without clearing the error, changing playback or writing preferences', async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(60_000);
    await extendCueCleanupTimers(page, [1440]);
    await installAudioStub(page);
    const health = trackPageHealth(page, baseURL);
    await page.goto(pagePath(1));
    await queueAudioPlayFailure(page, { kind: 'reject', name: 'NotAllowedError' });
    await page.getByRole('button', { name: 'Listen to this page', exact: true }).click();
    const errorStatus = page.getByRole('status');
    await expect(errorStatus).toHaveText(
      'Narration could not play right now. Tap Listen to try again.',
    );
    await expect(page.locator('.narration-action--playback')).toHaveText('Listen');

    await activateHotspotAndAssertIndependence(page, 1);
    await expect(errorStatus).toHaveText(
      'Narration could not play right now. Tap Listen to try again.',
    );
    await expect(page.locator('.narration-action--playback')).toHaveText('Listen');
    const snapshot = await getAudioSnapshot(page);
    expect(snapshot.playCalls).toBe(1);
    expect(snapshot.paused).toBe(true);
    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  test('activates on touch tap without duplicate history entries or route/progress changes', async ({
    browser,
    baseURL,
  }) => {
    test.setTimeout(60_000);
    const context = await browser.newContext({
      baseURL,
      hasTouch: true,
      viewport: { height: 800, width: 1280 },
    });
    const page = await context.newPage();
    try {
      await installCueAudioStub(page);
      await installAudioStub(page);
      await extendCueCleanupTimers(page, [1440], 30_000);
      const health = trackPageHealth(page, baseURL);
      await page.goto(pagePath(2));
      const button = page.locator('[data-hotspot-button]');
      const box = await button.boundingBox();
      expect(box).not.toBeNull();
      if (box === null) {
        throw new Error('Hotspot target has no bounding box');
      }
      const historyBefore = await page.evaluate(() => history.length);
      const progressBefore = await page.evaluate((key) => localStorage.getItem(key), PROGRESS_KEY);
      const soundBefore = await page.evaluate((key) => localStorage.getItem(key), SOUND_KEY);

      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      await expect(button).toHaveAttribute('data-hotspot-active', 'true');
      await expect(page.locator('[data-hotspot-response]')).toHaveCount(1);
      await expect(page.locator('[data-story-tap-status]')).toHaveText(tapMomentFor(2).caption);
      await expect
        .poll(async () => (await getCueSnapshot(page)).starts, { timeout: 2000 })
        .toBeGreaterThan(0);

      expect(page.url()).toContain(pagePath(2));
      expect(await page.evaluate(() => history.length)).toBe(historyBefore);
      expect(await page.evaluate((key) => localStorage.getItem(key), PROGRESS_KEY)).toBe(
        progressBefore,
      );
      expect(await page.evaluate((key) => localStorage.getItem(key), SOUND_KEY)).toBe(soundBefore);
      expect(soundBefore).toBeNull();
      expect((await getAudioSnapshot(page)).playCalls).toBe(0);
      expect(health.consoleErrors).toEqual([]);
      expect(health.pageErrors).toEqual([]);
    } finally {
      await context.close();
    }
  });

  test('cancels mid-response on OS reduced motion and in-app calm changes and restarts cleanly', async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(60_000);
    await installTimerProbe(page, [140, 1440]);
    const health = trackPageHealth(page, baseURL);
    await page.goto(pagePath(3));
    const button = page.locator('[data-hotspot-button]');
    const response = page.locator('[data-hotspot-response]');

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'true');
    await expect(page.locator('.tap-hotspot-layer')).toHaveAttribute('data-hotspot-calm', 'true');
    await expect(response).toHaveCount(0);
    await expect
      .poll(() =>
        page.evaluate(() => {
          const glow = document.querySelector('.hotspot-cue__glow');
          return glow ? getComputedStyle(glow).animationName : '';
        }),
      )
      .toBe('none');

    await button.click();
    await expect(button).toHaveAttribute('data-hotspot-active', 'true');
    await expect(response).toHaveClass(/hotspot-response--calm-static/);
    let calmTimers = await getHotspotTimers(page, 140);
    expect(calmTimers.filter((entry) => entry.live).length).toBe(1);

    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'false');
    await expect(response).toHaveCount(0);
    await expect(button).toHaveAttribute('data-hotspot-active', 'false');
    calmTimers = await getHotspotTimers(page, 140);
    expect(calmTimers.every((entry) => !entry.live)).toBe(true);
    expect(calmTimers.every((entry) => entry.cleared)).toBe(true);
    await page.waitForTimeout(250);
    await expect(response).toHaveCount(0);
    expect((await getHotspotTimers(page, 140)).every((entry) => !entry.fired)).toBe(true);

    await button.click();
    await expect(button).toHaveAttribute('data-hotspot-active', 'true');
    await expect(response).toHaveClass(/hotspot-response--daisy-sway-petals/);
    await expect(response).toHaveClass(/hotspot-response--running/);
    let normalTimers = await getHotspotTimers(page, 1440);
    expect(normalTimers.filter((entry) => entry.live).length).toBe(1);

    await page.locator('[data-calm-toggle]').click();
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'true');
    await expect(response).toHaveCount(0);
    await expect(button).toHaveAttribute('data-hotspot-active', 'false');
    normalTimers = await getHotspotTimers(page, 1440);
    expect(normalTimers.every((entry) => !entry.live)).toBe(true);
    expect(normalTimers.every((entry) => entry.cleared)).toBe(true);
    await page.waitForTimeout(1500);
    await expect(response).toHaveCount(0);
    expect((await getHotspotTimers(page, 1440)).every((entry) => !entry.fired)).toBe(true);

    await button.click();
    await expect(button).toHaveAttribute('data-hotspot-active', 'true');
    await expect(response).toHaveClass(/hotspot-response--calm-static/);
    await page.locator('[data-calm-toggle]').click();
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'false');
    await expect(response).toHaveCount(0);
    await expect(button).toHaveAttribute('data-hotspot-active', 'false');

    await button.click();
    await expect(button).toHaveAttribute('data-hotspot-active', 'true');
    await expect(response).toHaveClass(/hotspot-response--daisy-sway-petals/);
    expect(await fireStalledTimers(page, 1440)).toBe(1);
    await expect(response).toHaveCount(0);
    await expect(button).toHaveAttribute('data-hotspot-active', 'false');
    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  test('handles rapid repeat taps by cancelling superseded timers and cues and settling once', async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(60_000);
    await installTimerProbe(page, [1440]);
    await installAudioStub(page);
    const health = trackPageHealth(page, baseURL);
    await page.goto(pagePath(3));
    const button = page.locator('[data-hotspot-button]');
    const result = await button.evaluate(async (element) => {
      const target = element as HTMLElement;
      const stub = (window as unknown as { __cueAudioStub: CueAudioStubApi }).__cueAudioStub;
      const probe = (window as unknown as { __timerProbe: TimerProbeApi }).__timerProbe;
      const flush = async (): Promise<void> => {
        await Promise.resolve();
        await Promise.resolve();
        await Promise.resolve();
      };
      target.click();
      await flush();
      const first = stub.snapshot();
      target.click();
      await flush();
      const second = stub.snapshot();
      target.click();
      await flush();
      const third = stub.snapshot();
      return {
        first,
        second,
        third,
        timers: probe.snapshot().filter((entry) => entry.delay === 1440),
      };
    });
    expect(result.first.starts).toBeGreaterThan(0);
    expect(result.second.starts).toBeGreaterThan(result.first.starts);
    expect(result.third.starts).toBeGreaterThan(result.second.starts);
    expect(result.third.cancelStops).toBeGreaterThanOrEqual(result.second.starts);
    expect(result.timers.length).toBe(3);
    expect(result.timers.filter((entry) => entry.live).length).toBe(1);
    expect(result.timers.slice(0, 2).every((entry) => entry.cleared && !entry.live)).toBe(true);
    expect(result.timers[0]?.fired).toBe(false);
    expect(result.timers[1]?.fired).toBe(false);
    await expect(button).toHaveAttribute('data-hotspot-active', 'true');
    await expect(page.locator('[data-hotspot-response]')).toHaveCount(1);
    await expect(page.locator('[data-story-tap-status]')).toHaveText(tapMomentFor(3).caption);
    expect(await fireStalledTimers(page, 1440)).toBe(1);
    await expect(page.locator('[data-hotspot-response]')).toHaveCount(0);
    await expect(button).toHaveAttribute('data-hotspot-active', 'false');
    const timersAfterSettle = await getHotspotTimers(page, 1440);
    expect(timersAfterSettle.slice(0, 2).every((entry) => !entry.fired)).toBe(true);
    expect(timersAfterSettle.every((entry) => !entry.live)).toBe(true);
    expect((await getAudioSnapshot(page)).playCalls).toBe(0);
    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  test('cancels cleanly on visibility hide and route changes without stale callbacks, then restarts', async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(60_000);
    await installVisibilityStub(page);
    await installTimerProbe(page, [1440]);
    const health = trackPageHealth(page, baseURL);
    await page.goto(pagePath(3));
    const button = page.locator('[data-hotspot-button]');
    const response = page.locator('[data-hotspot-response]');

    await button.click();
    await expect(response).toHaveCount(1);
    await expect(page.locator('[data-story-tap-status]')).toHaveText(tapMomentFor(3).caption);
    await setDocumentVisibility(page, 'hidden');
    await expect(button).toHaveAttribute('data-hotspot-active', 'false');
    await expect(response).toHaveCount(0);
    await expect(page.locator('[data-story-tap-status]')).toHaveText('');
    let timers = await getHotspotTimers(page, 1440);
    expect(timers.length).toBe(1);
    expect(timers[0]?.cleared).toBe(true);
    expect(timers[0]?.fired).toBe(false);
    expect(timers[0]?.live).toBe(false);
    await page.waitForTimeout(1500);
    await expect(response).toHaveCount(0);
    await expect(page.locator('[data-story-tap-status]')).toHaveText('');
    timers = await getHotspotTimers(page, 1440);
    expect(timers[0]?.fired).toBe(false);

    await setDocumentVisibility(page, 'visible');
    await expect(page.locator('[data-story-tap-status]')).toHaveText('');
    await button.click();
    await expect(button).toHaveAttribute('data-hotspot-active', 'true');
    await expect(response).toHaveCount(1);
    timers = await getHotspotTimers(page, 1440);
    expect(timers.length).toBe(2);
    expect(timers.filter((entry) => entry.live).length).toBe(1);

    await page.locator('.story-controls a').filter({ hasText: 'Next' }).click();
    await expect(page).toHaveURL(pagePath(4));
    await expect(page.locator('[data-hotspot-button][data-hotspot-page="page-4"]')).toHaveCount(1);
    await expect(page.locator('[data-hotspot-button]')).toHaveAttribute(
      'data-hotspot-active',
      'false',
    );
    await expect(page.locator('[data-hotspot-response]')).toHaveCount(0);
    timers = await getHotspotTimers(page, 1440);
    expect(timers.length).toBe(2);
    expect(timers.every((entry) => !entry.live && entry.cleared && !entry.fired)).toBe(true);
    await page.waitForTimeout(1500);
    await expect(page.locator('[data-hotspot-response]')).toHaveCount(0);
    expect((await getHotspotTimers(page, 1440)).every((entry) => !entry.fired)).toBe(true);

    await page.locator('[data-hotspot-button][data-hotspot-page="page-4"]').click();
    await expect(page.locator('[data-hotspot-button]')).toHaveAttribute(
      'data-hotspot-active',
      'true',
    );
    await expect(page.locator('[data-hotspot-response]')).toHaveCount(1);
    await expect(page.locator('[data-hotspot-response]')).toHaveClass(
      /hotspot-response--oak-leaf-drift/,
    );
    await page.goBack();
    await expect(page).toHaveURL(pagePath(3));
    await expect(page.locator('[data-hotspot-response]')).toHaveCount(0);
    timers = await getHotspotTimers(page, 1440);
    expect(timers.length).toBe(3);
    expect(timers.every((entry) => !entry.live && entry.cleared && !entry.fired)).toBe(true);
    await page.waitForTimeout(200);
    await expect(page.locator('[data-hotspot-response]')).toHaveCount(0);
    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  test('never cues on arrival or deep links with Sound on, and does not repeat cue on idle', async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(60_000);
    await installAudioStub(page);
    const health = trackPageHealth(page, baseURL);
    for (const pageNumber of [1, 8]) {
      await page.goto(pagePath(pageNumber));
      await expect(page.locator('[data-hotspot-button]')).toHaveAttribute(
        'data-hotspot-active',
        'false',
      );
      await page.waitForTimeout(200);
      const cueSnapshot = await getCueSnapshot(page);
      expect(cueSnapshot.created).toBe(0);
      expect(cueSnapshot.resumeCalls).toBe(0);
      expect(cueSnapshot.oscillatorCalls).toBe(0);
      expect(cueSnapshot.starts).toBe(0);
      await expect(page.locator('[data-hotspot-response]')).toHaveCount(0);
      await expect(page.locator('[data-story-tap-status]')).toHaveText('');
      expect((await getAudioSnapshot(page)).playCalls).toBe(0);
    }
    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  test('keeps Sound-off, missing and failing audio paths silent with no new assets, storage keys, precache entries or stale callbacks', async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(60_000);
    await installAudioStub(page);
    await installTimerProbe(page, [1440]);
    const health = trackPageHealth(page, baseURL);
    await page.goto(pagePath(3));
    const requests: string[] = [];
    page.on('request', (request) => {
      requests.push(request.url());
    });
    const swResponse = await page.request.get(new URL('/sw.js', page.url()).href);
    expect(swResponse.ok()).toBe(true);
    const swText = await swResponse.text();
    const precacheUrls = [...swText.matchAll(/url:"([^"]+)"/g)].map((match) => match[1] ?? '');
    expect(precacheUrls.length).toBe(70);
    expect(precacheUrls.filter((url) => /\.(?:mp3|wav|ogg|m4a|aac)$/i.test(url))).toHaveLength(45);
    expect(await page.locator('audio, source').count()).toBe(0);

    await page.getByRole('button', { name: 'Sound On', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Sound Off', exact: true })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    const localStorageBefore = await page.evaluate(() => Object.keys(localStorage).sort());
    const allowedStorageKey = /^little-library\.(reader\.(sound|progress)|motion\.calm\.v1)$/;
    expect(localStorageBefore.filter((key) => !allowedStorageKey.test(key))).toEqual([]);
    const soundPreferenceBefore = await page.evaluate(
      (key) => localStorage.getItem(key),
      SOUND_KEY,
    );
    const requestCountBeforeTaps = requests.length;
    await activateHotspotSynchronously(page);
    await expect(page.locator('[data-hotspot-response]')).toHaveCount(1);
    await expect(page.locator('[data-story-tap-status]')).toHaveText(tapMomentFor(3).caption);
    let cueSnapshot = await getCueSnapshot(page);
    expect(cueSnapshot.created).toBe(0);
    expect(cueSnapshot.resumeCalls).toBe(0);
    expect(cueSnapshot.oscillatorCalls).toBe(0);
    expect(cueSnapshot.starts).toBe(0);
    expect(await fireStalledTimers(page, 1440)).toBe(1);
    await expect(page.locator('[data-hotspot-response]')).toHaveCount(0);
    await expect(page.locator('[data-hotspot-button]')).toHaveAttribute(
      'data-hotspot-active',
      'false',
    );
    expect((await getHotspotTimers(page, 1440)).every((entry) => !entry.live)).toBe(true);
    expect(requests.slice(requestCountBeforeTaps)).toEqual([]);
    expect(await page.evaluate(() => Object.keys(localStorage).sort())).toEqual(localStorageBefore);
    expect(await page.evaluate((key) => localStorage.getItem(key), SOUND_KEY)).toBe(
      soundPreferenceBefore,
    );
    expect(await page.locator('audio, source').count()).toBe(0);

    const timersBeforeSecondTap = (await getHotspotTimers(page, 1440)).length;
    await setTimerHold(page, 10_000);
    await activateHotspotSynchronously(page);
    await expect(page.locator('[data-hotspot-response]')).toHaveCount(1);
    await page.locator('.story-controls a').filter({ hasText: 'Next' }).click();
    await expect(page).toHaveURL(pagePath(4));
    await expect(page.locator('[data-hotspot-response]')).toHaveCount(0);
    const cancelledTimers = (await getHotspotTimers(page, 1440)).slice(timersBeforeSecondTap);
    expect(cancelledTimers.length).toBeGreaterThan(0);
    expect(cancelledTimers.every((entry) => entry.cleared && !entry.live && !entry.fired)).toBe(
      true,
    );
    await page.waitForTimeout(1_500);
    expect(
      (await getHotspotTimers(page, 1440))
        .slice(timersBeforeSecondTap)
        .some((entry) => entry.fired),
    ).toBe(false);

    await page.getByRole('button', { name: 'Sound Off', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Sound On', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await page.goto(pagePath(3));
    await setTimerHold(page, 10_000);
    await setCueMode(page, 'throw');
    await page.locator('[data-hotspot-button]').click();
    await expect(page.locator('[data-hotspot-button]')).toHaveAttribute(
      'data-hotspot-active',
      'true',
    );
    await expect(page.locator('[data-hotspot-response]')).toHaveCount(1);
    cueSnapshot = await getCueSnapshot(page);
    expect(cueSnapshot.created).toBe(0);
    await page.locator('.story-controls a').filter({ hasText: 'Next' }).click();
    await expect(page).toHaveURL(pagePath(4));
    await expect(page.locator('[data-hotspot-response]')).toHaveCount(0);
    expect(
      (await getHotspotTimers(page, 1440)).every((entry) => entry.cleared && !entry.live),
    ).toBe(true);
    await expect
      .poll(async () => (await getHotspotTimers(page, 1440)).some((entry) => entry.fired))
      .toBe(false);

    await page.goto(pagePath(3));
    await setTimerHold(page, 10_000);
    await setCueMode(page, 'reject-resume');
    await page.locator('[data-hotspot-button]').click();
    await expect(page.locator('[data-hotspot-button]')).toHaveAttribute(
      'data-hotspot-active',
      'true',
    );
    await expect
      .poll(async () => (await getCueSnapshot(page)).resumeCalls, { timeout: 2000 })
      .toBeGreaterThanOrEqual(1);
    await page.locator('.story-controls a').filter({ hasText: 'Next' }).click();
    await expect(page).toHaveURL(pagePath(4));
    await expect(page.locator('[data-hotspot-response]')).toHaveCount(0);
    expect(
      (await getHotspotTimers(page, 1440)).every((entry) => entry.cleared && !entry.live),
    ).toBe(true);
    await page.waitForTimeout(1_500);
    expect((await getHotspotTimers(page, 1440)).some((entry) => entry.fired)).toBe(false);
    expect(requests.filter((url) => /\.(mp3|wav|ogg|m4a|aac)(\?|$)/i.test(url))).toEqual([]);
    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
    expect(health.thirdPartyRequests).toEqual([]);
  });
});
