import { describe, expect, it } from 'vitest';
import { READER_PROGRESS_STORAGE_KEY } from '../../src/lib/reader/progress.ts';
import {
  CALM_PREFERENCE_STORAGE_KEY,
  CALM_PREFERENCE_VERSION,
  REDUCED_MOTION_MEDIA_QUERY,
  clearInAppCalm,
  createCalmMode,
  getDefaultCalmStorage,
  getDefaultMatchMedia,
  parseCalmPreference,
  readCalmPreference,
  readInAppCalm,
  readSystemReducedMotion,
  resolveCalmState,
  subscribeSystemReducedMotion,
  writeInAppCalm,
} from '../../src/lib/motion/index.ts';
import type {
  CalmPreferenceStorage,
  ReducedMotionMediaQueryList,
} from '../../src/lib/motion/index.ts';

function createMemoryStorage(initial: Record<string, string> = {}): CalmPreferenceStorage & {
  readonly data: Map<string, string>;
} {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
  };
}

function createThrowingStorage(): CalmPreferenceStorage {
  return {
    getItem: () => {
      throw new Error('storage unavailable');
    },
    setItem: () => {
      throw new Error('quota exceeded');
    },
    removeItem: () => {
      throw new Error('storage unavailable');
    },
  };
}

type ChangeListener = (event: { readonly matches: boolean }) => void;

function createFakeMediaQueryList(initialMatches: boolean) {
  let matches = initialMatches;
  let addCalls = 0;
  let removeCalls = 0;
  let legacyAddCalls = 0;
  let legacyRemoveCalls = 0;
  const modernListeners = new Set<ChangeListener>();
  const legacyListeners = new Set<ChangeListener>();
  const query = {
    get matches() {
      return matches;
    },
    get addCalls() {
      return addCalls;
    },
    get removeCalls() {
      return removeCalls;
    },
    get legacyAddCalls() {
      return legacyAddCalls;
    },
    get legacyRemoveCalls() {
      return legacyRemoveCalls;
    },
    addEventListener(_type: 'change', listener: ChangeListener) {
      addCalls += 1;
      modernListeners.add(listener);
    },
    removeEventListener(_type: 'change', listener: ChangeListener) {
      removeCalls += 1;
      modernListeners.delete(listener);
    },
    addListener(listener: ChangeListener) {
      legacyAddCalls += 1;
      legacyListeners.add(listener);
    },
    removeListener(listener: ChangeListener) {
      legacyRemoveCalls += 1;
      legacyListeners.delete(listener);
    },
    setMatches(next: boolean) {
      matches = next;
      for (const listener of modernListeners) {
        listener({ matches });
      }
      for (const listener of legacyListeners) {
        listener({ matches });
      }
    },
  };
  return query;
}

function createFakeMatchMedia(query: ReducedMotionMediaQueryList | null) {
  const calls: string[] = [];
  return {
    calls,
    matchMedia: (requested: string) => {
      calls.push(requested);
      return query;
    },
  };
}

describe('calm preference parsing and storage', () => {
  it('uses a versioned key separate from reader progress', () => {
    expect(CALM_PREFERENCE_STORAGE_KEY).toBe('little-library.motion.calm.v1');
    expect(CALM_PREFERENCE_STORAGE_KEY).not.toBe(READER_PROGRESS_STORAGE_KEY);
    expect(CALM_PREFERENCE_STORAGE_KEY).toContain(`v${CALM_PREFERENCE_VERSION}`);
  });

  it('defaults to off for null, corrupt, wrong-version or wrongly typed data', () => {
    const off = { version: CALM_PREFERENCE_VERSION, calm: false };
    expect(parseCalmPreference(null)).toEqual(off);
    expect(parseCalmPreference('')).toEqual(off);
    expect(parseCalmPreference('{not json')).toEqual(off);
    expect(parseCalmPreference('true')).toEqual(off);
    expect(parseCalmPreference('null')).toEqual(off);
    expect(parseCalmPreference('[]')).toEqual(off);
    expect(parseCalmPreference(JSON.stringify({ version: 2, calm: true }))).toEqual(off);
    expect(parseCalmPreference(JSON.stringify({ version: 1, calm: 'yes' }))).toEqual(off);
    expect(parseCalmPreference(JSON.stringify({ version: 1 }))).toEqual(off);
  });

  it('parses valid stored preferences', () => {
    expect(parseCalmPreference(JSON.stringify({ version: 1, calm: false }))).toEqual({
      version: 1,
      calm: false,
    });
    expect(parseCalmPreference(JSON.stringify({ version: 1, calm: true }))).toEqual({
      version: 1,
      calm: true,
    });
  });

  it('reads, writes and clears the in-app preference safely', () => {
    const storage = createMemoryStorage();
    expect(readInAppCalm(storage)).toBe(false);

    expect(writeInAppCalm(storage, true)).toBe(true);
    expect(storage.data.get(CALM_PREFERENCE_STORAGE_KEY)).toBe('{"version":1,"calm":true}');
    expect(readInAppCalm(storage)).toBe(true);
    expect(readCalmPreference(storage)).toEqual({ version: 1, calm: true });

    expect(writeInAppCalm(storage, false)).toBe(true);
    expect(readInAppCalm(storage)).toBe(false);

    storage.data.set(CALM_PREFERENCE_STORAGE_KEY, '{broken');
    expect(readInAppCalm(storage)).toBe(false);

    expect(clearInAppCalm(storage)).toBe(true);
    expect(storage.data.has(CALM_PREFERENCE_STORAGE_KEY)).toBe(false);
    expect(readInAppCalm(storage)).toBe(false);
  });

  it('falls back safely when storage is missing, null or throwing', () => {
    expect(readInAppCalm(null)).toBe(false);
    expect(readInAppCalm(undefined)).toBe(false);
    expect(readCalmPreference(null)).toEqual({ version: 1, calm: false });
    expect(writeInAppCalm(null, true)).toBe(false);
    expect(clearInAppCalm(undefined)).toBe(false);

    const throwing = createThrowingStorage();
    expect(readInAppCalm(throwing)).toBe(false);
    expect(writeInAppCalm(throwing, true)).toBe(false);
    expect(clearInAppCalm(throwing)).toBe(false);
  });

  it('resolves effective calm state and marks OS-forced calm', () => {
    expect(resolveCalmState(false, false)).toEqual({
      calm: false,
      inAppCalm: false,
      forcedBySystem: false,
    });
    expect(resolveCalmState(false, true)).toEqual({
      calm: true,
      inAppCalm: true,
      forcedBySystem: false,
    });
    expect(resolveCalmState(true, false)).toEqual({
      calm: true,
      inAppCalm: false,
      forcedBySystem: true,
    });
    expect(resolveCalmState(true, true)).toEqual({
      calm: true,
      inAppCalm: true,
      forcedBySystem: true,
    });
  });
});

describe('system reduced-motion detection', () => {
  it('queries prefers-reduced-motion: reduce and reads matches', () => {
    const reducing = createFakeMatchMedia(createFakeMediaQueryList(true));
    expect(readSystemReducedMotion({ matchMedia: reducing.matchMedia })).toBe(true);
    expect(reducing.calls).toEqual([REDUCED_MOTION_MEDIA_QUERY]);

    const notReducing = createFakeMatchMedia(createFakeMediaQueryList(false));
    expect(readSystemReducedMotion({ matchMedia: notReducing.matchMedia })).toBe(false);
  });

  it('treats unavailable, null, throwing or unmatched media queries as false', () => {
    expect(readSystemReducedMotion()).toBe(false);
    expect(getDefaultMatchMedia()).toBeNull();
    expect(readSystemReducedMotion({ matchMedia: null })).toBe(false);
    expect(readSystemReducedMotion({ matchMedia: () => null })).toBe(false);
    expect(
      readSystemReducedMotion({
        matchMedia: () => {
          throw new Error('matchMedia unavailable');
        },
      }),
    ).toBe(false);
  });

  it('subscribes to live media-query changes and cleans up', () => {
    const query = createFakeMediaQueryList(false);
    const media = createFakeMatchMedia(query);
    const seen: boolean[] = [];
    const unsubscribe = subscribeSystemReducedMotion((reduced) => seen.push(reduced), {
      matchMedia: media.matchMedia,
    });

    expect(query.addCalls).toBe(1);
    query.setMatches(true);
    query.setMatches(false);
    expect(seen).toEqual([true, false]);

    unsubscribe();
    expect(query.removeCalls).toBe(1);
    query.setMatches(true);
    expect(seen).toEqual([true, false]);
    unsubscribe();
    expect(query.removeCalls).toBe(1);
  });

  it('supports legacy addListener media query lists', () => {
    const query = createFakeMediaQueryList(false);
    const legacyOnly: ReducedMotionMediaQueryList = {
      get matches() {
        return query.matches;
      },
      addListener: (listener) => query.addListener(listener),
      removeListener: (listener) => query.removeListener(listener),
    };

    const seen: boolean[] = [];
    const unsubscribe = subscribeSystemReducedMotion((reduced) => seen.push(reduced), {
      matchMedia: () => legacyOnly,
    });
    query.setMatches(true);
    expect(seen).toEqual([true]);
    expect(query.legacyAddCalls).toBe(1);
    unsubscribe();
    expect(query.legacyRemoveCalls).toBe(1);
    query.setMatches(false);
    expect(seen).toEqual([true]);
  });

  it('returns a no-op cleanup when subscription is unavailable or throws', () => {
    expect(subscribeSystemReducedMotion(() => {})).toBeTypeOf('function');
    expect(subscribeSystemReducedMotion(() => {}, { matchMedia: null })).toBeTypeOf('function');
    expect(
      subscribeSystemReducedMotion(() => {}, {
        matchMedia: () => {
          throw new Error('unavailable');
        },
      }),
    ).toBeTypeOf('function');
    expect(subscribeSystemReducedMotion(() => {}, { matchMedia: () => null })).toBeTypeOf(
      'function',
    );
    const noSubscribers: ReducedMotionMediaQueryList = { matches: false };
    const cleanup = subscribeSystemReducedMotion(() => {}, { matchMedia: () => noSubscribers });
    expect(() => cleanup()).not.toThrow();
  });
});

describe('calm mode controller', () => {
  it('combines persisted preference with live OS reduced motion', () => {
    const storage = createMemoryStorage();
    writeInAppCalm(storage, true);
    const query = createFakeMediaQueryList(false);
    const media = createFakeMatchMedia(query);

    const controller = createCalmMode({ storage, matchMedia: media.matchMedia });
    expect(controller.getState()).toEqual({
      calm: true,
      inAppCalm: true,
      forcedBySystem: false,
    });

    const transitions: boolean[] = [];
    controller.subscribe((state) => transitions.push(state.calm));

    query.setMatches(true);
    expect(controller.getState()).toEqual({
      calm: true,
      inAppCalm: true,
      forcedBySystem: true,
    });
    expect(transitions).toEqual([true]);

    controller.setInAppCalm(false);
    expect(controller.getState()).toEqual({
      calm: true,
      inAppCalm: false,
      forcedBySystem: true,
    });
    expect(readInAppCalm(storage)).toBe(false);

    query.setMatches(false);
    expect(controller.getState()).toEqual({
      calm: false,
      inAppCalm: false,
      forcedBySystem: false,
    });
    expect(transitions).toEqual([true, true, false]);
    expect(storage.data.get(CALM_PREFERENCE_STORAGE_KEY)).toBe('{"version":1,"calm":false}');
  });

  it('notifies subscribers through onChange and supports unsubscribe', () => {
    const query = createFakeMediaQueryList(false);
    const events: boolean[] = [];
    const controller = createCalmMode({
      storage: createMemoryStorage(),
      matchMedia: () => query,
      onChange: (state) => events.push(state.calm),
    });
    const direct: boolean[] = [];
    const unsubscribe = controller.subscribe((state) => direct.push(state.calm));

    query.setMatches(true);
    query.setMatches(true);
    expect(events).toEqual([true]);
    expect(direct).toEqual([true]);

    unsubscribe();
    controller.setInAppCalm(true);
    expect(direct).toEqual([true]);
    expect(events).toEqual([true, true]);
    controller.setInAppCalm(false);
    expect(events).toEqual([true, true, true]);
  });

  it('keeps in-memory calm state working when storage writes fail', () => {
    const storage = createThrowingStorage();
    const controller = createCalmMode({ storage, matchMedia: null });

    expect(controller.getState().calm).toBe(false);
    expect(controller.setInAppCalm(true)).toBe(false);
    expect(controller.getState()).toEqual({
      calm: true,
      inAppCalm: true,
      forcedBySystem: false,
    });
  });

  it('cleans up the media subscription and listeners on destroy', () => {
    const query = createFakeMediaQueryList(false);
    const controller = createCalmMode({
      storage: createMemoryStorage(),
      matchMedia: () => query,
    });
    const seen: boolean[] = [];
    controller.subscribe((state) => seen.push(state.calm));

    controller.destroy();
    expect(query.removeCalls).toBe(1);
    query.setMatches(true);
    expect(seen).toEqual([]);
    expect(controller.setInAppCalm(true)).toBe(false);
    expect(controller.getState().calm).toBe(false);

    controller.destroy();
    expect(query.removeCalls).toBe(1);
  });

  it('is safe without browser globals (SSR)', () => {
    expect(getDefaultCalmStorage()).toBeNull();
    expect(getDefaultMatchMedia()).toBeNull();
    const controller = createCalmMode();
    expect(controller.getState()).toEqual({
      calm: false,
      inAppCalm: false,
      forcedBySystem: false,
    });
    expect(() => controller.destroy()).not.toThrow();
  });
});
