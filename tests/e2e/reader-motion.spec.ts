import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { PROGRESS_KEY, STORY_ID, storyBook, storyPath, trackPageHealth } from './reader-fixtures';

const CALM_KEY = 'little-library.motion.calm.v1';
const PAGE_TRANSITION_COPY = {
  page4: `${storyBook.title} · Page 4 of 8 · Little Library`,
  page5: `${storyBook.title} · Page 5 of 8 · Little Library`,
} as const;

function storyPagePath(pageNumber: number): string {
  return `${storyPath}/page-${pageNumber}`;
}

interface MotionCallSummary {
  readonly properties: string[];
}

interface ListenerCounts {
  [key: string]: number;
}

interface MotionProbeState {
  readonly allCalls: MotionCallSummary[];
  readonly routeCalls: MotionCallSummary[];
  readonly rafCalls: number;
  readonly listenerCounts: ListenerCounts;
}

interface RouteAnimationInfo {
  readonly currentTime: number | null;
  readonly duration: number;
  readonly playState: string;
  readonly properties: string[];
}

interface RouteSnapshot {
  readonly activeElementId: string | null;
  readonly animations: RouteAnimationInfo[];
  readonly historyDelta: number;
  readonly opacity: string;
  readonly pathname: string;
  readonly runningAnimations: number;
  readonly title: string;
  readonly transform: string;
}

interface LayerMetric {
  readonly running: number;
  readonly transform: string;
  readonly x: number;
  readonly y: number;
}

interface AmbientSnapshot {
  readonly nodeCount: number;
  readonly properties: string[];
  readonly runningCount: number;
  readonly totalAnimations: number;
  readonly transform: string;
}

async function installMotionProbe(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const listenerCounts: ListenerCounts = {};
    const windowEventTypes = ['pointermove', 'pointerleave', 'blur', 'resize', 'orientationchange'];
    const documentEventTypes = ['visibilitychange'];
    for (const type of windowEventTypes) {
      listenerCounts[`window:${type}`] = 0;
    }
    for (const type of documentEventTypes) {
      listenerCounts[`document:${type}`] = 0;
    }

    const probe = {
      allCalls: [] as MotionCallSummary[],
      routeCalls: [] as MotionCallSummary[],
      rafCalls: 0,
      listenerCounts,
    };
    (window as unknown as { __motionProbe?: MotionProbeState }).__motionProbe = probe;

    const ignoredKeys = new Set(['offset', 'computedOffset', 'easing', 'composite']);
    const summarizeProperties = (keyframes: unknown): string[] => {
      const properties = new Set<string>();
      if (Array.isArray(keyframes)) {
        for (const frame of keyframes) {
          if (frame !== null && typeof frame === 'object') {
            for (const key of Object.keys(frame as Record<string, unknown>)) {
              if (!ignoredKeys.has(key)) {
                properties.add(key);
              }
            }
          }
        }
        return [...properties];
      }
      if (keyframes !== null && typeof keyframes === 'object') {
        for (const key of Object.keys(keyframes as Record<string, unknown>)) {
          if (!ignoredKeys.has(key)) {
            properties.add(key);
          }
        }
        return [...properties];
      }
      return keyframes === null || keyframes === undefined ? [] : [String(keyframes)];
    };

    const originalAnimate = Element.prototype.animate;
    Element.prototype.animate = function (
      this: Element,
      ...args: Parameters<Element['animate']>
    ): Animation {
      try {
        const summary: MotionCallSummary = {
          properties: summarizeProperties(args[0]),
        };
        probe.allCalls.push(summary);
        if (this.matches('.reader-route')) {
          probe.routeCalls.push(summary);
        }
      } catch {
        // The probe is observational only and must never break animation setup.
      }
      return originalAnimate.apply(this, args);
    } as Element['animate'];

    type MutableTarget = {
      addEventListener: (
        type: string,
        listener: EventListenerOrEventListenerObject | null,
        options?: AddEventListenerOptions | boolean,
      ) => void;
      removeEventListener: (
        type: string,
        listener: EventListenerOrEventListenerObject | null,
        options?: EventListenerOptions | boolean,
      ) => void;
    };

    const patchTarget = (
      rawTarget: EventTarget,
      prefix: 'window' | 'document',
      trackedTypes: readonly string[],
    ): void => {
      const target = rawTarget as unknown as MutableTarget;
      const originalAdd = target.addEventListener.bind(target);
      const originalRemove = target.removeEventListener.bind(target);
      target.addEventListener = (type, listener, options) => {
        if (trackedTypes.includes(type)) {
          const key = `${prefix}:${type}`;
          listenerCounts[key] = (listenerCounts[key] ?? 0) + 1;
        }
        return originalAdd(type, listener, options);
      };
      target.removeEventListener = (type, listener, options) => {
        if (trackedTypes.includes(type)) {
          const key = `${prefix}:${type}`;
          listenerCounts[key] = (listenerCounts[key] ?? 0) - 1;
        }
        return originalRemove(type, listener, options);
      };
    };

    patchTarget(window, 'window', windowEventTypes);
    patchTarget(document, 'document', documentEventTypes);

    const originalRaf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (callback: FrameRequestCallback): number => {
      probe.rafCalls += 1;
      return originalRaf(callback);
    };
  });
}

async function readMotionProbe(page: Page): Promise<MotionProbeState> {
  return page.evaluate(() => {
    const state = (window as unknown as { __motionProbe?: MotionProbeState }).__motionProbe;
    if (state === undefined) {
      throw new Error('Motion probe was not installed');
    }
    return state;
  });
}

function translationFromTransform(transform: string): { readonly x: number; readonly y: number } {
  if (transform === 'none' || transform === '') {
    return { x: 0, y: 0 };
  }
  const matrixMatch = /^matrix\((.+)\)$/.exec(transform);
  if (matrixMatch?.[1] !== undefined) {
    const parts = matrixMatch[1].split(',').map(Number);
    return { x: parts[4] ?? Number.NaN, y: parts[5] ?? Number.NaN };
  }
  const matrix3dMatch = /^matrix3d\((.+)\)$/.exec(transform);
  if (matrix3dMatch?.[1] !== undefined) {
    const parts = matrix3dMatch[1].split(',').map(Number);
    return { x: parts[12] ?? Number.NaN, y: parts[13] ?? Number.NaN };
  }
  return { x: Number.NaN, y: Number.NaN };
}

async function readRoute(page: Page): Promise<RouteSnapshot> {
  return page.evaluate(() => {
    const route = document.querySelector<HTMLElement>('.reader-route');
    const ignoredKeys = new Set(['offset', 'computedOffset', 'easing', 'composite']);
    const collectAnimations = (element: Element | null): RouteAnimationInfo[] => {
      if (element === null) {
        return [];
      }
      return Array.from(element.getAnimations())
        .filter((animation) => animation.playState === 'running')
        .map((animation) => {
          const effect = animation.effect instanceof KeyframeEffect ? animation.effect : null;
          const frames = effect?.getKeyframes() ?? [];
          const properties = new Set<string>();
          for (const frame of frames) {
            for (const key of Object.keys(frame)) {
              if (!ignoredKeys.has(key)) {
                properties.add(key);
              }
            }
          }
          const timing = effect?.getComputedTiming();
          const duration = typeof timing?.duration === 'number' ? timing.duration : 0;
          return {
            currentTime: typeof animation.currentTime === 'number' ? animation.currentTime : null,
            duration,
            playState: animation.playState,
            properties: [...properties],
          };
        });
    };
    return {
      activeElementId: document.activeElement?.id ?? null,
      animations: collectAnimations(route),
      historyDelta: 0,
      opacity: route === null ? '1' : getComputedStyle(route).opacity,
      pathname: window.location.pathname,
      runningAnimations:
        route === null
          ? 0
          : route.getAnimations().filter((animation) => animation.playState === 'running').length,
      title: document.title,
      transform: route === null ? 'none' : getComputedStyle(route).transform,
    };
  });
}

async function clickAndSnapshotRoute(page: Page, waitForAnimation = true): Promise<RouteSnapshot> {
  return page.evaluate(async (expectAnimation) => {
    const ignoredKeys = new Set(['offset', 'computedOffset', 'easing', 'composite']);
    const link = [...document.querySelectorAll<HTMLAnchorElement>('a')].find(
      (candidate) => candidate.textContent?.trim() === 'Next',
    );
    if (link === undefined) {
      throw new Error('Next link not found');
    }
    const historyBefore = window.history.length;
    const pathnameBefore = window.location.pathname;
    const titleBefore = document.title;
    const nextFrame = () =>
      new Promise<void>((resolve) => {
        setTimeout(resolve, 0);
      });
    link.click();
    await Promise.resolve();
    await Promise.resolve();
    const commitDeadline = performance.now() + 5_000;
    while (
      (document.activeElement?.id !== 'reader-main' ||
        document.title === titleBefore ||
        window.location.pathname === pathnameBefore) &&
      performance.now() < commitDeadline
    ) {
      await nextFrame();
    }

    const route = document.querySelector<HTMLElement>('.reader-route');
    if (expectAnimation) {
      const animationDeadline = performance.now() + 5_000;
      while (
        (route === null ||
          !route.getAnimations().some((animation) => animation.playState === 'running')) &&
        performance.now() < animationDeadline
      ) {
        await nextFrame();
      }
    }

    const animations: RouteAnimationInfo[] = [];
    if (route !== null) {
      for (const animation of route.getAnimations()) {
        if (animation.playState !== 'running') {
          continue;
        }
        const effect = animation.effect instanceof KeyframeEffect ? animation.effect : null;
        const frames = effect?.getKeyframes() ?? [];
        const properties = new Set<string>();
        for (const frame of frames) {
          for (const key of Object.keys(frame)) {
            if (!ignoredKeys.has(key)) {
              properties.add(key);
            }
          }
        }
        const timing = effect?.getComputedTiming();
        animations.push({
          currentTime: typeof animation.currentTime === 'number' ? animation.currentTime : null,
          duration: typeof timing?.duration === 'number' ? timing.duration : 0,
          playState: animation.playState,
          properties: [...properties],
        });
      }
    }

    return {
      activeElementId: document.activeElement?.id ?? null,
      animations,
      historyDelta: window.history.length - historyBefore,
      opacity: route === null ? '1' : getComputedStyle(route).opacity,
      pathname: window.location.pathname,
      runningAnimations:
        route === null
          ? 0
          : route.getAnimations().filter((animation) => animation.playState === 'running').length,
      title: document.title,
      transform: route === null ? 'none' : getComputedStyle(route).transform,
    };
  }, waitForAnimation);
}

async function waitForRouteSettled(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const route = document.querySelector('.reader-route');
    if (route === null) {
      return false;
    }
    return route.getAnimations().every((animation) => animation.playState !== 'running');
  });
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => resolve());
        });
      }),
  );
}

async function readLayers(page: Page): Promise<Record<string, LayerMetric>> {
  return page.evaluate(() => {
    const result: Record<string, LayerMetric> = {};
    for (const element of document.querySelectorAll<Element>('.reader-stage [data-parallax]')) {
      const layer = element.getAttribute('data-parallax');
      if (layer === null) {
        continue;
      }
      const transform = getComputedStyle(element).transform;
      let x = 0;
      let y = 0;
      const matrixMatch = /^matrix\((.+)\)$/.exec(transform);
      if (matrixMatch?.[1] !== undefined) {
        const parts = matrixMatch[1].split(',').map(Number);
        x = parts[4] ?? 0;
        y = parts[5] ?? 0;
      } else {
        const matrix3dMatch = /^matrix3d\((.+)\)$/.exec(transform);
        if (matrix3dMatch?.[1] !== undefined) {
          const parts = matrix3dMatch[1].split(',').map(Number);
          x = parts[12] ?? 0;
          y = parts[13] ?? 0;
        }
      }
      result[layer] = {
        running: element.getAnimations().filter((animation) => animation.playState === 'running')
          .length,
        transform,
        x,
        y,
      };
    }
    return result;
  });
}

async function readAmbient(page: Page): Promise<AmbientSnapshot> {
  return page.evaluate(async () => {
    const sample = () => {
      const ignoredKeys = new Set(['offset', 'computedOffset', 'easing', 'composite']);
      const nodes = [...document.querySelectorAll<Element>('.reader-stage [data-ambient-drift]')];
      const allAnimations = nodes.flatMap((node) => Array.from(node.getAnimations()));
      const running = allAnimations.filter((animation) => animation.playState === 'running');
      const properties = new Set<string>();
      for (const animation of running) {
        const effect = animation.effect instanceof KeyframeEffect ? animation.effect : null;
        for (const frame of effect?.getKeyframes() ?? []) {
          for (const key of Object.keys(frame)) {
            if (!ignoredKeys.has(key)) {
              properties.add(key);
            }
          }
        }
      }
      const first = nodes[0];
      return {
        nodeCount: nodes.length,
        properties: [...properties],
        runningCount: running.length,
        totalAnimations: allAnimations.length,
        transform: first === undefined ? 'none' : getComputedStyle(first).transform,
      };
    };
    let result = sample();
    if (result.runningCount === 0) {
      // A single zero sample can land in a gap before intermittent ambient
      // animations start; confirm the zero ~300ms later before reporting it.
      await new Promise((resolvePromise) => setTimeout(resolvePromise, 300));
      const resampled = sample();
      if (resampled.runningCount > 0) {
        result = resampled;
      }
    }
    return result;
  });
}

async function setDocumentHidden(page: Page, hidden: boolean): Promise<void> {
  await page.evaluate((nextHidden) => {
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      get: () => nextHidden,
    });
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => (nextHidden ? 'hidden' : 'visible'),
    });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
}

function expectRouteAtRest(snapshot: RouteSnapshot): void {
  expect(snapshot.runningAnimations).toBe(0);
  const translation = translationFromTransform(snapshot.transform);
  expect(Number.isFinite(translation.x)).toBe(true);
  expect(Number.isFinite(translation.y)).toBe(true);
  expect(Math.abs(translation.x)).toBeLessThan(0.1);
  expect(Math.abs(translation.y)).toBeLessThan(0.1);
  expect(Number.parseFloat(snapshot.opacity)).toBeCloseTo(1, 3);
}

test.describe('reader route transitions, parallax and calm motion', () => {
  test.describe.configure({ timeout: 180_000 });

  test('route transitions commit focus, title and history before animating, and deep-link load skips entrance motion', async ({
    page,
    baseURL,
  }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await installMotionProbe(page);
    const health = trackPageHealth(page, baseURL);
    await page.goto(storyPagePath(3));
    await expect(page.getByText('Page 3 of 8', { exact: true })).toBeVisible();
    await expect(page).toHaveTitle(`${storyBook.title} · Page 3 of 8 · Little Library`);

    const initialProbe = await readMotionProbe(page);
    expect(initialProbe.routeCalls).toEqual([]);
    const initialRoute = await readRoute(page);
    expect(initialRoute.transform).toBe('none');
    expect(initialRoute.opacity).toBe('1');
    expect(initialRoute.runningAnimations).toBe(0);

    const snapshot = await clickAndSnapshotRoute(page);
    expect(snapshot.pathname).toBe(storyPagePath(4));
    expect(snapshot.title).toBe(PAGE_TRANSITION_COPY.page4);
    expect(snapshot.activeElementId).toBe('reader-main');
    expect(snapshot.historyDelta).toBe(1);
    expect(snapshot.animations.length).toBeGreaterThan(0);
    const transitionProperties = new Set<string>();
    for (const animation of snapshot.animations) {
      expect(animation.playState).toBe('running');
      for (const property of animation.properties) {
        expect(['opacity', 'transform']).toContain(property);
        transitionProperties.add(property);
      }
      expect(Math.abs(animation.duration - 420)).toBeLessThanOrEqual(5);
      expect(animation.currentTime).not.toBeNull();
      expect(animation.currentTime ?? Number.POSITIVE_INFINITY).toBeLessThan(animation.duration);
    }
    expect([...transitionProperties].toSorted()).toEqual(['opacity', 'transform']);

    await waitForRouteSettled(page);
    const settled = await readRoute(page);
    expect(settled.pathname).toBe(storyPagePath(4));
    expectRouteAtRest(settled);

    const afterProbe = await readMotionProbe(page);
    expect(afterProbe.routeCalls.length).toBeGreaterThanOrEqual(1);
    expect(afterProbe.allCalls.length).toBeGreaterThan(0);
    for (const call of afterProbe.allCalls) {
      expect(call.properties.length).toBeGreaterThan(0);
      for (const property of call.properties) {
        expect(['opacity', 'transform']).toContain(property);
      }
    }

    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
    expect(health.thirdPartyRequests).toEqual([]);
  });

  test('fine-pointer parallax moves decorative layers proportionally within bounds and leaves text and controls still', async ({
    page,
    baseURL,
  }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await installMotionProbe(page);
    const health = trackPageHealth(page, baseURL);
    await page.goto(storyPagePath(3));
    await expect(page.getByText('Page 3 of 8', { exact: true })).toBeVisible();
    expect(
      await page.evaluate(() => matchMedia('(hover: hover) and (pointer: fine)').matches),
    ).toBe(true);

    const ambient = await readAmbient(page);
    expect(ambient.nodeCount).toBeGreaterThan(0);
    await expect
      .poll(async () => (await readAmbient(page)).runningCount, { timeout: 15_000 })
      .toBeGreaterThan(0);
    for (const property of ambient.properties) {
      expect(['opacity', 'transform']).toContain(property);
    }
    const ambientFirst = (await readAmbient(page)).transform;
    await expect
      .poll(async () => (await readAmbient(page)).transform !== ambientFirst, {
        intervals: [100],
        timeout: 15_000,
      })
      .toBe(true);

    const viewport = page.viewportSize();
    if (viewport === null) {
      throw new Error('Viewport size is unavailable');
    }
    const target = { x: viewport.width * 0.95, y: viewport.height * 0.95 };
    const depths: Readonly<Record<string, number>> = {
      sky: 0.1,
      far: 0.28,
      mid: 0.55,
      cast: 0.82,
      foreground: 1.12,
      'light-atmosphere': 0.2,
    };
    const maxX = 14;
    const maxY = 9;
    const normalizedX = (target.x / viewport.width) * 2 - 1;
    const normalizedY = (target.y / viewport.height) * 2 - 1;
    await page.mouse.move(target.x, target.y, { steps: 4 });
    await expect
      .poll(
        async () => {
          const snapshot = await readLayers(page);
          return Object.entries(depths).every(([layer, depth]) => {
            const metric = snapshot[layer];
            if (metric === undefined) {
              return false;
            }
            const expectedX = normalizedX * Math.min(depth * maxX, maxX);
            const expectedY = normalizedY * Math.min(depth * maxY, maxY);
            return Math.abs(metric.x - expectedX) < 0.75 && Math.abs(metric.y - expectedY) < 0.75;
          });
        },
        { timeout: 15_000 },
      )
      .toBe(true);

    const layers = await readLayers(page);
    for (const [layer, depth] of Object.entries(depths)) {
      const metric = layers[layer];
      if (metric === undefined) {
        throw new Error(`Missing parallax layer ${layer}`);
      }
      const expectedX = normalizedX * Math.min(depth * maxX, maxX);
      const expectedY = normalizedY * Math.min(depth * maxY, maxY);
      expect(Math.abs(metric.x - expectedX), `${layer} x`).toBeLessThan(0.75);
      expect(Math.abs(metric.y - expectedY), `${layer} y`).toBeLessThan(0.75);
      expect(Math.abs(metric.x), `${layer} x bound`).toBeLessThanOrEqual(maxX + 0.01);
      expect(Math.abs(metric.y), `${layer} y bound`).toBeLessThanOrEqual(maxY + 0.01);
      expect(metric.x, `${layer} direction`).toBeGreaterThan(0);
      expect(metric.y, `${layer} direction`).toBeGreaterThan(0);
    }
    const depthOrder = ['sky', 'far', 'mid', 'cast', 'foreground'];
    for (let index = 1; index < depthOrder.length; index += 1) {
      const previousName = depthOrder[index - 1];
      const currentName = depthOrder[index];
      const previous = previousName === undefined ? undefined : layers[previousName];
      const current = currentName === undefined ? undefined : layers[currentName];
      if (previous === undefined || current === undefined) {
        throw new Error(`Missing ordered parallax layers at ${String(index)}`);
      }
      expect(current.x, `x depth order at ${String(currentName)}`).toBeGreaterThan(previous.x);
      expect(current.y, `y depth order at ${String(currentName)}`).toBeGreaterThan(previous.y);
    }

    const still = await page.evaluate(() => {
      const selectors = [
        '.reader-overlay',
        '.reader-topbar',
        '.reader-panel',
        '.story-read-aloud',
        '.reader-action',
        '#reader-main',
      ];
      return selectors.map((selector) => ({
        count: document.querySelectorAll(selector).length,
        selector,
        transforms: [...document.querySelectorAll<HTMLElement>(selector)].map(
          (element) => getComputedStyle(element).transform,
        ),
      }));
    });
    for (const entry of still) {
      expect(entry.count, entry.selector).toBeGreaterThan(0);
      for (const transform of entry.transforms) {
        expect(transform, entry.selector).toBe('none');
      }
    }
    expect(await page.locator('.reader-overlay [data-parallax]').count()).toBe(0);

    await page.evaluate(() => {
      window.dispatchEvent(new PointerEvent('pointerleave'));
    });
    await expect
      .poll(
        async () => {
          const snapshot = await readLayers(page);
          return Object.values(snapshot).every(
            (metric) => Math.abs(metric.x) < 0.1 && Math.abs(metric.y) < 0.1,
          );
        },
        { timeout: 15_000 },
      )
      .toBe(true);
    const reset = await readLayers(page);
    for (const [layer, metric] of Object.entries(reset)) {
      expect(Math.abs(metric.x), `${layer} reset x`).toBeLessThan(0.1);
      expect(Math.abs(metric.y), `${layer} reset y`).toBeLessThan(0.1);
    }

    const probe = await readMotionProbe(page);
    expect(probe.allCalls.length).toBeGreaterThan(0);
    for (const call of probe.allCalls) {
      for (const property of call.properties) {
        expect(['opacity', 'transform']).toContain(property);
      }
    }

    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  test('coarse/no-hover pointer devices disable pointer parallax while ambient drift continues', async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({
      baseURL,
      hasTouch: true,
      isMobile: true,
      reducedMotion: 'no-preference',
      serviceWorkers: 'block',
      viewport: { height: 800, width: 1280 },
    });
    const page = await context.newPage();
    try {
      const health = trackPageHealth(page, baseURL);
      await page.goto(storyPagePath(3));
      await expect(page.getByText('Page 3 of 8', { exact: true })).toBeVisible();
      const capabilities = await page.evaluate(() => ({
        finePointer: matchMedia('(hover: hover) and (pointer: fine)').matches,
        pointerCoarse: matchMedia('(pointer: coarse)').matches,
      }));
      expect(capabilities.finePointer).toBe(false);
      expect(capabilities.pointerCoarse).toBe(true);

      await expect
        .poll(async () => (await readAmbient(page)).runningCount, { timeout: 15_000 })
        .toBeGreaterThan(0);
      await page.evaluate(() => {
        for (let index = 0; index < 3; index += 1) {
          window.dispatchEvent(
            new PointerEvent('pointermove', {
              clientX: 1180,
              clientY: 760,
              pointerType: 'mouse',
            }),
          );
        }
      });
      await page.mouse.move(1180, 760);
      await page.waitForTimeout(350);

      const layers = await readLayers(page);
      expect(Object.keys(layers).length).toBeGreaterThan(0);
      for (const [layer, metric] of Object.entries(layers)) {
        expect(Math.abs(metric.x), `${layer} x`).toBeLessThan(0.05);
        expect(Math.abs(metric.y), `${layer} y`).toBeLessThan(0.05);
        expect(metric.running, `${layer} animations`).toBe(0);
      }
      expect(health.consoleErrors).toEqual([]);
      expect(health.pageErrors).toEqual([]);
    } finally {
      await context.close();
    }
  });

  test('OS reduced-motion forces calm, communicates the system source and disables ambient, parallax and CSS loops', async ({
    page,
    baseURL,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const health = trackPageHealth(page, baseURL);
    await page.goto(storyPagePath(3));
    await expect(page.getByText('Page 3 of 8', { exact: true })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'true');
    const toggle = page.locator('[data-calm-toggle]');
    await expect(toggle).toHaveCount(1);
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await expect(toggle).toHaveAttribute('data-forced-by-system', 'true');
    await expect(toggle).toHaveAttribute(
      'aria-label',
      'Calm mode on — Reduced motion from device settings',
    );
    await expect(toggle).toContainText('Calm mode on');
    await expect(toggle).toContainText('Reduced motion from device settings');

    await expect
      .poll(async () => (await readAmbient(page)).runningCount, { timeout: 15_000 })
      .toBe(0);
    await page.mouse.move(1180, 760);
    await page.waitForTimeout(300);
    const calmLayers = await readLayers(page);
    expect(Object.keys(calmLayers).length).toBeGreaterThan(0);
    for (const [layer, metric] of Object.entries(calmLayers)) {
      expect(Math.abs(metric.x), `${layer} calm x`).toBeLessThan(0.05);
      expect(Math.abs(metric.y), `${layer} calm y`).toBeLessThan(0.05);
      expect(metric.running, `${layer} calm animations`).toBe(0);
    }

    const snapshot = await clickAndSnapshotRoute(page, false);
    expect(snapshot.pathname).toBe(storyPagePath(4));
    expect(snapshot.title).toBe(PAGE_TRANSITION_COPY.page4);
    expect(snapshot.activeElementId).toBe('reader-main');
    expect(snapshot.historyDelta).toBe(1);
    for (const animation of snapshot.animations) {
      expect(animation.duration).toBeLessThanOrEqual(150);
      expect(animation.properties).not.toContain('transform');
      for (const property of animation.properties) {
        expect(property).toBe('opacity');
      }
    }
    await waitForRouteSettled(page);
    expectRouteAtRest(await readRoute(page));

    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: 'Little Library' })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'true');
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await expect(toggle).toContainText('Reduced motion from device settings');
    // Production library ambient loop: stage drift on [data-ambient-drift]
    // (the placeholder .library-nook__beam no longer renders on this view).
    expect((await readAmbient(page)).nodeCount).toBeGreaterThan(0);
    await expect
      .poll(async () => (await readAmbient(page)).runningCount, { timeout: 15_000 })
      .toBe(0);

    await toggle.click();
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'true');
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await expect(toggle).toContainText('Reduced motion from device settings');
    expect(
      JSON.parse(
        (await page.evaluate((key) => localStorage.getItem(key), CALM_KEY)) ?? 'null',
      ) as unknown,
    ).toEqual({ calm: true, version: 1 });

    await toggle.click();
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'true');
    expect(
      JSON.parse(
        (await page.evaluate((key) => localStorage.getItem(key), CALM_KEY)) ?? 'null',
      ) as unknown,
    ).toEqual({ calm: false, version: 1 });

    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'false');
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await expect(toggle).toHaveAttribute('data-forced-by-system', 'false');
    await expect(toggle).toHaveAttribute('aria-label', 'Calm mode off');
    await expect(toggle).not.toContainText('Reduced motion from device settings');
    await expect
      .poll(async () => (await readAmbient(page)).runningCount, { timeout: 15_000 })
      .toBeGreaterThan(0);

    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  test('calm toggle persists its versioned preference across reload and switches transitions, layers and CSS loops', async ({
    page,
    baseURL,
  }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const health = trackPageHealth(page, baseURL);
    await page.goto(storyPagePath(3));
    await expect(page.getByText('Page 3 of 8', { exact: true })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'false');
    const toggle = page.locator('[data-calm-toggle]');
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await expect(toggle).toHaveAttribute('aria-label', 'Calm mode off');
    await expect(toggle).toHaveAttribute('data-forced-by-system', 'false');
    await expect(toggle).toContainText('Calm mode off');
    expect(await page.evaluate((key) => localStorage.getItem(key), CALM_KEY)).toBeNull();
    const progressBefore = await page.evaluate((key) => localStorage.getItem(key), PROGRESS_KEY);
    expect(progressBefore).toContain('page-3');
    await expect
      .poll(async () => (await readAmbient(page)).runningCount, { timeout: 15_000 })
      .toBeGreaterThan(0);

    await toggle.click();
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'true');
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await expect(toggle).toHaveAttribute('aria-label', 'Calm mode on');
    await expect(toggle).toHaveAttribute('data-forced-by-system', 'false');
    await expect(toggle).toContainText('Calm mode on');
    await expect(toggle).not.toContainText('Reduced motion from device settings');
    expect(
      JSON.parse(
        (await page.evaluate((key) => localStorage.getItem(key), CALM_KEY)) ?? 'null',
      ) as unknown,
    ).toEqual({ calm: true, version: 1 });
    expect(await page.evaluate((key) => localStorage.getItem(key), PROGRESS_KEY)).toBe(
      progressBefore,
    );
    await expect
      .poll(async () => (await readAmbient(page)).runningCount, { timeout: 15_000 })
      .toBe(0);
    await page.mouse.move(1180, 760);
    await page.waitForTimeout(300);
    for (const [layer, metric] of Object.entries(await readLayers(page))) {
      expect(Math.abs(metric.x), `${layer} calm x`).toBeLessThan(0.05);
      expect(Math.abs(metric.y), `${layer} calm y`).toBeLessThan(0.05);
      expect(metric.running, `${layer} calm animations`).toBe(0);
    }

    const snapshot = await clickAndSnapshotRoute(page, false);
    expect(snapshot.pathname).toBe(storyPagePath(4));
    expect(snapshot.title).toBe(PAGE_TRANSITION_COPY.page4);
    expect(snapshot.activeElementId).toBe('reader-main');
    expect(snapshot.historyDelta).toBe(1);
    for (const animation of snapshot.animations) {
      expect(animation.duration).toBeLessThanOrEqual(150);
      expect(animation.properties).not.toContain('transform');
      for (const property of animation.properties) {
        expect(property).toBe('opacity');
      }
    }
    await waitForRouteSettled(page);
    expectRouteAtRest(await readRoute(page));
    expect(
      JSON.parse(
        (await page.evaluate((key) => localStorage.getItem(key), PROGRESS_KEY)) ?? 'null',
      ) as { lastPageByStory?: Record<string, string> },
    ).toMatchObject({ lastPageByStory: { [STORY_ID]: 'page-4' } });

    await page.reload();
    await expect(page.getByText('Page 4 of 8', { exact: true })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'true');
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await expect(toggle).toHaveAttribute('aria-label', 'Calm mode on');
    await expect(toggle).not.toContainText('Reduced motion from device settings');

    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: 'Little Library' })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'true');
    // Production library ambient loop: stage drift on [data-ambient-drift]
    // (the placeholder .library-nook__beam no longer renders on this view).
    expect((await readAmbient(page)).nodeCount).toBeGreaterThan(0);
    await expect
      .poll(async () => (await readAmbient(page)).runningCount, { timeout: 15_000 })
      .toBe(0);

    await toggle.click();
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'false');
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await expect(toggle).toHaveAttribute('aria-label', 'Calm mode off');
    expect(
      JSON.parse(
        (await page.evaluate((key) => localStorage.getItem(key), CALM_KEY)) ?? 'null',
      ) as unknown,
    ).toEqual({ calm: false, version: 1 });
    await expect
      .poll(async () => (await readAmbient(page)).runningCount, { timeout: 15_000 })
      .toBeGreaterThan(0);

    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Little Library' })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'false');
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await expect
      .poll(async () => (await readAmbient(page)).runningCount, { timeout: 15_000 })
      .toBeGreaterThan(0);

    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  test('live OS reduced-motion changes update calm state, forced indication and motion loops', async ({
    page,
    baseURL,
  }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const health = trackPageHealth(page, baseURL);
    await page.goto(storyPagePath(3));
    await expect(page.getByText('Page 3 of 8', { exact: true })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'false');
    const toggle = page.locator('[data-calm-toggle]');
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await expect(toggle).toHaveAttribute('data-forced-by-system', 'false');
    await expect
      .poll(async () => (await readAmbient(page)).runningCount, { timeout: 15_000 })
      .toBeGreaterThan(0);

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'true');
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await expect(toggle).toHaveAttribute('data-forced-by-system', 'true');
    await expect(toggle).toHaveAttribute(
      'aria-label',
      'Calm mode on — Reduced motion from device settings',
    );
    await expect(toggle).toContainText('Reduced motion from device settings');
    await expect
      .poll(async () => (await readAmbient(page)).runningCount, { timeout: 15_000 })
      .toBe(0);
    await page.mouse.move(1180, 760);
    await page.waitForTimeout(300);
    for (const [layer, metric] of Object.entries(await readLayers(page))) {
      expect(Math.abs(metric.x), `${layer} calm x`).toBeLessThan(0.05);
      expect(Math.abs(metric.y), `${layer} calm y`).toBeLessThan(0.05);
      expect(metric.running, `${layer} calm animations`).toBe(0);
    }

    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'false');
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await expect(toggle).toHaveAttribute('data-forced-by-system', 'false');
    await expect(toggle).toHaveAttribute('aria-label', 'Calm mode off');
    await expect(toggle).not.toContainText('Reduced motion from device settings');
    await expect
      .poll(async () => (await readAmbient(page)).runningCount, { timeout: 15_000 })
      .toBeGreaterThan(0);
    const viewport = page.viewportSize();
    if (viewport === null) {
      throw new Error('Viewport size is unavailable');
    }
    await page.mouse.move(viewport.width * 0.95, viewport.height * 0.95);
    await expect
      .poll(async () => (await readLayers(page)).foreground?.x ?? 0, { timeout: 15_000 })
      .toBeGreaterThan(10);

    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: 'Little Library' })).toBeVisible();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'true');
    expect((await readAmbient(page)).nodeCount).toBeGreaterThan(0);
    await expect
      .poll(async () => (await readAmbient(page)).runningCount, { timeout: 15_000 })
      .toBe(0);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(page.locator('html')).toHaveAttribute('data-calm', 'false');
    await expect
      .poll(async () => (await readAmbient(page)).runningCount, { timeout: 15_000 })
      .toBeGreaterThan(0);

    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  test('hidden document suspends ambient, pointer and route motion and resumes safely', async ({
    page,
    baseURL,
  }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await installMotionProbe(page);
    const health = trackPageHealth(page, baseURL);
    await page.goto(storyPagePath(3));
    await expect(page.getByText('Page 3 of 8', { exact: true })).toBeVisible();
    await expect
      .poll(async () => (await readAmbient(page)).runningCount, { timeout: 15_000 })
      .toBeGreaterThan(0);
    await waitForRouteSettled(page);

    await setDocumentHidden(page, true);
    await expect
      .poll(async () => (await readAmbient(page)).runningCount, { timeout: 15_000 })
      .toBe(0);
    await page.waitForTimeout(100);
    const beforeHiddenEvents = await readMotionProbe(page);
    await page.evaluate(() => {
      for (let index = 0; index < 5; index += 1) {
        window.dispatchEvent(
          new PointerEvent('pointermove', {
            clientX: 1120,
            clientY: 690,
            pointerType: 'mouse',
          }),
        );
      }
    });
    await page.waitForTimeout(250);
    const afterHiddenEvents = await readMotionProbe(page);
    expect(afterHiddenEvents.rafCalls).toBe(beforeHiddenEvents.rafCalls);
    for (const [layer, metric] of Object.entries(await readLayers(page))) {
      expect(Math.abs(metric.x), `${layer} hidden x`).toBeLessThan(0.05);
      expect(Math.abs(metric.y), `${layer} hidden y`).toBeLessThan(0.05);
      expect(metric.running, `${layer} hidden animations`).toBe(0);
    }

    await setDocumentHidden(page, false);
    await expect
      .poll(async () => (await readAmbient(page)).runningCount, { timeout: 15_000 })
      .toBeGreaterThan(0);
    const viewport = page.viewportSize();
    if (viewport === null) {
      throw new Error('Viewport size is unavailable');
    }
    await page.mouse.move(viewport.width * 0.9, viewport.height * 0.9);
    await expect
      .poll(async () => (await readLayers(page)).foreground?.x ?? 0, { timeout: 15_000 })
      .toBeGreaterThan(10);

    const midHidden = await page.evaluate(async () => {
      const link = [...document.querySelectorAll<HTMLAnchorElement>('a')].find(
        (candidate) => candidate.textContent?.trim() === 'Next',
      );
      if (link === undefined) {
        throw new Error('Next link not found');
      }
      const route = document.querySelector<HTMLElement>('.reader-route');
      const runningRouteAnimations = () =>
        route === null
          ? 0
          : route.getAnimations().filter((animation) => animation.playState === 'running').length;
      link.click();
      const deadline = performance.now() + 5_000;
      while (runningRouteAnimations() === 0 && performance.now() < deadline) {
        await new Promise<void>((resolve) => {
          setTimeout(resolve, 0);
        });
      }
      const runningBefore = runningRouteAnimations();
      Object.defineProperty(document, 'hidden', {
        configurable: true,
        get: () => true,
      });
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        get: () => 'hidden',
      });
      document.dispatchEvent(new Event('visibilitychange'));
      await new Promise<void>((resolve) => {
        setTimeout(resolve, 0);
      });
      const runningAfter = runningRouteAnimations();
      return {
        opacity: route === null ? '1' : getComputedStyle(route).opacity,
        pathname: window.location.pathname,
        runningAfter,
        runningBefore,
        title: document.title,
        transform: route === null ? 'none' : getComputedStyle(route).transform,
      };
    });
    expect(midHidden.pathname).toBe(storyPagePath(4));
    expect(midHidden.title).toBe(PAGE_TRANSITION_COPY.page4);
    expect(midHidden.runningBefore).toBeGreaterThan(0);
    expect(midHidden.runningAfter).toBe(0);
    const hiddenTranslation = translationFromTransform(midHidden.transform);
    expect(Math.abs(hiddenTranslation.x)).toBeLessThan(0.1);
    expect(Math.abs(hiddenTranslation.y)).toBeLessThan(0.1);
    expect(Number.parseFloat(midHidden.opacity)).toBeCloseTo(1, 3);
    await expect
      .poll(async () => (await readAmbient(page)).runningCount, { timeout: 15_000 })
      .toBe(0);

    await setDocumentHidden(page, false);
    await expect
      .poll(async () => (await readAmbient(page)).runningCount, { timeout: 15_000 })
      .toBeGreaterThan(0);
    await waitForRouteSettled(page);
    const settled = await readRoute(page);
    expect(settled.pathname).toBe(storyPagePath(4));
    expectRouteAtRest(settled);

    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });

  test('rapid interrupted navigation settles cleanly, cleans up listeners and leaves no errors', async ({
    page,
    baseURL,
  }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await installMotionProbe(page);
    const health = trackPageHealth(page, baseURL);
    await page.goto(storyPagePath(3));
    await expect(page.getByText('Page 3 of 8', { exact: true })).toBeVisible();
    await waitForRouteSettled(page);
    await page.waitForTimeout(100);
    const initialProbe = await readMotionProbe(page);
    expect(initialProbe.listenerCounts['window:pointermove'] ?? 0).toBeGreaterThan(0);
    expect(initialProbe.listenerCounts['window:resize'] ?? 0).toBeGreaterThan(0);
    expect(initialProbe.listenerCounts['document:visibilitychange'] ?? 0).toBeGreaterThan(0);

    const snapshot = await page.evaluate(async () => {
      const waitFrame = () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => resolve());
        });
      const findNext = () =>
        [...document.querySelectorAll<HTMLAnchorElement>('a')].find(
          (candidate) => candidate.textContent?.trim() === 'Next',
        );
      const clickNext = async (): Promise<void> => {
        const link = findNext();
        if (link === undefined) {
          throw new Error('Next link not found');
        }
        link.click();
        await waitFrame();
      };
      const press = async (key: string): Promise<void> => {
        window.dispatchEvent(
          new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key }),
        );
        await waitFrame();
      };
      const historyBefore = window.history.length;
      await clickNext();
      await press('ArrowRight');
      await press('ArrowLeft');
      await clickNext();
      await waitFrame();
      return {
        activeElementId: document.activeElement?.id ?? null,
        historyDelta: window.history.length - historyBefore,
        pathname: window.location.pathname,
        title: document.title,
      };
    });

    expect(snapshot.pathname).toBe(storyPagePath(5));
    expect(snapshot.title).toBe(PAGE_TRANSITION_COPY.page5);
    expect(snapshot.historyDelta).toBe(4);
    await expect(page).toHaveURL((url) => url.pathname === storyPagePath(5));
    await expect(page).toHaveTitle(PAGE_TRANSITION_COPY.page5);
    await expect.poll(() => page.evaluate(() => document.activeElement?.id)).toBe('reader-main');
    await waitForRouteSettled(page);
    await page.waitForTimeout(150);
    const settled = await readRoute(page);
    expectRouteAtRest(settled);
    expect(
      JSON.parse(
        (await page.evaluate((key) => localStorage.getItem(key), PROGRESS_KEY)) ?? 'null',
      ) as { lastPageByStory?: Record<string, string> },
    ).toMatchObject({ lastPageByStory: { [STORY_ID]: 'page-5' } });
    expect(await page.locator('.reader-route').count()).toBe(1);
    expect(await page.locator('.reader-view').count()).toBe(1);

    const afterProbe = await readMotionProbe(page);
    expect(afterProbe.listenerCounts).toEqual(initialProbe.listenerCounts);

    expect(health.consoleErrors).toEqual([]);
    expect(health.pageErrors).toEqual([]);
  });
});
