/**
 * In-memory capability manager for the browser's deferred install prompt.
 * Dismissal is intentionally session-only and never touches web storage.
 */
export interface BeforeInstallPromptChoice {
  readonly outcome: 'accepted' | 'dismissed';
  readonly platform?: string;
}

export interface BeforeInstallPromptEventLike extends Event {
  readonly userChoice?: Promise<BeforeInstallPromptChoice>;
  prompt(): Promise<void>;
}

export interface InstallManagerTarget {
  addEventListener(type: string, listener: (event: Event) => void): void;
  removeEventListener(type: string, listener: (event: Event) => void): void;
}

export interface InstallManagerState {
  readonly available: boolean;
  readonly dismissed: boolean;
}

export interface InstallManagerOptions {
  readonly target: InstallManagerTarget;
  readonly isStandalone?: () => boolean;
}

export interface InstallManager {
  getState(): InstallManagerState;
  subscribe(listener: (state: InstallManagerState) => void): () => void;
  promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'>;
  destroy(): void;
}

export function isStandaloneDisplayMode(
  view: { matchMedia?: (query: string) => { matches: boolean } } | undefined,
  navigatorLike?: { standalone?: boolean },
): boolean {
  if (navigatorLike?.standalone === true) {
    return true;
  }
  return view?.matchMedia?.('(display-mode: standalone)').matches === true;
}

export function createInstallManager(options: InstallManagerOptions): InstallManager {
  const { target, isStandalone = () => false } = options;
  const listeners = new Set<(state: InstallManagerState) => void>();
  let deferredPrompt: BeforeInstallPromptEventLike | null = null;
  let dismissed = false;
  let installed = false;
  let prompting = false;
  let destroyed = false;

  const getState = (): InstallManagerState => ({
    available: !dismissed && !installed && deferredPrompt !== null,
    dismissed: dismissed || installed,
  });

  function emit(): void {
    const snapshot = getState();
    for (const listener of listeners) {
      listener(snapshot);
    }
  }

  function handleBeforeInstallPrompt(event: Event): void {
    if (destroyed || dismissed || installed || isStandalone()) {
      return;
    }
    const promptEvent = event as BeforeInstallPromptEventLike;
    if (typeof promptEvent.prompt !== 'function') {
      return;
    }
    event.preventDefault();
    deferredPrompt = promptEvent;
    emit();
  }

  function handleAppInstalled(): void {
    if (destroyed) {
      return;
    }
    installed = true;
    dismissed = true;
    deferredPrompt = null;
    emit();
  }

  target.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  target.addEventListener('appinstalled', handleAppInstalled);

  return {
    getState,
    subscribe(listener) {
      listeners.add(listener);
      listener(getState());
      return () => {
        listeners.delete(listener);
      };
    },
    async promptInstall() {
      if (destroyed || prompting || dismissed || installed || deferredPrompt === null) {
        return 'unavailable';
      }
      prompting = true;
      const promptEvent = deferredPrompt;
      let outcome: 'accepted' | 'dismissed' = 'dismissed';
      try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        outcome = choice?.outcome === 'accepted' ? 'accepted' : 'dismissed';
      } catch {
        outcome = 'dismissed';
      }
      prompting = false;
      dismissed = true;
      deferredPrompt = null;
      emit();
      return outcome;
    },
    destroy() {
      if (destroyed) {
        return;
      }
      destroyed = true;
      target.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      target.removeEventListener('appinstalled', handleAppInstalled);
      deferredPrompt = null;
      listeners.clear();
    },
  };
}
