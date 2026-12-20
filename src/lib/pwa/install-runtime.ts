import {
  createInstallManager,
  isStandaloneDisplayMode,
  type InstallManager,
  type InstallManagerState,
} from './install-manager.ts';

const INITIAL_STATE: InstallManagerState = { available: false, dismissed: false };
let manager: InstallManager | null = null;
let snapshot: InstallManagerState = INITIAL_STATE;
const listeners = new Set<() => void>();

/**
 * Starts page-session install prompt tracking from module code so a deferred
 * beforeinstallprompt is captured before the Library mounts and survives SPA
 * navigation. Nothing is persisted to web storage.
 */
export function startPwaInstallRuntime(): void {
  if (manager !== null || typeof window === 'undefined' || typeof navigator === 'undefined') {
    return;
  }
  snapshot = INITIAL_STATE;
  manager = createInstallManager({
    target: window,
    isStandalone: () =>
      isStandaloneDisplayMode(window, navigator as Navigator & { standalone?: boolean }),
  });
  manager.subscribe((next) => {
    snapshot = next;
    for (const listener of listeners) {
      listener();
    }
  });
}

export function getPwaInstallState(): InstallManagerState {
  return snapshot;
}

export function subscribePwaInstall(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function promptPwaInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  return manager?.promptInstall() ?? Promise.resolve('unavailable');
}
