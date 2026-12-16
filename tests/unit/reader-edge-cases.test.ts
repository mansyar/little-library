import { describe, expect, it } from 'vitest';
import {
  clearReaderProgress,
  deriveEndClosingLine,
  deriveEndPageCopy,
  formatPageIndicator,
  getSavedProgressPage,
  normalizePathname,
  parseRoute,
  recordReaderProgress,
  resolveKeyboardNavigation,
  resolveSwipeDirection,
} from '../../src/lib/reader/index.ts';
import type { ProgressStorage, ReaderKeyEvent } from '../../src/lib/reader/index.ts';

function progressEvent(overrides: Partial<ReaderKeyEvent>): ReaderKeyEvent {
  return { key: 'ArrowRight', ...overrides };
}

describe('reader progress edge cases', () => {
  it('does not touch storage for rejected inputs', () => {
    let reads = 0;
    let writes = 0;
    const storage: ProgressStorage = {
      getItem() {
        reads += 1;
        return null;
      },
      setItem() {
        writes += 1;
      },
      removeItem() {},
    };

    expect(recordReaderProgress(storage, 'sunny-story', 'cover')).toBe(false);
    expect(recordReaderProgress(storage, 'sunny-story', 'page-9')).toBe(false);
    expect(recordReaderProgress(storage, 'Bad_Id', 'page-2')).toBe(false);
    expect(clearReaderProgress(storage, 'Bad_Id')).toBe(false);
    expect(getSavedProgressPage(storage, 'Bad_Id')).toBeNull();
    expect(reads).toBe(0);
    expect(writes).toBe(0);
  });

  it('keeps previously saved progress when a later write exceeds quota', () => {
    const values: Record<string, string> = {
      'little-library.reader.progress': JSON.stringify({
        version: 1,
        lastPageByStory: { 'sunny-story': 'page-2' },
      }),
    };
    const storage: ProgressStorage = {
      getItem(key) {
        return values[key] ?? null;
      },
      setItem() {
        const error = new Error('quota exceeded');
        error.name = 'QuotaExceededError';
        throw error;
      },
      removeItem() {},
    };

    expect(recordReaderProgress(storage, 'sunny-story', 'page-5')).toBe(false);
    expect(getSavedProgressPage(storage, 'sunny-story')).toBe('page-2');
    expect(clearReaderProgress(storage, 'sunny-story')).toBe(false);
    expect(getSavedProgressPage(storage, 'sunny-story')).toBe('page-2');
  });
});

describe('reader input and copy edge cases', () => {
  it('applies exact swipe threshold and horizontal ratio boundaries', () => {
    expect(resolveSwipeDirection({ x: 100, y: 100 }, { x: 148, y: 100 })).toBe('back');
    expect(resolveSwipeDirection({ x: 100, y: 100 }, { x: 52, y: 100 })).toBe('next');
    expect(resolveSwipeDirection({ x: 100, y: 100 }, { x: 172, y: 148 })).toBeNull();
    expect(resolveSwipeDirection({ x: 100, y: 100 }, { x: 172, y: 52 })).toBeNull();
    expect(resolveSwipeDirection({ x: 100, y: 100 }, { x: 100, y: 100 })).toBeNull();
  });

  it('ignores lowercase arrow keys, lowercase editables and combined modifiers', () => {
    expect(resolveKeyboardNavigation(progressEvent({ key: 'arrowright' }))).toBeNull();
    expect(resolveKeyboardNavigation(progressEvent({ key: 'ArrowLeft' }))).toBe('back');
    expect(
      resolveKeyboardNavigation(
        progressEvent({
          key: 'ArrowLeft',
          target: { tagName: 'input', isContentEditable: false } as unknown as EventTarget,
        }),
      ),
    ).toBeNull();
    expect(
      resolveKeyboardNavigation(
        progressEvent({
          key: 'ArrowRight',
          target: { tagName: 'DIV', isContentEditable: false } as unknown as EventTarget,
        }),
      ),
    ).toBe('next');
    expect(
      resolveKeyboardNavigation(progressEvent({ key: 'ArrowLeft', ctrlKey: true, shiftKey: true })),
    ).toBeNull();
    expect(
      resolveKeyboardNavigation(
        progressEvent({
          key: 'ArrowRight',
          target: { tagName: 42 } as unknown as EventTarget,
        }),
      ),
    ).toBe('next');
  });

  it('derives end copy with punctuation, Unicode tokens and trimmed text', () => {
    expect(
      deriveEndClosingLine(
        'The race is over. Slowly onward — with care!!',
        'Slowly onward, with care.',
      ),
    ).toBe('The race is over.');
    expect(deriveEndClosingLine('故事结束。结尾！', '结尾！')).toBe('故事结束。');
    expect(
      deriveEndPageCopy({
        readAloud: '  A quiet finish. Slowly onward.  ',
        moral: '  Slowly onward.  ',
      }),
    ).toEqual({ closingLine: 'A quiet finish.', moral: 'Slowly onward.' });
    expect(() => formatPageIndicator(Number.POSITIVE_INFINITY)).toThrow(RangeError);
  });
});

describe('reader route normalization edge cases', () => {
  it('strips query strings and hashes before resolving the cover alias', () => {
    expect(normalizePathname('/stories/sunny-meadow/cover/?ref=1#top')).toBe(
      '/stories/sunny-meadow',
    );
    expect(normalizePathname('/stories/sunny-meadow/page-3?ref=1#top')).toBe(
      '/stories/sunny-meadow/page-3',
    );
    expect(normalizePathname('/stories/sunny-meadow/page-3#top?not-query')).toBe(
      '/stories/sunny-meadow/page-3',
    );
    expect(normalizePathname('/stories/Bad_Id/cover')).toBe('/stories/Bad_Id/cover');
    expect(parseRoute('/stories/sunny-meadow/cover/?ref=1#top')).toEqual({
      kind: 'cover',
      storyId: 'sunny-meadow',
      path: '/stories/sunny-meadow',
    });
  });
});
