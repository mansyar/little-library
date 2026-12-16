import { describe, expect, it } from 'vitest';
import {
  SWIPE_HORIZONTAL_RATIO,
  SWIPE_THRESHOLD_PX,
  isInteractiveGestureTarget,
  isSwipeBlockedTarget,
  resolveKeyboardNavigation,
  resolveSwipeDirection,
} from '../../src/lib/reader/index.ts';
import type { ReaderKeyEvent } from '../../src/lib/reader/index.ts';

function elementMatching(selectorTest: (selector: string) => boolean): Element {
  return {
    closest(selector: string) {
      return selectorTest(selector) ? {} : null;
    },
  } as unknown as Element;
}

function keyEvent(overrides: Partial<ReaderKeyEvent>): ReaderKeyEvent {
  return { key: 'ArrowRight', ...overrides };
}

describe('resolveSwipeDirection', () => {
  it('resolves a clear horizontal drag beyond the threshold', () => {
    expect(SWIPE_THRESHOLD_PX).toBe(48);
    expect(SWIPE_HORIZONTAL_RATIO).toBe(1.5);
    expect(resolveSwipeDirection({ x: 200, y: 300 }, { x: 248, y: 300 })).toBe('back');
    expect(resolveSwipeDirection({ x: 200, y: 300 }, { x: 152, y: 300 })).toBe('next');
  });

  it('ignores drags that are too short or not clearly horizontal', () => {
    expect(resolveSwipeDirection({ x: 200, y: 300 }, { x: 247, y: 300 })).toBeNull();
    expect(resolveSwipeDirection({ x: 200, y: 300 }, { x: 247, y: 270 })).toBeNull();
    expect(resolveSwipeDirection({ x: 200, y: 300 }, { x: 248, y: 332 })).toBeNull();
    expect(resolveSwipeDirection({ x: 200, y: 300 }, { x: 300, y: 220 })).toBeNull();
    expect(resolveSwipeDirection({ x: 200, y: 300 }, { x: 200, y: 430 })).toBeNull();
    expect(resolveSwipeDirection({ x: 200, y: 300 }, { x: 260, y: 310 })).toBe('back');
    expect(resolveSwipeDirection({ x: 200, y: 300 }, { x: 140, y: 290 })).toBe('next');
  });
});

describe('resolveKeyboardNavigation', () => {
  it('maps left/right arrows and ignores unrelated keys', () => {
    expect(resolveKeyboardNavigation(keyEvent({ key: 'ArrowLeft' }))).toBe('back');
    expect(resolveKeyboardNavigation(keyEvent({ key: 'ArrowRight' }))).toBe('next');
    expect(resolveKeyboardNavigation(keyEvent({ key: 'Enter' }))).toBeNull();
    expect(resolveKeyboardNavigation(keyEvent({ key: 'a' }))).toBeNull();
  });

  it('ignores modified, prevented and editable-target events', () => {
    expect(resolveKeyboardNavigation(keyEvent({ ctrlKey: true }))).toBeNull();
    expect(resolveKeyboardNavigation(keyEvent({ metaKey: true }))).toBeNull();
    expect(resolveKeyboardNavigation(keyEvent({ altKey: true }))).toBeNull();
    expect(resolveKeyboardNavigation(keyEvent({ shiftKey: true }))).toBeNull();
    expect(resolveKeyboardNavigation(keyEvent({ defaultPrevented: true }))).toBeNull();
    expect(
      resolveKeyboardNavigation(
        keyEvent({ target: { tagName: 'INPUT' } as unknown as EventTarget }),
      ),
    ).toBeNull();
    expect(
      resolveKeyboardNavigation(
        keyEvent({ target: { tagName: 'textarea' } as unknown as EventTarget }),
      ),
    ).toBeNull();
    expect(
      resolveKeyboardNavigation(
        keyEvent({ target: { tagName: 'SELECT' } as unknown as EventTarget }),
      ),
    ).toBeNull();
    expect(
      resolveKeyboardNavigation(
        keyEvent({ target: { isContentEditable: true } as unknown as EventTarget }),
      ),
    ).toBeNull();
  });

  it('handles null, primitive and non-editable targets safely', () => {
    expect(resolveKeyboardNavigation(keyEvent({ target: null }))).toBe('next');
    expect(resolveKeyboardNavigation(keyEvent({ target: undefined }))).toBe('next');
    expect(resolveKeyboardNavigation(keyEvent({ target: 'body' as unknown as EventTarget }))).toBe(
      'next',
    );
    expect(resolveKeyboardNavigation(keyEvent({ target: {} as unknown as EventTarget }))).toBe(
      'next',
    );
    expect(
      resolveKeyboardNavigation(keyEvent({ target: { tagName: 'DIV' } as unknown as EventTarget })),
    ).toBe('next');
  });
});

describe('isInteractiveGestureTarget', () => {
  it('returns true when the target or an ancestor matches an interactive selector', () => {
    let capturedSelector = '';
    const interactive = {
      closest(selector: string) {
        capturedSelector = selector;
        return {};
      },
    } as unknown as Element;
    const stage = {
      closest() {
        return null;
      },
    } as unknown as Element;

    expect(isInteractiveGestureTarget(interactive)).toBe(true);
    expect(capturedSelector).toContain('a');
    expect(capturedSelector).toContain('button');
    expect(capturedSelector).toContain('[role="button"]');
    expect(capturedSelector).toContain('[contenteditable="true"]');
    expect(isInteractiveGestureTarget(stage)).toBe(false);
  });
});

describe('isSwipeBlockedTarget', () => {
  it('blocks interactive controls, the read-aloud paragraph and the controls panel', () => {
    const interactive = elementMatching((selector) => selector.includes('button'));
    const readAloud = elementMatching((selector) => selector.includes('.story-read-aloud'));
    const controls = elementMatching((selector) => selector.includes('.story-controls'));
    const panel = elementMatching((selector) => selector.includes('.reader-panel'));

    expect(isSwipeBlockedTarget(interactive)).toBe(true);
    expect(isSwipeBlockedTarget(readAloud)).toBe(true);
    expect(isSwipeBlockedTarget(controls)).toBe(true);
    expect(isSwipeBlockedTarget(panel)).toBe(true);
  });

  it('allows swipes that start on the stage background', () => {
    let capturedSurfaceSelector = '';
    const stage = elementMatching((selector) => {
      if (selector.includes('.reader-panel')) {
        capturedSurfaceSelector = selector;
      }
      return false;
    });

    expect(isSwipeBlockedTarget(stage)).toBe(false);
    expect(capturedSurfaceSelector).toContain('.reader-panel');
    expect(capturedSurfaceSelector).toContain('.story-panel');
    expect(capturedSurfaceSelector).toContain('.story-read-aloud');
    expect(capturedSurfaceSelector).toContain('.story-controls');
  });
});
