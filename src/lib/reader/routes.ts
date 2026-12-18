import { END_PAGE_ID, STORY_PAGE_IDS, storyPageId } from '../book/index.ts';
import type { LibraryStory } from './library.ts';

export type ReaderViewKind = 'library' | 'cover' | 'story' | 'end' | 'grown-ups' | 'not-found';

export interface LibraryRoute {
  readonly kind: 'library';
  readonly path: '/';
}

export interface CoverRoute {
  readonly kind: 'cover';
  readonly storyId: string;
  readonly path: string;
}

export interface StoryRoute {
  readonly kind: 'story';
  readonly storyId: string;
  readonly pageId: string;
  readonly pageNumber: number;
  readonly path: string;
}

export interface EndRoute {
  readonly kind: 'end';
  readonly storyId: string;
  readonly path: string;
}

export interface GrownUpsRoute {
  readonly kind: 'grown-ups';
  readonly path: '/grown-ups';
}

export interface NotFoundRoute {
  readonly kind: 'not-found';
  readonly path: string;
}

export type ReaderRoute =
  | LibraryRoute
  | CoverRoute
  | StoryRoute
  | EndRoute
  | GrownUpsRoute
  | NotFoundRoute;

export interface RouteLocationInput {
  readonly pathname: string;
  readonly search?: string;
  readonly hash?: string;
}

export type RouteInput = string | RouteLocationInput;

export interface ReaderHistoryState {
  readonly kind: ReaderViewKind;
  readonly storyId?: string;
  readonly pageId?: string;
  readonly pageNumber?: number;
}

export interface HistoryLike {
  pushState(data: unknown, unused: string, url?: string): void;
  replaceState(data: unknown, unused: string, url?: string): void;
}

const STORY_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function isValidStoryId(value: string): boolean {
  return STORY_ID_PATTERN.test(value);
}

function stripQueryAndHash(value: string): string {
  const queryIndex = value.indexOf('?');
  const hashIndex = value.indexOf('#');
  let end = value.length;

  if (queryIndex !== -1 && queryIndex < end) {
    end = queryIndex;
  }
  if (hashIndex !== -1 && hashIndex < end) {
    end = hashIndex;
  }

  return value.slice(0, end);
}

/**
 * Normalizes trailing slashes and the `/stories/:storyId/cover` alias to canonical
 * path form. Query strings and hashes are stripped; root stays `/`.
 */
export function normalizePathname(pathname: string): string {
  const pathOnly = stripQueryAndHash(pathname);
  if (!pathOnly.startsWith('/')) {
    return pathOnly;
  }

  let normalized = pathOnly.replace(/\/+$/, '');
  if (normalized.length === 0) {
    return '/';
  }

  const coverAliasMatch = /^\/stories\/([^/]+)\/cover$/.exec(normalized);
  const aliasStoryId = coverAliasMatch?.[1];
  if (aliasStoryId !== undefined && isValidStoryId(aliasStoryId)) {
    normalized = `/stories/${aliasStoryId}`;
  }

  return normalized;
}

/** Parses a pathname (or location-like object) into a canonical reader route. */
export function parseRoute(input: RouteInput): ReaderRoute {
  const rawPathname = typeof input === 'string' ? input : input.pathname;
  const pathname = normalizePathname(rawPathname);

  if (!pathname.startsWith('/')) {
    return { kind: 'not-found', path: pathname };
  }

  if (pathname === '/') {
    return { kind: 'library', path: '/' };
  }

  if (pathname === '/grown-ups') {
    return { kind: 'grown-ups', path: '/grown-ups' };
  }

  const segments = pathname.slice(1).split('/');
  if (segments[0] !== 'stories') {
    return { kind: 'not-found', path: pathname };
  }

  const storyId = segments[1];
  if (segments.length === 2) {
    if (storyId !== undefined && isValidStoryId(storyId)) {
      return { kind: 'cover', storyId, path: `/stories/${storyId}` };
    }
    return { kind: 'not-found', path: pathname };
  }

  if (segments.length === 3) {
    const section = segments[2];
    if (
      storyId === undefined ||
      section === undefined ||
      !isValidStoryId(storyId) ||
      section.length === 0
    ) {
      return { kind: 'not-found', path: pathname };
    }

    if (section === END_PAGE_ID) {
      return { kind: 'end', storyId, path: `/stories/${storyId}/${END_PAGE_ID}` };
    }

    const pageIndex = STORY_PAGE_IDS.indexOf(section);
    if (pageIndex !== -1) {
      return {
        kind: 'story',
        storyId,
        pageId: section,
        pageNumber: pageIndex + 1,
        path: `/stories/${storyId}/${section}`,
      };
    }
  }

  return { kind: 'not-found', path: pathname };
}

/** Resolves routes whose story id is not present in the given id collection to not-found. */
export function matchRoute(route: ReaderRoute, storyIds: Iterable<string>): ReaderRoute {
  if (route.kind === 'library' || route.kind === 'grown-ups' || route.kind === 'not-found') {
    return route;
  }

  for (const storyId of storyIds) {
    if (storyId === route.storyId) {
      return route;
    }
  }

  return { kind: 'not-found', path: route.path };
}

export function matchRouteInLibrary(
  route: ReaderRoute,
  library: readonly LibraryStory[],
): ReaderRoute {
  if (route.kind === 'library' || route.kind === 'grown-ups' || route.kind === 'not-found') {
    return route;
  }

  return library.some((story) => story.id === route.storyId)
    ? route
    : { kind: 'not-found', path: route.path };
}

export function hrefForLibrary(): string {
  return '/';
}

export function hrefForCover(storyId: string): string {
  return `/stories/${storyId}`;
}

export function hrefForStoryPage(storyId: string, pageNumber: number): string {
  return `/stories/${storyId}/${storyPageId(pageNumber)}`;
}

export function hrefForEnd(storyId: string): string {
  return `/stories/${storyId}/${END_PAGE_ID}`;
}

export function hrefForGrownUps(): string {
  return '/grown-ups';
}

export function createCoverRoute(storyId: string): CoverRoute {
  return { kind: 'cover', storyId, path: hrefForCover(storyId) };
}

export function createStoryRoute(storyId: string, pageNumber: number): StoryRoute {
  const pageId = storyPageId(pageNumber);
  return {
    kind: 'story',
    storyId,
    pageId,
    pageNumber,
    path: hrefForStoryPage(storyId, pageNumber),
  };
}

export function createEndRoute(storyId: string): EndRoute {
  return { kind: 'end', storyId, path: hrefForEnd(storyId) };
}

export function createGrownUpsRoute(): GrownUpsRoute {
  return { kind: 'grown-ups', path: '/grown-ups' };
}

export function hrefForRoute(route: ReaderRoute): string {
  switch (route.kind) {
    case 'library':
      return hrefForLibrary();
    case 'cover':
      return hrefForCover(route.storyId);
    case 'story':
      return hrefForStoryPage(route.storyId, route.pageNumber);
    case 'end':
      return hrefForEnd(route.storyId);
    case 'grown-ups':
      return hrefForGrownUps();
    case 'not-found':
      return route.path;
  }
}

export function historyStateForRoute(route: ReaderRoute): ReaderHistoryState {
  switch (route.kind) {
    case 'library':
      return { kind: 'library' };
    case 'cover':
      return { kind: 'cover', storyId: route.storyId };
    case 'story':
      return {
        kind: 'story',
        storyId: route.storyId,
        pageId: route.pageId,
        pageNumber: route.pageNumber,
      };
    case 'end':
      return { kind: 'end', storyId: route.storyId, pageId: END_PAGE_ID };
    case 'grown-ups':
      return { kind: 'grown-ups' };
    case 'not-found':
      return { kind: 'not-found' };
  }
}

/** Pushes a canonical route to a History-like object and returns its href. */
export function pushRoute(history: HistoryLike, route: ReaderRoute): string {
  const href = hrefForRoute(route);
  history.pushState(historyStateForRoute(route), '', href);
  return href;
}

/** Replaces the current history entry with a canonical route and returns its href. */
export function replaceRoute(history: HistoryLike, route: ReaderRoute): string {
  const href = hrefForRoute(route);
  history.replaceState(historyStateForRoute(route), '', href);
  return href;
}

/**
 * Reports whether the raw browser pathname differs from the route's canonical path,
 * so the app can replace-state away trailing slashes and `/cover` aliases.
 */
export function needsCanonicalReplace(route: ReaderRoute, pathname: string): boolean {
  if (route.kind === 'not-found') {
    return false;
  }
  return stripQueryAndHash(pathname) !== route.path;
}
