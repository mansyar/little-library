/**
 * Quiet waiting-service-worker update manager. It never reloads on its own,
 * shows one notice per waiting update, and only reloads once after the user
 * chooses Refresh and the new worker takes control.
 */
export type UpdateNoticeState = 'idle' | 'ready' | 'dismissed' | 'reloading';

export interface ServiceWorkerLike {
  readonly state: string;
  postMessage(message: unknown): void;
  addEventListener(type: string, listener: () => void): void;
  removeEventListener?(type: string, listener: () => void): void;
}

export interface ServiceWorkerRegistrationLike {
  readonly waiting: ServiceWorkerLike | null;
  readonly installing: ServiceWorkerLike | null;
  readonly controller?: unknown;
  addEventListener(type: string, listener: () => void): void;
  removeEventListener?(type: string, listener: () => void): void;
}

export interface ServiceWorkerContainerLike {
  readonly controller?: unknown;
  register(scriptUrl: string, options?: { scope?: string }): Promise<ServiceWorkerRegistrationLike>;
  addEventListener(type: string, listener: () => void): void;
  removeEventListener?(type: string, listener: () => void): void;
}

export interface PwaUpdateManagerOptions {
  readonly container: ServiceWorkerContainerLike | null;
  readonly reload?: () => void;
  readonly scriptUrl?: string;
  readonly scope?: string;
}

export interface PwaUpdateManager {
  getState(): UpdateNoticeState;
  subscribe(listener: (state: UpdateNoticeState) => void): () => void;
  dismiss(): void;
  refresh(): Promise<void>;
  destroy(): void;
}

export function createPwaUpdateManager(options: PwaUpdateManagerOptions): PwaUpdateManager {
  const { container, reload = () => {}, scriptUrl = '/sw.js', scope = '/' } = options;
  const listeners = new Set<(state: UpdateNoticeState) => void>();
  let state: UpdateNoticeState = 'idle';
  let registration: ServiceWorkerRegistrationLike | null = null;
  let waitingWorker: ServiceWorkerLike | null = null;
  let dismissedWorker: ServiceWorkerLike | null = null;
  let pendingReload = false;
  let reloaded = false;
  let refreshing = false;
  let destroyed = false;

  function setState(next: UpdateNoticeState): void {
    if (state === next) {
      return;
    }
    state = next;
    for (const listener of listeners) {
      listener(next);
    }
  }

  function hasController(): boolean {
    return Boolean(registration?.controller ?? container?.controller);
  }

  function considerWaiting(worker: ServiceWorkerLike | null): void {
    if (
      destroyed ||
      worker === null ||
      worker === dismissedWorker ||
      state === 'ready' ||
      state === 'reloading'
    ) {
      return;
    }
    waitingWorker = worker;
    setState('ready');
  }

  function handleStateChange(worker: ServiceWorkerLike): void {
    if (worker.state !== 'installed' || !hasController()) {
      return;
    }
    considerWaiting(registration?.waiting ?? worker);
  }

  function handleUpdateFound(): void {
    if (destroyed || registration === null) {
      return;
    }
    const installing = registration.installing;
    if (installing === null) {
      return;
    }
    installing.addEventListener('statechange', () => handleStateChange(installing));
    if (installing.state === 'installed') {
      handleStateChange(installing);
    }
  }

  function handleControllerChange(): void {
    if (destroyed || !pendingReload || reloaded) {
      return;
    }
    reloaded = true;
    pendingReload = false;
    reload();
  }

  if (container !== null) {
    container.addEventListener?.('controllerchange', handleControllerChange);
    void container
      .register(scriptUrl, { scope })
      .then((registered) => {
        if (destroyed) {
          return;
        }
        registration = registered;
        registered.addEventListener('updatefound', handleUpdateFound);
        considerWaiting(registered.waiting ?? null);
      })
      .catch(() => {
        // Registration failures leave the current session working online.
      });
  }

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      listener(state);
      return () => {
        listeners.delete(listener);
      };
    },
    dismiss() {
      if (destroyed || state !== 'ready') {
        return;
      }
      dismissedWorker = waitingWorker;
      setState('dismissed');
    },
    async refresh() {
      if (destroyed || refreshing || state !== 'ready') {
        return;
      }
      const worker = registration?.waiting ?? waitingWorker;
      if (worker === null) {
        return;
      }
      refreshing = true;
      pendingReload = true;
      waitingWorker = worker;
      setState('reloading');
      try {
        worker.postMessage({ type: 'SKIP_WAITING' });
      } catch {
        pendingReload = false;
        refreshing = false;
        setState('ready');
      }
    },
    destroy() {
      if (destroyed) {
        return;
      }
      destroyed = true;
      container?.removeEventListener?.('controllerchange', handleControllerChange);
      registration?.removeEventListener?.('updatefound', handleUpdateFound);
      listeners.clear();
    },
  };
}
