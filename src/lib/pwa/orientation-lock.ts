import { isStandaloneDisplayMode } from './install-manager.ts';

export interface LandscapeOrientationLike {
  readonly lock?: (orientation: 'landscape') => unknown;
}

export interface OrientationLockAttemptOptions {
  readonly isStandalone: () => boolean;
  readonly getOrientation: () => LandscapeOrientationLike | null | undefined;
}

export interface ViewportSize {
  readonly width: number;
  readonly height: number;
}

/**
 * Landscape is the reading orientation. Portrait layouts show the rotate gate,
 * while square or landscape viewports keep the reader visible.
 */
export function isPortraitViewport(size: ViewportSize): boolean {
  return size.height > size.width;
}

/**
 * Attempts a landscape orientation lock only when the app is running in an
 * installed/standalone display mode and the platform exposes the lock API.
 * Unsupported, denied, throwing, or rejecting locks are silently ignored.
 */
export function attemptLandscapeOrientationLock(options: OrientationLockAttemptOptions): boolean {
  try {
    if (!options.isStandalone()) {
      return false;
    }
  } catch {
    return false;
  }

  let orientation: LandscapeOrientationLike | null | undefined;
  try {
    orientation = options.getOrientation();
  } catch {
    return false;
  }

  if (orientation === null || orientation === undefined || typeof orientation.lock !== 'function') {
    return false;
  }

  try {
    const result = orientation.lock('landscape');
    void Promise.resolve(result).catch(() => {});
    return true;
  } catch {
    return false;
  }
}

function navigatorStandaloneLike(): { standalone?: boolean } | undefined {
  if (typeof navigator === 'undefined') {
    return undefined;
  }
  return navigator as { standalone?: boolean };
}

let orientationLockAttempted = false;

/** Runs the installed-app orientation lock attempt once per app startup. */
export function startPwaOrientationLock(): boolean {
  if (orientationLockAttempted) {
    return false;
  }
  orientationLockAttempted = true;
  if (typeof window === 'undefined') {
    return false;
  }
  return attemptLandscapeOrientationLock({
    getOrientation: () => window.screen?.orientation,
    isStandalone: () => isStandaloneDisplayMode(window, navigatorStandaloneLike()),
  });
}
