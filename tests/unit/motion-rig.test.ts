import { describe, expect, it } from 'vitest';
import {
  MOTION_TOKENS,
  buildRigGestureKeyframes,
  getRigMotionPreset,
  parseMotionPx,
  parseMotionTimeMs,
} from '../../src/lib/motion/index.ts';
import {
  PRODUCTION_DAISY_RESPONSE_GESTURE,
  PRODUCTION_RIG_PLACEMENTS,
  createProductionRigMotion,
  listProductionRigSelectors,
  type ProductionRigMotion,
  type RigAnimateFn,
  type RigAnimationOptions,
  type RigTimers,
} from '../../src/lib/reader/production-rig.ts';
import { getProductionScene } from '../../src/lib/art/index.ts';
import type { HotspotMotionStartEvent } from '../../src/lib/reader/index.ts';

interface FakeStyle {
  transform: string;
  removeProperty(name: string): void;
}

interface FakeGroup {
  readonly attributes: Map<string, string>;
  readonly removed: string[];
  readonly style: FakeStyle;
  getAttribute(name: string): string | null;
  removeAttribute(name: string): void;
  setAttribute(name: string, value: string): void;
}

function createFakeGroup(): FakeGroup {
  const attributes = new Map<string, string>();
  const removed: string[] = [];
  const style: FakeStyle = {
    transform: 'translate(1px)',
    removeProperty(name: string) {
      removed.push(name);
      if (name === 'transform') {
        style.transform = '';
      }
    },
  };
  return {
    attributes,
    getAttribute(name: string) {
      return attributes.get(name) ?? null;
    },
    removeAttribute(name: string) {
      attributes.delete(name);
    },
    removed,
    setAttribute(name: string, value: string) {
      attributes.set(name, value);
    },
    style,
  };
}

interface FakeRoot {
  readonly root: ParentNode;
  readonly groups: Map<string, FakeGroup>;
}

function createFakeRoot(): FakeRoot {
  const scene = getProductionScene('tortoise-and-hare-page-3');
  if (scene === undefined) {
    throw new Error('Missing composed Page 3 production scene');
  }
  const groups = new Map<string, FakeGroup>();
  for (const rigGroup of scene.rigGroups) {
    groups.set(`${rigGroup.placementId}:${rigGroup.group}`, createFakeGroup());
  }
  const root = {
    querySelector(selector: string) {
      const match = /^\[data-rig-group="([^"]+)"\]$/.exec(selector);
      if (match === null || match[1] === undefined) return null;
      return (groups.get(match[1]) as unknown as Element) ?? null;
    },
  } as unknown as ParentNode;
  return { groups, root };
}

function activeGroupKeys(fakeRoot: FakeRoot): string[] {
  return [...fakeRoot.groups.entries()]
    .filter(([, group]) => group.getAttribute('data-rig-active') === 'true')
    .map(([key]) => key);
}

interface FakeTimers extends RigTimers {
  advance(ms: number): void;
  pendingCount(): number;
}

function createFakeTimers(): FakeTimers {
  let now = 0;
  let nextHandle = 1;
  const tasks = new Map<number, { at: number; callback: () => void }>();

  return {
    setTimeout(callback, delayMs) {
      const handle = nextHandle;
      nextHandle += 1;
      tasks.set(handle, { at: now + delayMs, callback });
      return handle as unknown as ReturnType<typeof setTimeout>;
    },
    clearTimeout(handle) {
      tasks.delete(handle as unknown as number);
    },
    pendingCount() {
      return tasks.size;
    },
    advance(ms) {
      now += ms;
      let ran = true;
      while (ran) {
        ran = false;
        const due = [...tasks.entries()]
          .filter(([, task]) => task.at <= now)
          .toSorted((a, b) => a[1].at - b[1].at);
        for (const [handle, task] of due) {
          tasks.delete(handle);
          task.callback();
          ran = true;
        }
      }
    },
  };
}

interface RecordedAnimation {
  readonly selector: string;
  readonly target: object;
  readonly keyframes: readonly unknown[];
  readonly options: RigAnimationOptions;
  stopped: number;
}

interface FakeAnimateKit {
  readonly animate: RigAnimateFn;
  readonly calls: RecordedAnimation[];
  readonly stops: number[];
}

function createFakeAnimate(): FakeAnimateKit {
  const calls: RecordedAnimation[] = [];
  const stops: number[] = [];
  const animate: RigAnimateFn = (target, keyframes, options) => {
    const index = calls.length;
    const record: RecordedAnimation = {
      keyframes,
      options,
      selector: '',
      stopped: 0,
      target,
    };
    stops.push(0);
    calls.push(record);
    let resolveFinished: ((value: unknown) => void) | null = null;
    const finished = new Promise<unknown>((resolve) => {
      resolveFinished = resolve;
    });
    void resolveFinished;
    return {
      finished,
      stop() {
        stops[index] = (stops[index] ?? 0) + 1;
        record.stopped += 1;
      },
    };
  };
  return { animate, calls, stops };
}

function createHarness(calm = false): {
  readonly rig: ProductionRigMotion;
  readonly fakeRoot: FakeRoot;
  readonly timers: FakeTimers;
  readonly anim: FakeAnimateKit;
} {
  const fakeRoot = createFakeRoot();
  const timers = createFakeTimers();
  const anim = createFakeAnimate();
  const rig = createProductionRigMotion({
    animate: anim.animate,
    calm,
    root: () => fakeRoot.root,
    timers,
  });
  return { anim, fakeRoot, rig, timers };
}

function hotspotEvent(visualKey: string): HotspotMotionStartEvent {
  return {
    calm: false,
    durationMs: 1440,
    pageId: 'page-3',
    preset: {
      calm: {
        className: `hotspot-response hotspot-response--${visualKey} hotspot-response--calm-static`,
        durationMs: 140,
        kind: 'static',
      },
      className: `hotspot-response hotspot-response--${visualKey}`,
      cueClassName: 'hotspot-cue hotspot-cue--page-3',
      durationMs: 2880,
      pageId: 'page-3',
      position: { x: 1000, y: 760 },
      settleDurationMs: 720,
      visualKey: visualKey as HotspotMotionStartEvent['preset']['visualKey'],
    },
    visualKey: visualKey as HotspotMotionStartEvent['preset']['visualKey'],
  };
}

describe('rig motion preset tokens', () => {
  it('derives normal rig timing and amplitude from motion tokens', () => {
    const normal = getRigMotionPreset(false);
    expect(normal).toEqual(getRigMotionPreset(false));
    expect(normal.calm).toBe(false);
    expect(normal.enabled).toBe(true);
    expect(normal.held).toBe(false);
    expect(normal.maxConcurrentGestures).toBe(1);
    expect(normal.gestureDurationMs).toBe(
      parseMotionTimeMs(MOTION_TOKENS.durationSettle.value) * 2,
    );
    expect(normal.responseDurationMs).toBe(
      parseMotionTimeMs(MOTION_TOKENS.durationSettle.value) * 2,
    );
    expect(normal.gestureGapMs).toBe(parseMotionTimeMs(MOTION_TOKENS.durationFast.value) * 2);
    expect(normal.ease).toBe(MOTION_TOKENS.easeCalm.value);
    expect(normal.responseEase).toBe(MOTION_TOKENS.easeCalm.value);
    expect(normal.swayDegrees).toBeGreaterThan(0);
    expect(normal.swayDegrees).toBeLessThanOrEqual(6);
    expect(normal.bobPx).toBeGreaterThan(0);
    expect(normal.bobPx).toBeLessThanOrEqual(parseMotionPx(MOTION_TOKENS.parallaxMaxY.value));
  });

  it('settles calm mode to a held static pose with zero timing and amplitude', () => {
    const calm = getRigMotionPreset(true);
    expect(calm.calm).toBe(true);
    expect(calm.enabled).toBe(false);
    expect(calm.held).toBe(true);
    expect(calm.gestureDurationMs).toBe(0);
    expect(calm.responseDurationMs).toBe(0);
    expect(calm.gestureGapMs).toBe(0);
    expect(calm.swayDegrees).toBe(0);
    expect(calm.bobPx).toBe(0);
    expect(calm.ease).toBe(MOTION_TOKENS.easeCalm.value);
  });

  it('builds transform-only keyframes that always rest at their endpoints', () => {
    const normal = getRigMotionPreset(false);
    for (const kind of ['sway', 'bob', 'flutter'] as const) {
      for (const phase of ['ambient', 'response'] as const) {
        const keyframes = buildRigGestureKeyframes(kind, normal, phase);
        expect(keyframes.length).toBeGreaterThanOrEqual(3);
        for (const frame of keyframes) {
          expect(Object.keys(frame)).toEqual(['transform']);
          expect(frame.transform).toMatch(/^rotate\([-\d.]+deg\) translateY\([-\d.]+px\)$/);
        }
        expect(keyframes[0]?.transform).toBe('rotate(0deg) translateY(0px)');
        expect(keyframes.at(-1)?.transform).toBe('rotate(0deg) translateY(0px)');
      }
    }
    const calmKeyframes = buildRigGestureKeyframes('sway', getRigMotionPreset(true));
    expect(calmKeyframes.every((frame) => frame.transform === 'rotate(0deg) translateY(0px)')).toBe(
      true,
    );
    expect(buildRigGestureKeyframes('bob', normal, 'response')).not.toEqual(
      buildRigGestureKeyframes('bob', normal, 'ambient'),
    );
  });
});

describe('production rig choreography controller', () => {
  it('runs exactly one gentle ambient gesture at a time and cycles through safe groups', () => {
    const { anim, fakeRoot, rig, timers } = createHarness();
    rig.start();
    expect(rig.getState().running).toBe(true);
    expect(timers.pendingCount()).toBe(1);
    expect(anim.calls).toHaveLength(0);

    timers.advance(0);
    expect(anim.calls).toHaveLength(1);
    expect(rig.getState().activePlacementId).toBe('tortoise');
    expect(rig.getState().activeGroup).toBe('head');
    expect(activeGroupKeys(fakeRoot)).toEqual(['tortoise:head']);
    expect(anim.calls[0]?.options).toEqual({
      duration: 1.44,
      ease: MOTION_TOKENS.easeCalm.value,
      fill: 'both',
    });

    timers.advance(1_439);
    expect(anim.calls).toHaveLength(1);
    timers.advance(321);
    expect(anim.calls).toHaveLength(2);
    expect(rig.getState().activeGroup).toBe('leg-front');
    expect(fakeRoot.groups.get('tortoise:head')?.removed).toContain('transform');
    expect(fakeRoot.groups.get('tortoise:head')?.getAttribute('data-rig-active')).toBeNull();
    expect(activeGroupKeys(fakeRoot)).toEqual(['tortoise:leg-front']);
    expect(timers.pendingCount()).toBe(1);
    rig.dispose();
    rig.dispose();
    expect(timers.pendingCount()).toBe(0);
    expect(activeGroupKeys(fakeRoot)).toEqual([]);
    expect(anim.calls.every((call) => call.stopped >= 1)).toBe(true);
  });

  it('skips missing rig groups and is safe when no stage root is mounted', () => {
    const timers = createFakeTimers();
    const anim = createFakeAnimate();
    const rig = createProductionRigMotion({
      animate: anim.animate,
      root: () => null,
      timers,
    });
    rig.start();
    expect(rig.getState().running).toBe(false);
    timers.advance(5_000);
    expect(anim.calls).toHaveLength(0);
    rig.dispose();

    const emptyRoot = { querySelector: () => null } as unknown as ParentNode;
    const standalone = createProductionRigMotion({
      animate: anim.animate,
      root: () => emptyRoot,
      timers: createFakeTimers(),
    });
    standalone.start();
    expect(standalone.getState().running).toBe(true);
    standalone.dispose();
  });

  it('stops cleanly in calm mode and resumes gently when calm is released', () => {
    const { anim, fakeRoot, rig, timers } = createHarness();
    rig.start();
    timers.advance(0);
    expect(anim.calls).toHaveLength(1);
    expect(activeGroupKeys(fakeRoot)).toEqual(['tortoise:head']);

    rig.setCalm(true);
    expect(rig.getState()).toMatchObject({ calm: true, running: false, activeGroup: null });
    expect(activeGroupKeys(fakeRoot)).toEqual([]);
    expect(anim.calls[0]?.stopped).toBeGreaterThanOrEqual(1);
    expect(timers.pendingCount()).toBe(0);
    timers.advance(10_000);
    expect(anim.calls).toHaveLength(1);

    rig.setCalm(false);
    expect(rig.getState().running).toBe(true);
    timers.advance(0);
    expect(anim.calls).toHaveLength(2);
    rig.dispose();
  });

  it('cancels ambient and response motion when hidden and resumes after visibility returns', () => {
    const { anim, fakeRoot, rig, timers } = createHarness();
    rig.start();
    timers.advance(0);
    rig.triggerResponse('page-3');
    expect(rig.getState().activeResponse).toBe(true);
    expect(activeGroupKeys(fakeRoot)).toEqual(['daisy-patch:bloom-center']);
    expect(anim.calls).toHaveLength(2);

    rig.suspend();
    expect(rig.getState()).toMatchObject({
      suspended: true,
      running: false,
      activeResponse: false,
    });
    expect(activeGroupKeys(fakeRoot)).toEqual([]);
    expect(timers.pendingCount()).toBe(0);
    timers.advance(10_000);
    expect(anim.calls).toHaveLength(2);

    rig.resume();
    expect(rig.getState()).toMatchObject({ suspended: false, running: true });
    timers.advance(0);
    expect(anim.calls).toHaveLength(3);
    rig.dispose();
  });

  it('plays one daisy response gesture, cancels repeats safely and never animates calm or hidden', () => {
    const { anim, fakeRoot, rig, timers } = createHarness();
    rig.start();
    timers.advance(0);
    const ambientStopped = anim.calls[0]?.stopped ?? 0;

    rig.triggerResponse('page-1');
    expect(rig.getState().activeResponse).toBe(false);

    rig.triggerResponse('page-3');
    expect(rig.getState()).toMatchObject({
      activeGroup: PRODUCTION_DAISY_RESPONSE_GESTURE.group,
      activePlacementId: 'daisy-patch',
      activeResponse: true,
    });
    expect(anim.calls).toHaveLength(2);
    expect(activeGroupKeys(fakeRoot)).toEqual(['daisy-patch:bloom-center']);
    expect(anim.calls[0]?.stopped).toBeGreaterThan(ambientStopped);
    expect(anim.calls[1]?.options.duration).toBe(1.44);
    expect(anim.calls[1]?.options.ease).toBe(MOTION_TOKENS.easeCalm.value);

    rig.triggerResponse('page-3');
    expect(rig.getState().activeResponse).toBe(true);
    expect(anim.calls).toHaveLength(3);
    expect(activeGroupKeys(fakeRoot)).toEqual(['daisy-patch:bloom-center']);
    expect(anim.calls[1]?.stopped).toBeGreaterThanOrEqual(1);

    timers.advance(1_440);
    expect(rig.getState()).toMatchObject({ activeResponse: false, running: true });
    expect(fakeRoot.groups.get('daisy-patch:bloom-center')?.removed).toContain('transform');
    expect(activeGroupKeys(fakeRoot)).toEqual([]);
    expect(
      fakeRoot.groups.get('daisy-patch:bloom-center')?.getAttribute('data-rig-active'),
    ).toBeNull();
    timers.advance(320);
    expect(anim.calls).toHaveLength(4);
    rig.dispose();

    const calmHarness = createHarness(true);
    calmHarness.rig.start();
    calmHarness.rig.triggerResponse('page-3');
    calmHarness.timers.advance(10_000);
    expect(calmHarness.anim.calls).toHaveLength(0);
    calmHarness.rig.dispose();
  });

  it('wires the hotspot motion adapter only for the daisy response visual key', () => {
    const { anim, rig, timers } = createHarness();
    const start: HotspotMotionStartEvent = hotspotEvent('daisy-sway-petals');
    rig.motion.start?.(start);
    expect(rig.getState().activeResponse).toBe(true);
    expect(anim.calls).toHaveLength(1);
    rig.motion.stop?.({
      calm: false,
      pageId: 'page-3',
      preset: start.preset,
      reason: 'settle',
    });
    expect(rig.getState().activeResponse).toBe(false);
    expect(anim.calls[0]?.stopped).toBeGreaterThanOrEqual(1);

    rig.motion.start?.(hotspotEvent('butterfly-flutter'));
    expect(rig.getState().activeResponse).toBe(false);
    expect(anim.calls).toHaveLength(1);
    timers.advance(5_000);
    rig.dispose();
  });

  it('maps every configured rig selector onto a composed, animated Page 3 rig group', () => {
    const scene = getProductionScene('tortoise-and-hare-page-3');
    expect(scene).toBeDefined();
    if (scene === undefined) return;
    const composedGroups = new Map(
      scene.rigGroups.map((group) => [`${group.placementId}:${group.group}`, group]),
    );
    const selectors = listProductionRigSelectors();
    expect(selectors.length).toBeGreaterThan(0);
    for (const selector of selectors) {
      const match = /^\[data-rig-group="([^"]+)"\]$/.exec(selector);
      if (match === null) throw new Error(`Malformed configured rig selector: ${selector}`);
      const composed = composedGroups.get(match[1] ?? '');
      if (composed === undefined) {
        throw new Error(`Configured selector has no composed rig group: ${selector}`);
      }
      if (composed.animated !== true) {
        throw new Error(`Configured selector must belong to an animated placement: ${selector}`);
      }
      expect(composed.animated).toBe(true);
      expect(scene.svg).toContain(`data-rig-group="${match[1] ?? ''}"`);
    }
  });

  it('declares rig placements only on composed Page 3 placements and disposes idempotently', () => {
    expect(PRODUCTION_RIG_PLACEMENTS.map((placement) => placement.placementId)).toEqual([
      'tortoise',
      'hare',
      'daisy-patch',
      'hum-notes',
      'butterfly-near-patch',
      'drifting-petals-high',
    ]);
    const { fakeRoot, rig, timers } = createHarness();
    rig.start();
    timers.advance(0);
    expect(activeGroupKeys(fakeRoot)).toHaveLength(1);
    rig.dispose();
    rig.dispose();
    expect(activeGroupKeys(fakeRoot)).toEqual([]);
    rig.start();
    timers.advance(10_000);
    expect(rig.getState().running).toBe(false);
    expect(timers.pendingCount()).toBe(0);
  });
});
