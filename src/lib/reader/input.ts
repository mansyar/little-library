/** Pure gesture and keyboard intent resolution for the reader shell. */

export type ReaderDirection = 'back' | 'next';

export const SWIPE_THRESHOLD_PX = 48;
export const SWIPE_HORIZONTAL_RATIO = 1.5;

export interface SwipePoint {
  readonly x: number;
  readonly y: number;
}

/**
 * Resolves a completed pointer gesture into a page direction. Requires a
 * horizontal travel of at least 48 px and a clearly horizontal gesture
 * (horizontal distance greater than 1.5x vertical distance).
 */
export function resolveSwipeDirection(start: SwipePoint, end: SwipePoint): ReaderDirection | null {
  const deltaX = end.x - start.x;
  const deltaY = end.y - start.y;
  const horizontal = Math.abs(deltaX);
  const vertical = Math.abs(deltaY);

  if (horizontal < SWIPE_THRESHOLD_PX || horizontal <= vertical * SWIPE_HORIZONTAL_RATIO) {
    return null;
  }

  return deltaX > 0 ? 'back' : 'next';
}

export interface ReaderKeyEvent {
  readonly key: string;
  readonly defaultPrevented?: boolean;
  readonly ctrlKey?: boolean;
  readonly metaKey?: boolean;
  readonly altKey?: boolean;
  readonly shiftKey?: boolean;
  readonly target?: EventTarget | null;
}

function isEditableTarget(target: EventTarget | null | undefined): boolean {
  if (target === null || target === undefined || typeof target !== 'object') {
    return false;
  }

  const candidate = target as { isContentEditable?: unknown; tagName?: unknown };
  if (candidate.isContentEditable === true) {
    return true;
  }

  if (typeof candidate.tagName !== 'string') {
    return false;
  }

  const tagName = candidate.tagName.toUpperCase();
  return tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT';
}

/**
 * Resolves ArrowLeft/ArrowRight into Back/Next while ignoring modifier
 * combinations, editable targets and events already handled elsewhere.
 */
export function resolveKeyboardNavigation(event: ReaderKeyEvent): ReaderDirection | null {
  if (
    event.defaultPrevented === true ||
    event.ctrlKey === true ||
    event.metaKey === true ||
    event.altKey === true ||
    event.shiftKey === true ||
    isEditableTarget(event.target)
  ) {
    return null;
  }

  if (event.key === 'ArrowLeft') {
    return 'back';
  }
  if (event.key === 'ArrowRight') {
    return 'next';
  }
  return null;
}

const INTERACTIVE_GESTURE_SELECTOR =
  'a, button, input, textarea, select, [role="button"], [contenteditable=""], [contenteditable="true"]';
const SWIPE_BLOCKED_SURFACE_SELECTOR =
  '.reader-panel, .story-panel, .story-read-aloud, .story-controls';

/** True when a pointer gesture starts on an interactive control or editable field. */
export function isInteractiveGestureTarget(target: Element): boolean {
  return target.closest(INTERACTIVE_GESTURE_SELECTOR) !== null;
}

/** True when a pointer gesture starts on a control or inside the read-aloud/controls panel. */
export function isSwipeBlockedTarget(target: Element): boolean {
  return (
    isInteractiveGestureTarget(target) || target.closest(SWIPE_BLOCKED_SURFACE_SELECTOR) !== null
  );
}
