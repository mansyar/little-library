/**
 * Lifecycle and SSR-safety helpers for motion work: hidden-document
 * suspension/resume and cleanup registries. No module-level browser global is
 * read, so importing this module is SSR-safe.
 */
export interface VisibilityDocument {
  readonly hidden?: boolean;
  readonly visibilityState?: string;
  addEventListener(type: 'visibilitychange', listener: () => void): void;
  removeEventListener(type: 'visibilitychange', listener: () => void): void;
}

export interface CleanupRegistry {
  readonly size: number;
  /** Registers a cleanup callback and returns a function that removes it. */
  add(cleanup: () => void): () => void;
  /** Runs every registered cleanup once, swallowing individual errors. */
  dispose(): void;
}

/** Creates a reusable disposer stack for listeners, timers, observers and rAFs. */
export function createCleanupRegistry(): CleanupRegistry {
  const cleanups = new Set<() => void>();

  return {
    get size() {
      return cleanups.size;
    },
    add(cleanup: () => void) {
      cleanups.add(cleanup);
      let removed = false;
      return () => {
        if (removed) {
          return;
        }
        removed = true;
        cleanups.delete(cleanup);
      };
    },
    dispose() {
      const pending = [...cleanups];
      cleanups.clear();
      for (const cleanup of pending) {
        try {
          cleanup();
        } catch {
          // Disposal continues even when one cleanup fails.
        }
      }
    },
  };
}

/** Resolves an explicit document double or the global document during SSR-safe use. */
export function resolveVisibilityDocument(
  doc?: VisibilityDocument | null,
): VisibilityDocument | null {
  if (doc !== undefined) {
    return doc;
  }
  if (typeof document === 'undefined') {
    return null;
  }
  return document;
}

/** Reports whether a document is hidden; missing documents (SSR) are never hidden. */
export function isDocumentHidden(doc?: VisibilityDocument | null): boolean {
  if (doc == null) {
    return false;
  }
  return doc.hidden === true || doc.visibilityState === 'hidden';
}

/**
 * Subscribes to `visibilitychange`; returns an idempotent cleanup function.
 * Safe no-op when no document is available.
 */
export function subscribeDocumentVisibility(
  listener: (hidden: boolean) => void,
  doc?: VisibilityDocument | null,
): () => void {
  const target = resolveVisibilityDocument(doc);
  if (target === null) {
    return () => {};
  }

  const handler = (): void => {
    listener(isDocumentHidden(target));
  };

  try {
    target.addEventListener('visibilitychange', handler);
  } catch {
    return () => {};
  }

  let active = true;
  return () => {
    if (!active) {
      return;
    }
    active = false;
    try {
      target.removeEventListener('visibilitychange', handler);
    } catch {
      // Cleanup must never throw.
    }
  };
}

export interface MotionLifecycleHandlers {
  readonly onSuspend?: () => void;
  readonly onResume?: () => void;
}

export interface MotionLifecycle {
  /** Whether motion should currently be suspended (document hidden). */
  isSuspended(): boolean;
  dispose(): void;
}

/**
 * Suspends motion handlers while the document is hidden and resumes when it
 * becomes visible again. Call `isSuspended()` to avoid starting loops while
 * hidden; handlers only fire on genuine visibility transitions.
 */
export function createMotionLifecycle(
  handlers: MotionLifecycleHandlers = {},
  doc?: VisibilityDocument | null,
): MotionLifecycle {
  const target = resolveVisibilityDocument(doc);
  let suspended = isDocumentHidden(target);
  let disposed = false;

  const unsubscribe = subscribeDocumentVisibility((hidden) => {
    if (disposed || hidden === suspended) {
      return;
    }
    suspended = hidden;
    if (hidden) {
      handlers.onSuspend?.();
    } else {
      handlers.onResume?.();
    }
  }, target);

  return {
    isSuspended() {
      return suspended;
    },
    dispose() {
      if (disposed) {
        return;
      }
      disposed = true;
      unsubscribe();
    },
  };
}
