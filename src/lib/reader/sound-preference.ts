export const SOUND_PREFERENCE_VERSION = 1 as const;
export const SOUND_PREFERENCE_STORAGE_KEY = 'little-library.reader.sound';

export interface SoundPreference {
  readonly version: typeof SOUND_PREFERENCE_VERSION;
  readonly enabled: boolean;
}

export interface SoundStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const DEFAULT_SOUND_PREFERENCE: SoundPreference = Object.freeze({
  version: SOUND_PREFERENCE_VERSION,
  enabled: true,
});

function createDefaultPreference(): SoundPreference {
  return { version: SOUND_PREFERENCE_VERSION, enabled: true };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Parses saved sound preference JSON. Missing, corrupt, wrongly typed or
 * different-version values fall back to the default-on preference.
 */
export function parseSoundPreference(raw: string | null): SoundPreference {
  if (raw === null) {
    return createDefaultPreference();
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return createDefaultPreference();
  }

  if (
    !isRecord(parsed) ||
    parsed.version !== SOUND_PREFERENCE_VERSION ||
    typeof parsed.enabled !== 'boolean'
  ) {
    return createDefaultPreference();
  }

  return { version: SOUND_PREFERENCE_VERSION, enabled: parsed.enabled };
}

/** Reads the sound preference, falling back to on for unavailable or throwing storage. */
export function readSoundPreference(storage: SoundStorage | null | undefined): SoundPreference {
  if (storage == null) {
    return createDefaultPreference();
  }

  let raw: string | null;
  try {
    raw = storage.getItem(SOUND_PREFERENCE_STORAGE_KEY);
  } catch {
    return createDefaultPreference();
  }

  return parseSoundPreference(raw);
}

export function isSoundEnabled(storage: SoundStorage | null | undefined): boolean {
  return readSoundPreference(storage).enabled;
}

/** Writes the versioned preference, returning false instead of throwing on storage errors. */
export function writeSoundPreference(
  storage: SoundStorage | null | undefined,
  enabled: boolean,
): boolean {
  if (storage == null) {
    return false;
  }

  const preference: SoundPreference = { version: SOUND_PREFERENCE_VERSION, enabled };
  try {
    storage.setItem(SOUND_PREFERENCE_STORAGE_KEY, JSON.stringify(preference));
    return true;
  } catch {
    return false;
  }
}

/** Returns `localStorage` when available and readable, otherwise null; never throws. */
export function getBrowserSoundStorage(): SoundStorage | null {
  try {
    if (typeof window === 'undefined') {
      return null;
    }
    const storage = window.localStorage;
    return storage ?? null;
  } catch {
    return null;
  }
}
