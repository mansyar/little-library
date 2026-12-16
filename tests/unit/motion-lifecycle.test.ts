import { describe, expect, it } from 'vitest';
import {
  createCleanupRegistry,
  createMotionLifecycle,
  isDocumentHidden,
  resolveVisibilityDocument,
  subscribeDocumentVisibility,
} from '../../src/lib/motion/index.ts';
import type { VisibilityDocument } from '../../src/lib/motion/index.ts';

interface FakeDocument {
  hidden: boolean;
  visibilityState: string;
  readonly addCalls: number;
  readonly removeCalls: number;
  addEventListener(type: 'visibilitychange', listener: () => void): void;
  removeEventListener(type: 'visibilitychange', listener: () => void): void;
  setHidden(hidden: boolean): void;
}

function createFakeDocument(initialHidden: boolean): FakeDocument {
  const listeners = new Set<() => void>();
  let addCalls = 0;
  let removeCalls = 0;
  const doc: FakeDocument = {
    hidden: initialHidden,
    visibilityState: initialHidden ? 'hidden' : 'visible',
    get addCalls() {
      return addCalls;
    },
    get removeCalls() {
      return removeCalls;
    },
    addEventListener(_type, listener) {
      addCalls += 1;
      listeners.add(listener);
    },
    removeEventListener(_type, listener) {
      removeCalls += 1;
      listeners.delete(listener);
    },
    setHidden(hidden: boolean) {
      doc.hidden = hidden;
      doc.visibilityState = hidden ? 'hidden' : 'visible';
      for (const listener of listeners) {
        listener();
      }
    },
  };
  return doc;
}

describe('cleanup registry', () => {
  it('runs registered cleanups once on dispose', () => {
    const registry = createCleanupRegistry();
    const calls: string[] = [];

    registry.add(() => calls.push('first'));
    registry.add(() => calls.push('second'));
    expect(registry.size).toBe(2);

    registry.dispose();
    expect(calls).toEqual(['first', 'second']);
    expect(registry.size).toBe(0);

    registry.dispose();
    expect(calls).toEqual(['first', 'second']);
  });

  it('allows individual removal and idempotent removers', () => {
    const registry = createCleanupRegistry();
    const calls: string[] = [];
    const keep = (): void => {
      calls.push('keep');
    };
    const remove = (): void => {
      calls.push('remove');
    };

    const unregisterKeep = registry.add(keep);
    const unregisterRemove = registry.add(remove);
    expect(registry.size).toBe(2);

    unregisterRemove();
    unregisterRemove();
    expect(registry.size).toBe(1);

    registry.dispose();
    expect(calls).toEqual(['keep']);
    unregisterKeep();
    expect(calls).toEqual(['keep']);
  });

  it('continues disposing other cleanups when one throws', () => {
    const registry = createCleanupRegistry();
    const calls: string[] = [];
    registry.add(() => calls.push('before'));
    registry.add(() => {
      throw new Error('cleanup failed');
    });
    registry.add(() => calls.push('after'));

    expect(() => registry.dispose()).not.toThrow();
    expect(calls).toEqual(['before', 'after']);
    expect(registry.size).toBe(0);
  });

  it('supports adding cleanups during disposal without running them twice', () => {
    const registry = createCleanupRegistry();
    const calls: string[] = [];
    registry.add(() => {
      calls.push('outer');
      registry.add(() => calls.push('nested'));
    });

    registry.dispose();
    expect(calls).toEqual(['outer']);
    expect(registry.size).toBe(1);
    registry.dispose();
    expect(calls).toEqual(['outer', 'nested']);
  });
});

describe('document visibility helpers', () => {
  it('detects hidden documents by hidden flag or visibilityState', () => {
    expect(isDocumentHidden(createFakeDocument(true))).toBe(true);
    expect(isDocumentHidden(createFakeDocument(false))).toBe(false);
    expect(
      isDocumentHidden({ hidden: false, visibilityState: 'hidden' } as VisibilityDocument),
    ).toBe(true);
    expect(
      isDocumentHidden({ hidden: true, visibilityState: 'visible' } as VisibilityDocument),
    ).toBe(true);
    expect(isDocumentHidden(null)).toBe(false);
    expect(isDocumentHidden(undefined)).toBe(false);
  });

  it('is SSR-safe without a global document', () => {
    expect(resolveVisibilityDocument(undefined)).toBeNull();
    expect(isDocumentHidden(resolveVisibilityDocument())).toBe(false);
    expect(() => subscribeDocumentVisibility(() => {})()).not.toThrow();
  });

  it('subscribes to visibilitychange and unsubscribes idempotently', () => {
    const doc = createFakeDocument(false);
    const seen: boolean[] = [];
    const unsubscribe = subscribeDocumentVisibility((hidden) => seen.push(hidden), doc);

    expect(doc.addCalls).toBe(1);
    doc.setHidden(true);
    doc.setHidden(false);
    expect(seen).toEqual([true, false]);

    unsubscribe();
    expect(doc.removeCalls).toBe(1);
    doc.setHidden(true);
    expect(seen).toEqual([true, false]);
    unsubscribe();
    expect(doc.removeCalls).toBe(1);
  });

  it('handles documents whose event methods throw', () => {
    const throwingAdd: VisibilityDocument = {
      addEventListener: () => {
        throw new Error('add failed');
      },
      removeEventListener: () => {},
    };
    expect(subscribeDocumentVisibility(() => {}, throwingAdd)).toBeTypeOf('function');

    const throwingRemove: VisibilityDocument = {
      addEventListener: () => {},
      removeEventListener: () => {
        throw new Error('remove failed');
      },
    };
    const cleanup = subscribeDocumentVisibility(() => {}, throwingRemove);
    expect(() => cleanup()).not.toThrow();
  });
});

describe('motion lifecycle', () => {
  it('suspends when the document hides and resumes when it becomes visible', () => {
    const doc = createFakeDocument(false);
    const events: string[] = [];
    const lifecycle = createMotionLifecycle(
      {
        onSuspend: () => events.push('suspend'),
        onResume: () => events.push('resume'),
      },
      doc,
    );

    expect(lifecycle.isSuspended()).toBe(false);
    doc.setHidden(true);
    expect(lifecycle.isSuspended()).toBe(true);
    expect(events).toEqual(['suspend']);

    doc.setHidden(false);
    expect(lifecycle.isSuspended()).toBe(false);
    expect(events).toEqual(['suspend', 'resume']);

    lifecycle.dispose();
    doc.setHidden(true);
    expect(lifecycle.isSuspended()).toBe(false);
    expect(events).toEqual(['suspend', 'resume']);
    expect(doc.removeCalls).toBe(1);
  });

  it('starts suspended when the document is already hidden and resumes once visible', () => {
    const doc = createFakeDocument(true);
    const events: string[] = [];
    const lifecycle = createMotionLifecycle(
      {
        onSuspend: () => events.push('suspend'),
        onResume: () => events.push('resume'),
      },
      doc,
    );

    expect(lifecycle.isSuspended()).toBe(true);
    expect(events).toEqual([]);

    doc.setHidden(false);
    expect(lifecycle.isSuspended()).toBe(false);
    expect(events).toEqual(['resume']);
    lifecycle.dispose();
  });

  it('ignores duplicate visibility events and tolerates missing handlers', () => {
    const doc = createFakeDocument(false);
    let notifies = 0;
    const docWithDuplicate = doc as VisibilityDocument & { setHidden(hidden: boolean): void };
    docWithDuplicate.addEventListener = (_type, listener) => {
      doc.setHidden = (hidden: boolean) => {
        doc.hidden = hidden;
        doc.visibilityState = hidden ? 'hidden' : 'visible';
        listener();
        listener();
      };
    };
    const lifecycle = createMotionLifecycle(
      {
        onSuspend: () => {
          notifies += 1;
        },
      },
      docWithDuplicate,
    );

    docWithDuplicate.setHidden(true);
    expect(notifies).toBe(1);
    lifecycle.dispose();

    const bare = createMotionLifecycle({}, createFakeDocument(false));
    expect(bare.isSuspended()).toBe(false);
    expect(() => bare.dispose()).not.toThrow();
  });

  it('is SSR-safe without a global document', () => {
    const lifecycle = createMotionLifecycle();
    expect(lifecycle.isSuspended()).toBe(false);
    expect(() => lifecycle.dispose()).not.toThrow();
  });
});
