import { describe, expect, it, vi } from 'vitest';
import {
  createPwaUpdateManager,
  type ServiceWorkerContainerLike,
  type ServiceWorkerLike,
  type ServiceWorkerRegistrationLike,
  type UpdateNoticeState,
} from '../../src/lib/pwa/index.ts';

class FakeWorker implements ServiceWorkerLike {
  state = 'installing';
  readonly posted: unknown[] = [];
  readonly listeners = new Map<string, Set<() => void>>();
  postError: Error | null = null;

  postMessage(message: unknown): void {
    if (this.postError !== null) {
      throw this.postError;
    }
    this.posted.push(message);
  }

  addEventListener(type: string, listener: () => void): void {
    const listeners = this.listeners.get(type) ?? new Set();
    listeners.add(listener);
    this.listeners.set(type, listeners);
  }

  removeEventListener(type: string, listener: () => void): void {
    this.listeners.get(type)?.delete(listener);
  }

  setState(state: string): void {
    this.state = state;
    for (const listener of this.listeners.get('statechange') ?? []) {
      listener();
    }
  }
}

class FakeRegistration implements ServiceWorkerRegistrationLike {
  waiting: ServiceWorkerLike | null = null;
  installing: ServiceWorkerLike | null = null;
  controller: unknown = {};
  readonly listeners = new Map<string, Set<() => void>>();

  addEventListener(type: string, listener: () => void): void {
    const listeners = this.listeners.get(type) ?? new Set();
    listeners.add(listener);
    this.listeners.set(type, listeners);
  }

  removeEventListener(type: string, listener: () => void): void {
    this.listeners.get(type)?.delete(listener);
  }

  emit(type: string): void {
    for (const listener of this.listeners.get(type) ?? []) {
      listener();
    }
  }
}

class FakeContainer implements ServiceWorkerContainerLike {
  controller: unknown = {};
  registration = new FakeRegistration();
  registerError: Error | null = null;
  registerCalls: Array<{ scriptUrl: string; scope?: string }> = [];
  readonly listeners = new Map<string, Set<() => void>>();
  private resolveRegister: ((registration: FakeRegistration) => void) | null = null;

  addEventListener(type: string, listener: () => void): void {
    const listeners = this.listeners.get(type) ?? new Set();
    listeners.add(listener);
    this.listeners.set(type, listeners);
  }

  removeEventListener(type: string, listener: () => void): void {
    this.listeners.get(type)?.delete(listener);
  }

  register(
    scriptUrl: string,
    options?: { scope?: string },
  ): Promise<ServiceWorkerRegistrationLike> {
    this.registerCalls.push({ scriptUrl, scope: options?.scope });
    if (this.registerError !== null) {
      return Promise.reject(this.registerError);
    }
    if (this.resolveRegister !== null) {
      const resolve = this.resolveRegister;
      this.resolveRegister = null;
      return new Promise((done) => {
        resolve(this.registration);
        queueMicrotask(() => done(this.registration));
      });
    }
    return Promise.resolve(this.registration);
  }

  holdRegistration(): void {
    this.resolveRegister = () => {};
  }

  emit(type: string): void {
    for (const listener of this.listeners.get(type) ?? []) {
      listener();
    }
  }
}

async function flush(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
}

describe('waiting-service-worker update manager', () => {
  it('detects an already-waiting worker on initial registration', async () => {
    const container = new FakeContainer();
    const waiting = new FakeWorker();
    container.registration.waiting = waiting;
    const reload = vi.fn<() => void>();
    const manager = createPwaUpdateManager({ container, reload });
    const seen: UpdateNoticeState[] = [];
    manager.subscribe((state) => seen.push(state));

    expect(container.registerCalls).toEqual([{ scriptUrl: '/sw.js', scope: '/' }]);
    await flush();
    expect(manager.getState()).toBe('ready');
    expect(seen).toEqual(['idle', 'ready']);
    expect(reload).not.toHaveBeenCalled();

    manager.destroy();
  });

  it('ignores first-install workers when no controller exists yet', async () => {
    const container = new FakeContainer();
    container.controller = null;
    container.registration.controller = null;
    const manager = createPwaUpdateManager({ container });
    await flush();

    const installing = new FakeWorker();
    container.registration.installing = installing;
    container.registration.emit('updatefound');
    installing.setState('installed');
    expect(manager.getState()).toBe('idle');
    manager.destroy();
  });

  it('shows one notice for updatefound + installed when a controller exists', async () => {
    const container = new FakeContainer();
    const manager = createPwaUpdateManager({ container });
    const states: UpdateNoticeState[] = [];
    manager.subscribe((state) => states.push(state));
    await flush();

    const installing = new FakeWorker();
    container.registration.installing = installing;
    container.registration.emit('updatefound');
    expect(manager.getState()).toBe('idle');

    container.registration.waiting = installing;
    installing.setState('installed');
    expect(manager.getState()).toBe('ready');
    expect(states).toEqual(['idle', 'ready']);

    container.registration.emit('updatefound');
    installing.setState('installed');
    expect(manager.getState()).toBe('ready');
    expect(states.filter((state) => state === 'ready')).toHaveLength(1);
    manager.destroy();
  });

  it('handles an installing worker that is already installed when updatefound fires', async () => {
    const container = new FakeContainer();
    const manager = createPwaUpdateManager({ container });
    await flush();
    const installing = new FakeWorker();
    installing.state = 'installed';
    container.registration.installing = installing;
    container.registration.waiting = installing;
    container.registration.emit('updatefound');
    expect(manager.getState()).toBe('ready');
    manager.destroy();
  });

  it('tracks an installing worker that is already present when register resolves', async () => {
    const container = new FakeContainer();
    const installing = new FakeWorker();
    container.registration.installing = installing;
    const manager = createPwaUpdateManager({ container });
    await flush();
    expect(manager.getState()).toBe('idle');

    container.registration.waiting = installing;
    installing.setState('installed');
    expect(manager.getState()).toBe('ready');

    installing.setState('installed');
    expect(manager.getState()).toBe('ready');
    manager.destroy();
  });

  it('reloads once directly when Refresh finds an already-activated waiting worker', async () => {
    const container = new FakeContainer();
    const waiting = new FakeWorker();
    waiting.state = 'installed';
    container.registration.waiting = waiting;
    const reload = vi.fn<() => void>();
    const manager = createPwaUpdateManager({ container, reload });
    await flush();
    expect(manager.getState()).toBe('ready');

    container.registration.waiting = null;
    waiting.state = 'activated';
    await manager.refresh();
    expect(waiting.posted).toEqual([]);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(manager.getState()).toBe('reloading');

    await manager.refresh();
    container.emit('controllerchange');
    expect(reload).toHaveBeenCalledTimes(1);
    manager.destroy();
  });

  it('returns to idle when Refresh finds a redundant waiting worker', async () => {
    const container = new FakeContainer();
    const waiting = new FakeWorker();
    waiting.state = 'installed';
    container.registration.waiting = waiting;
    const reload = vi.fn<() => void>();
    const manager = createPwaUpdateManager({ container, reload });
    await flush();
    expect(manager.getState()).toBe('ready');

    container.registration.waiting = null;
    waiting.state = 'redundant';
    await manager.refresh();
    expect(manager.getState()).toBe('idle');
    expect(reload).not.toHaveBeenCalled();
    expect(waiting.posted).toEqual([]);

    const next = new FakeWorker();
    container.registration.waiting = next;
    container.registration.installing = next;
    container.registration.emit('updatefound');
    next.setState('installed');
    expect(manager.getState()).toBe('ready');
    manager.destroy();
  });

  it('dismisses the same waiting worker for the session without storage', async () => {
    const container = new FakeContainer();
    const manager = createPwaUpdateManager({ container });
    await flush();

    manager.dismiss();
    expect(manager.getState()).toBe('idle');

    const first = new FakeWorker();
    container.registration.waiting = first;
    container.registration.installing = first;
    container.registration.emit('updatefound');
    first.setState('installed');
    expect(manager.getState()).toBe('ready');

    manager.dismiss();
    expect(manager.getState()).toBe('dismissed');

    container.registration.emit('updatefound');
    first.setState('installed');
    expect(manager.getState()).toBe('dismissed');

    const second = new FakeWorker();
    container.registration.waiting = second;
    container.registration.installing = second;
    container.registration.emit('updatefound');
    second.setState('installed');
    expect(manager.getState()).toBe('ready');
    manager.destroy();
  });

  it('Refresh posts SKIP_WAITING and reloads once only when the new worker takes control', async () => {
    const container = new FakeContainer();
    const waiting = new FakeWorker();
    container.registration.waiting = waiting;
    const reload = vi.fn<() => void>();
    const manager = createPwaUpdateManager({ container, reload });
    await flush();

    expect(manager.getState()).toBe('ready');
    expect(reload).not.toHaveBeenCalled();

    await manager.refresh();
    expect(waiting.posted).toEqual([{ type: 'SKIP_WAITING' }]);
    expect(manager.getState()).toBe('reloading');
    expect(reload).not.toHaveBeenCalled();

    await manager.refresh();
    expect(waiting.posted).toHaveLength(1);

    container.emit('controllerchange');
    expect(reload).toHaveBeenCalledTimes(1);
    container.emit('controllerchange');
    expect(reload).toHaveBeenCalledTimes(1);
    expect(container.listeners.get('controllerchange')?.size).toBe(1);
    manager.destroy();
    expect(container.listeners.get('controllerchange')?.size).toBe(0);
  });

  it('keeps the notice and session usable if Refresh cannot post or has no waiting worker', async () => {
    const container = new FakeContainer();
    const manager = createPwaUpdateManager({ container });
    await flush();
    await manager.refresh();
    expect(manager.getState()).toBe('idle');

    const waiting = new FakeWorker();
    container.registration.waiting = waiting;
    container.registration.installing = waiting;
    container.registration.emit('updatefound');
    waiting.setState('installed');
    waiting.postError = new Error('worker gone');
    await manager.refresh();
    expect(manager.getState()).toBe('ready');
    container.emit('controllerchange');
    manager.destroy();
  });

  it('stays quiet when registration fails and after destroy', async () => {
    const container = new FakeContainer();
    container.registerError = new Error('unsupported');
    const manager = createPwaUpdateManager({ container });
    await flush();
    expect(manager.getState()).toBe('idle');

    container.registerError = null;
    const second = new FakeContainer();
    const waiting = new FakeWorker();
    second.registration.waiting = waiting;
    const manager2 = createPwaUpdateManager({ container: second });
    manager2.subscribe(() => {});
    await flush();
    expect(second.registration.listeners.get('updatefound')?.size).toBe(1);
    manager2.destroy();
    manager2.destroy();
    expect(manager2.getState()).toBe('ready');
    expect(second.listeners.get('controllerchange')?.size).toBe(0);
    expect(second.registration.listeners.get('updatefound')?.size).toBe(0);
    manager2.dismiss();
    await manager2.refresh();
    expect(manager2.getState()).toBe('ready');
  });

  it('supports a null container without side effects', async () => {
    const manager = createPwaUpdateManager({ container: null });
    expect(manager.getState()).toBe('idle');
    const seen: UpdateNoticeState[] = [];
    const unsubscribe = manager.subscribe((state) => seen.push(state));
    unsubscribe();
    manager.dismiss();
    await manager.refresh();
    expect(seen).toEqual(['idle']);
    manager.destroy();
  });
});
