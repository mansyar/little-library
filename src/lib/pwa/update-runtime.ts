import {
  createPwaUpdateManager,
  type PwaUpdateManager,
  type ServiceWorkerContainerLike,
  type UpdateNoticeState,
} from './update-manager.ts';

let manager: PwaUpdateManager | null = null;
let snapshot: UpdateNoticeState = 'idle';
const listeners = new Set<() => void>();

/** Starts production SW registration and waiting-update tracking from module code. */
export function startPwaUpdateRuntime(): void {
  if (
    manager !== null ||
    typeof navigator === 'undefined' ||
    !('serviceWorker' in navigator) ||
    typeof window === 'undefined'
  ) {
    return;
  }
  snapshot = 'idle';
  manager = createPwaUpdateManager({
    container: navigator.serviceWorker as unknown as ServiceWorkerContainerLike,
    reload: () => window.location.reload(),
  });
  manager.subscribe((next) => {
    snapshot = next;
    for (const listener of listeners) {
      listener();
    }
  });
}

export function getPwaUpdateState(): UpdateNoticeState {
  return snapshot;
}

export function subscribePwaUpdate(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function dismissPwaUpdate(): void {
  manager?.dismiss();
}

export function refreshPwaUpdate(): Promise<void> {
  return manager?.refresh() ?? Promise.resolve();
}
