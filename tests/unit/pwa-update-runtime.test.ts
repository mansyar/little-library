import { describe, expect, it, vi } from 'vitest';
import {
  dismissPwaUpdate,
  getPwaUpdateState,
  refreshPwaUpdate,
  startPwaUpdateRuntime,
  subscribePwaUpdate,
  type ServiceWorkerContainerLike,
  type ServiceWorkerLike,
  type ServiceWorkerRegistrationLike,
} from '../../src/lib/pwa/index.ts';

describe('PWA update runtime bridge', () => {
  it('is a no-op without a browser service worker container', async () => {
    startPwaUpdateRuntime();
    expect(getPwaUpdateState()).toBe('idle');
    const listener = vi.fn<() => void>();
    const unsubscribe = subscribePwaUpdate(listener);
    dismissPwaUpdate();
    await expect(refreshPwaUpdate()).resolves.toBeUndefined();
    unsubscribe();
    listener();
    expect(getPwaUpdateState()).toBe('idle');
  });

  it('registers once, exposes waiting state and delegates Refresh and Dismiss', async () => {
    const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
    const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
    const worker: ServiceWorkerLike = {
      state: 'installed',
      postMessage: vi.fn<(message: unknown) => void>(),
      addEventListener: vi.fn<(type: string, listener: () => void) => void>(),
    };
    const registration: ServiceWorkerRegistrationLike = {
      waiting: worker,
      installing: null,
      controller: {},
      addEventListener: vi.fn<(type: string, listener: () => void) => void>(),
    };
    const container: ServiceWorkerContainerLike = {
      controller: {},
      register: vi.fn<
        (scriptUrl: string, options?: { scope?: string }) => Promise<ServiceWorkerRegistrationLike>
      >(() => Promise.resolve(registration)),
      addEventListener: vi.fn<(type: string, listener: () => void) => void>(),
    };
    const reload = vi.fn<() => void>();
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: { serviceWorker: container },
    });
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: { location: { reload } },
    });
    try {
      startPwaUpdateRuntime();
      startPwaUpdateRuntime();
      await Promise.resolve();
      await Promise.resolve();
      expect(container.register).toHaveBeenCalledTimes(1);
      expect(getPwaUpdateState()).toBe('ready');

      const listener = vi.fn<() => void>();
      const unsubscribe = subscribePwaUpdate(listener);
      dismissPwaUpdate();
      expect(getPwaUpdateState()).toBe('dismissed');
      expect(listener).toHaveBeenCalledTimes(1);
      unsubscribe();

      // A fresh worker lets the bridge surface the notice again and refresh once.
      const nextWorker: ServiceWorkerLike = {
        state: 'installed',
        postMessage: vi.fn<(message: unknown) => void>(),
        addEventListener: vi.fn<(type: string, listener: () => void) => void>(),
      };
      registration.waiting = nextWorker;
      registration.installing = nextWorker;
      const updateFound = vi
        .mocked(registration.addEventListener)
        .mock.calls.find(([type]) => type === 'updatefound')?.[1];
      updateFound?.();
      (
        nextWorker as unknown as {
          state: string;
        }
      ).state = 'installed';
      const stateChange = vi
        .mocked(nextWorker.addEventListener)
        .mock.calls.find(([type]) => type === 'statechange')?.[1];
      (stateChange as (() => void) | undefined)?.();
      expect(getPwaUpdateState()).toBe('ready');
      await refreshPwaUpdate();
      expect(nextWorker.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' });
      const controllerChange = vi
        .mocked(container.addEventListener)
        .mock.calls.find(([type]) => type === 'controllerchange')?.[1];
      controllerChange?.call(null);
      expect(reload).toHaveBeenCalledTimes(1);
    } finally {
      if (originalNavigator === undefined) {
        delete (globalThis as { navigator?: unknown }).navigator;
      } else {
        Object.defineProperty(globalThis, 'navigator', originalNavigator);
      }
      if (originalWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        Object.defineProperty(globalThis, 'window', originalWindow);
      }
    }
  });
});
