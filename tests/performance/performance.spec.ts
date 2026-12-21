import { expect, test } from '@playwright/test';
import type { Page, TestInfo } from '@playwright/test';
import { getAudioSnapshot, installAudioStub } from '../e2e/audio-fixtures';
import {
  CLS_BUDGET,
  COVER_ROUTE,
  FRAME_PACING_WARMUP_MS,
  FRAME_PACING_WINDOW_MS,
  INITIAL_VIEW_BYTES_BUDGET,
  LCP_BUDGET_MS,
  LIBRARY_ROUTE,
  LONG_TASK_BUDGET_MS,
  METRICS_SETTLE_MS,
  PAINTED_MOTION_P95_BUDGET_MS,
  STORY_PAGE_MOTION_ROUTE,
} from './budgets';

interface LongTaskSample {
  readonly startTime: number;
  readonly duration: number;
}

interface NavigationSnapshot {
  readonly start: number;
  readonly end: number | null;
  readonly paintMs: number | null;
  readonly clsDelta: number;
  readonly longTasks: readonly LongTaskSample[];
}

interface PerfProbeSnapshot {
  readonly lcp: number;
  readonly cls: number;
  readonly longTasks: readonly LongTaskSample[];
  readonly navigation: NavigationSnapshot | null;
}

interface PerfProbeApi {
  snapshot(): PerfProbeSnapshot;
  beginNavigation(): void;
  endNavigation(): void;
}

interface ResourceTimingEntry {
  readonly name: string;
  readonly initiatorType: string;
  readonly encodedBodySize: number;
  readonly decodedBodySize: number;
  readonly transferSize: number;
}

interface NavigationTimingEntry {
  readonly encodedBodySize: number;
  readonly decodedBodySize: number;
  readonly transferSize: number;
}

interface ResourceTimingSnapshot {
  readonly document: NavigationTimingEntry;
  readonly resources: readonly ResourceTimingEntry[];
}

interface ObservedRequest {
  readonly url: string;
  readonly resourceType: string;
}

function round(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function recordMetrics(
  testInfo: TestInfo,
  suite: string,
  metrics: Record<string, number | string | boolean>,
): void {
  const payload = { suite, ...metrics };
  console.log(`[performance] ${JSON.stringify(payload)}`);
  testInfo.annotations.push({ type: 'performance', description: JSON.stringify(payload) });
}

function expectWithinBudget(
  budgetName: string,
  label: string,
  measured: number,
  budget: number,
  unit: string,
): void {
  expect(
    measured,
    `${budgetName} breached (${label}): measured ${measured}${unit}, budget <= ${budget}${unit}`,
  ).toBeLessThanOrEqual(budget);
}

function longestLongTaskMs(tasks: readonly LongTaskSample[]): number {
  let longest = 0;
  for (const task of tasks) {
    if (task.duration > longest) {
      longest = task.duration;
    }
  }
  return longest;
}

function percentile95(samples: readonly number[]): number {
  const sorted = [...samples].toSorted((left, right) => left - right);
  const rank = Math.max(1, Math.ceil(0.95 * sorted.length));
  return sorted[rank - 1] ?? 0;
}

function isAudioUrl(url: string, origin: string): boolean {
  try {
    const pathname = new URL(url, origin).pathname;
    return pathname.startsWith('/audio/') || pathname.endsWith('.mp3');
  } catch {
    return false;
  }
}

function isReaderResourceUrl(url: string, origin: string): boolean {
  try {
    const pathname = new URL(url, origin).pathname;
    if (pathname.startsWith('/art/')) {
      return true;
    }
    return (
      isAudioUrl(url, origin) && !pathname.includes('/ambience/') && !pathname.includes('/music/')
    );
  } catch {
    return false;
  }
}

function prefetchRequests(requests: readonly ObservedRequest[], origin: string): ObservedRequest[] {
  return requests.filter(
    (request) => request.resourceType === 'fetch' && isReaderResourceUrl(request.url, origin),
  );
}

function attachRequestTracker(page: Page): ObservedRequest[] {
  const requests: ObservedRequest[] = [];
  page.on('request', (request) => {
    requests.push({ url: request.url(), resourceType: request.resourceType() });
  });
  return requests;
}

function externalOriginRequests(
  requests: readonly ObservedRequest[],
  origin: string,
): ObservedRequest[] {
  return requests.filter((request) => {
    if (!request.url.startsWith('http://') && !request.url.startsWith('https://')) {
      return false;
    }
    return new URL(request.url).origin !== origin;
  });
}

function expectNoExternalRequests(
  requests: readonly ObservedRequest[],
  origin: string,
  context: string,
): ObservedRequest[] {
  const externalRequests = externalOriginRequests(requests, origin);
  expect(
    externalRequests.map((request) => request.url),
    `External-origin requests occurred during ${context}`,
  ).toEqual([]);
  return externalRequests;
}

/**
 * Installs buffered PerformanceObserver probes before app code runs so the
 * cold-load LCP, layout shift, long task and SPA route-change windows can be
 * read deterministically from one serializable snapshot.
 */
async function installPerformanceProbe(page: Page): Promise<void> {
  await page.addInitScript(() => {
    type TaskSample = { startTime: number; duration: number };
    type NavState = {
      start: number;
      end: number | null;
      clsBaseline: number;
      longTasks: TaskSample[];
    };
    type ProbeSnapshot = {
      lcp: number;
      cls: number;
      longTasks: TaskSample[];
      navigation: {
        start: number;
        end: number | null;
        paintMs: number | null;
        clsDelta: number;
        longTasks: TaskSample[];
      } | null;
    };

    const state: { lcp: number; cls: number; longTasks: TaskSample[]; nav: NavState | null } = {
      lcp: 0,
      cls: 0,
      longTasks: [],
      nav: null,
    };

    type ObserverSpec = {
      type: string;
      callback: (entries: PerformanceEntryList) => void;
    };
    const observerSpecs: ObserverSpec[] = [
      {
        type: 'largest-contentful-paint',
        callback: (entries) => {
          for (const entry of entries) {
            if (entry.startTime > state.lcp) {
              state.lcp = entry.startTime;
            }
          }
        },
      },
      {
        type: 'layout-shift',
        callback: (entries) => {
          for (const entry of entries) {
            const shift = entry as PerformanceEntry & {
              value: number;
              hadRecentInput: boolean;
            };
            if (!shift.hadRecentInput) {
              state.cls += shift.value;
            }
          }
        },
      },
      {
        type: 'longtask',
        callback: (entries) => {
          for (const entry of entries) {
            const task: TaskSample = { startTime: entry.startTime, duration: entry.duration };
            state.longTasks.push(task);
            if (state.nav !== null) {
              state.nav.longTasks.push({ ...task });
            }
          }
        },
      },
    ];
    for (const spec of observerSpecs) {
      try {
        const observer = new PerformanceObserver((list) => spec.callback(list.getEntries()));
        observer.observe({ type: spec.type, buffered: true });
      } catch {
        // Unsupported entry type: the snapshot keeps its zero baseline.
      }
    }

    const api: {
      snapshot(): ProbeSnapshot;
      beginNavigation(): void;
      endNavigation(): void;
    } = {
      snapshot() {
        const nav = state.nav;
        return {
          lcp: state.lcp,
          cls: state.cls,
          longTasks: state.longTasks.map((task) => ({ ...task })),
          navigation:
            nav === null
              ? null
              : {
                  start: nav.start,
                  end: nav.end,
                  paintMs: nav.end === null ? null : nav.end - nav.start,
                  clsDelta: state.cls - nav.clsBaseline,
                  longTasks: nav.longTasks.map((task) => ({ ...task })),
                },
        };
      },
      beginNavigation() {
        state.nav = {
          start: performance.now(),
          end: null,
          clsBaseline: state.cls,
          longTasks: [],
        };
      },
      endNavigation() {
        if (state.nav !== null && state.nav.end === null) {
          state.nav.end = performance.now();
        }
      },
    };

    (window as unknown as { perfProbe?: typeof api }).perfProbe = api;
  });
}

async function settleAfterLoad(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => resolve());
      });
    });
  });
  await page.waitForTimeout(METRICS_SETTLE_MS);
}

async function readPerfProbe(page: Page): Promise<PerfProbeSnapshot> {
  return page.evaluate(() => {
    const probe = (window as unknown as { perfProbe?: PerfProbeApi }).perfProbe;
    if (probe === undefined) {
      throw new Error('Performance probe was not installed');
    }
    return probe.snapshot();
  });
}

async function openLibrary(page: Page): Promise<void> {
  await page.goto(LIBRARY_ROUTE, { waitUntil: 'load' });
  await expect(page.getByRole('heading', { level: 1, name: 'Little Library' })).toBeVisible();
  await settleAfterLoad(page);
}

async function navigateToCoverAndPaint(page: Page, targetPath: string): Promise<void> {
  await page.evaluate(async (destination) => {
    const probe = (window as unknown as { perfProbe?: PerfProbeApi }).perfProbe;
    if (probe === undefined) {
      throw new Error('Performance probe was not installed');
    }
    const link = Array.from(document.querySelectorAll('a[href]')).find(
      (candidate) => candidate.getAttribute('href') === destination,
    );
    if (!(link instanceof HTMLElement)) {
      throw new Error(`No navigation link for ${destination}`);
    }
    probe.beginNavigation();
    link.click();
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const deadline = performance.now() + 5000;
      const poll = (): void => {
        const candidate = document.querySelector('.cover-view .painted-stage__image');
        if (window.location.pathname === destination && candidate instanceof HTMLImageElement) {
          resolve(candidate);
          return;
        }
        if (performance.now() > deadline) {
          reject(
            new Error(
              `Navigation to ${destination} did not commit and mount .cover-view .painted-stage__image within 5000 ms`,
            ),
          );
          return;
        }
        requestAnimationFrame(poll);
      };
      poll();
    });
    await image.decode();
    if (!image.complete || image.naturalWidth <= 0) {
      throw new Error(`Cover painted image for ${destination} did not load cleanly`);
    }
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => resolve());
      });
    });
    probe.endNavigation();
  }, targetPath);
  await page.waitForTimeout(METRICS_SETTLE_MS);
}

test.describe('runtime performance budgets', () => {
  test('cold library load stays within LCP, CLS and long-task budgets', async ({
    page,
  }, testInfo) => {
    await installPerformanceProbe(page);
    await installAudioStub(page);
    const requests = attachRequestTracker(page);

    await openLibrary(page);
    const origin = new URL(page.url()).origin;
    const externalRequests = expectNoExternalRequests(requests, origin, 'the cold library load');
    const snapshot = await readPerfProbe(page);
    const lcpMs = round(snapshot.lcp, 2);
    const cls = round(snapshot.cls, 4);
    const longestLongTask = round(longestLongTaskMs(snapshot.longTasks), 2);
    const preGesturePrefetch = prefetchRequests(requests, origin);
    const preGestureAudio = requests.filter((request) => isAudioUrl(request.url, origin));

    expect(snapshot.lcp, 'LCP probe did not report a cold library load entry').toBeGreaterThan(0);
    expect(
      preGesturePrefetch.map((request) => request.url),
      'Next-page prefetch requests occurred before a user gesture',
    ).toEqual([]);
    expect(
      preGestureAudio.map((request) => request.url),
      'Audio network requests occurred before a user gesture',
    ).toEqual([]);
    expectWithinBudget('LCP_BUDGET_MS', 'cold library load LCP', lcpMs, LCP_BUDGET_MS, ' ms');
    expectWithinBudget('CLS_BUDGET', 'cold library load CLS', cls, CLS_BUDGET, '');
    expectWithinBudget(
      'LONG_TASK_BUDGET_MS',
      'cold library load longest long task',
      longestLongTask,
      LONG_TASK_BUDGET_MS,
      ' ms',
    );

    recordMetrics(testInfo, 'cold-library-load', {
      cls,
      externalRequestCount: externalRequests.length,
      lcpMs,
      longestLongTaskMs: longestLongTask,
      longTaskCount: snapshot.longTasks.length,
      passed: true,
      preGesturePrefetchRequestCount: preGesturePrefetch.length,
    });
  });

  test('first library-to-story navigation stays within paint, CLS and long-task budgets', async ({
    page,
  }, testInfo) => {
    await installPerformanceProbe(page);
    await installAudioStub(page);
    const requests = attachRequestTracker(page);

    await openLibrary(page);
    const origin = new URL(page.url()).origin;
    await navigateToCoverAndPaint(page, COVER_ROUTE);
    await expect(page.locator('.cover-view')).toBeVisible();
    const externalRequests = expectNoExternalRequests(
      requests,
      origin,
      'the first library-to-story navigation',
    );
    const preGesturePrefetch = prefetchRequests(requests, origin);
    expect(
      preGesturePrefetch.map((request) => request.url),
      'Next-page prefetch requests occurred before a story-page gesture',
    ).toEqual([]);

    const snapshot = await readPerfProbe(page);
    const navigation = snapshot.navigation;
    expect(navigation, 'Navigation probe snapshot is missing').not.toBeNull();
    if (navigation === null) {
      return;
    }
    expect(await page.evaluate(() => window.location.pathname)).toBe(COVER_ROUTE);

    const paintMs = round(navigation.paintMs ?? Number.POSITIVE_INFINITY, 2);
    const clsDelta = round(navigation.clsDelta, 4);
    const longestLongTask = round(longestLongTaskMs(navigation.longTasks), 2);

    expectWithinBudget(
      'LCP_BUDGET_MS',
      'first library-to-story navigation paint (route LCP)',
      paintMs,
      LCP_BUDGET_MS,
      ' ms',
    );
    expectWithinBudget(
      'CLS_BUDGET',
      'first library-to-story navigation CLS',
      clsDelta,
      CLS_BUDGET,
      '',
    );
    expectWithinBudget(
      'LONG_TASK_BUDGET_MS',
      'first library-to-story navigation longest long task',
      longestLongTask,
      LONG_TASK_BUDGET_MS,
      ' ms',
    );

    recordMetrics(testInfo, 'first-library-to-story-navigation', {
      clsDelta,
      externalRequestCount: externalRequests.length,
      lcpMs: paintMs,
      longestLongTaskMs: longestLongTask,
      longTaskCount: navigation.longTasks.length,
      passed: true,
    });
  });

  test('normal-motion painted stage holds the p95 frame-interval budget', async ({
    page,
  }, testInfo) => {
    await installAudioStub(page);
    const requests = attachRequestTracker(page);
    await page.goto(STORY_PAGE_MOTION_ROUTE, { waitUntil: 'load' });
    const origin = new URL(page.url()).origin;
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await settleAfterLoad(page);

    await page.waitForFunction(() => {
      const stage = document.querySelector('.painted-stage');
      const drift = document.querySelector('[data-painted-drift]');
      if (!(stage instanceof HTMLElement) || !(drift instanceof HTMLElement)) {
        return false;
      }
      if (stage.getAttribute('data-painted-calm') !== 'false') {
        return false;
      }
      if (document.documentElement.dataset.calm === 'true') {
        return false;
      }
      return drift.getAnimations().some((animation) => animation.playState === 'running');
    });

    // Documented warm-up: let the drift animation settle before sampling.
    await page.waitForTimeout(FRAME_PACING_WARMUP_MS);

    const intervals = await page.evaluate(async (windowMs) => {
      const samples: number[] = [];
      await new Promise<void>((resolve) => {
        let previous = performance.now();
        const startedAt = previous;
        const tick = (now: number): void => {
          samples.push(now - previous);
          previous = now;
          if (now - startedAt >= windowMs) {
            resolve();
            return;
          }
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      return samples;
    }, FRAME_PACING_WINDOW_MS);

    expect(
      intervals.length,
      'Frame pacing probe collected too few animation frames',
    ).toBeGreaterThan(10);
    const sorted = [...intervals].toSorted((left, right) => left - right);
    const median = sorted[Math.floor(sorted.length / 2)] ?? 0;
    const p95 = round(percentile95(intervals), 2);
    const max = round(Math.max(...intervals), 2);

    expectWithinBudget(
      'PAINTED_MOTION_P95_BUDGET_MS',
      'normal-motion painted stage p95 frame interval',
      p95,
      PAINTED_MOTION_P95_BUDGET_MS,
      ' ms',
    );

    const externalRequests = expectNoExternalRequests(
      requests,
      origin,
      'the painted-motion measurement',
    );
    const preGesturePrefetch = prefetchRequests(requests, origin);
    expect(
      preGesturePrefetch.map((request) => request.url),
      'Next-page prefetch requests occurred before a user gesture',
    ).toEqual([]);
    expect(
      requests.filter((request) => isAudioUrl(request.url, origin)).map((request) => request.url),
      'Audio network requests occurred before a user gesture',
    ).toEqual([]);

    recordMetrics(testInfo, 'painted-motion-frame-pacing', {
      externalRequestCount: externalRequests.length,
      frameCount: intervals.length,
      maxMs: max,
      medianMs: round(median, 2),
      p95Ms: p95,
      passed: true,
      preGesturePrefetchRequestCount: preGesturePrefetch.length,
      samplingWindowMs: FRAME_PACING_WINDOW_MS,
      warmupMs: FRAME_PACING_WARMUP_MS,
    });
  });

  test('initial library view stays within encoded bytes, audio and external-origin budgets', async ({
    page,
  }, testInfo) => {
    await installAudioStub(page);
    const requests = attachRequestTracker(page);

    await openLibrary(page);
    const origin = new URL(page.url()).origin;

    const timing = await page.evaluate((): ResourceTimingSnapshot => {
      const navigationEntry = performance.getEntriesByType('navigation')[0] as
        | (PerformanceNavigationTiming & {
            encodedBodySize: number;
            decodedBodySize: number;
            transferSize: number;
          })
        | undefined;
      const resources = performance.getEntriesByType('resource').map((entry) => {
        const timingEntry = entry as PerformanceResourceTiming;
        return {
          decodedBodySize: timingEntry.decodedBodySize,
          encodedBodySize: timingEntry.encodedBodySize,
          initiatorType: timingEntry.initiatorType,
          name: timingEntry.name,
          transferSize: timingEntry.transferSize,
        };
      });
      return {
        document: {
          decodedBodySize: navigationEntry?.decodedBodySize ?? 0,
          encodedBodySize: navigationEntry?.encodedBodySize ?? 0,
          transferSize: navigationEntry?.transferSize ?? 0,
        },
        resources,
      };
    });

    const entries = [
      {
        decodedBodySize: timing.document.decodedBodySize,
        encodedBodySize: timing.document.encodedBodySize,
        initiatorType: 'navigation',
        name: page.url(),
        transferSize: timing.document.transferSize,
      },
      ...timing.resources,
    ];
    const nonAudio = entries.filter((entry) => !isAudioUrl(entry.name, origin));
    const encodedBytes = nonAudio.reduce((total, entry) => total + entry.encodedBodySize, 0);
    const audioNetworkRequests = requests.filter((request) => isAudioUrl(request.url, origin));
    const externalRequests = expectNoExternalRequests(requests, origin, 'the initial library view');
    const audioStubSnapshot = await getAudioSnapshot(page);
    const preGestureAudioSources = audioStubSnapshot.srcHistory.filter((src) =>
      isAudioUrl(src, origin),
    );
    const preGesturePrefetch = prefetchRequests(requests, origin);

    expect(encodedBytes, 'Encoded initial-view byte measurement was empty').toBeGreaterThan(0);
    expectWithinBudget(
      'INITIAL_VIEW_BYTES_BUDGET',
      'initial library view encoded bytes excluding audio',
      encodedBytes,
      INITIAL_VIEW_BYTES_BUDGET,
      ' bytes',
    );
    expect(
      audioNetworkRequests.map((request) => request.url),
      'Audio network requests occurred before a user gesture',
    ).toEqual([]);
    expect(
      preGesturePrefetch.map((request) => request.url),
      'Next-page prefetch requests occurred before a user gesture',
    ).toEqual([]);
    expect(preGestureAudioSources, 'Audio sources were assigned before a user gesture').toEqual([]);
    expect(audioStubSnapshot.playCalls, 'Audio play() called before a user gesture').toBe(0);

    const resourceSummary = nonAudio
      .map((entry) => ({
        encodedBodySize: entry.encodedBodySize,
        name: new URL(entry.name).pathname,
        type: entry.initiatorType,
      }))
      .toSorted((left, right) => left.name.localeCompare(right.name));

    recordMetrics(testInfo, 'initial-library-view-resources', {
      audioNetworkRequestCount: audioNetworkRequests.length,
      encodedBytes,
      encodedKilobytes: round(encodedBytes / 1024, 2),
      externalRequestCount: externalRequests.length,
      passed: true,
      preGesturePrefetchRequestCount: preGesturePrefetch.length,
      requestCount: nonAudio.length,
    });
    console.log(`[performance-resources] ${JSON.stringify(resourceSummary)}`);
  });

  test('story page next-page warm-up starts only after a gesture and stays within load budgets', async ({
    page,
  }, testInfo) => {
    await installPerformanceProbe(page);
    await installAudioStub(page);
    const requests = attachRequestTracker(page);
    await page.goto(STORY_PAGE_MOTION_ROUTE, { waitUntil: 'load' });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await settleAfterLoad(page);
    await page.waitForFunction(() => {
      const image = document.querySelector('.story-view .painted-stage__image');
      return (
        image instanceof HTMLImageElement &&
        image.complete &&
        image.naturalWidth > 0 &&
        image.getAttribute('src') === '/art/tortoise-and-hare/page-3.webp'
      );
    });
    const origin = new URL(page.url()).origin;

    const preGesturePrefetch = prefetchRequests(requests, origin);
    expect(
      preGesturePrefetch.map((request) => request.url),
      'Next-page prefetch requests occurred before a user gesture',
    ).toEqual([]);
    expect(
      requests.filter((request) => isAudioUrl(request.url, origin)).map((request) => request.url),
      'Audio network requests occurred before a user gesture',
    ).toEqual([]);
    const preGestureAudio = await getAudioSnapshot(page);
    expect(preGestureAudio.playCalls).toBe(0);

    await page.getByRole('button', { name: 'Listen to this page', exact: true }).click();
    await expect.poll(() => prefetchRequests(requests, origin).length, { timeout: 5_000 }).toBe(2);
    await page.waitForTimeout(METRICS_SETTLE_MS);
    const warmRequests = prefetchRequests(requests, origin);
    const warmUrls = warmRequests.map((request) => new URL(request.url).pathname);
    expect(warmUrls).toHaveLength(2);
    expect(new Set(warmUrls).size).toBe(2);
    expect(warmUrls).toContain('/art/tortoise-and-hare/page-4.webp');
    expect(warmUrls.some((pathname) => pathname.startsWith('/audio/tortoise-and-hare/'))).toBe(
      true,
    );
    expect(warmRequests.filter((request) => request.url.endsWith('.webp'))).toHaveLength(1);

    const externalRequests = expectNoExternalRequests(
      requests,
      origin,
      'the story-page next-page warm-up',
    );
    const snapshot = await readPerfProbe(page);
    const lcpMs = round(snapshot.lcp, 2);
    const cls = round(snapshot.cls, 4);
    const longestLongTask = round(longestLongTaskMs(snapshot.longTasks), 2);
    expect(snapshot.lcp, 'LCP probe did not report a story-page load entry').toBeGreaterThan(0);
    expectWithinBudget('LCP_BUDGET_MS', 'story page load LCP', lcpMs, LCP_BUDGET_MS, ' ms');
    expectWithinBudget('CLS_BUDGET', 'story page load CLS', cls, CLS_BUDGET, '');
    expectWithinBudget(
      'LONG_TASK_BUDGET_MS',
      'story page load longest long task',
      longestLongTask,
      LONG_TASK_BUDGET_MS,
      ' ms',
    );

    recordMetrics(testInfo, 'story-page-prefetch-warm-up', {
      cls,
      externalRequestCount: externalRequests.length,
      lcpMs,
      longestLongTaskMs: longestLongTask,
      longTaskCount: snapshot.longTasks.length,
      passed: true,
      preGesturePrefetchRequestCount: preGesturePrefetch.length,
      prefetchRequestCount: warmRequests.length,
    });
  });
});
