import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  attemptLandscapeOrientationLock,
  isPortraitViewport,
} from '../../src/lib/pwa/orientation-lock.ts';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('landscape orientation lock', () => {
  it('locks landscape once when installed and the orientation API exists', async () => {
    const lock = vi.fn<() => Promise<void>>(() => Promise.resolve());
    const result = attemptLandscapeOrientationLock({
      getOrientation: () => ({ lock }),
      isStandalone: () => true,
    });

    expect(result).toBe(true);
    expect(lock).toHaveBeenCalledTimes(1);
    expect(lock).toHaveBeenCalledWith('landscape');
    await Promise.resolve();
  });

  it('does nothing when the app is not installed or standalone', () => {
    const lock = vi.fn<() => void>();
    expect(
      attemptLandscapeOrientationLock({
        getOrientation: () => ({ lock }),
        isStandalone: () => false,
      }),
    ).toBe(false);
    expect(lock).not.toHaveBeenCalled();
  });

  it('does nothing when screen orientation or lock is unsupported', () => {
    expect(
      attemptLandscapeOrientationLock({
        getOrientation: () => undefined,
        isStandalone: () => true,
      }),
    ).toBe(false);
    expect(
      attemptLandscapeOrientationLock({
        getOrientation: () => null,
        isStandalone: () => true,
      }),
    ).toBe(false);
    expect(
      attemptLandscapeOrientationLock({
        getOrientation: () => ({}),
        isStandalone: () => true,
      }),
    ).toBe(false);
  });

  it('swallows synchronous throws from standalone checks, orientation access and lock()', () => {
    const throwingLock = vi.fn<() => void>(() => {
      throw new Error('blocked');
    });
    expect(
      attemptLandscapeOrientationLock({
        getOrientation: () => ({ lock: throwingLock }),
        isStandalone: () => true,
      }),
    ).toBe(false);
    expect(throwingLock).toHaveBeenCalledTimes(1);

    expect(
      attemptLandscapeOrientationLock({
        getOrientation: () => {
          throw new Error('no screen');
        },
        isStandalone: () => true,
      }),
    ).toBe(false);

    expect(
      attemptLandscapeOrientationLock({
        getOrientation: () => ({ lock: vi.fn<() => void>() }),
        isStandalone: () => {
          throw new Error('no matchMedia');
        },
      }),
    ).toBe(false);
  });

  it('swallows rejected lock promises without unhandled rejections', async () => {
    const lock = vi.fn<() => Promise<void>>(() => Promise.reject(new Error('NotSupportedError')));
    expect(
      attemptLandscapeOrientationLock({
        getOrientation: () => ({ lock }),
        isStandalone: () => true,
      }),
    ).toBe(true);
    expect(lock).toHaveBeenCalledWith('landscape');
    await new Promise((resolve) => {
      setTimeout(resolve, 0);
    });
  });

  it('attempts the installed-app lock only once per startup', async () => {
    vi.resetModules();
    const lock = vi.fn<() => Promise<void>>(() => Promise.resolve());
    vi.stubGlobal('window', {
      matchMedia: (query: string) => ({ matches: query === '(display-mode: standalone)' }),
      screen: { orientation: { lock } },
    });
    vi.stubGlobal('navigator', { standalone: true });
    const runtime = await import('../../src/lib/pwa/orientation-lock.ts');

    expect(runtime.startPwaOrientationLock()).toBe(true);
    expect(runtime.startPwaOrientationLock()).toBe(false);
    expect(lock).toHaveBeenCalledTimes(1);
    expect(lock).toHaveBeenCalledWith('landscape');
  });

  it('skips the startup lock for browser tabs and missing globals', async () => {
    vi.resetModules();
    const lock = vi.fn<() => void>();
    vi.stubGlobal('window', {
      matchMedia: () => ({ matches: false }),
      screen: { orientation: { lock } },
    });
    vi.stubGlobal('navigator', {});
    const browserRuntime = await import('../../src/lib/pwa/orientation-lock.ts');
    expect(browserRuntime.startPwaOrientationLock()).toBe(false);
    expect(lock).not.toHaveBeenCalled();

    vi.resetModules();
    vi.stubGlobal('window', undefined);
    const importSafeRuntime = await import('../../src/lib/pwa/orientation-lock.ts');
    expect(importSafeRuntime.startPwaOrientationLock()).toBe(false);
  });
});

describe('portrait viewport detection', () => {
  it('gates taller-than-wide viewports and keeps landscape or square viewports open', () => {
    expect(isPortraitViewport({ height: 844, width: 390 })).toBe(true);
    expect(isPortraitViewport({ height: 1024, width: 768 })).toBe(true);
    expect(isPortraitViewport({ height: 801, width: 800 })).toBe(true);

    expect(isPortraitViewport({ height: 390, width: 844 })).toBe(false);
    expect(isPortraitViewport({ height: 375, width: 667 })).toBe(false);
    expect(isPortraitViewport({ height: 768, width: 1024 })).toBe(false);
    expect(isPortraitViewport({ height: 800, width: 800 })).toBe(false);
  });
});
