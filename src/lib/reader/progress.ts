import { END_PAGE_ID, STORY_PAGE_IDS } from '../book/index.ts';
import { isValidStoryId } from './routes.ts';

export const READER_PROGRESS_VERSION = 1 as const;
export const READER_PROGRESS_STORAGE_KEY = 'little-library.reader.progress';

export interface ReaderProgress {
  readonly version: typeof READER_PROGRESS_VERSION;
  readonly lastPageByStory: Readonly<Record<string, string>>;
}

export interface ProgressStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function createEmptyProgress(): ReaderProgress {
  return { version: READER_PROGRESS_VERSION, lastPageByStory: {} };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Saved progress pages are story pages (`page-1`..`page-8`) or `end`; never `cover`. */
export function isProgressPageId(value: unknown): value is string {
  return typeof value === 'string' && (STORY_PAGE_IDS.includes(value) || value === END_PAGE_ID);
}

/**
 * Parses raw saved progress JSON, ignoring corrupt, outdated or wrongly typed data
 * and dropping invalid story/page entries without throwing.
 */
export function parseReaderProgress(
  raw: string | null,
  knownStoryIds?: Iterable<string>,
): ReaderProgress {
  if (raw === null) {
    return createEmptyProgress();
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return createEmptyProgress();
  }

  if (
    !isRecord(parsed) ||
    parsed.version !== READER_PROGRESS_VERSION ||
    !isRecord(parsed.lastPageByStory)
  ) {
    return createEmptyProgress();
  }

  const knownIds = knownStoryIds === undefined ? null : new Set(knownStoryIds);
  const lastPageByStory: Record<string, string> = {};

  for (const [storyId, pageId] of Object.entries(parsed.lastPageByStory)) {
    if (!isValidStoryId(storyId) || !isProgressPageId(pageId)) {
      continue;
    }
    if (knownIds !== null && !knownIds.has(storyId)) {
      continue;
    }
    lastPageByStory[storyId] = pageId;
  }

  return { version: READER_PROGRESS_VERSION, lastPageByStory };
}

/** Reads versioned progress from storage; unavailable or throwing storage yields empty progress. */
export function readReaderProgress(
  storage: ProgressStorage | null | undefined,
  knownStoryIds?: Iterable<string>,
): ReaderProgress {
  if (storage == null) {
    return createEmptyProgress();
  }

  let raw: string | null;
  try {
    raw = storage.getItem(READER_PROGRESS_STORAGE_KEY);
  } catch {
    return createEmptyProgress();
  }

  return parseReaderProgress(raw, knownStoryIds);
}

/** Writes versioned progress, returning false instead of throwing on quota/unavailable errors. */
export function writeReaderProgress(
  storage: ProgressStorage | null | undefined,
  progress: ReaderProgress,
): boolean {
  if (storage == null) {
    return false;
  }

  try {
    storage.setItem(READER_PROGRESS_STORAGE_KEY, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}

/** Records a valid story page or end page; cover/invalid page ids are rejected unchanged. */
export function recordReaderProgress(
  storage: ProgressStorage | null | undefined,
  storyId: string,
  pageId: string,
): boolean {
  if (!isValidStoryId(storyId) || !isProgressPageId(pageId)) {
    return false;
  }

  const current = readReaderProgress(storage);
  const next: ReaderProgress = {
    version: READER_PROGRESS_VERSION,
    lastPageByStory: { ...current.lastPageByStory, [storyId]: pageId },
  };
  return writeReaderProgress(storage, next);
}

/** Clears saved progress for one story without disturbing other stories. */
export function clearReaderProgress(
  storage: ProgressStorage | null | undefined,
  storyId: string,
): boolean {
  if (!isValidStoryId(storyId)) {
    return false;
  }

  const current = readReaderProgress(storage);
  const lastPageByStory: Record<string, string> = {};
  for (const [existingStoryId, pageId] of Object.entries(current.lastPageByStory)) {
    if (existingStoryId !== storyId) {
      lastPageByStory[existingStoryId] = pageId;
    }
  }

  return writeReaderProgress(storage, { version: READER_PROGRESS_VERSION, lastPageByStory });
}

/** Returns the valid saved page id for a story, or null when none is usable. */
export function getSavedProgressPage(
  storage: ProgressStorage | null | undefined,
  storyId: string,
  knownStoryIds?: Iterable<string>,
): string | null {
  if (!isValidStoryId(storyId)) {
    return null;
  }

  const progress = readReaderProgress(storage, knownStoryIds);
  const pageId = progress.lastPageByStory[storyId];
  return pageId !== undefined && isProgressPageId(pageId) ? pageId : null;
}
