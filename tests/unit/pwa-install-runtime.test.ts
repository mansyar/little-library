import { describe, expect, it, vi } from 'vitest';
import {
  getPwaInstallState,
  promptPwaInstall,
  startPwaInstallRuntime,
  subscribePwaInstall,
  type InstallManagerState,
} from '../../src/lib/pwa/index.ts';

class FakeWindow extends EventTarget {}

function makePromptEvent(): {
  event: Event & {
    prompt: ReturnType<typeof vi.fn<() => Promise<void>>>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
  };
  preventDefault: ReturnType<typeof vi.spyOn>;
} {
  const event = new Event('beforeinstallprompt', { cancelable: true }) as Event & {
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
  };
  event.prompt = vi.fn<() => Promise<void>>(() => Promise.resolve());
  event.userChoice = Promise.resolve({ outcome: 'accepted' });
  const preventDefault = vi.spyOn(event, 'preventDefault');
  return { event, preventDefault };
}

describe('PWA install runtime bridge', () => {
  it('is a no-op without a browser window', async () => {
    startPwaInstallRuntime();
    expect(getPwaInstallState()).toEqual({ available: false, dismissed: false });
    const listener = vi.fn<() => void>();
    const unsubscribe = subscribePwaInstall(listener);
    await expect(promptPwaInstall()).resolves.toBe('unavailable');
    unsubscribe();
    listener();
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('listens once, captures the deferred prompt and delegates promptInstall', async () => {
    const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
    const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
    const fakeWindow = new FakeWindow();
    Object.defineProperty(globalThis, 'window', { configurable: true, value: fakeWindow });
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: {} });
    try {
      startPwaInstallRuntime();
      startPwaInstallRuntime();
      const listener = vi.fn<() => void>();
      const unsubscribe = subscribePwaInstall(listener);

      const first = makePromptEvent();
      fakeWindow.dispatchEvent(first.event);
      expect(first.preventDefault).toHaveBeenCalledTimes(1);
      expect(getPwaInstallState()).toEqual({ available: true, dismissed: false });
      expect(listener).toHaveBeenCalled();

      const seen: InstallManagerState[] = [];
      const unsubscribeState = subscribePwaInstall(() => seen.push(getPwaInstallState()));
      await expect(promptPwaInstall()).resolves.toBe('accepted');
      expect(first.event.prompt).toHaveBeenCalledTimes(1);
      expect(getPwaInstallState()).toEqual({ available: false, dismissed: true });
      expect(seen.at(-1)).toEqual({ available: false, dismissed: true });

      unsubscribeState();
      unsubscribe();
      const callsBefore = listener.mock.calls.length;
      fakeWindow.dispatchEvent(makePromptEvent().event);
      expect(listener).toHaveBeenCalledTimes(callsBefore);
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
