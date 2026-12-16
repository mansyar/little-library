/**
 * Calm-mode detection and preference persistence.
 *
 * Effective calm mode is the system `prefers-reduced-motion: reduce` query OR
 * the persisted in-app preference (default off). The preference lives under its
 * own versioned localStorage key, separate from reader progress, and every
 * storage/media access tolerates unavailable, throwing or corrupt environments.
 * No module-level browser global is touched, so importing this module is SSR-safe.
 */
export const CALM_PREFERENCE_VERSION = 1 as const;
export const CALM_PREFERENCE_STORAGE_KEY = 'little-library.motion.calm.v1';
export const REDUCED_MOTION_MEDIA_QUERY = '(prefers-reduced-motion: reduce)';

export interface CalmPreference {
  readonly version: typeof CALM_PREFERENCE_VERSION;
  readonly calm: boolean;
}

export interface CalmPreferenceStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface ReducedMotionMediaQueryList {
  readonly matches: boolean;
  addEventListener?(type: 'change', listener: (event: { readonly matches: boolean }) => void): void;
  removeEventListener?(
    type: 'change',
    listener: (event: { readonly matches: boolean }) => void,
  ): void;
  addListener?(listener: (event: { readonly matches: boolean }) => void): void;
  removeListener?(listener: (event: { readonly matches: boolean }) => void): void;
}

export type MatchMedia = (query: string) => ReducedMotionMediaQueryList | null;

export interface CalmEnvironment {
  readonly storage?: CalmPreferenceStorage | null;
  readonly matchMedia?: MatchMedia | null;
}

export interface CalmState {
  readonly calm: boolean;
  readonly inAppCalm: boolean;
  /** True when the OS `prefers-reduced-motion: reduce` setting is forcing calm. */
  readonly forcedBySystem: boolean;
}

function createDefaultCalmPreference(): CalmPreference {
  return { version: CALM_PREFERENCE_VERSION, calm: false };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Reads safe browser `localStorage`; returns null during SSR or when access throws. */
export function getDefaultCalmStorage(): CalmPreferenceStorage | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Reads safe browser `matchMedia`; returns null during SSR or when unavailable. */
export function getDefaultMatchMedia(): MatchMedia | null {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return null;
  }
  return (query: string) => window.matchMedia(query);
}

function resolveStorage(env?: CalmEnvironment): CalmPreferenceStorage | null {
  if (env !== undefined && env.storage !== undefined) {
    return env.storage;
  }
  return getDefaultCalmStorage();
}

function resolveMatchMedia(env?: CalmEnvironment): MatchMedia | null {
  if (env !== undefined && env.matchMedia !== undefined) {
    return env.matchMedia;
  }
  return getDefaultMatchMedia();
}

/** Parses a stored preference; corrupt, wrong-version or non-boolean data means off. */
export function parseCalmPreference(raw: string | null): CalmPreference {
  if (raw === null) {
    return createDefaultCalmPreference();
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return createDefaultCalmPreference();
  }

  if (
    !isRecord(parsed) ||
    parsed.version !== CALM_PREFERENCE_VERSION ||
    typeof parsed.calm !== 'boolean'
  ) {
    return createDefaultCalmPreference();
  }

  return { version: CALM_PREFERENCE_VERSION, calm: parsed.calm };
}

/** Reads the versioned in-app calm preference; unavailable/throwing storage means off. */
export function readCalmPreference(
  storage: CalmPreferenceStorage | null | undefined,
): CalmPreference {
  if (storage == null) {
    return createDefaultCalmPreference();
  }

  let raw: string | null;
  try {
    raw = storage.getItem(CALM_PREFERENCE_STORAGE_KEY);
  } catch {
    return createDefaultCalmPreference();
  }

  return parseCalmPreference(raw);
}

/** Convenience wrapper returning only the persisted in-app calm boolean. */
export function readInAppCalm(storage: CalmPreferenceStorage | null | undefined): boolean {
  return readCalmPreference(storage).calm;
}

/** Writes the versioned in-app calm preference; returns false instead of throwing. */
export function writeInAppCalm(
  storage: CalmPreferenceStorage | null | undefined,
  calm: boolean,
): boolean {
  if (storage == null) {
    return false;
  }
  const preference: CalmPreference = { version: CALM_PREFERENCE_VERSION, calm: calm === true };
  try {
    storage.setItem(CALM_PREFERENCE_STORAGE_KEY, JSON.stringify(preference));
    return true;
  } catch {
    return false;
  }
}

/** Removes the stored calm preference; returns false instead of throwing. */
export function clearInAppCalm(storage: CalmPreferenceStorage | null | undefined): boolean {
  if (storage == null) {
    return false;
  }
  try {
    storage.removeItem(CALM_PREFERENCE_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

/** Live system reduced-motion reading; SSR or unavailable `matchMedia` means false. */
export function readSystemReducedMotion(env?: CalmEnvironment): boolean {
  const matchMedia = resolveMatchMedia(env);
  if (matchMedia === null) {
    return false;
  }
  try {
    return matchMedia(REDUCED_MOTION_MEDIA_QUERY)?.matches === true;
  } catch {
    return false;
  }
}

/** Combines the OS reduced-motion query with the in-app preference. */
export function resolveCalmState(systemReducedMotion: boolean, inAppCalm: boolean): CalmState {
  const forcedBySystem = systemReducedMotion === true;
  const inApp = inAppCalm === true;
  return { calm: forcedBySystem || inApp, inAppCalm: inApp, forcedBySystem };
}

/**
 * Subscribes to live `prefers-reduced-motion` changes and returns an idempotent
 * cleanup function. Supports both modern `addEventListener` and legacy
 * `addListener`, and is a safe no-op when the media query is unavailable.
 */
export function subscribeSystemReducedMotion(
  listener: (reduced: boolean) => void,
  env?: CalmEnvironment,
): () => void {
  const matchMedia = resolveMatchMedia(env);
  if (matchMedia === null) {
    return () => {};
  }

  let query: ReducedMotionMediaQueryList | null;
  try {
    query = matchMedia(REDUCED_MOTION_MEDIA_QUERY);
  } catch {
    return () => {};
  }
  if (query === null) {
    return () => {};
  }

  const mediaQuery = query;
  const handler = (event?: { readonly matches?: boolean }): void => {
    const reduced = typeof event?.matches === 'boolean' ? event.matches : mediaQuery.matches;
    listener(reduced);
  };

  let subscribed = false;
  try {
    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handler);
      subscribed = true;
    } else if (typeof mediaQuery.addListener === 'function') {
      mediaQuery.addListener(handler);
      subscribed = true;
    }
  } catch {
    return () => {};
  }
  if (!subscribed) {
    return () => {};
  }

  let active = true;
  return () => {
    if (!active) {
      return;
    }
    active = false;
    try {
      if (typeof mediaQuery.removeEventListener === 'function') {
        mediaQuery.removeEventListener('change', handler);
      } else if (typeof mediaQuery.removeListener === 'function') {
        mediaQuery.removeListener(handler);
      }
    } catch {
      // Cleanup must never throw.
    }
  };
}

export interface CalmModeOptions {
  readonly storage?: CalmPreferenceStorage | null;
  readonly matchMedia?: MatchMedia | null;
  readonly onChange?: (state: CalmState) => void;
}

export interface CalmModeController {
  getState(): CalmState;
  /** Persists and applies the in-app toggle; returns whether storage accepted it. */
  setInAppCalm(calm: boolean): boolean;
  subscribe(listener: (state: CalmState) => void): () => void;
  destroy(): void;
}

/**
 * Live calm-mode controller: reads the persisted preference, subscribes to OS
 * reduced-motion changes, and notifies subscribers whenever the effective state
 * changes. In-memory state still updates if persistence fails.
 */
export function createCalmMode(options: CalmModeOptions = {}): CalmModeController {
  const storage = resolveStorage(options);
  let inAppCalm = readInAppCalm(storage);
  let systemReducedMotion = readSystemReducedMotion(options);
  let state = resolveCalmState(systemReducedMotion, inAppCalm);
  let destroyed = false;
  const listeners = new Set<(state: CalmState) => void>();
  if (options.onChange !== undefined) {
    listeners.add(options.onChange);
  }

  function notify(): void {
    const current = state;
    for (const listener of Array.from(listeners)) {
      try {
        listener(current);
      } catch {
        // A failing subscriber must not block state propagation.
      }
    }
  }

  function apply(): void {
    const next = resolveCalmState(systemReducedMotion, inAppCalm);
    if (
      next.calm === state.calm &&
      next.inAppCalm === state.inAppCalm &&
      next.forcedBySystem === state.forcedBySystem
    ) {
      return;
    }
    state = next;
    notify();
  }

  const unsubscribeMedia = subscribeSystemReducedMotion((reduced) => {
    if (destroyed) {
      return;
    }
    systemReducedMotion = reduced;
    apply();
  }, options);

  return {
    getState() {
      return state;
    },
    setInAppCalm(calm: boolean) {
      if (destroyed) {
        return false;
      }
      const persisted = writeInAppCalm(storage, calm === true);
      inAppCalm = calm === true;
      apply();
      return persisted;
    },
    subscribe(listener: (state: CalmState) => void) {
      if (destroyed) {
        return () => {};
      }
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    destroy() {
      if (destroyed) {
        return;
      }
      destroyed = true;
      unsubscribeMedia();
      listeners.clear();
    },
  };
}
