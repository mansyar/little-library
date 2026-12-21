import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { STORY_PAGE_COUNT } from '../../src/lib/book/index.ts';
import {
  LIBRARY_STORIES,
  createNextPagePrefetcher,
  findLibraryStory,
  findStoryNarration,
  getPageSentences,
  isSaveDataEnabled,
  parseRoute,
  planNextPagePrefetch,
  resolveClipUrl,
  waitForStoryPagePainted,
} from '../../src/lib/reader/index.ts';
import type {
  LibraryStory,
  NextPagePrefetchInput,
  StoryRoute,
} from '../../src/lib/reader/index.ts';

const STORY_ID = 'tortoise-and-hare';
type Fetcher = (input: string, init?: RequestInit) => Promise<Response>;
const PAGE_ONE_ROUTE = parseRoute(`/stories/${STORY_ID}/page-1`) as StoryRoute;
const PAGE_EIGHT_ROUTE = parseRoute(`/stories/${STORY_ID}/page-8`) as StoryRoute;

function expectedNextImageUrl(pageId: string): string {
  return `/art/${STORY_ID}/${pageId}.webp`;
}

function expectedNextClipUrl(pageId: string): string {
  const narration = findStoryNarration(STORY_ID);
  const sentence = getPageSentences(narration, pageId)[0];
  if (sentence === undefined) {
    throw new Error(`Missing narration fixture sentence for ${pageId}`);
  }
  return resolveClipUrl(sentence.clip);
}

function baseInput(overrides: Partial<NextPagePrefetchInput> = {}): NextPagePrefetchInput {
  return {
    route: PAGE_ONE_ROUTE,
    pagePainted: true,
    gestureOccurred: true,
    saveDataEnabled: false,
    ...overrides,
  };
}

describe('planNextPagePrefetch', () => {
  it('plans only the next story page painted WebP and first narration clip', () => {
    const plan = planNextPagePrefetch(baseInput());

    expect(plan).toEqual({
      status: 'planned',
      skipReason: null,
      currentPageId: 'page-1',
      nextPageId: 'page-2',
      resources: [
        {
          kind: 'painted-webp',
          storyId: STORY_ID,
          pageId: 'page-2',
          url: expectedNextImageUrl('page-2'),
        },
        {
          kind: 'first-narration-clip',
          storyId: STORY_ID,
          pageId: 'page-2',
          url: expectedNextClipUrl('page-2'),
        },
      ],
      skippedResources: [],
    });
  });

  it('skips non-story routes such as the cold library and cover', () => {
    expect(planNextPagePrefetch(baseInput({ route: parseRoute('/') }))).toMatchObject({
      status: 'skipped',
      skipReason: 'not-story-route',
      currentPageId: null,
      nextPageId: null,
      resources: [],
    });
    expect(
      planNextPagePrefetch(baseInput({ route: parseRoute(`/stories/${STORY_ID}`) })),
    ).toMatchObject({
      status: 'skipped',
      skipReason: 'not-story-route',
      resources: [],
    });
  });

  it('skips before the current page has painted', () => {
    expect(planNextPagePrefetch(baseInput({ pagePainted: false }))).toMatchObject({
      status: 'skipped',
      skipReason: 'not-painted',
      currentPageId: 'page-1',
      nextPageId: 'page-2',
      resources: [],
    });
  });

  it('skips before a user gesture has occurred', () => {
    expect(planNextPagePrefetch(baseInput({ gestureOccurred: false }))).toMatchObject({
      status: 'skipped',
      skipReason: 'no-gesture',
      resources: [],
    });
  });

  it('skips when Save-Data is enabled', () => {
    expect(planNextPagePrefetch(baseInput({ saveDataEnabled: true }))).toMatchObject({
      status: 'skipped',
      skipReason: 'save-data',
      resources: [],
    });
  });

  it('skips the final story page', () => {
    expect(planNextPagePrefetch(baseInput({ route: PAGE_EIGHT_ROUTE }))).toMatchObject({
      status: 'skipped',
      skipReason: 'final-story-page',
      currentPageId: 'page-8',
      nextPageId: null,
      resources: [],
    });
  });

  it('skips unknown stories and missing next pages', () => {
    const unknownStoryRoute = {
      kind: 'story',
      storyId: 'missing-story',
      pageId: 'page-1',
      pageNumber: 1,
      path: '/stories/missing-story/page-1',
    } satisfies StoryRoute;
    expect(planNextPagePrefetch(baseInput({ route: unknownStoryRoute }))).toMatchObject({
      status: 'skipped',
      skipReason: 'unknown-story',
    });

    const story = findLibraryStory(LIBRARY_STORIES, STORY_ID);
    if (story === undefined) {
      throw new Error('Missing story fixture');
    }
    const truncatedStory: LibraryStory = {
      ...story,
      manifest: {
        ...story.manifest,
        pages: story.manifest.pages.filter((page) => page.id !== 'page-2'),
      },
    };
    expect(
      planNextPagePrefetch(baseInput(), {
        findStory: () => truncatedStory,
      }),
    ).toMatchObject({
      status: 'skipped',
      skipReason: 'missing-next-page',
      nextPageId: 'page-2',
    });
  });

  it('skips when no targets resolve', () => {
    expect(
      planNextPagePrefetch(baseInput(), {
        getPaintedImage: () => null,
        getFirstNarrationClip: () => null,
      }),
    ).toMatchObject({
      status: 'skipped',
      skipReason: 'no-targets',
      resources: [],
      skippedResources: [],
    });
  });

  it('skips cached, in-flight and already attempted resources with reasons', () => {
    const imageUrl = expectedNextImageUrl('page-2');
    const clipUrl = expectedNextClipUrl('page-2');

    expect(planNextPagePrefetch(baseInput({ cachedUrls: new Set([imageUrl]) }))).toMatchObject({
      status: 'planned',
      resources: [{ kind: 'first-narration-clip', url: clipUrl }],
      skippedResources: [{ resource: { kind: 'painted-webp', url: imageUrl }, reason: 'cached' }],
    });

    expect(planNextPagePrefetch(baseInput({ inFlightUrls: new Set([clipUrl]) }))).toMatchObject({
      status: 'planned',
      resources: [{ kind: 'painted-webp', url: imageUrl }],
      skippedResources: [
        { resource: { kind: 'first-narration-clip', url: clipUrl }, reason: 'in-flight' },
      ],
    });

    expect(
      planNextPagePrefetch(baseInput({ attemptedUrls: new Set([imageUrl, clipUrl]) })),
    ).toMatchObject({
      status: 'skipped',
      skipReason: 'all-cached-or-in-flight',
      resources: [],
      skippedResources: [
        { resource: { kind: 'painted-webp', url: imageUrl }, reason: 'already-attempted' },
        {
          resource: { kind: 'first-narration-clip', url: clipUrl },
          reason: 'already-attempted',
        },
      ],
    });
  });

  it('treats cached as higher priority than in-flight and attempted', () => {
    const imageUrl = expectedNextImageUrl('page-2');
    const plan = planNextPagePrefetch(
      baseInput({
        cachedUrls: new Set([imageUrl]),
        inFlightUrls: new Set([imageUrl]),
        attemptedUrls: new Set([imageUrl]),
      }),
    );
    expect(plan.skippedResources).toMatchObject([
      { resource: { kind: 'painted-webp', url: imageUrl }, reason: 'cached' },
    ]);
  });
});

describe('isSaveDataEnabled', () => {
  it('only treats an explicit true Save-Data hint as enabled', () => {
    expect(isSaveDataEnabled(undefined)).toBe(false);
    expect(isSaveDataEnabled({})).toBe(false);
    expect(isSaveDataEnabled({ saveData: false })).toBe(false);
    expect(isSaveDataEnabled({ saveData: true })).toBe(true);
  });
});

describe('createNextPagePrefetcher', () => {
  it('fetches each next-page resource once and deduplicates repeat calls', async () => {
    const fetcher = vi.fn<Fetcher>(() => Promise.resolve(new Response('ok')));
    const prefetcher = createNextPagePrefetcher({
      fetcher,
      isSaveDataEnabled: () => false,
      isCached: () => Promise.resolve(false),
    });

    const first = await prefetcher.prefetchNextPage({
      route: PAGE_ONE_ROUTE,
      pagePainted: true,
      gestureOccurred: true,
    });
    expect(first.aborted).toBe(false);
    expect(first.failed).toEqual([]);
    expect(first.fetched.map((resource) => resource.url)).toEqual([
      expectedNextImageUrl('page-2'),
      expectedNextClipUrl('page-2'),
    ]);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(fetcher).toHaveBeenNthCalledWith(
      1,
      expectedNextImageUrl('page-2'),
      expect.objectContaining({
        cache: 'default',
        credentials: 'same-origin',
        method: 'GET',
        signal: expect.any(AbortSignal),
      }),
    );

    const second = await prefetcher.prefetchNextPage({
      route: PAGE_ONE_ROUTE,
      pagePainted: true,
      gestureOccurred: true,
    });
    expect(second.plan.status).toBe('skipped');
    expect(second.plan.skipReason).toBe('all-cached-or-in-flight');
    expect(second.fetched).toEqual([]);
    expect(fetcher).toHaveBeenCalledTimes(2);
    prefetcher.dispose();
  });

  it('skips resources that are already cached', async () => {
    const imageUrl = expectedNextImageUrl('page-2');
    const clipUrl = expectedNextClipUrl('page-2');
    const fetcher = vi.fn<Fetcher>(() => Promise.resolve(new Response('ok')));
    const prefetcher = createNextPagePrefetcher({
      fetcher,
      isSaveDataEnabled: () => false,
      isCached: (url) => Promise.resolve(url === imageUrl),
    });

    const result = await prefetcher.prefetchNextPage({
      route: PAGE_ONE_ROUTE,
      pagePainted: true,
      gestureOccurred: true,
    });
    expect(result.plan.resources.map((resource) => resource.url)).toEqual([clipUrl]);
    expect(result.plan.skippedResources).toMatchObject([
      { resource: { url: imageUrl }, reason: 'cached' },
    ]);
    expect(result.fetched.map((resource) => resource.url)).toEqual([clipUrl]);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('skips all work when Save-Data is enabled or another planner guard fails', async () => {
    const fetcher = vi.fn<Fetcher>(() => Promise.resolve(new Response('ok')));
    const prefetcher = createNextPagePrefetcher({
      fetcher,
      isSaveDataEnabled: () => true,
      isCached: () => Promise.resolve(false),
    });

    const saveDataResult = await prefetcher.prefetchNextPage({
      route: PAGE_ONE_ROUTE,
      pagePainted: true,
      gestureOccurred: true,
    });
    expect(saveDataResult.plan.skipReason).toBe('save-data');
    expect(fetcher).not.toHaveBeenCalled();

    const notPaintedResult = await prefetcher.prefetchNextPage({
      route: PAGE_ONE_ROUTE,
      pagePainted: false,
      gestureOccurred: true,
    });
    expect(notPaintedResult.plan.skipReason).not.toBe('save-data');
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('swallows fetch failures and non-ok responses without throwing', async () => {
    const imageUrl = expectedNextImageUrl('page-2');
    const clipUrl = expectedNextClipUrl('page-2');
    const fetcher = vi.fn<Fetcher>((url: string) =>
      url === imageUrl
        ? Promise.resolve(new Response('missing', { status: 404 }))
        : Promise.reject(new Error('network down')),
    );
    const prefetcher = createNextPagePrefetcher({
      fetcher,
      isSaveDataEnabled: () => false,
      isCached: () => Promise.resolve(false),
    });

    const result = await prefetcher.prefetchNextPage({
      route: PAGE_ONE_ROUTE,
      pagePainted: true,
      gestureOccurred: true,
    });
    expect(result.fetched).toEqual([]);
    expect(result.failed.map((resource) => resource.url)).toEqual([imageUrl, clipUrl]);
    expect(result.aborted).toBe(false);
  });

  it('treats a throwing cache probe as not cached and consumes response bodies', async () => {
    const responses: Response[] = [];
    const fetcher = vi.fn<Fetcher>(() => {
      const response = new Response('ok');
      responses.push(response);
      return Promise.resolve(response);
    });
    const prefetcher = createNextPagePrefetcher({
      fetcher,
      isSaveDataEnabled: () => false,
      isCached: () => Promise.reject(new Error('cache unavailable')),
    });

    const result = await prefetcher.prefetchNextPage({
      route: PAGE_ONE_ROUTE,
      pagePainted: true,
      gestureOccurred: true,
    });
    expect(result.fetched).toHaveLength(2);
    expect(responses.every((response) => response.bodyUsed)).toBe(true);
  });

  it('aborts in-flight work on cancel and reports the run as aborted', async () => {
    let rejectFetch: ((error: Error) => void) | null = null;
    const fetcher = vi.fn<Fetcher>(
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((resolve, reject) => {
          rejectFetch = reject;
          init?.signal?.addEventListener('abort', () => {
            reject(new Error('aborted'));
          });
        }),
    );
    const prefetcher = createNextPagePrefetcher({
      fetcher,
      isSaveDataEnabled: () => false,
      isCached: () => Promise.resolve(false),
    });

    const pending = prefetcher.prefetchNextPage({
      route: PAGE_ONE_ROUTE,
      pagePainted: true,
      gestureOccurred: true,
    });
    await vi.waitFor(() => {
      expect(fetcher).toHaveBeenCalledTimes(2);
    });
    prefetcher.cancel();
    const result = await pending;
    expect(result.aborted).toBe(true);
    expect(result.fetched).toEqual([]);
    expect(result.failed).toHaveLength(2);
    expect(rejectFetch).not.toBeNull();
  });

  it('returns an aborted result when cache checks finish after cancel', async () => {
    let resolveCache: ((cached: boolean) => void) | null = null;
    const cachePromise = new Promise<boolean>((resolve) => {
      resolveCache = resolve;
    });
    const fetcher = vi.fn<Fetcher>(() => Promise.resolve(new Response('ok')));
    const prefetcher = createNextPagePrefetcher({
      fetcher,
      isSaveDataEnabled: () => false,
      isCached: () => cachePromise,
    });

    const pending = prefetcher.prefetchNextPage({
      route: PAGE_ONE_ROUTE,
      pagePainted: true,
      gestureOccurred: true,
    });
    await Promise.resolve();
    prefetcher.cancel();
    resolveCache?.(true);
    const result = await pending;
    expect(result.aborted).toBe(true);
    expect(result.fetched).toEqual([]);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('prefetches un-fetched URLs after cancel during cache checks', async () => {
    const cacheResolvers: Array<(cached: boolean) => void> = [];
    const isCached = vi.fn<(url: string) => Promise<boolean>>(() => {
      if (cacheResolvers.length < 2) {
        return new Promise<boolean>((resolve) => {
          cacheResolvers.push(resolve);
        }) as Promise<boolean>;
      }
      return Promise.resolve(false);
    });
    const fetcher = vi.fn<Fetcher>(() => Promise.resolve(new Response('ok')));
    const prefetcher = createNextPagePrefetcher({
      fetcher,
      isSaveDataEnabled: () => false,
      isCached,
    });

    const pending = prefetcher.prefetchNextPage({
      route: PAGE_ONE_ROUTE,
      pagePainted: true,
      gestureOccurred: true,
    });
    await vi.waitFor(() => {
      expect(cacheResolvers).toHaveLength(2);
    });
    prefetcher.cancel();
    for (const resolve of cacheResolvers) {
      resolve(false);
    }
    const aborted = await pending;
    expect(aborted.aborted).toBe(true);
    expect(aborted.fetched).toEqual([]);
    expect(fetcher).not.toHaveBeenCalled();

    const retried = await prefetcher.prefetchNextPage({
      route: PAGE_ONE_ROUTE,
      pagePainted: true,
      gestureOccurred: true,
    });
    expect(retried.aborted).toBe(false);
    expect(retried.fetched).toHaveLength(2);
    expect(retried.failed).toEqual([]);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('does nothing after dispose', async () => {
    const fetcher = vi.fn<Fetcher>(() => Promise.resolve(new Response('ok')));
    const prefetcher = createNextPagePrefetcher({
      fetcher,
      isSaveDataEnabled: () => false,
      isCached: () => Promise.resolve(false),
    });
    prefetcher.dispose();
    const result = await prefetcher.prefetchNextPage({
      route: PAGE_ONE_ROUTE,
      pagePainted: true,
      gestureOccurred: true,
    });
    expect(result.aborted).toBe(true);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('uses navigator Save-Data, Cache Storage and global fetch defaults', async () => {
    const imageUrl = expectedNextImageUrl('page-2');
    const clipUrl = expectedNextClipUrl('page-2');
    const fetchMock = vi.fn<Fetcher>(() => Promise.resolve(new Response('ok')));
    const cacheMatch = vi.fn<(url: string) => Promise<Response | undefined>>((url: string) =>
      Promise.resolve(url.endsWith(`${imageUrl}`) ? new Response('cached') : undefined),
    );
    vi.stubGlobal('navigator', { connection: { saveData: true } });
    vi.stubGlobal('caches', { match: cacheMatch });
    vi.stubGlobal('fetch', fetchMock);

    const saveDataPrefetcher = createNextPagePrefetcher();
    const saveDataResult = await saveDataPrefetcher.prefetchNextPage({
      route: PAGE_ONE_ROUTE,
      pagePainted: true,
      gestureOccurred: true,
    });
    expect(saveDataResult.plan.skipReason).toBe('save-data');
    expect(fetchMock).not.toHaveBeenCalled();

    vi.stubGlobal('navigator', { connection: { saveData: false } });
    const prefetcher = createNextPagePrefetcher();
    const result = await prefetcher.prefetchNextPage({
      route: PAGE_ONE_ROUTE,
      pagePainted: true,
      gestureOccurred: true,
    });
    expect(result.plan.skippedResources).toMatchObject([
      { resource: { url: imageUrl }, reason: 'cached' },
    ]);
    expect(fetchMock).toHaveBeenCalledWith(clipUrl, expect.objectContaining({ method: 'GET' }));
    expect(cacheMatch).toHaveBeenCalledWith(expect.stringMatching(/\/art\/.*page-2\.webp$/));
  });

  it('treats a failing default Cache Storage probe as not cached', async () => {
    const fetcher = vi.fn<Fetcher>(() => Promise.resolve(new Response('ok')));
    vi.stubGlobal('caches', {
      match: () => Promise.reject(new Error('cache storage denied')),
    });
    const prefetcher = createNextPagePrefetcher({
      fetcher,
      isSaveDataEnabled: () => false,
    });
    const result = await prefetcher.prefetchNextPage({
      route: PAGE_ONE_ROUTE,
      pagePainted: true,
      gestureOccurred: true,
    });
    expect(result.fetched).toHaveLength(2);
  });

  it('exposes the final page count used by the planner', () => {
    expect(STORY_PAGE_COUNT).toBe(8);
  });
});

interface FakeElement {
  querySelector(selector: string): FakeElement | null;
}

class FakeImageElement extends EventTarget {
  complete = false;
}

function createParentNode(root: FakeElement): ParentNode {
  return root as unknown as ParentNode;
}

function createFakeImage(complete: boolean): FakeImageElement {
  const image = new FakeImageElement();
  image.complete = complete;
  return image;
}

function createStage(options: {
  readonly fallback?: FakeElement;
  readonly image?: FakeImageElement;
}): FakeElement {
  return {
    querySelector(selector: string): FakeElement | null {
      if (selector === '[data-painted-fallback]') {
        return options.fallback ?? null;
      }
      if (selector === '.painted-stage__image') {
        return (options.image ?? null) as unknown as FakeElement | null;
      }
      return null;
    },
  };
}

function createRoot(options: {
  readonly storyView?: FakeElement | null;
  readonly stage?: FakeElement | null;
}): ParentNode {
  const defaultStoryView: FakeElement = {
    querySelector(selector: string): FakeElement | null {
      if (selector === '.painted-stage') {
        return options.stage ?? null;
      }
      return null;
    },
  };
  const root: FakeElement = {
    querySelector(selector: string): FakeElement | null {
      if (selector === '.story-view') {
        return options.storyView === undefined ? defaultStoryView : options.storyView;
      }
      return null;
    },
  };
  return createParentNode(root);
}

describe('waitForStoryPagePainted', () => {
  beforeEach(() => {
    vi.stubGlobal('HTMLImageElement', FakeImageElement);
    let frameId = 0;
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      frameId += 1;
      callback(0);
      return frameId;
    });
    vi.stubGlobal('cancelAnimationFrame', vi.fn<(handle: number) => void>());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('resolves false immediately for an already aborted signal', async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(waitForStoryPagePainted(createRoot({}), controller.signal)).resolves.toBe(false);
  });

  it('resolves false when the story view is no longer mounted', async () => {
    await expect(waitForStoryPagePainted(createRoot({ storyView: null }))).resolves.toBe(false);
  });

  it('resolves true for token stages without painted art', async () => {
    await expect(waitForStoryPagePainted(createRoot({ stage: null }))).resolves.toBe(true);
  });

  it('resolves true when the painted stage fell back after an image error', async () => {
    const stage = createStage({ fallback: {}, image: createFakeImage(false) });
    await expect(waitForStoryPagePainted(createRoot({ stage }))).resolves.toBe(true);
  });

  it('resolves true when a non-image element is present', async () => {
    const root: FakeElement = {
      querySelector(selector: string): FakeElement | null {
        if (selector === '.story-view') {
          return {
            querySelector(stageSelector: string): FakeElement | null {
              if (stageSelector === '.painted-stage') {
                return {
                  querySelector() {
                    return {};
                  },
                };
              }
              return null;
            },
          };
        }
        return null;
      },
    };
    await expect(waitForStoryPagePainted(createParentNode(root))).resolves.toBe(true);
  });

  it('waits for a pending painted image load event before resolving', async () => {
    const image = createFakeImage(false);
    const stage = createStage({ image });
    const pending = waitForStoryPagePainted(createRoot({ stage }));
    let settled = false;
    void pending.then(() => {
      settled = true;
    });
    await Promise.resolve();
    expect(settled).toBe(false);
    image.dispatchEvent(new Event('load'));
    await expect(pending).resolves.toBe(true);
  });

  it('resolves after an image error event', async () => {
    const image = createFakeImage(false);
    const stage = createStage({ image });
    const pending = waitForStoryPagePainted(createRoot({ stage }));
    image.dispatchEvent(new Event('error'));
    await expect(pending).resolves.toBe(true);
  });

  it('resolves true for an already complete painted image', async () => {
    const image = createFakeImage(true);
    const stage = createStage({ image });
    await expect(waitForStoryPagePainted(createRoot({ stage }))).resolves.toBe(true);
  });

  it('resolves false when aborted while waiting for the painted image', async () => {
    const image = createFakeImage(false);
    const stage = createStage({ image });
    const controller = new AbortController();
    const pending = waitForStoryPagePainted(createRoot({ stage }), controller.signal);
    controller.abort();
    await expect(pending).resolves.toBe(false);
    image.complete = true;
    image.dispatchEvent(new Event('load'));
  });

  it('resolves true when animation frames are unavailable', async () => {
    vi.stubGlobal('requestAnimationFrame', undefined);
    await expect(waitForStoryPagePainted(createRoot({ stage: null }))).resolves.toBe(true);
  });
});
