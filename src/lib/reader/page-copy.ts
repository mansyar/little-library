import { STORY_PAGE_COUNT } from '../book/index.ts';
import type { EndPage } from '../book/index.ts';

export interface EndPageCopy {
  readonly closingLine: string;
  readonly moral: string;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Derives the end-page closing line by removing a trailing moral sentence from
 * `readAloud`, tolerating case, whitespace and punctuation differences. When the
 * moral is not a trailing suffix the full read-aloud text is kept as the fallback.
 */
export function deriveEndClosingLine(readAloud: string, moral: string): string {
  const readAloudTrimmed = readAloud.trim();
  const moralTrimmed = moral.trim();
  const tokens = moralTrimmed.match(/[\p{L}\p{N}]+/gu) ?? [];
  if (tokens.length === 0) {
    return readAloudTrimmed;
  }

  const pattern = tokens.map((token) => escapeRegExp(token)).join('[^\\p{L}\\p{N}]+');
  const moralSuffix = new RegExp(`(?<![\\p{L}\\p{N}])${pattern}[\\s\\p{P}]*$`, 'iu');
  const match = moralSuffix.exec(readAloudTrimmed);
  if (match === null) {
    return readAloudTrimmed;
  }

  return readAloudTrimmed.slice(0, match.index).trim();
}

export function deriveEndPageCopy(endPage: Pick<EndPage, 'readAloud' | 'moral'>): EndPageCopy {
  return {
    closingLine: deriveEndClosingLine(endPage.readAloud, endPage.moral),
    moral: endPage.moral.trim(),
  };
}

/** Formats the visible story-page indicator, for example `Page 3 of 8`. */
export function formatPageIndicator(
  pageNumber: number,
  totalPages: number = STORY_PAGE_COUNT,
): string {
  if (
    !Number.isInteger(totalPages) ||
    totalPages < 1 ||
    !Number.isInteger(pageNumber) ||
    pageNumber < 1 ||
    pageNumber > totalPages
  ) {
    throw new RangeError(`Page number must be an integer from 1 to ${totalPages}`);
  }

  return `Page ${pageNumber} of ${totalPages}`;
}
