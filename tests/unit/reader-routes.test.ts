import { describe, expect, it } from 'vitest';
import {
  LIBRARY_STORIES,
  createCoverRoute,
  createEndRoute,
  createGrownUpsRoute,
  createStoryRoute,
  historyStateForRoute,
  hrefForCover,
  hrefForEnd,
  hrefForGrownUps,
  hrefForLibrary,
  hrefForRoute,
  hrefForStoryPage,
  isValidStoryId,
  matchRoute,
  matchRouteInLibrary,
  needsCanonicalReplace,
  normalizePathname,
  parseRoute,
  pushRoute,
  replaceRoute,
} from '../../src/lib/reader/index.ts';
import type { HistoryLike, ReaderRoute } from '../../src/lib/reader/index.ts';

interface HistoryCall {
  readonly data: unknown;
  readonly title: string;
  readonly url: string | undefined;
}

function createFakeHistory() {
  const pushed: HistoryCall[] = [];
  const replaced: HistoryCall[] = [];
  const history: HistoryLike = {
    pushState(data, title, url) {
      pushed.push({ data, title, url });
    },
    replaceState(data, title, url) {
      replaced.push({ data, title, url });
    },
  };
  return { history, pushed, replaced };
}

describe('canonical route parsing', () => {
  it('parses the library root', () => {
    expect(parseRoute('/')).toEqual({ kind: 'library', path: '/' });
    expect(parseRoute('//')).toEqual({ kind: 'library', path: '/' });
  });

  it('parses the grown-ups route and its non-canonical forms', () => {
    expect(parseRoute('/grown-ups')).toEqual({ kind: 'grown-ups', path: '/grown-ups' });
    expect(parseRoute('/grown-ups/')).toEqual({ kind: 'grown-ups', path: '/grown-ups' });
    expect(parseRoute('/grown-ups?ref=library#top')).toEqual({
      kind: 'grown-ups',
      path: '/grown-ups',
    });
    expect(parseRoute({ pathname: '/grown-ups', search: '?x=1', hash: '#y' })).toEqual({
      kind: 'grown-ups',
      path: '/grown-ups',
    });
    expect(needsCanonicalReplace(parseRoute('/grown-ups'), '/grown-ups')).toBe(false);
    expect(needsCanonicalReplace(parseRoute('/grown-ups'), '/grown-ups?x=1')).toBe(false);
    expect(needsCanonicalReplace(parseRoute('/grown-ups'), '/grown-ups/')).toBe(true);
    expect(normalizePathname('/grown-ups/')).toBe('/grown-ups');
  });

  it('parses the cover route and every story page route', () => {
    expect(parseRoute('/stories/tortoise-and-hare')).toEqual({
      kind: 'cover',
      storyId: 'tortoise-and-hare',
      path: '/stories/tortoise-and-hare',
    });

    for (let pageNumber = 1; pageNumber <= 8; pageNumber += 1) {
      const pageId = `page-${pageNumber}`;
      expect(parseRoute(`/stories/tortoise-and-hare/${pageId}`)).toEqual({
        kind: 'story',
        storyId: 'tortoise-and-hare',
        pageId,
        pageNumber,
        path: `/stories/tortoise-and-hare/${pageId}`,
      });
    }

    expect(parseRoute('/stories/tortoise-and-hare/end')).toEqual({
      kind: 'end',
      storyId: 'tortoise-and-hare',
      path: '/stories/tortoise-and-hare/end',
    });
  });

  it('normalizes the cover alias and trailing slashes to canonical paths', () => {
    const alias = parseRoute('/stories/tortoise-and-hare/cover');
    expect(alias).toEqual({
      kind: 'cover',
      storyId: 'tortoise-and-hare',
      path: '/stories/tortoise-and-hare',
    });
    expect(needsCanonicalReplace(alias, '/stories/tortoise-and-hare/cover')).toBe(true);

    expect(parseRoute('/stories/tortoise-and-hare/')).toEqual(alias);
    expect(needsCanonicalReplace(alias, '/stories/tortoise-and-hare/')).toBe(true);

    expect(parseRoute('/stories/tortoise-and-hare/page-3/')).toMatchObject({
      kind: 'story',
      pageNumber: 3,
      path: '/stories/tortoise-and-hare/page-3',
    });
    expect(parseRoute('/stories/tortoise-and-hare/end/')).toMatchObject({
      kind: 'end',
      path: '/stories/tortoise-and-hare/end',
    });
    expect(parseRoute('/stories/tortoise-and-hare/cover/')).toEqual(alias);

    expect(normalizePathname('/stories/tortoise-and-hare/cover/')).toBe(
      '/stories/tortoise-and-hare',
    );
    expect(normalizePathname('/stories/tortoise-and-hare/page-3///')).toBe(
      '/stories/tortoise-and-hare/page-3',
    );
    expect(normalizePathname('/')).toBe('/');
    expect(normalizePathname('//')).toBe('/');
    expect(normalizePathname('stories/foo/')).toBe('stories/foo/');
  });

  it('strips query strings and hashes and accepts location-like input', () => {
    expect(parseRoute('/stories/tortoise-and-hare?ref=library#top')).toEqual({
      kind: 'cover',
      storyId: 'tortoise-and-hare',
      path: '/stories/tortoise-and-hare',
    });
    expect(
      parseRoute({
        pathname: '/stories/tortoise-and-hare/page-4',
        search: '?foo=bar',
        hash: '#fragment',
      }),
    ).toEqual({
      kind: 'story',
      storyId: 'tortoise-and-hare',
      pageId: 'page-4',
      pageNumber: 4,
      path: '/stories/tortoise-and-hare/page-4',
    });
    expect(parseRoute('/stories/tortoise-and-hare/end#fin')).toMatchObject({
      kind: 'end',
      path: '/stories/tortoise-and-hare/end',
    });
  });

  it.each([
    [''],
    ['/stories'],
    ['/stories/'],
    ['/unknown'],
    ['/grown-ups/extra'],
    ['/grown-ups/page-1'],
    ['stories/tortoise-and-hare'],
    ['/stories/BAD_ID'],
    ['/stories/tortoise_and_hare'],
    ['/stories/tortoise-and-hare/page-0'],
    ['/stories/tortoise-and-hare/page-9'],
    ['/stories/tortoise-and-hare/page-01'],
    ['/stories/tortoise-and-hare/foo'],
    ['/stories/tortoise-and-hare/page-1/extra'],
    ['/stories/tortoise-and-hare/end/extra'],
    ['/stories/tortoise-and-hare/cover/extra'],
    ['/stories//page-1'],
    ['/stories/tortoise-and-hare//page-1'],
    ['/stories/Bad_Id/cover'],
    ['#/stories/tortoise-and-hare'],
  ])('returns not-found for malformed or unknown path %j', (pathname) => {
    const route = parseRoute(pathname);
    expect(route.kind).toBe('not-found');
  });

  it('normalizes trailing slashes on not-found paths too', () => {
    expect(parseRoute('/unknown/')).toEqual({ kind: 'not-found', path: '/unknown' });
    expect(parseRoute('/stories//')).toEqual({ kind: 'not-found', path: '/stories' });
    expect(parseRoute('#/stories/foo')).toEqual({ kind: 'not-found', path: '' });
  });

  it('reports canonical replace needs only for matched non-canonical paths', () => {
    const canonical = parseRoute('/stories/tortoise-and-hare');
    expect(needsCanonicalReplace(canonical, '/stories/tortoise-and-hare')).toBe(false);
    expect(needsCanonicalReplace(canonical, '/stories/tortoise-and-hare?x=1')).toBe(false);
    expect(needsCanonicalReplace(parseRoute('/'), '/')).toBe(false);
    expect(needsCanonicalReplace({ kind: 'not-found', path: '/missing' }, '/missing/')).toBe(false);
  });

  it('validates story ids with the slug contract', () => {
    expect(isValidStoryId('tortoise-and-hare')).toBe(true);
    expect(isValidStoryId('story2')).toBe(true);
    expect(isValidStoryId('Story')).toBe(false);
    expect(isValidStoryId('story--two')).toBe(false);
    expect(isValidStoryId('')).toBe(false);
  });
});

describe('story existence matching', () => {
  it('resolves known story ids and maps unknown story ids to not-found', () => {
    const cover = parseRoute('/stories/tortoise-and-hare');
    expect(matchRoute(cover, ['tortoise-and-hare'])).toBe(cover);

    const knownStoryIds = new Set(['other-story', 'tortoise-and-hare']);
    const story = parseRoute('/stories/tortoise-and-hare/page-6');
    expect(matchRoute(story, knownStoryIds)).toBe(story);

    const unknownCover = parseRoute('/stories/missing-story');
    expect(matchRoute(unknownCover, ['tortoise-and-hare'])).toEqual({
      kind: 'not-found',
      path: '/stories/missing-story',
    });

    const unknownEnd = parseRoute('/stories/missing-story/end');
    expect(matchRoute(unknownEnd, knownStoryIds)).toEqual({
      kind: 'not-found',
      path: '/stories/missing-story/end',
    });

    const library = parseRoute('/');
    expect(matchRoute(library, [])).toBe(library);
    const missing = parseRoute('/nope');
    expect(matchRoute(missing, ['tortoise-and-hare'])).toBe(missing);
  });

  it('matches against the discovered library list', () => {
    const storyPage = parseRoute('/stories/tortoise-and-hare/page-2');
    expect(matchRouteInLibrary(storyPage, LIBRARY_STORIES)).toBe(storyPage);

    const library = parseRoute('/');
    expect(matchRouteInLibrary(library, LIBRARY_STORIES)).toBe(library);

    const grownUps = parseRoute('/grown-ups');
    expect(matchRoute(grownUps, [])).toBe(grownUps);
    expect(matchRouteInLibrary(grownUps, LIBRARY_STORIES)).toBe(grownUps);
    expect(matchRouteInLibrary(grownUps, [])).toBe(grownUps);

    const missing = parseRoute('/not-here');
    expect(matchRouteInLibrary(missing, LIBRARY_STORIES)).toBe(missing);

    expect(matchRouteInLibrary(parseRoute('/stories/ghost-story'), LIBRARY_STORIES)).toEqual({
      kind: 'not-found',
      path: '/stories/ghost-story',
    });
  });
});

describe('route builders and history helpers', () => {
  it('builds canonical hrefs and route objects', () => {
    expect(hrefForLibrary()).toBe('/');
    expect(hrefForCover('sunny-meadow')).toBe('/stories/sunny-meadow');
    expect(hrefForStoryPage('sunny-meadow', 1)).toBe('/stories/sunny-meadow/page-1');
    expect(hrefForStoryPage('sunny-meadow', 8)).toBe('/stories/sunny-meadow/page-8');
    expect(hrefForEnd('sunny-meadow')).toBe('/stories/sunny-meadow/end');
    expect(hrefForGrownUps()).toBe('/grown-ups');
    expect(() => hrefForStoryPage('sunny-meadow', 9)).toThrow(RangeError);

    expect(createGrownUpsRoute()).toEqual({ kind: 'grown-ups', path: '/grown-ups' });

    expect(createCoverRoute('sunny-meadow')).toEqual({
      kind: 'cover',
      storyId: 'sunny-meadow',
      path: '/stories/sunny-meadow',
    });
    expect(createStoryRoute('sunny-meadow', 3)).toEqual({
      kind: 'story',
      storyId: 'sunny-meadow',
      pageId: 'page-3',
      pageNumber: 3,
      path: '/stories/sunny-meadow/page-3',
    });
    expect(() => createStoryRoute('sunny-meadow', 0)).toThrow(RangeError);
    expect(createEndRoute('sunny-meadow')).toEqual({
      kind: 'end',
      storyId: 'sunny-meadow',
      path: '/stories/sunny-meadow/end',
    });
  });

  it('maps routes to hrefs and history state for every view kind', () => {
    const routes: Array<{ readonly route: ReaderRoute; readonly href: string }> = [
      { route: parseRoute('/'), href: '/' },
      { route: parseRoute('/stories/sunny-meadow'), href: '/stories/sunny-meadow' },
      {
        route: parseRoute('/stories/sunny-meadow/page-5'),
        href: '/stories/sunny-meadow/page-5',
      },
      { route: parseRoute('/stories/sunny-meadow/end'), href: '/stories/sunny-meadow/end' },
      { route: parseRoute('/grown-ups'), href: '/grown-ups' },
      { route: parseRoute('/missing-route'), href: '/missing-route' },
    ];

    for (const { route, href } of routes) {
      expect(hrefForRoute(route)).toBe(href);
    }

    expect(historyStateForRoute(parseRoute('/'))).toEqual({ kind: 'library' });
    expect(historyStateForRoute(parseRoute('/stories/sunny-meadow'))).toEqual({
      kind: 'cover',
      storyId: 'sunny-meadow',
    });
    expect(historyStateForRoute(parseRoute('/stories/sunny-meadow/page-5'))).toEqual({
      kind: 'story',
      storyId: 'sunny-meadow',
      pageId: 'page-5',
      pageNumber: 5,
    });
    expect(historyStateForRoute(parseRoute('/stories/sunny-meadow/end'))).toEqual({
      kind: 'end',
      storyId: 'sunny-meadow',
      pageId: 'end',
    });
    expect(historyStateForRoute(parseRoute('/grown-ups'))).toEqual({ kind: 'grown-ups' });
    expect(historyStateForRoute(parseRoute('/missing-route'))).toEqual({
      kind: 'not-found',
    });
  });

  it('pushes and replaces canonical routes through an injected history object', () => {
    const { history, pushed, replaced } = createFakeHistory();
    const storyRoute = parseRoute('/stories/sunny-meadow/page-2');
    const coverRoute = createCoverRoute('sunny-meadow');

    expect(pushRoute(history, storyRoute)).toBe('/stories/sunny-meadow/page-2');
    expect(replaceRoute(history, coverRoute)).toBe('/stories/sunny-meadow');

    expect(pushed).toEqual([
      {
        data: {
          kind: 'story',
          storyId: 'sunny-meadow',
          pageId: 'page-2',
          pageNumber: 2,
        },
        title: '',
        url: '/stories/sunny-meadow/page-2',
      },
    ]);
    expect(replaced).toEqual([
      {
        data: { kind: 'cover', storyId: 'sunny-meadow' },
        title: '',
        url: '/stories/sunny-meadow',
      },
    ]);
  });

  it('pushes and replaces the grown-ups route through an injected history object', () => {
    const { history, pushed, replaced } = createFakeHistory();
    const grownUpsRoute = createGrownUpsRoute();

    expect(pushRoute(history, grownUpsRoute)).toBe('/grown-ups');
    expect(replaceRoute(history, grownUpsRoute)).toBe('/grown-ups');

    expect(pushed).toEqual([{ data: { kind: 'grown-ups' }, title: '', url: '/grown-ups' }]);
    expect(replaced).toEqual([{ data: { kind: 'grown-ups' }, title: '', url: '/grown-ups' }]);
  });
});
