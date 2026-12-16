/** Stable identifiers, path builders and prose helpers shared by the book contract. */

export const COVER_PAGE_ID = 'cover';
export const END_PAGE_ID = 'end';
export const STORY_PAGE_COUNT = 8;
export const TOTAL_PAGE_COUNT = STORY_PAGE_COUNT + 2;
export const MIN_STORY_PAGE_WORDS = 12;
export const MAX_STORY_PAGE_WORDS = 24;

export function storyPageId(pageNumber: number): string {
  if (!Number.isInteger(pageNumber) || pageNumber < 1 || pageNumber > STORY_PAGE_COUNT) {
    throw new RangeError(`Story page number must be an integer from 1 to ${STORY_PAGE_COUNT}`);
  }
  return `page-${pageNumber}`;
}

export const STORY_PAGE_IDS: readonly string[] = Array.from(
  { length: STORY_PAGE_COUNT },
  (_, index) => storyPageId(index + 1),
);

export function sceneKeyForPage(storyId: string, pageId: string): string {
  return `${storyId}-${pageId}`;
}

export function clipPathForSentence(storyId: string, sentenceId: string): string {
  return `audio/${storyId}/${sentenceId}.mp3`;
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed.length === 0 ? 0 : trimmed.split(/\s+/).length;
}

function withTerminalPunctuation(value: string): string {
  const trimmed = value.trim();
  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

export function composeCoverReadAloud(title: string, tagline: string, credit: string): string {
  return [
    withTerminalPunctuation(title),
    withTerminalPunctuation(tagline),
    withTerminalPunctuation(credit),
  ].join(' ');
}

/** Returns why a path is unsafe or malformed, or undefined when it is a strict relative path. */
export function strictRelativePathError(value: string): string | undefined {
  if (value.length === 0) {
    return 'must not be empty';
  }
  if (value.includes('\\')) {
    return 'must use forward slashes only';
  }
  if (value.startsWith('/')) {
    return 'must be a relative path, not an absolute path';
  }
  if (/^[A-Za-z]:/.test(value)) {
    return 'must be a relative path, not a drive path';
  }
  if (/^[A-Za-z][A-Za-z0-9+.-]*:/.test(value)) {
    return 'must not include a URL scheme';
  }
  const segments = value.split('/');
  if (segments.some((segment) => segment === '..')) {
    return 'must not contain ".." path segments';
  }
  if (segments.some((segment) => segment === '.')) {
    return 'must not contain "." path segments';
  }
  if (segments.some((segment) => segment.length === 0)) {
    return 'must not contain empty path segments';
  }
  return undefined;
}
