import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BookManifestSchema } from '../../src/lib/book/index.ts';
import type { VisibilityDocument } from '../../src/lib/motion/index.ts';
import { MOTION_TOKENS, parseMotionTimeMs } from '../../src/lib/motion/tokens.ts';
import {
  HOTSPOT_PAGE_IDS,
  HOTSPOT_PRESETS,
  HOTSPOT_SAFE_INSET,
  HOTSPOT_STAGE_HEIGHT,
  HOTSPOT_STAGE_WIDTH,
  createHotspotController,
  getHotspotPreset,
  isHotspotPageId,
  resolveHotspot,
  resolveHotspotFromTapMoment,
} from '../../src/lib/reader/index.ts';
import type {
  HotspotControllerSnapshot,
  HotspotCuePlayer,
  HotspotMotionAdapter,
  HotspotPageId,
  HotspotTimers,
  HotspotVisualKey,
} from '../../src/lib/reader/index.ts';

const manifestSource = readFileSync(
  new URL('../../stories/tortoise-and-hare/book.json', import.meta.url),
  'utf8',
);
const manifest = BookManifestSchema.parse(JSON.parse(manifestSource));
const storyPages = manifest.pages.filter((page) => page.kind === 'story');

const expectedVisualKeys: Readonly<Record<HotspotPageId, HotspotVisualKey>> = {
  'page-1': 'butterfly-flutter',
  'page-2': 'bluebird-bob-notes',
  'page-3': 'daisy-sway-petals',
  'page-4': 'oak-leaf-drift',
  'page-5': 'snail-peek-sparkles',
  'page-6': 'bell-flower-swing-rings',
  'page-7': 'daisy-basket-shower',
  'page-8': 'clover-glow-sparkles',
};

const beatMapKeywords: Readonly<Record<HotspotPageId, readonly string[]>> = {
  'page-1': ['flutter'],
  'page-2': ['bob', 'note'],
  'page-3': ['sway', 'petal'],
  'page-4': ['oak', 'leaf', 'drift'],
  'page-5': ['peek', 'sparkle'],
  'page-6': ['swing', 'ring'],
  'page-7': ['shower'],
  'page-8': ['glow', 'sparkle'],
};

interface FakeTimeoutEntry {
  readonly id: number;
  readonly callback: () => void;
  readonly delayMs: number;
  cleared: boolean;
}

function createFakeTimers() {
  let nextId = 1;
  const scheduled: FakeTimeoutEntry[] = [];
  const timers: HotspotTimers = {
    setTimeout(callback, delayMs) {
      const entry: FakeTimeoutEntry = { id: nextId, callback, delayMs, cleared: false };
      nextId += 1;
      scheduled.push(entry);
      return entry.id as unknown as ReturnType<typeof setTimeout>;
    },
    clearTimeout(handle) {
      const id = Number(handle);
      const entry = scheduled.find((item) => item.id === id);
      if (entry !== undefined) {
        entry.cleared = true;
      }
    },
  };

  function pending(): FakeTimeoutEntry[] {
    return scheduled.filter((entry) => !entry.cleared);
  }

  function runNext(): boolean {
    const entry = pending()[0];
    if (entry === undefined) {
      return false;
    }
    entry.cleared = true;
    entry.callback();
    return true;
  }

  function runAll(): void {
    while (runNext()) {
      // Drain every pending timeout in schedule order.
    }
  }

  return { timers, scheduled, pending, runNext, runAll };
}

function createFakeAudio() {
  const events: string[] = [];
  const player: HotspotCuePlayer = {
    play(pageId) {
      events.push(`play:${pageId}`);
    },
    stop() {
      events.push('stop');
    },
    dispose() {
      events.push('dispose');
    },
  };
  return { player, events };
}

function createFakeMotion() {
  const starts: Array<{
    pageId: HotspotPageId;
    calm: boolean;
    durationMs: number;
    presetPageId: HotspotPageId;
  }> = [];
  const stops: Array<{ pageId: HotspotPageId; reason: string; calm: boolean }> = [];
  const adapter: HotspotMotionAdapter = {
    start(event) {
      starts.push({
        pageId: event.pageId,
        calm: event.calm,
        durationMs: event.durationMs,
        presetPageId: event.preset.pageId,
      });
    },
    stop(event) {
      stops.push({ pageId: event.pageId, reason: event.reason, calm: event.calm });
    },
  };
  return { adapter, starts, stops };
}

function createFakeDocument(initialHidden = false) {
  let hidden = initialHidden;
  const listeners = new Set<() => void>();
  let addCalls = 0;
  let removeCalls = 0;
  const doc: VisibilityDocument = {
    get hidden() {
      return hidden;
    },
    get visibilityState() {
      return hidden ? 'hidden' : 'visible';
    },
    addEventListener(_type, listener) {
      addCalls += 1;
      listeners.add(listener);
    },
    removeEventListener(_type, listener) {
      removeCalls += 1;
      listeners.delete(listener);
    },
  };

  function setHidden(next: boolean): void {
    hidden = next;
    for (const listener of listeners) {
      listener();
    }
  }

  return {
    doc,
    setHidden,
    get addCalls() {
      return addCalls;
    },
    get removeCalls() {
      return removeCalls;
    },
    listenerCount: () => listeners.size,
  };
}

describe('hotspot manifest resolution', () => {
  it('resolves every story page hotspot directly from the manifest tapMoment', () => {
    expect(storyPages).toHaveLength(8);
    expect(HOTSPOT_PAGE_IDS).toEqual([
      'page-1',
      'page-2',
      'page-3',
      'page-4',
      'page-5',
      'page-6',
      'page-7',
      'page-8',
    ]);

    const resolvedIds = new Set<string>();
    for (const page of storyPages) {
      const hotspot = resolveHotspot(page);
      if (hotspot === null) {
        throw new Error(`Expected a hotspot for ${page.id}`);
      }
      expect(hotspot.pageId).toBe(page.id);
      expect(hotspot.id).toBe(page.tapMoment.id);
      expect(hotspot.cue).toBe(page.tapMoment.cue);
      expect(hotspot.response).toBe(page.tapMoment.response);
      expect(hotspot.caption).toBe(page.tapMoment.caption);
      expect(hotspot.accessibleLabel).toBe(page.tapMoment.accessibleLabel);
      expect(hotspot.preset).toBe(HOTSPOT_PRESETS[page.id as HotspotPageId]);
      resolvedIds.add(hotspot.id);
    }
    expect(resolvedIds.size).toBe(8);

    const nonStoryPages = manifest.pages.filter((page) => page.kind !== 'story');
    expect(nonStoryPages).toHaveLength(2);
    for (const page of nonStoryPages) {
      expect(['cover', 'end']).toContain(page.id);
      expect(resolveHotspot(page)).toBeNull();
    }
  });

  it('validates hotspot page ids and looks up presets', () => {
    for (const pageId of HOTSPOT_PAGE_IDS) {
      expect(isHotspotPageId(pageId)).toBe(true);
      expect(getHotspotPreset(pageId)).toBe(HOTSPOT_PRESETS[pageId]);
    }
    for (const invalid of ['cover', 'end', 'page-9', 'page-0', '', 1, null, undefined, {}]) {
      expect(isHotspotPageId(invalid)).toBe(false);
      expect(getHotspotPreset(invalid)).toBeNull();
    }
  });

  it('resolves from raw tapMoment values and rejects non-story or malformed input', () => {
    const pageOne = storyPages[0];
    if (pageOne === undefined || pageOne.kind !== 'story') {
      throw new Error('Missing page-1 story fixture');
    }
    const tapMoment = pageOne.tapMoment;

    const direct = resolveHotspotFromTapMoment('page-1', tapMoment);
    if (direct === null) {
      throw new Error('Expected page-1 hotspot');
    }
    expect(direct.accessibleLabel).toBe(tapMoment.accessibleLabel);
    expect(direct.caption).toBe(tapMoment.caption);

    // Missing kind still resolves when the page id is a valid story page id.
    expect(resolveHotspot({ id: 'page-1', tapMoment })?.id).toBe(tapMoment.id);

    expect(resolveHotspotFromTapMoment('cover', tapMoment)).toBeNull();
    expect(resolveHotspotFromTapMoment('page-1', null)).toBeNull();
    expect(resolveHotspotFromTapMoment('page-1', [])).toBeNull();
    expect(resolveHotspotFromTapMoment('page-1', 'invalid')).toBeNull();

    expect(resolveHotspot(null)).toBeNull();
    expect(resolveHotspot(undefined)).toBeNull();
    expect(resolveHotspot('page-1')).toBeNull();
    expect(resolveHotspot([])).toBeNull();
    expect(resolveHotspot({})).toBeNull();
    expect(resolveHotspot({ kind: 'cover', id: 'page-1', tapMoment })).toBeNull();
    expect(resolveHotspot({ kind: 'end', id: 'page-1', tapMoment })).toBeNull();
    expect(resolveHotspot({ kind: 'story', id: 'page-1' })).toBeNull();
    expect(resolveHotspot({ kind: 'story', id: 'page-9', tapMoment })).toBeNull();
    expect(resolveHotspot({ kind: 'story', id: 'page-1', tapMoment: [] })).toBeNull();

    const fields = ['id', 'cue', 'response', 'caption', 'accessibleLabel'] as const;
    for (const field of fields) {
      for (const badValue of ['', '   ', 42, null, undefined, {}]) {
        const malformed = { ...tapMoment, [field]: badValue };
        expect(resolveHotspotFromTapMoment('page-1', malformed)).toBeNull();
        expect(resolveHotspot({ kind: 'story', id: 'page-1', tapMoment: malformed })).toBeNull();
      }
    }
  });
});

describe('placeholder hotspot presets', () => {
  it('provides distinct in-bounds placements, response presets and calm variants for all pages', () => {
    expect(Object.keys(HOTSPOT_PRESETS)).toEqual([...HOTSPOT_PAGE_IDS]);

    const settleMs = parseMotionTimeMs(MOTION_TOKENS.durationSettle.value);
    const calmMs = parseMotionTimeMs(MOTION_TOKENS.calmFadeDuration.value);

    const positions = new Set<string>();
    const visualKeys = new Set<string>();
    const responseClassNames = new Set<string>();
    const cueClassNames = new Set<string>();
    const calmClassNames = new Set<string>();
    const calmKinds = new Set<string>();

    for (const pageId of HOTSPOT_PAGE_IDS) {
      const preset = HOTSPOT_PRESETS[pageId];
      expect(preset.pageId).toBe(pageId);
      expect(preset.visualKey).toBe(expectedVisualKeys[pageId]);
      expect(preset.className).toContain(preset.visualKey);
      expect(preset.cueClassName).toContain(pageId);
      expect(preset.cueClassName.length).toBeGreaterThan(0);
      expect(preset.className).toMatch(/^[a-z0-9 -]+$/i);
      expect(preset.cueClassName).toMatch(/^[a-z0-9 -]+$/i);

      expect(preset.settleDurationMs).toBe(settleMs);
      expect(preset.durationMs).toBeGreaterThan(preset.settleDurationMs);
      expect(preset.calm.durationMs).toBe(calmMs);
      expect(preset.calm.durationMs).toBeGreaterThanOrEqual(0);
      expect(preset.calm.durationMs).toBeLessThan(preset.durationMs);
      expect(['static', 'held']).toContain(preset.calm.kind);
      expect(preset.calm.className).toContain(`hotspot-response--calm-${preset.calm.kind}`);
      expect(preset.calm.className).toContain(preset.visualKey);
      expect(preset.calm.className).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(/i);
      expect(preset.className).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(/i);

      expect(Number.isFinite(preset.position.x)).toBe(true);
      expect(Number.isFinite(preset.position.y)).toBe(true);
      expect(preset.position.x).toBeGreaterThanOrEqual(HOTSPOT_SAFE_INSET);
      expect(preset.position.x).toBeLessThanOrEqual(HOTSPOT_STAGE_WIDTH - HOTSPOT_SAFE_INSET);
      expect(preset.position.y).toBeGreaterThanOrEqual(HOTSPOT_SAFE_INSET);
      expect(preset.position.y).toBeLessThanOrEqual(HOTSPOT_STAGE_HEIGHT - HOTSPOT_SAFE_INSET);

      positions.add(`${preset.position.x},${preset.position.y}`);
      visualKeys.add(preset.visualKey);
      responseClassNames.add(preset.className);
      cueClassNames.add(preset.cueClassName);
      calmClassNames.add(preset.calm.className);
      calmKinds.add(preset.calm.kind);
    }

    expect(HOTSPOT_STAGE_WIDTH).toBe(1600);
    expect(HOTSPOT_STAGE_HEIGHT).toBe(1000);
    expect(positions.size).toBe(8);
    expect(visualKeys.size).toBe(8);
    expect(responseClassNames.size).toBe(8);
    expect(cueClassNames.size).toBe(8);
    expect(calmClassNames.size).toBe(8);
    expect(calmKinds).toEqual(new Set(['static', 'held']));
  });

  it('matches each page visual key to its beat-map cue and response copy', () => {
    for (const pageId of HOTSPOT_PAGE_IDS) {
      const hotspot = resolveHotspot({
        kind: 'story',
        id: pageId,
        tapMoment: {
          id: `${pageId}-tap`,
          cue: `cue-${pageId}`,
          response: `response-${pageId}`,
          caption: `caption-${pageId}`,
          accessibleLabel: `label-${pageId}`,
        },
      });
      if (hotspot === null) {
        throw new Error(`Expected placeholder hotspot for ${pageId}`);
      }
      const searchable = `${hotspot.preset.visualKey} ${hotspot.preset.cueClassName}`.toLowerCase();
      for (const keyword of beatMapKeywords[pageId]) {
        expect(searchable).toContain(keyword);
      }
    }
  });
});

describe('hotspot lifecycle controller', () => {
  it('activates one response, settles automatically at the preset duration and emits snapshots', () => {
    const fakeTimers = createFakeTimers();
    const audio = createFakeAudio();
    const motion = createFakeMotion();
    const snapshots: HotspotControllerSnapshot[] = [];
    const subscribedSnapshots: HotspotControllerSnapshot[] = [];
    const controller = createHotspotController({
      audio: audio.player,
      motion: motion.adapter,
      timers: fakeTimers.timers,
      document: null,
      initialPageId: 'cover',
      onSnapshot: (snapshot) => snapshots.push(snapshot),
    });

    expect(controller.getSnapshot()).toEqual({
      pageId: null,
      calm: false,
      soundEnabled: true,
      active: false,
      generation: 0,
      visualKey: null,
      calmVariant: null,
    });

    const unsubscribe = controller.subscribe((snapshot) => subscribedSnapshots.push(snapshot));
    expect(controller.activate('page-1')).toBe(true);
    expect(controller.getSnapshot()).toMatchObject({
      pageId: 'page-1',
      active: true,
      calm: false,
      visualKey: 'butterfly-flutter',
      calmVariant: null,
      generation: 1,
    });
    expect(audio.events).toEqual(['play:page-1']);
    expect(motion.starts).toEqual([
      {
        pageId: 'page-1',
        calm: false,
        durationMs: HOTSPOT_PRESETS['page-1'].durationMs,
        presetPageId: 'page-1',
      },
    ]);
    expect(fakeTimers.scheduled).toHaveLength(1);
    expect(fakeTimers.pending()[0]?.delayMs).toBe(HOTSPOT_PRESETS['page-1'].durationMs);

    // Invalid activation while a response is active does not disturb it.
    expect(controller.activate('cover')).toBe(false);
    expect(controller.getSnapshot().active).toBe(true);

    fakeTimers.runAll();
    expect(controller.getSnapshot()).toMatchObject({
      pageId: 'page-1',
      active: false,
      generation: 2,
    });
    expect(audio.events).toEqual(['play:page-1']);
    expect(motion.stops).toEqual([{ pageId: 'page-1', reason: 'settle', calm: false }]);
    expect(fakeTimers.pending()).toHaveLength(0);
    expect(snapshots.length).toBe(2);
    expect(subscribedSnapshots.length).toBe(2);

    unsubscribe();
    expect(controller.activate('page-2')).toBe(true);
    expect(subscribedSnapshots.length).toBe(2);
    expect(controller.activate('page-2')).toBe(true);
    expect(subscribedSnapshots.length).toBe(2);
    expect(snapshots.length).toBe(4);
  });

  it('cancels the prior cue, motion and timer on rapid repeats and restarts from baseline', () => {
    const fakeTimers = createFakeTimers();
    const audio = createFakeAudio();
    const motion = createFakeMotion();
    const controller = createHotspotController({
      audio: audio.player,
      motion: motion.adapter,
      timers: fakeTimers.timers,
      document: null,
    });

    expect(controller.activate('page-1')).toBe(true);
    expect(controller.activate('page-1')).toBe(true);
    expect(controller.getSnapshot()).toMatchObject({
      active: true,
      pageId: 'page-1',
      generation: 3,
    });
    expect(audio.events).toEqual(['play:page-1', 'stop', 'play:page-1']);
    expect(motion.starts).toHaveLength(2);
    expect(motion.stops).toEqual([{ pageId: 'page-1', reason: 'repeat', calm: false }]);
    expect(fakeTimers.scheduled).toHaveLength(2);
    expect(fakeTimers.scheduled[0]?.cleared).toBe(true);
    expect(fakeTimers.pending()).toHaveLength(1);

    // A stale callback invoked manually cannot disturb the newer activation.
    const staleCallback = fakeTimers.scheduled[0]?.callback;
    expect(staleCallback).toBeTypeOf('function');
    staleCallback?.();
    expect(controller.getSnapshot().active).toBe(true);
    expect(motion.stops).toHaveLength(1);

    fakeTimers.runAll();
    expect(controller.getSnapshot().active).toBe(false);
    expect(motion.stops).toEqual([
      { pageId: 'page-1', reason: 'repeat', calm: false },
      { pageId: 'page-1', reason: 'settle', calm: false },
    ]);
  });

  it('cancels an active response when activating a different page', () => {
    const fakeTimers = createFakeTimers();
    const audio = createFakeAudio();
    const motion = createFakeMotion();
    const controller = createHotspotController({
      audio: audio.player,
      motion: motion.adapter,
      timers: fakeTimers.timers,
      document: null,
    });

    expect(controller.activate('page-1')).toBe(true);
    expect(controller.activate('page-2')).toBe(true);
    expect(controller.getSnapshot()).toMatchObject({ pageId: 'page-2', active: true });
    expect(motion.stops).toEqual([{ pageId: 'page-1', reason: 'page-change', calm: false }]);
    expect(audio.events).toEqual(['play:page-1', 'stop', 'play:page-2']);
    fakeTimers.runAll();
    expect(controller.getSnapshot().active).toBe(false);
  });

  it('uses calm variant timing, stops calm changes without replay and reflects calm metadata', () => {
    const fakeTimers = createFakeTimers();
    const audio = createFakeAudio();
    const motion = createFakeMotion();
    const controller = createHotspotController({
      audio: audio.player,
      motion: motion.adapter,
      timers: fakeTimers.timers,
      document: null,
      initialCalm: true,
    });

    expect(controller.activate('page-2')).toBe(true);
    expect(motion.starts).toEqual([
      {
        pageId: 'page-2',
        calm: true,
        durationMs: HOTSPOT_PRESETS['page-2'].calm.durationMs,
        presetPageId: 'page-2',
      },
    ]);
    expect(controller.getSnapshot()).toMatchObject({
      active: true,
      calm: true,
      visualKey: 'bluebird-bob-notes',
      calmVariant: HOTSPOT_PRESETS['page-2'].calm,
    });
    expect(fakeTimers.pending()[0]?.delayMs).toBe(HOTSPOT_PRESETS['page-2'].calm.durationMs);
    fakeTimers.runAll();
    expect(controller.getSnapshot().active).toBe(false);
    expect(motion.stops).toEqual([{ pageId: 'page-2', reason: 'settle', calm: true }]);

    controller.setCalm(false);
    expect(controller.getSnapshot()).toMatchObject({ calm: false, calmVariant: null });
    expect(controller.activate('page-3')).toBe(true);
    expect(fakeTimers.pending()[0]?.delayMs).toBe(HOTSPOT_PRESETS['page-3'].durationMs);

    // Calm change mid-response stops active motion/audio/timer without replaying.
    controller.setCalm(true);
    expect(controller.getSnapshot()).toMatchObject({
      active: false,
      calm: true,
      pageId: 'page-3',
      calmVariant: HOTSPOT_PRESETS['page-3'].calm,
    });
    expect(motion.stops.at(-1)).toEqual({ pageId: 'page-3', reason: 'calm', calm: false });
    expect(audio.events).toEqual(['play:page-2', 'stop', 'play:page-3', 'stop']);
    expect(fakeTimers.pending()).toHaveLength(0);
    const playsBefore = audio.events.filter((event) => event.startsWith('play:')).length;
    fakeTimers.runAll();
    expect(audio.events.filter((event) => event.startsWith('play:')).length).toBe(playsBefore);

    // Disabling calm while a calm response is active also cancels it, never replays.
    expect(controller.activate('page-4')).toBe(true);
    controller.setCalm(false);
    expect(controller.getSnapshot()).toMatchObject({
      active: false,
      calm: false,
      pageId: 'page-4',
    });
    expect(motion.stops.at(-1)).toEqual({ pageId: 'page-4', reason: 'calm', calm: true });
    expect(fakeTimers.pending()).toHaveLength(0);

    // Same-value calm updates are no-ops.
    const snapshotBefore = controller.getSnapshot();
    controller.setCalm(false);
    expect(controller.getSnapshot()).toEqual(snapshotBefore);
  });

  it('keeps the cue running when the calm visual settle timer fires', () => {
    const fakeTimers = createFakeTimers();
    const audio = createFakeAudio();
    const motion = createFakeMotion();
    const controller = createHotspotController({
      audio: audio.player,
      motion: motion.adapter,
      timers: fakeTimers.timers,
      document: null,
      initialCalm: true,
    });

    expect(controller.activate('page-3')).toBe(true);
    expect(audio.events).toEqual(['play:page-3']);
    expect(fakeTimers.pending()[0]?.delayMs).toBe(HOTSPOT_PRESETS['page-3'].calm.durationMs);

    fakeTimers.runAll();
    expect(controller.getSnapshot()).toMatchObject({ active: false, calm: true });
    expect(motion.stops).toEqual([{ pageId: 'page-3', reason: 'settle', calm: true }]);
    expect(audio.events).toEqual(['play:page-3']);
    expect(fakeTimers.pending()).toHaveLength(0);
  });

  it('stops the calm cue tail when calm is toggled after settle without replaying', () => {
    const fakeTimers = createFakeTimers();
    const audio = createFakeAudio();
    const controller = createHotspotController({
      audio: audio.player,
      timers: fakeTimers.timers,
      document: null,
      initialCalm: true,
    });

    expect(controller.activate('page-2')).toBe(true);
    fakeTimers.runAll();
    expect(audio.events).toEqual(['play:page-2']);
    expect(controller.getSnapshot().active).toBe(false);

    controller.setCalm(false);
    expect(audio.events).toEqual(['play:page-2', 'stop']);
    expect(controller.getSnapshot()).toMatchObject({ active: false, calm: false });
    expect(fakeTimers.pending()).toHaveLength(0);

    expect(controller.activate('page-3')).toBe(true);
    controller.setCalm(true);
    expect(audio.events).toEqual(['play:page-2', 'stop', 'play:page-3', 'stop']);
    expect(controller.getSnapshot().active).toBe(false);
    expect(fakeTimers.pending()).toHaveLength(0);
  });

  it('stops a still-sounding calm cue tail when the document hides after settle', () => {
    const fakeTimers = createFakeTimers();
    const audio = createFakeAudio();
    const motion = createFakeMotion();
    const fakeDocument = createFakeDocument(false);
    const snapshots: HotspotControllerSnapshot[] = [];
    const controller = createHotspotController({
      audio: audio.player,
      motion: motion.adapter,
      timers: fakeTimers.timers,
      document: fakeDocument.doc,
      initialCalm: true,
      onSnapshot: (snapshot) => snapshots.push(snapshot),
    });

    expect(controller.activate('page-2')).toBe(true);
    expect(fakeTimers.pending().map((entry) => entry.delayMs)).toEqual([
      HOTSPOT_PRESETS['page-2'].calm.durationMs,
    ]);
    fakeTimers.runNext();
    expect(controller.getSnapshot().active).toBe(false);
    expect(audio.events).toEqual(['play:page-2']);
    expect(motion.stops).toEqual([{ pageId: 'page-2', reason: 'settle', calm: true }]);
    const snapshotCount = snapshots.length;

    fakeDocument.setHidden(true);
    expect(audio.events).toEqual(['play:page-2', 'stop']);
    expect(controller.getSnapshot()).toMatchObject({ active: false, pageId: 'page-2' });
    expect(snapshots.length).toBe(snapshotCount);
    expect(fakeTimers.pending()).toHaveLength(0);

    fakeDocument.setHidden(false);
    expect(audio.events).toEqual(['play:page-2', 'stop']);
    expect(controller.getSnapshot().active).toBe(false);
    expect(controller.activate('page-3')).toBe(true);
    expect(audio.events).toEqual(['play:page-2', 'stop', 'play:page-3']);
    controller.dispose();
  });

  it('stops a still-sounding calm cue tail on reset and page state changes', () => {
    const fakeTimers = createFakeTimers();
    const audio = createFakeAudio();
    const motion = createFakeMotion();
    const snapshots: HotspotControllerSnapshot[] = [];
    const controller = createHotspotController({
      audio: audio.player,
      motion: motion.adapter,
      timers: fakeTimers.timers,
      document: null,
      initialCalm: true,
      onSnapshot: (snapshot) => snapshots.push(snapshot),
    });

    expect(controller.activate('page-2')).toBe(true);
    fakeTimers.runNext();
    const afterSettleSnapshots = snapshots.length;
    controller.reset();
    expect(audio.events).toEqual(['play:page-2', 'stop']);
    expect(snapshots.length).toBe(afterSettleSnapshots);
    expect(motion.stops).toEqual([{ pageId: 'page-2', reason: 'settle', calm: true }]);
    expect(fakeTimers.pending()).toHaveLength(0);

    // Same-page re-entry during the cue tail stops it without a snapshot emit.
    expect(controller.activate('page-2')).toBe(true);
    fakeTimers.runNext();
    const beforeSamePage = audio.events.length;
    const samePageSnapshots = snapshots.length;
    controller.setPage('page-2');
    expect(audio.events.slice(beforeSamePage)).toEqual(['stop']);
    expect(snapshots.length).toBe(samePageSnapshots);
    expect(fakeTimers.pending()).toHaveLength(0);

    // A page change during the cue tail also stops it and updates the page.
    expect(controller.activate('page-2')).toBe(true);
    fakeTimers.runNext();
    const beforePageChange = audio.events.length;
    controller.setPage('page-3');
    expect(audio.events.slice(beforePageChange)).toEqual(['stop']);
    expect(controller.getSnapshot()).toMatchObject({ pageId: 'page-3', active: false });
    expect(snapshots.at(-1)).toMatchObject({ pageId: 'page-3', active: false });
    expect(fakeTimers.pending()).toHaveLength(0);
    controller.dispose();
  });

  it('cancels a still-sounding calm cue tail on repeat activation and restarts cleanly', () => {
    const fakeTimers = createFakeTimers();
    const audio = createFakeAudio();
    const motion = createFakeMotion();
    const controller = createHotspotController({
      audio: audio.player,
      motion: motion.adapter,
      timers: fakeTimers.timers,
      document: null,
      initialCalm: true,
    });

    expect(controller.activate('page-1')).toBe(true);
    fakeTimers.runNext();
    expect(controller.getSnapshot().active).toBe(false);
    expect(audio.events).toEqual(['play:page-1']);

    expect(controller.activate('page-1')).toBe(true);
    expect(controller.getSnapshot()).toMatchObject({ pageId: 'page-1', active: true });
    expect(audio.events).toEqual(['play:page-1', 'stop', 'play:page-1']);
    expect(motion.starts).toHaveLength(2);
    expect(motion.stops).toEqual([{ pageId: 'page-1', reason: 'settle', calm: true }]);
    expect(fakeTimers.pending().map((entry) => entry.delayMs)).toEqual([
      HOTSPOT_PRESETS['page-1'].calm.durationMs,
    ]);

    fakeTimers.runAll();
    expect(controller.getSnapshot().active).toBe(false);
    expect(audio.events).toEqual(['play:page-1', 'stop', 'play:page-1']);
    expect(motion.stops).toEqual([
      { pageId: 'page-1', reason: 'settle', calm: true },
      { pageId: 'page-1', reason: 'settle', calm: true },
    ]);
  });

  it('stops or disposes a still-sounding calm cue tail when Sound turns off or on dispose', () => {
    const fakeTimers = createFakeTimers();
    const audio = createFakeAudio();
    const controller = createHotspotController({
      audio: audio.player,
      timers: fakeTimers.timers,
      document: null,
      initialCalm: true,
    });

    expect(controller.activate('page-2')).toBe(true);
    fakeTimers.runNext();
    controller.setSoundEnabled(false);
    expect(audio.events).toEqual(['play:page-2', 'stop']);
    expect(controller.getSnapshot()).toMatchObject({ active: false, soundEnabled: false });
    expect(fakeTimers.pending()).toHaveLength(0);

    controller.setSoundEnabled(true);
    expect(controller.activate('page-3')).toBe(true);
    fakeTimers.runNext();
    controller.dispose();
    expect(audio.events).toEqual(['play:page-2', 'stop', 'play:page-3', 'dispose']);
    expect(controller.getSnapshot().active).toBe(false);
    expect(fakeTimers.pending()).toHaveLength(0);
  });

  it('swallows throwing audio.stop while cancelling a calm cue tail', () => {
    const fakeTimers = createFakeTimers();
    const fakeDocument = createFakeDocument(false);
    let plays = 0;
    let stops = 0;
    const controller = createHotspotController({
      audio: {
        play() {
          plays += 1;
        },
        stop() {
          stops += 1;
          throw new Error('audio stop failed');
        },
      },
      timers: fakeTimers.timers,
      document: fakeDocument.doc,
      initialCalm: true,
    });

    expect(controller.activate('page-1')).toBe(true);
    fakeTimers.runNext();
    expect(plays).toBe(1);
    expect(() => fakeDocument.setHidden(true)).not.toThrow();
    expect(stops).toBe(1);
    fakeDocument.setHidden(false);
    expect(() => controller.reset()).not.toThrow();
    expect(stops).toBe(1);
    expect(() => controller.dispose()).not.toThrow();
  });

  it('gates cue playback on sound preference and stops only audio when sound is disabled', () => {
    const fakeTimers = createFakeTimers();
    const audio = createFakeAudio();
    const motion = createFakeMotion();
    const controller = createHotspotController({
      audio: audio.player,
      motion: motion.adapter,
      timers: fakeTimers.timers,
      document: null,
      initialSoundEnabled: false,
    });

    expect(controller.activate('page-1')).toBe(true);
    expect(audio.events).toEqual([]);
    expect(motion.starts).toHaveLength(1);
    expect(controller.getSnapshot().active).toBe(true);
    fakeTimers.runAll();
    expect(motion.stops.at(-1)?.reason).toBe('settle');
    expect(audio.events).toEqual([]);

    controller.setSoundEnabled(true);
    expect(controller.getSnapshot().soundEnabled).toBe(true);
    expect(controller.getSnapshot().active).toBe(false);
    controller.setSoundEnabled(true);
    expect(audio.events).toEqual([]);

    expect(controller.activate('page-2')).toBe(true);
    expect(audio.events).toEqual(['play:page-2']);
    controller.setSoundEnabled(false);
    expect(audio.events).toEqual(['play:page-2', 'stop']);
    expect(controller.getSnapshot()).toMatchObject({ active: true, soundEnabled: false });
    expect(motion.stops).toEqual([{ pageId: 'page-1', reason: 'settle', calm: false }]);
    expect(fakeTimers.pending()).toHaveLength(1);
    fakeTimers.runAll();
    expect(controller.getSnapshot().active).toBe(false);
    expect(motion.stops.at(-1)).toEqual({ pageId: 'page-2', reason: 'settle', calm: false });
  });

  it('cancels active response when the document hides and never auto-replays on return', () => {
    const fakeTimers = createFakeTimers();
    const audio = createFakeAudio();
    const motion = createFakeMotion();
    const fakeDocument = createFakeDocument(false);
    const controller = createHotspotController({
      audio: audio.player,
      motion: motion.adapter,
      timers: fakeTimers.timers,
      document: fakeDocument.doc,
    });

    expect(fakeDocument.addCalls).toBe(1);
    expect(controller.activate('page-4')).toBe(true);
    fakeDocument.setHidden(true);
    expect(controller.getSnapshot()).toMatchObject({ active: false, pageId: 'page-4' });
    expect(audio.events).toEqual(['play:page-4', 'stop']);
    expect(motion.stops).toEqual([{ pageId: 'page-4', reason: 'hidden', calm: false }]);
    expect(fakeTimers.pending()).toHaveLength(0);

    fakeDocument.setHidden(false);
    expect(controller.getSnapshot().active).toBe(false);
    expect(audio.events).toEqual(['play:page-4', 'stop']);
    expect(motion.starts).toHaveLength(1);
    expect(fakeTimers.pending()).toHaveLength(0);

    fakeDocument.setHidden(true);
    expect(controller.activate('page-5')).toBe(false);
    expect(fakeTimers.pending()).toHaveLength(0);
    expect(controller.getSnapshot().active).toBe(false);

    controller.dispose();
    expect(fakeDocument.removeCalls).toBe(1);
    expect(fakeDocument.listenerCount()).toBe(0);
  });

  it('starts hidden when the document is already hidden and stays baseline on becoming visible', () => {
    const fakeTimers = createFakeTimers();
    const audio = createFakeAudio();
    const fakeDocument = createFakeDocument(true);
    const controller = createHotspotController({
      audio: audio.player,
      timers: fakeTimers.timers,
      document: fakeDocument.doc,
    });

    expect(controller.activate('page-1')).toBe(false);
    expect(audio.events).toEqual([]);
    expect(fakeTimers.scheduled).toHaveLength(0);
    fakeDocument.setHidden(false);
    expect(controller.getSnapshot().active).toBe(false);
    controller.dispose();
  });

  it('resets to baseline on page changes, re-entry and explicit reset', () => {
    const fakeTimers = createFakeTimers();
    const audio = createFakeAudio();
    const motion = createFakeMotion();
    const snapshots: HotspotControllerSnapshot[] = [];
    const controller = createHotspotController({
      audio: audio.player,
      motion: motion.adapter,
      timers: fakeTimers.timers,
      document: null,
      initialPageId: 'not-a-page',
      onSnapshot: (snapshot) => snapshots.push(snapshot),
    });

    expect(controller.getSnapshot().pageId).toBeNull();
    expect(controller.getSnapshot().visualKey).toBeNull();

    expect(controller.activate('page-1')).toBe(true);
    controller.setPage('page-2');
    expect(controller.getSnapshot()).toMatchObject({ pageId: 'page-2', active: false });
    expect(motion.stops.at(-1)).toEqual({ pageId: 'page-1', reason: 'page-change', calm: false });
    expect(fakeTimers.pending()).toHaveLength(0);

    expect(controller.activate('page-2')).toBe(true);
    // Re-entering the same page still resets the active response to baseline.
    controller.setPage('page-2');
    expect(controller.getSnapshot()).toMatchObject({ pageId: 'page-2', active: false });
    expect(motion.stops.at(-1)).toEqual({ pageId: 'page-2', reason: 'page-change', calm: false });
    expect(fakeTimers.pending()).toHaveLength(0);

    controller.setPage('page-2');
    controller.setPage('cover');
    expect(controller.getSnapshot().pageId).toBeNull();
    controller.setPage(null);

    expect(controller.activate('page-3')).toBe(true);
    controller.reset();
    expect(controller.getSnapshot()).toMatchObject({ pageId: 'page-3', active: false });
    expect(motion.stops.at(-1)).toEqual({ pageId: 'page-3', reason: 'reset', calm: false });
    expect(fakeTimers.pending()).toHaveLength(0);
    const snapshotCount = snapshots.length;
    controller.reset();
    expect(snapshots.length).toBe(snapshotCount);
  });

  it('disposes active response, audio, visibility listener and ignores later calls', () => {
    const fakeTimers = createFakeTimers();
    const audio = createFakeAudio();
    const motion = createFakeMotion();
    const fakeDocument = createFakeDocument(false);
    const snapshots: HotspotControllerSnapshot[] = [];
    const controller = createHotspotController({
      audio: audio.player,
      motion: motion.adapter,
      timers: fakeTimers.timers,
      document: fakeDocument.doc,
      onSnapshot: (snapshot) => snapshots.push(snapshot),
    });

    expect(controller.activate('page-1')).toBe(true);
    const staleCallback = fakeTimers.pending()[0]?.callback;
    controller.dispose();
    expect(controller.getSnapshot()).toMatchObject({ active: false, pageId: 'page-1' });
    expect(audio.events).toEqual(['play:page-1', 'dispose']);
    expect(motion.stops).toEqual([{ pageId: 'page-1', reason: 'dispose', calm: false }]);
    expect(fakeTimers.pending()).toHaveLength(0);
    expect(fakeDocument.removeCalls).toBe(1);
    expect(fakeDocument.listenerCount()).toBe(0);

    // Idempotent disposal and inert post-disposal API calls.
    const snapshotAfterDispose = controller.getSnapshot();
    controller.dispose();
    expect(audio.events).toEqual(['play:page-1', 'dispose']);
    expect(fakeDocument.removeCalls).toBe(1);
    expect(controller.activate('page-2')).toBe(false);
    controller.setPage('page-2');
    controller.setCalm(true);
    controller.setSoundEnabled(false);
    controller.reset();
    expect(controller.getSnapshot()).toEqual(snapshotAfterDispose);
    const snapshotsBefore = snapshots.length;
    staleCallback?.();
    expect(snapshots.length).toBe(snapshotsBefore);

    const lateUnsubscribe = controller.subscribe(() => {
      throw new Error('should not subscribe after dispose');
    });
    expect(lateUnsubscribe).toBeTypeOf('function');
    expect(() => lateUnsubscribe()).not.toThrow();
  });

  it('falls back to audio.stop when disposing without dispose and stays SSR-safe with default seams', () => {
    const fakeTimers = createFakeTimers();
    const events: string[] = [];
    const stopOnlyAudio = {
      play() {
        events.push('play');
      },
      stop() {
        events.push('stop');
      },
    };
    const controller = createHotspotController({
      audio: stopOnlyAudio,
      timers: fakeTimers.timers,
      document: null,
    });

    controller.dispose();
    expect(events).toEqual(['stop']);

    // Default seams with no document or browser globals are safe to construct and dispose.
    expect(typeof window).toBe('undefined');
    const defaultController = createHotspotController();
    expect(defaultController.activate('page-1')).toBe(true);
    expect(defaultController.getSnapshot()).toMatchObject({ active: true, pageId: 'page-1' });
    expect(() => defaultController.dispose()).not.toThrow();

    const inertController = createHotspotController();
    expect(inertController.getSnapshot().active).toBe(false);
    expect(() => inertController.dispose()).not.toThrow();
  });

  it('isolates throwing motion, audio, timer and listener hooks without leaking state', () => {
    const throwingTimers: HotspotTimers = {
      setTimeout() {
        throw new Error('timer failed');
      },
      clearTimeout() {
        throw new Error('clear failed');
      },
    };
    const throwingAudio: HotspotCuePlayer = {
      play() {
        throw new Error('audio play failed');
      },
      stop() {
        throw new Error('audio stop failed');
      },
      dispose() {
        throw new Error('audio dispose failed');
      },
    };
    const throwingMotion: HotspotMotionAdapter = {
      start() {
        throw new Error('motion start failed');
      },
      stop() {
        throw new Error('motion stop failed');
      },
    };
    const snapshots: HotspotControllerSnapshot[] = [];
    const controller = createHotspotController({
      audio: throwingAudio,
      motion: throwingMotion,
      timers: throwingTimers,
      document: null,
      onSnapshot: (snapshot) => snapshots.push(snapshot),
    });
    const unsubscribeBadListener = controller.subscribe(() => {
      throw new Error('listener failed');
    });
    const unsubscribeGoodListener = controller.subscribe((snapshot) => snapshots.push(snapshot));

    expect(() => controller.activate('page-1')).not.toThrow();
    expect(controller.getSnapshot().active).toBe(true);
    expect(snapshots.length).toBeGreaterThanOrEqual(2);
    unsubscribeBadListener();
    unsubscribeGoodListener();
    expect(() => controller.setPage('page-2')).not.toThrow();
    expect(controller.getSnapshot()).toMatchObject({ pageId: 'page-2', active: false });

    // Audio without dispose and motion with optional hooks start cleanly.
    const minimalController = createHotspotController({
      audio: {
        play() {},
        stop() {},
      },
      motion: {},
      timers: createFakeTimers().timers,
      document: null,
    });
    expect(minimalController.activate('page-3')).toBe(true);
    expect(() => minimalController.dispose()).not.toThrow();

    // Clear-timeout failures and timer creation failures stay silent.
    const failingClearTimers: HotspotTimers = {
      setTimeout(callback) {
        callback();
        return 1 as unknown as ReturnType<typeof setTimeout>;
      },
      clearTimeout() {
        throw new Error('clear failed');
      },
    };
    const quietController = createHotspotController({
      timers: failingClearTimers,
      document: null,
    });
    expect(quietController.activate('page-1')).toBe(true);
    expect(quietController.getSnapshot().active).toBe(false);
    expect(() => quietController.dispose()).not.toThrow();

    // Settle timer creation failure leaves no uncaught error.
    const failingSchedule = createHotspotController({
      timers: {
        setTimeout() {
          throw new Error('schedule failed');
        },
        clearTimeout() {},
      },
      document: null,
    });
    expect(() => failingSchedule.activate('page-1')).not.toThrow();
    expect(() => failingSchedule.dispose()).not.toThrow();
  });

  it('remains safe when visibility unsubscription throws during disposal', () => {
    const throwingRemoveDocument: VisibilityDocument = {
      hidden: false,
      addEventListener() {},
      removeEventListener() {
        throw new Error('remove failed');
      },
    };
    const controller = createHotspotController({
      document: throwingRemoveDocument,
      timers: createFakeTimers().timers,
    });
    expect(() => controller.dispose()).not.toThrow();
  });

  it('ignores stale callbacks after repeat or dispose in favor of the latest activation', () => {
    const fakeTimers = createFakeTimers();
    const motion = createFakeMotion();
    const controller = createHotspotController({
      motion: motion.adapter,
      timers: fakeTimers.timers,
      document: null,
    });

    expect(controller.activate('page-1')).toBe(true);
    const firstCallback = fakeTimers.scheduled[0]?.callback;
    expect(firstCallback).toBeTypeOf('function');
    expect(controller.activate('page-2')).toBe(true);
    const generationBefore = controller.getSnapshot().generation;
    firstCallback?.();
    expect(controller.getSnapshot()).toMatchObject({
      active: true,
      pageId: 'page-2',
      generation: generationBefore,
    });
    fakeTimers.runAll();
    expect(controller.getSnapshot().active).toBe(false);
    expect(motion.stops.at(-1)).toEqual({ pageId: 'page-2', reason: 'settle', calm: false });
  });
});
