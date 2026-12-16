import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_SOUND_PREFERENCE,
  SOUND_PREFERENCE_STORAGE_KEY,
  SOUND_PREFERENCE_VERSION,
  getBrowserSoundStorage,
  isSoundEnabled,
  parseSoundPreference,
  readSoundPreference,
  writeSoundPreference,
} from '../../src/lib/reader/index.ts';
import type { SoundStorage } from '../../src/lib/reader/index.ts';

interface MemoryStorage extends SoundStorage {
  readonly values: Map<string, string>;
}

function createMemoryStorage(initial?: Record<string, string>): MemoryStorage {
  const values = new Map<string, string>(Object.entries(initial ?? {}));
  return {
    values,
    getItem(key) {
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      values.set(key, value);
    },
    removeItem(key) {
      values.delete(key);
    },
  };
}

function savedJson(value: unknown): string {
  return JSON.stringify(value);
}

describe('sound preference parsing', () => {
  it('defines the versioned key and default-on preference', () => {
    expect(SOUND_PREFERENCE_VERSION).toBe(1);
    expect(SOUND_PREFERENCE_STORAGE_KEY).toBe('little-library.reader.sound');
    expect(DEFAULT_SOUND_PREFERENCE).toEqual({ version: 1, enabled: true });
  });

  it('falls back to default-on for missing, corrupt, wrong-version or malformed data', () => {
    const defaultOn = { version: 1, enabled: true };
    expect(parseSoundPreference(null)).toEqual(defaultOn);
    expect(parseSoundPreference('{not json')).toEqual(defaultOn);
    expect(parseSoundPreference(savedJson([]))).toEqual(defaultOn);
    expect(parseSoundPreference(savedJson(null))).toEqual(defaultOn);
    expect(parseSoundPreference(savedJson('true'))).toEqual(defaultOn);
    expect(parseSoundPreference(savedJson({ version: 2, enabled: false }))).toEqual(defaultOn);
    expect(parseSoundPreference(savedJson({ version: 0, enabled: false }))).toEqual(defaultOn);
    expect(parseSoundPreference(savedJson({ version: 1 }))).toEqual(defaultOn);
    expect(parseSoundPreference(savedJson({ version: 1, enabled: 'false' }))).toEqual(defaultOn);
    expect(parseSoundPreference(savedJson({ enabled: false }))).toEqual(defaultOn);
  });

  it('reads valid on and off preferences', () => {
    expect(parseSoundPreference(savedJson({ version: 1, enabled: true }))).toEqual({
      version: 1,
      enabled: true,
    });
    expect(parseSoundPreference(savedJson({ version: 1, enabled: false }))).toEqual({
      version: 1,
      enabled: false,
    });
    expect(
      parseSoundPreference(savedJson({ version: 1, enabled: false, extra: 'ignored' })),
    ).toEqual({ version: 1, enabled: false });
  });
});

describe('sound preference storage', () => {
  it('round-trips the preference under the versioned storage key', () => {
    const storage = createMemoryStorage();

    expect(readSoundPreference(storage)).toEqual({ version: 1, enabled: true });
    expect(isSoundEnabled(storage)).toBe(true);

    expect(writeSoundPreference(storage, false)).toBe(true);
    const raw = storage.values.get(SOUND_PREFERENCE_STORAGE_KEY);
    expect(raw).toBeDefined();
    expect(JSON.parse(raw ?? '')).toEqual({ version: 1, enabled: false });
    expect(readSoundPreference(storage)).toEqual({ version: 1, enabled: false });
    expect(isSoundEnabled(storage)).toBe(false);

    expect(writeSoundPreference(storage, true)).toBe(true);
    expect(readSoundPreference(storage)).toEqual({ version: 1, enabled: true });
    expect(isSoundEnabled(storage)).toBe(true);
  });

  it('recovers from corrupt or outdated saved values', () => {
    const storage = createMemoryStorage({
      [SOUND_PREFERENCE_STORAGE_KEY]: '{broken-json',
    });
    expect(readSoundPreference(storage)).toEqual({ version: 1, enabled: true });

    storage.setItem(SOUND_PREFERENCE_STORAGE_KEY, savedJson({ version: 2, enabled: false }));
    expect(readSoundPreference(storage)).toEqual({ version: 1, enabled: true });

    expect(writeSoundPreference(storage, false)).toBe(true);
    expect(isSoundEnabled(storage)).toBe(false);
  });

  it('returns safe defaults for unavailable, throwing or missing storage', () => {
    const unavailable: SoundStorage = {
      getItem() {
        throw new Error('storage unavailable');
      },
      setItem() {
        throw new Error('storage unavailable');
      },
      removeItem() {
        throw new Error('storage unavailable');
      },
    };

    expect(readSoundPreference(unavailable)).toEqual({ version: 1, enabled: true });
    expect(isSoundEnabled(unavailable)).toBe(true);
    expect(writeSoundPreference(unavailable, false)).toBe(false);

    expect(readSoundPreference(null)).toEqual({ version: 1, enabled: true });
    expect(readSoundPreference(undefined)).toEqual({ version: 1, enabled: true });
    expect(isSoundEnabled(null)).toBe(true);
    expect(isSoundEnabled(undefined)).toBe(true);
    expect(writeSoundPreference(null, false)).toBe(false);
    expect(writeSoundPreference(undefined, false)).toBe(false);
  });

  it('returns false when storage writes fail without throwing', () => {
    const quotaStorage: SoundStorage = {
      getItem() {
        return null;
      },
      setItem() {
        throw new Error('quota exceeded');
      },
      removeItem() {},
    };

    expect(writeSoundPreference(quotaStorage, false)).toBe(false);
    expect(readSoundPreference(quotaStorage)).toEqual({ version: 1, enabled: true });
  });
});

describe('browser sound storage lookup', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns null when window is unavailable or localStorage access throws', () => {
    vi.stubGlobal('window', undefined);
    expect(getBrowserSoundStorage()).toBeNull();

    vi.stubGlobal('window', {
      get localStorage() {
        throw new Error('denied');
      },
    });
    expect(getBrowserSoundStorage()).toBeNull();

    vi.stubGlobal('window', { localStorage: null });
    expect(getBrowserSoundStorage()).toBeNull();
  });

  it('returns localStorage when window exposes it', () => {
    const storage = createMemoryStorage();
    vi.stubGlobal('window', { localStorage: storage });

    const resolved = getBrowserSoundStorage();
    expect(resolved).toBe(storage);
    if (resolved === null) {
      throw new Error('expected localStorage to be available');
    }
    expect(writeSoundPreference(resolved, false)).toBe(true);
    expect(isSoundEnabled(resolved)).toBe(false);
  });
});
