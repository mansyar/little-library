import { describe, expect, it } from 'vitest';
import {
  READER_PROGRESS_STORAGE_KEY,
  READER_PROGRESS_VERSION,
  clearReaderProgress,
  getSavedProgressPage,
  isProgressPageId,
  parseReaderProgress,
  readReaderProgress,
  recordReaderProgress,
  writeReaderProgress,
} from '../../src/lib/reader/index.ts';
import type { ProgressStorage, ReaderProgress } from '../../src/lib/reader/index.ts';

interface MemoryStorage extends ProgressStorage {
  readonly values: Map<string, string>;
}

function createMemoryStorage(initial?: Record<string, string>): MemoryStorage {
  const values = new Map<string, string>(Object.entries(initial ?? {}));
  return {
    values,
    getItem(key) {
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      values.set(key, value);
    },
    removeItem(key) {
      values.delete(key);
    },
  };
}

function createUnavailableStorage(): ProgressStorage {
  return {
    getItem() {
      throw new Error('storage unavailable');
    },
    setItem() {
      throw new Error('storage unavailable');
    },
    removeItem() {
      throw new Error('storage unavailable');
    },
  };
}

function savedJson(value: unknown): string {
  return JSON.stringify(value);
}

describe('progress schema and parsing', () => {
  it('accepts story page ids and end but rejects cover and malformed ids', () => {
    for (let pageNumber = 1; pageNumber <= 8; pageNumber += 1) {
      expect(isProgressPageId(`page-${pageNumber}`)).toBe(true);
    }
    expect(isProgressPageId('end')).toBe(true);
    expect(isProgressPageId('cover')).toBe(false);
    expect(isProgressPageId('page-9')).toBe(false);
    expect(isProgressPageId('page-0')).toBe(false);
    expect(isProgressPageId(3)).toBe(false);
    expect(isProgressPageId(null)).toBe(false);
  });

  it('falls back to empty progress for missing, corrupt or outdated data', () => {
    const empty = { version: READER_PROGRESS_VERSION, lastPageByStory: {} };
    expect(parseReaderProgress(null)).toEqual(empty);
    expect(parseReaderProgress('{not json')).toEqual(empty);
    expect(parseReaderProgress(savedJson([]))).toEqual(empty);
    expect(parseReaderProgress(savedJson(null))).toEqual(empty);
    expect(parseReaderProgress(savedJson({ version: 2, lastPageByStory: {} }))).toEqual(empty);
    expect(parseReaderProgress(savedJson({ version: 1, lastPageByStory: [] }))).toEqual(empty);
    expect(parseReaderProgress(savedJson({ version: 1 }))).toEqual(empty);
  });

  it('filters invalid story ids, page ids, unknown stories and prototype keys', () => {
    const raw = savedJson({
      version: 1,
      lastPageByStory: {
        'sunny-story': 'page-3',
        'second-story': 'end',
        'cover-story': 'cover',
        'bad-page-story': 'page-9',
        'numeric-page-story': 4,
        Bad_Id: 'page-2',
        '': 'page-1',
        'unrelated-story': 'page-5',
      },
    });

    const parsed = parseReaderProgress(raw, ['sunny-story', 'second-story', 'cover-story']);
    expect(parsed).toEqual({
      version: 1,
      lastPageByStory: {
        'sunny-story': 'page-3',
        'second-story': 'end',
      },
    });
    expect(Object.hasOwn(parsed.lastPageByStory, '__proto__')).toBe(false);

    const polluted = parseReaderProgress(
      '{"version":1,"lastPageByStory":{"__proto__":"page-1","sunny-story":"page-1"}}',
    );
    expect(polluted.lastPageByStory).toEqual({ 'sunny-story': 'page-1' });
  });
});

describe('progress storage reads, writes and clears', () => {
  it('round-trips progress per story under the versioned storage key', () => {
    const storage = createMemoryStorage();

    expect(recordReaderProgress(storage, 'sunny-story', 'page-3')).toBe(true);
    expect(recordReaderProgress(storage, 'second-story', 'end')).toBe(true);

    const raw = storage.values.get(READER_PROGRESS_STORAGE_KEY);
    expect(raw).toBeDefined();
    expect(JSON.parse(raw ?? '')).toEqual({
      version: READER_PROGRESS_VERSION,
      lastPageByStory: {
        'sunny-story': 'page-3',
        'second-story': 'end',
      },
    });

    expect(readReaderProgress(storage)).toEqual({
      version: 1,
      lastPageByStory: {
        'sunny-story': 'page-3',
        'second-story': 'end',
      },
    });
    expect(getSavedProgressPage(storage, 'sunny-story')).toBe('page-3');
    expect(getSavedProgressPage(storage, 'second-story')).toBe('end');
    expect(getSavedProgressPage(storage, 'missing-story')).toBeNull();
  });

  it('rejects cover, invalid pages and invalid story ids without changing progress', () => {
    const storage = createMemoryStorage();
    expect(recordReaderProgress(storage, 'sunny-story', 'page-4')).toBe(true);
    const before = storage.values.get(READER_PROGRESS_STORAGE_KEY);

    expect(recordReaderProgress(storage, 'sunny-story', 'cover')).toBe(false);
    expect(recordReaderProgress(storage, 'sunny-story', 'page-9')).toBe(false);
    expect(recordReaderProgress(storage, 'Bad_Id', 'page-2')).toBe(false);
    expect(storage.values.get(READER_PROGRESS_STORAGE_KEY)).toBe(before);
  });

  it('clears progress for one story while preserving other stories', () => {
    const storage = createMemoryStorage();
    recordReaderProgress(storage, 'sunny-story', 'page-3');
    recordReaderProgress(storage, 'second-story', 'end');

    expect(clearReaderProgress(storage, 'sunny-story')).toBe(true);
    expect(readReaderProgress(storage).lastPageByStory).toEqual({
      'second-story': 'end',
    });
    expect(clearReaderProgress(storage, 'Bad_Id')).toBe(false);
  });

  it('overwrites corrupt storage with valid progress and clears it safely', () => {
    const storage = createMemoryStorage({
      [READER_PROGRESS_STORAGE_KEY]: '{broken-json',
    });
    expect(readReaderProgress(storage)).toEqual({ version: 1, lastPageByStory: {} });

    expect(recordReaderProgress(storage, 'sunny-story', 'page-2')).toBe(true);
    expect(getSavedProgressPage(storage, 'sunny-story')).toBe('page-2');

    storage.setItem(READER_PROGRESS_STORAGE_KEY, '{broken-again');
    expect(clearReaderProgress(storage, 'sunny-story')).toBe(true);
    expect(readReaderProgress(storage)).toEqual({ version: 1, lastPageByStory: {} });
  });

  it('validates saved pages against known story ids when requested', () => {
    const storage = createMemoryStorage();
    recordReaderProgress(storage, 'sunny-story', 'page-3');

    expect(getSavedProgressPage(storage, 'sunny-story', ['sunny-story'])).toBe('page-3');
    expect(getSavedProgressPage(storage, 'sunny-story', ['other-story'])).toBeNull();
    expect(readReaderProgress(storage, new Set(['other-story'])).lastPageByStory).toEqual({});
    expect(getSavedProgressPage(storage, 'Bad_Id')).toBeNull();
  });

  it('returns false when a storage write fails without throwing', () => {
    const storage: ProgressStorage = {
      getItem() {
        return null;
      },
      setItem() {
        throw new Error('quota exceeded');
      },
      removeItem() {},
    };
    const progress: ReaderProgress = {
      version: READER_PROGRESS_VERSION,
      lastPageByStory: { 'sunny-story': 'page-1' },
    };

    expect(writeReaderProgress(storage, progress)).toBe(false);
    expect(recordReaderProgress(storage, 'sunny-story', 'page-1')).toBe(false);
    expect(clearReaderProgress(storage, 'sunny-story')).toBe(false);
  });

  it('handles throwing reads and unavailable storage without throwing', () => {
    const throwingRead: ProgressStorage = {
      getItem() {
        throw new Error('denied');
      },
      setItem() {},
      removeItem() {},
    };
    expect(readReaderProgress(throwingRead)).toEqual({ version: 1, lastPageByStory: {} });

    const writeStorage = createMemoryStorage();
    expect(writeReaderProgress(writeStorage, { version: 1, lastPageByStory: {} })).toBe(true);

    const unavailable = createUnavailableStorage();
    expect(readReaderProgress(unavailable)).toEqual({ version: 1, lastPageByStory: {} });
    expect(writeReaderProgress(unavailable, { version: 1, lastPageByStory: {} })).toBe(false);
    expect(recordReaderProgress(unavailable, 'sunny-story', 'page-1')).toBe(false);
    expect(clearReaderProgress(unavailable, 'sunny-story')).toBe(false);

    expect(readReaderProgress(null)).toEqual({ version: 1, lastPageByStory: {} });
    expect(readReaderProgress(undefined)).toEqual({ version: 1, lastPageByStory: {} });
    expect(writeReaderProgress(null, { version: 1, lastPageByStory: {} })).toBe(false);
    expect(recordReaderProgress(null, 'sunny-story', 'page-1')).toBe(false);
    expect(clearReaderProgress(undefined, 'sunny-story')).toBe(false);
    expect(getSavedProgressPage(null, 'sunny-story')).toBeNull();
  });
});
