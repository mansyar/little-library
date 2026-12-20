import { describe, expect, it, vi, type Mock } from 'vitest';
import {
  createInstallManager,
  isStandaloneDisplayMode,
  type BeforeInstallPromptEventLike,
  type InstallManagerState,
  type InstallManagerTarget,
} from '../../src/lib/pwa/index.ts';

class FakeTarget implements InstallManagerTarget {
  readonly listeners = new Map<string, Set<(event: Event) => void>>();

  addEventListener(type: string, listener: (event: Event) => void): void {
    const listeners = this.listeners.get(type) ?? new Set();
    listeners.add(listener);
    this.listeners.set(type, listeners);
  }

  removeEventListener(type: string, listener: (event: Event) => void): void {
    this.listeners.get(type)?.delete(listener);
  }

  emit(type: string, event: Event = new Event(type)): void {
    for (const listener of this.listeners.get(type) ?? []) {
      listener(event);
    }
  }
}

function makePromptEvent(
  outcome: 'accepted' | 'dismissed' = 'accepted',
  options: { reject?: boolean; choiceReject?: boolean } = {},
): BeforeInstallPromptEventLike & { preventDefault: Mock<() => void> } {
  const event = new Event('beforeinstallprompt', { cancelable: true }) as Event & {
    preventDefault: Mock<() => void>;
    prompt: Mock<() => Promise<void>>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
  };
  event.prompt = vi.fn<() => Promise<void>>(() =>
    options.reject ? Promise.reject(new Error('prompt failed')) : Promise.resolve(),
  );
  event.userChoice = options.choiceReject
    ? Promise.reject(new Error('choice failed'))
    : Promise.resolve({ outcome });
  const preventDefault = vi.spyOn(event, 'preventDefault');
  event.preventDefault = preventDefault;
  return event as unknown as BeforeInstallPromptEventLike & {
    preventDefault: Mock<() => void>;
  };
}

describe('install capability manager', () => {
  it('stays unavailable until a valid beforeinstallprompt event arrives', () => {
    const target = new FakeTarget();
    const manager = createInstallManager({ target });
    const seen: InstallManagerState[] = [];
    const unsubscribe = manager.subscribe((state) => seen.push(state));

    expect(manager.getState()).toEqual({ available: false, dismissed: false });
    expect(seen).toEqual([{ available: false, dismissed: false }]);

    const invalid = new Event('beforeinstallprompt', { cancelable: true });
    target.emit('beforeinstallprompt', invalid);
    expect(manager.getState().available).toBe(false);
    expect(invalid.defaultPrevented).toBe(false);

    const event = makePromptEvent();
    target.emit('beforeinstallprompt', event);
    expect(event.preventDefault).toHaveBeenCalledTimes(1);
    expect(manager.getState()).toEqual({ available: true, dismissed: false });
    expect(seen.at(-1)).toEqual({ available: true, dismissed: false });

    unsubscribe();
    manager.destroy();
  });

  it('prompts once, respects acceptance and hides after the prompt is consumed', async () => {
    const target = new FakeTarget();
    const manager = createInstallManager({ target });
    const event = makePromptEvent('accepted');
    target.emit('beforeinstallprompt', event);

    await expect(manager.promptInstall()).resolves.toBe('accepted');
    expect(event.prompt).toHaveBeenCalledTimes(1);
    expect(manager.getState()).toEqual({ available: false, dismissed: true });
    await expect(manager.promptInstall()).resolves.toBe('unavailable');
    expect(event.prompt).toHaveBeenCalledTimes(1);
    manager.destroy();
  });

  it('treats prompt dismissal, rejection and userChoice rejection as quiet session dismissal', async () => {
    for (const options of [
      { outcome: 'dismissed' as const },
      { outcome: 'accepted' as const, reject: true },
      { outcome: 'accepted' as const, choiceReject: true },
    ]) {
      const target = new FakeTarget();
      const manager = createInstallManager({ target });
      target.emit('beforeinstallprompt', makePromptEvent(options.outcome, options));

      await expect(manager.promptInstall()).resolves.toBe('dismissed');
      expect(manager.getState()).toEqual({ available: false, dismissed: true });

      target.emit('beforeinstallprompt', makePromptEvent('accepted'));
      expect(manager.getState().available).toBe(false);
      manager.destroy();
    }
  });

  it('ignores duplicate prompts while one is pending', async () => {
    const target = new FakeTarget();
    const manager = createInstallManager({ target });
    let resolvePrompt: (() => void) | undefined;
    const event = makePromptEvent('accepted');
    event.prompt = vi.fn<() => Promise<void>>(
      () =>
        new Promise<void>((resolve) => {
          resolvePrompt = resolve;
        }),
    );
    target.emit('beforeinstallprompt', event);

    const first = manager.promptInstall();
    await expect(manager.promptInstall()).resolves.toBe('unavailable');
    resolvePrompt?.();
    await expect(first).resolves.toBe('accepted');
    expect(event.prompt).toHaveBeenCalledTimes(1);
    manager.destroy();
  });

  it('hides on appinstalled and ignores later prompt events', async () => {
    const target = new FakeTarget();
    const manager = createInstallManager({ target });
    target.emit('beforeinstallprompt', makePromptEvent());
    expect(manager.getState().available).toBe(true);

    target.emit('appinstalled');
    expect(manager.getState()).toEqual({ available: false, dismissed: true });

    const later = makePromptEvent();
    target.emit('beforeinstallprompt', later);
    expect(later.preventDefault).not.toHaveBeenCalled();
    expect(manager.getState().available).toBe(false);
    manager.destroy();
  });

  it('skips standalone display mode and removes listeners on destroy', () => {
    const target = new FakeTarget();
    const manager = createInstallManager({ target, isStandalone: () => true });
    const event = makePromptEvent();
    target.emit('beforeinstallprompt', event);
    expect(event.preventDefault).not.toHaveBeenCalled();
    expect(manager.getState().available).toBe(false);
    manager.destroy();
    manager.destroy();
    expect(target.listeners.get('beforeinstallprompt')?.size ?? 0).toBe(0);
    expect(target.listeners.get('appinstalled')?.size ?? 0).toBe(0);
    expect(manager.getState().available).toBe(false);
    target.emit('beforeinstallprompt', makePromptEvent());
    expect(manager.getState().available).toBe(false);
  });

  it('detects standalone display mode from matchMedia and iOS navigator', () => {
    expect(isStandaloneDisplayMode(undefined)).toBe(false);
    expect(isStandaloneDisplayMode({ matchMedia: () => ({ matches: false }) })).toBe(false);
    expect(isStandaloneDisplayMode({ matchMedia: () => ({ matches: true }) })).toBe(true);
    expect(isStandaloneDisplayMode(undefined, { standalone: true })).toBe(true);
    expect(isStandaloneDisplayMode(undefined, { standalone: false })).toBe(false);
  });
});
