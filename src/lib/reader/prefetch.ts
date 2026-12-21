import { STORY_PAGE_COUNT, storyPageId } from '../book/index.ts';
import { resolveClipUrl } from './audio.ts';
import type { LibraryStory } from './library.ts';
import { findLibraryStory, LIBRARY_STORIES } from './library.ts';
import { findStoryNarration, getPageSentences } from './narration.ts';
import { getPaintedArtSceneForPage } from './painted-art.ts';
import type { ReaderRoute } from './routes.ts';

export type PrefetchResourceKind = 'painted-webp' | 'first-narration-clip';

export type NextPagePrefetchSkipReason =
  | 'not-story-route'
  | 'not-painted'
  | 'no-gesture'
  | 'save-data'
  | 'final-story-page'
  | 'unknown-story'
  | 'missing-next-page'
  | 'no-targets'
  | 'all-cached-or-in-flight';

export type PrefetchResourceSkipReason = 'cached' | 'in-flight' | 'already-attempted';

export interface NextPagePrefetchResource {
  readonly kind: PrefetchResourceKind;
  readonly storyId: string;
  readonly pageId: string;
  readonly url: string;
}

export interface SkippedPrefetchResource {
  readonly resource: NextPagePrefetchResource;
  readonly reason: PrefetchResourceSkipReason;
}

export interface NextPagePrefetchInput {
  readonly route: ReaderRoute;
  readonly pagePainted: boolean;
  readonly gestureOccurred: boolean;
  readonly saveDataEnabled: boolean;
  readonly cachedUrls?: ReadonlySet<string>;
  readonly inFlightUrls?: ReadonlySet<string>;
  readonly attemptedUrls?: ReadonlySet<string>;
}

export interface NextPagePrefetchDependencies {
  readonly findStory?: (storyId: string) => LibraryStory | undefined;
  readonly getPaintedImage?: (storyId: string, pageId: string) => string | null;
  readonly getFirstNarrationClip?: (storyId: string, pageId: string) => string | null;
}

export interface NextPagePrefetchPlan {
  readonly status: 'planned' | 'skipped';
  readonly skipReason: NextPagePrefetchSkipReason | null;
  readonly currentPageId: string | null;
  readonly nextPageId: string | null;
  readonly resources: readonly NextPagePrefetchResource[];
  readonly skippedResources: readonly SkippedPrefetchResource[];
}

export interface NextPagePrefetchRunInput {
  readonly route: ReaderRoute;
  readonly pagePainted: boolean;
  readonly gestureOccurred: boolean;
}

export interface NextPagePrefetchRunResult {
  readonly plan: NextPagePrefetchPlan;
  readonly fetched: readonly NextPagePrefetchResource[];
  readonly failed: readonly NextPagePrefetchResource[];
  readonly aborted: boolean;
}

export interface NextPagePrefetcherOptions {
  readonly fetcher?: (input: string, init?: RequestInit) => Promise<Response>;
  readonly isSaveDataEnabled?: () => boolean;
  readonly isCached?: (url: string) => Promise<boolean>;
  readonly dependencies?: NextPagePrefetchDependencies;
}

export interface NextPagePrefetcher {
  prefetchNextPage(input: NextPagePrefetchRunInput): Promise<NextPagePrefetchRunResult>;
  cancel(): void;
  dispose(): void;
}

interface NetworkInformationLike {
  readonly saveData?: boolean;
}

interface NavigatorConnectionLike {
  readonly connection?: NetworkInformationLike;
}

function defaultFindStory(storyId: string): LibraryStory | undefined {
  return findLibraryStory(LIBRARY_STORIES, storyId);
}

function defaultGetPaintedImage(storyId: string, pageId: string): string | null {
  const scene = getPaintedArtSceneForPage(storyId, pageId);
  return scene === null ? null : scene.image;
}

function defaultGetFirstNarrationClip(storyId: string, pageId: string): string | null {
  const narration = findStoryNarration(storyId);
  const firstSentence = getPageSentences(narration, pageId)[0];
  return firstSentence === undefined ? null : resolveClipUrl(firstSentence.clip);
}

/** Reads the Save-Data hint with feature detection; a missing hint is treated as off. */
export function isSaveDataEnabled(connection: NetworkInformationLike | undefined): boolean {
  return connection?.saveData === true;
}

function readNavigatorSaveData(): boolean {
  if (typeof navigator === 'undefined') {
    return false;
  }
  const candidate = navigator as Navigator & NavigatorConnectionLike;
  return isSaveDataEnabled(candidate.connection);
}

function skippedPlan(
  skipReason: NextPagePrefetchSkipReason,
  currentPageId: string | null,
  nextPageId: string | null,
  skippedResources: readonly SkippedPrefetchResource[] = [],
): NextPagePrefetchPlan {
  return {
    status: 'skipped',
    skipReason,
    currentPageId,
    nextPageId,
    resources: [],
    skippedResources,
  };
}

/**
 * Pure next-page prefetch planner. Resolves only the next story page's painted
 * WebP and first narration clip for the current story, applying the paint,
 * gesture, Save-Data, final-page, cache and in-flight guards. Returns explicit
 * skip details so tests and runtime callers can verify every guard.
 */
export function planNextPagePrefetch(
  input: NextPagePrefetchInput,
  dependencies: NextPagePrefetchDependencies = {},
): NextPagePrefetchPlan {
  if (input.route.kind !== 'story') {
    return skippedPlan('not-story-route', null, null);
  }

  const { route } = input;
  const currentPageId = route.pageId;
  const nextPageId = route.pageNumber < STORY_PAGE_COUNT ? storyPageId(route.pageNumber + 1) : null;

  if (!input.pagePainted) {
    return skippedPlan('not-painted', currentPageId, nextPageId);
  }
  if (!input.gestureOccurred) {
    return skippedPlan('no-gesture', currentPageId, nextPageId);
  }
  if (input.saveDataEnabled) {
    return skippedPlan('save-data', currentPageId, nextPageId);
  }
  if (nextPageId === null) {
    return skippedPlan('final-story-page', currentPageId, null);
  }

  const story = (dependencies.findStory ?? defaultFindStory)(route.storyId);
  if (story === undefined) {
    return skippedPlan('unknown-story', currentPageId, nextPageId);
  }
  const nextPage = story.manifest.pages.find(
    (page) => page.id === nextPageId && page.kind === 'story',
  );
  if (nextPage === undefined) {
    return skippedPlan('missing-next-page', currentPageId, nextPageId);
  }

  const resources: NextPagePrefetchResource[] = [];
  const imageUrl = (dependencies.getPaintedImage ?? defaultGetPaintedImage)(
    route.storyId,
    nextPageId,
  );
  if (imageUrl !== null && imageUrl.length > 0) {
    resources.push({
      kind: 'painted-webp',
      storyId: route.storyId,
      pageId: nextPageId,
      url: imageUrl,
    });
  }
  const clipUrl = (dependencies.getFirstNarrationClip ?? defaultGetFirstNarrationClip)(
    route.storyId,
    nextPageId,
  );
  if (clipUrl !== null && clipUrl.length > 0) {
    resources.push({
      kind: 'first-narration-clip',
      storyId: route.storyId,
      pageId: nextPageId,
      url: clipUrl,
    });
  }

  if (resources.length === 0) {
    return skippedPlan('no-targets', currentPageId, nextPageId);
  }

  const plannedResources: NextPagePrefetchResource[] = [];
  const skippedResources: SkippedPrefetchResource[] = [];
  for (const resource of resources) {
    let skipReason: PrefetchResourceSkipReason | null = null;
    if (input.cachedUrls?.has(resource.url) === true) {
      skipReason = 'cached';
    } else if (input.inFlightUrls?.has(resource.url) === true) {
      skipReason = 'in-flight';
    } else if (input.attemptedUrls?.has(resource.url) === true) {
      skipReason = 'already-attempted';
    }

    if (skipReason === null) {
      plannedResources.push(resource);
    } else {
      skippedResources.push({ resource, reason: skipReason });
    }
  }

  if (plannedResources.length === 0) {
    return skippedPlan('all-cached-or-in-flight', currentPageId, nextPageId, skippedResources);
  }

  return {
    status: 'planned',
    skipReason: null,
    currentPageId,
    nextPageId,
    resources: plannedResources,
    skippedResources,
  };
}

async function defaultIsCached(url: string): Promise<boolean> {
  if (typeof caches === 'undefined') {
    return false;
  }
  try {
    const base = typeof location === 'undefined' ? 'http://localhost/' : location.href;
    const absoluteUrl = new URL(url, base).href;
    return (await caches.match(absoluteUrl)) !== undefined;
  } catch {
    return false;
  }
}

function defaultFetcher(input: string, init?: RequestInit): Promise<Response> {
  return fetch(input, init);
}

/**
 * Creates a deduplicating next-page prefetcher for the reader lifecycle.
 * At most one warm fetch is attempted per resource; cached and in-flight URLs
 * are skipped, cancellation aborts work, and every failure is swallowed.
 */
export function createNextPagePrefetcher(
  options: NextPagePrefetcherOptions = {},
): NextPagePrefetcher {
  const fetcher = options.fetcher ?? defaultFetcher;
  const readSaveData = options.isSaveDataEnabled ?? readNavigatorSaveData;
  const isCached = options.isCached ?? defaultIsCached;
  const dependencies = options.dependencies ?? {};
  const inFlight = new Set<string>();
  const attempted = new Set<string>();
  let activeController: AbortController | null = null;
  let runVersion = 0;
  let disposed = false;

  function cancel(): void {
    runVersion += 1;
    activeController?.abort();
    activeController = null;
  }

  async function checkCached(url: string): Promise<boolean> {
    try {
      return await isCached(url);
    } catch {
      return false;
    }
  }

  async function prefetchNextPage(
    input: NextPagePrefetchRunInput,
  ): Promise<NextPagePrefetchRunResult> {
    const abortController = new AbortController();
    activeController?.abort();
    activeController = abortController;
    const version = runVersion + 1;
    runVersion = version;
    const { signal } = abortController;

    const baseInput: NextPagePrefetchInput = {
      route: input.route,
      pagePainted: input.pagePainted,
      gestureOccurred: input.gestureOccurred,
      saveDataEnabled: readSaveData(),
      inFlightUrls: inFlight,
      attemptedUrls: attempted,
    };
    const preliminary = planNextPagePrefetch(baseInput, dependencies);
    if (preliminary.status === 'skipped') {
      if (version === runVersion) {
        activeController = null;
      }
      return { plan: preliminary, fetched: [], failed: [], aborted: false };
    }

    const candidates = preliminary.resources;
    for (const resource of candidates) {
      inFlight.add(resource.url);
    }

    const cachedUrls = new Set<string>();
    await Promise.all(
      candidates.map(async (resource) => {
        if (await checkCached(resource.url)) {
          cachedUrls.add(resource.url);
        }
      }),
    );

    for (const url of cachedUrls) {
      inFlight.delete(url);
      attempted.delete(url);
    }

    const aborted = disposed || signal.aborted || version !== runVersion;
    if (aborted) {
      for (const resource of candidates) {
        inFlight.delete(resource.url);
      }
      if (version === runVersion) {
        activeController = null;
      }
      const skippedResources: SkippedPrefetchResource[] = [
        ...[...cachedUrls].map((url) => {
          const resource = candidates.find((candidate) => candidate.url === url);
          return {
            resource:
              resource ??
              ({
                kind: 'painted-webp',
                storyId: input.route.kind === 'story' ? input.route.storyId : '',
                pageId: preliminary.nextPageId ?? '',
                url,
              } satisfies NextPagePrefetchResource),
            reason: 'cached' as const,
          };
        }),
        ...preliminary.skippedResources,
      ];
      const skippedPlanResult = skippedPlan(
        'all-cached-or-in-flight',
        preliminary.currentPageId,
        preliminary.nextPageId,
        skippedResources,
      );
      return { plan: skippedPlanResult, fetched: [], failed: [], aborted: true };
    }

    const toFetch = candidates.filter((resource) => !cachedUrls.has(resource.url));
    const cachedSkipped: SkippedPrefetchResource[] = candidates
      .filter((resource) => cachedUrls.has(resource.url))
      .map((resource) => ({ resource, reason: 'cached' as const }));
    const skippedResources = [...cachedSkipped, ...preliminary.skippedResources];
    const plan: NextPagePrefetchPlan =
      toFetch.length === 0
        ? skippedPlan(
            'all-cached-or-in-flight',
            preliminary.currentPageId,
            preliminary.nextPageId,
            skippedResources,
          )
        : {
            ...preliminary,
            resources: toFetch,
            skippedResources,
          };

    const fetched: NextPagePrefetchResource[] = [];
    const failed: NextPagePrefetchResource[] = [];
    await Promise.all(
      toFetch.map(async (resource) => {
        attempted.add(resource.url);
        try {
          const response = await fetcher(resource.url, {
            cache: 'default',
            credentials: 'same-origin',
            method: 'GET',
            signal,
          });
          if (response.ok) {
            await response.arrayBuffer();
            fetched.push(resource);
          } else {
            failed.push(resource);
          }
        } catch {
          failed.push(resource);
        } finally {
          inFlight.delete(resource.url);
        }
      }),
    );

    const wasAborted = disposed || signal.aborted || version !== runVersion;
    if (version === runVersion) {
      activeController = null;
    }
    return { plan, fetched, failed, aborted: wasAborted };
  }

  function dispose(): void {
    disposed = true;
    cancel();
  }

  return { prefetchNextPage, cancel, dispose };
}

function paintedStageReady(stage: Element): boolean {
  if (stage.querySelector('[data-painted-fallback]') !== null) {
    return true;
  }
  const image = stage.querySelector('.painted-stage__image');
  if (!(image instanceof HTMLImageElement)) {
    return true;
  }
  return image.complete;
}

/**
 * Resolves true once the current story page's painted stage has finished
 * loading (or fallen back), after two animation frames so the paint settles.
 * Resolves false on abort or when the story view is no longer mounted.
 */
export function waitForStoryPagePainted(root: ParentNode, signal?: AbortSignal): Promise<boolean> {
  return new Promise((resolve) => {
    if (signal?.aborted === true) {
      resolve(false);
      return;
    }
    let settled = false;
    let firstFrame = 0;
    let secondFrame = 0;
    const cleanupCallbacks: (() => void)[] = [];

    const finish = (painted: boolean): void => {
      if (settled) {
        return;
      }
      settled = true;
      if (firstFrame !== 0) {
        cancelAnimationFrame(firstFrame);
      }
      if (secondFrame !== 0) {
        cancelAnimationFrame(secondFrame);
      }
      for (const cleanup of cleanupCallbacks) {
        cleanup();
      }
      resolve(painted);
    };

    const handleAbort = (): void => finish(false);
    signal?.addEventListener('abort', handleAbort, { once: true });
    cleanupCallbacks.push(() => signal?.removeEventListener('abort', handleAbort));

    const afterPaintFrames = (): void => {
      if (settled) {
        return;
      }
      if (typeof requestAnimationFrame === 'undefined') {
        finish(true);
        return;
      }
      firstFrame = requestAnimationFrame(() => {
        firstFrame = 0;
        secondFrame = requestAnimationFrame(() => {
          secondFrame = 0;
          finish(true);
        });
      });
    };

    const evaluate = (): void => {
      if (settled) {
        return;
      }
      const view = root.querySelector('.story-view');
      if (view === null) {
        finish(false);
        return;
      }
      const stage = view.querySelector('.painted-stage');
      if (stage === null || paintedStageReady(stage)) {
        afterPaintFrames();
        return;
      }
      const image = stage.querySelector('.painted-stage__image');
      if (!(image instanceof HTMLImageElement)) {
        afterPaintFrames();
        return;
      }
      const handleImageEvent = (): void => {
        removeListeners();
        afterPaintFrames();
      };
      const removeListeners = (): void => {
        image.removeEventListener('load', handleImageEvent);
        image.removeEventListener('error', handleImageEvent);
      };
      image.addEventListener('load', handleImageEvent);
      image.addEventListener('error', handleImageEvent);
      cleanupCallbacks.push(removeListeners);
    };

    evaluate();
  });
}
