import { END_PAGE_ID, STORY_PAGE_IDS, STORY_PAGE_COUNT } from '../book/index.ts';
import type { BookManifest, BookPage, CoverPage, EndPage, StoryPage } from '../book/index.ts';
import type { LibraryStory } from './library.ts';
import { findLibraryStory } from './library.ts';
import { getSavedProgressPage } from './progress.ts';
import type { ProgressStorage } from './progress.ts';
import { createCoverRoute, createEndRoute, createStoryRoute, hrefForRoute } from './routes.ts';
import type { ReaderRoute } from './routes.ts';

export interface ReaderNavTarget {
  readonly route: ReaderRoute;
  readonly href: string;
}

export interface StoryPageNavigation {
  readonly back: ReaderNavTarget;
  readonly next: ReaderNavTarget;
}

export interface ContinueReadingTarget {
  readonly storyId: string;
  readonly pageId: string;
  readonly route: ReaderRoute;
  readonly href: string;
}

export function getBookPage(book: BookManifest, pageId: string): BookPage | undefined {
  return book.pages.find((page) => page.id === pageId);
}

export function getCoverPage(book: BookManifest): CoverPage | undefined {
  return book.pages.find((page): page is CoverPage => page.kind === 'cover');
}

export function getStoryPage(book: BookManifest, pageNumber: number): StoryPage | undefined {
  if (!Number.isInteger(pageNumber) || pageNumber < 1 || pageNumber > STORY_PAGE_COUNT) {
    return undefined;
  }

  const page = getBookPage(book, STORY_PAGE_IDS[pageNumber - 1] ?? '');
  return page?.kind === 'story' ? page : undefined;
}

export function getEndPage(book: BookManifest): EndPage | undefined {
  return book.pages.find((page): page is EndPage => page.kind === 'end');
}

/** Returns Back/Next targets: cover <- page-1 ... page-8 -> end. */
export function getStoryPageNavigation(storyId: string, pageNumber: number): StoryPageNavigation {
  const current = createStoryRoute(storyId, pageNumber);
  const backRoute: ReaderRoute =
    current.pageNumber === 1
      ? createCoverRoute(storyId)
      : createStoryRoute(storyId, current.pageNumber - 1);
  const nextRoute: ReaderRoute =
    current.pageNumber === STORY_PAGE_COUNT
      ? createEndRoute(storyId)
      : createStoryRoute(storyId, current.pageNumber + 1);

  return {
    back: { route: backRoute, href: hrefForRoute(backRoute) },
    next: { route: nextRoute, href: hrefForRoute(nextRoute) },
  };
}

/**
 * Returns the Continue-reading destination when the story exists in the library
 * and its saved progress is a valid non-cover page present in its manifest.
 */
export function getContinueReadingTarget(
  library: readonly LibraryStory[],
  storyId: string,
  storage: ProgressStorage | null | undefined,
): ContinueReadingTarget | null {
  const story = findLibraryStory(library, storyId);
  if (story === undefined) {
    return null;
  }

  const pageId = getSavedProgressPage(storage, storyId, [storyId]);
  if (pageId === null) {
    return null;
  }

  const page = getBookPage(story.manifest, pageId);
  if (page === undefined) {
    return null;
  }

  if (pageId === END_PAGE_ID) {
    const route = createEndRoute(storyId);
    return { storyId, pageId, route, href: hrefForRoute(route) };
  }

  const route = createStoryRoute(storyId, STORY_PAGE_IDS.indexOf(pageId) + 1);
  return { storyId, pageId, route, href: hrefForRoute(route) };
}
