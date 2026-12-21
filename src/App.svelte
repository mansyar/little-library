<script lang="ts">
  import { onMount, tick } from 'svelte';
  import './styles/reader.css';
  import './styles/grown-ups.css';
  import CoverView from './components/reader/CoverView.svelte';
  import EndView from './components/reader/EndView.svelte';
  import GrownUpsView from './components/reader/GrownUpsView.svelte';
  import LibraryView from './components/reader/LibraryView.svelte';
  import NotFoundView from './components/reader/NotFoundView.svelte';
  import OrientationGate from './components/reader/OrientationGate.svelte';
  import PwaUpdateNotice from './components/reader/PwaUpdateNotice.svelte';
  import StoryPageView from './components/reader/StoryPageView.svelte';
  import {
    DEFAULT_CALM_STATE,
    createMotionTransitionRunner,
  } from './components/reader/motion-runtime.ts';
  import { END_PAGE_ID, StoryAudioManifestSchema } from './lib/book/index.ts';
  import type { NarrationSentence, StoryAudioManifest } from './lib/book/index.ts';
  import { buildGrownUpsContent } from './lib/grown-ups/index.ts';
  import { createCalmMode, createMotionLifecycle } from './lib/motion/index.ts';
  import type { CalmState } from './lib/motion/index.ts';
  import { isPortraitViewport } from './lib/pwa/index.ts';
  import type {
    AudioController,
    AudioControllerSnapshot,
    AudioMixController,
    LibraryStory,
    NarrationControlsView,
    NextPagePrefetcher,
    ProgressStorage,
    ReaderRoute,
    SoundStorage,
  } from './lib/reader/index.ts';
  import {
    IDLE_AUDIO_SNAPSHOT,
    LIBRARY_STORIES,
    clearReaderProgress,
    createAudioController,
    createAudioMixController,
    createNextPagePrefetcher,
    findLibraryStory,
    findStoryNarration,
    formatPageIndicator,
    getBrowserSoundStorage,
    getContinueReadingTarget,
    getEndPage,
    getPageSentences,
    getStoryPage,
    getStoryPageNavigation,
    hrefForRoute,
    isSwipeBlockedTarget,
    matchRouteInLibrary,
    needsCanonicalReplace,
    parseRoute,
    pushRoute,
    readSoundPreference,
    recordReaderProgress,
    replaceRoute,
    resolveKeyboardNavigation,
    resolveSwipeDirection,
    waitForStoryPagePainted,
    writeSoundPreference,
  } from './lib/reader/index.ts';
  import { UI_STRINGS } from './lib/ui-strings.ts';

  interface SwipeStart {
    readonly pointerId: number;
    readonly x: number;
    readonly y: number;
  }

  interface NarrationTarget {
    readonly pageId: string;
    readonly sentences: readonly NarrationSentence[];
  }

  function readProgressStorage(): ProgressStorage | null {
    if (typeof window === 'undefined') {
      return null;
    }
    try {
      return window.localStorage;
    } catch {
      return null;
    }
  }

  function resolveRouteFromPathname(pathname: string): ReaderRoute {
    return matchRouteInLibrary(parseRoute(pathname), LIBRARY_STORIES);
  }

  function resolveInitialRoute(): ReaderRoute {
    if (typeof window === 'undefined') {
      return { kind: 'library', path: '/' };
    }
    return resolveRouteFromPathname(window.location.pathname);
  }

  function saveProgressForRoute(next: ReaderRoute): void {
    if (next.kind === 'story') {
      recordReaderProgress(readProgressStorage(), next.storyId, next.pageId);
    } else if (next.kind === 'end') {
      recordReaderProgress(readProgressStorage(), next.storyId, END_PAGE_ID);
    }
  }

  function titleForRoute(current: ReaderRoute, story: LibraryStory | undefined): string {
    switch (current.kind) {
      case 'library':
        return UI_STRINGS.documentTitles.library;
      case 'cover':
        return story === undefined
          ? UI_STRINGS.documentTitles.library
          : UI_STRINGS.documentTitles.cover(story.title);
      case 'story':
        return story === undefined
          ? UI_STRINGS.documentTitles.notFound
          : UI_STRINGS.documentTitles.storyPage(
              story.title,
              formatPageIndicator(current.pageNumber),
            );
      case 'end':
        return story === undefined
          ? UI_STRINGS.documentTitles.notFound
          : UI_STRINGS.documentTitles.end(story.title);
      case 'grown-ups':
        return UI_STRINGS.documentTitles.grownUps;
      case 'not-found':
        return UI_STRINGS.documentTitles.notFound;
    }
  }

  function narrationTargetForRoute(current: ReaderRoute): NarrationTarget | null {
    if (current.kind !== 'cover' && current.kind !== 'story' && current.kind !== 'end') {
      return null;
    }
    const pageId =
      current.kind === 'cover' ? 'cover' : current.kind === 'story' ? current.pageId : END_PAGE_ID;
    const narration = findStoryNarration(current.storyId);
    return { pageId, sentences: getPageSentences(narration, pageId) };
  }

  // The story audio manifest is loaded with the same eager raw-glob pattern
  // as narration manifests; a parse failure leaves the mix disabled silently.
  const storyAudioModules: Readonly<Record<string, unknown>> = import.meta.glob(
    '../stories/tortoise-and-hare/audio.json',
    { eager: true, query: '?raw', import: 'default' },
  );

  function loadStoryAudioManifest(): StoryAudioManifest | null {
    const moduleValue: unknown = Object.values(storyAudioModules)[0];
    let parsed: unknown = moduleValue;
    if (typeof moduleValue === 'string') {
      try {
        parsed = JSON.parse(moduleValue) as unknown;
      } catch {
        return null;
      }
    }
    const result = StoryAudioManifestSchema.safeParse(parsed);
    return result.success ? result.data : null;
  }

  function startBedForTarget(pageId: string): void {
    const mix = audioMix;
    if (mix === null) {
      return;
    }
    const snapshot = mix.getSnapshot();
    if (
      snapshot.pageId === pageId &&
      (snapshot.status === 'playing' || snapshot.status === 'loading')
    ) {
      return;
    }
    mix.playView(pageId);
  }

  function syncNarrationForRoute(next: ReaderRoute): void {
    // Bed policy mirrors narration auto-play: story and end routes start
    // their bed only after a gesture unlock; cover and every other route
    // stay silent. `playView` crossfades from any previous bed.
    const mix = audioMix;
    const controller = audioController;
    if (!portrait && (next.kind === 'story' || next.kind === 'end')) {
      if (controller !== null && controller.unlocked && !controller.muted) {
        mix?.playView(next.kind === 'end' ? END_PAGE_ID : next.pageId);
      } else {
        mix?.stopAll();
      }
    } else {
      mix?.stopAll();
    }
    if (controller === null) {
      return;
    }
    controller.stop();
    if (portrait || next.kind !== 'story') {
      return;
    }
    const target = narrationTargetForRoute(next);
    if (target === null || target.sentences.length === 0) {
      return;
    }
    if (!controller.unlocked || controller.muted) {
      return;
    }
    void controller.playPage(target.pageId, target.sentences);
  }

  function handleStartStory(): void {
    audioController?.unlock();
    void audioMix?.unlock();
  }

  function handleListen(): void {
    const controller = audioController;
    if (controller === null || controller.muted) {
      return;
    }
    controller.unlock();
    void audioMix?.unlock();
    const snapshot = controller.getSnapshot();
    if (snapshot.state === 'playing' || snapshot.state === 'loading') {
      controller.pause();
      return;
    }
    if (snapshot.state === 'paused') {
      void controller.resume();
      return;
    }
    const target = narrationTargetForRoute(activeRoute);
    if (target === null || target.sentences.length === 0) {
      return;
    }
    startBedForTarget(target.pageId);
    void controller.playPage(target.pageId, target.sentences);
  }

  function handleReplay(): void {
    const controller = audioController;
    if (controller === null || controller.muted) {
      return;
    }
    controller.unlock();
    void audioMix?.unlock();
    const target = narrationTargetForRoute(activeRoute);
    if (target === null || target.sentences.length === 0) {
      return;
    }
    startBedForTarget(target.pageId);
    if (controller.activePageId === target.pageId) {
      void controller.replayPage();
      return;
    }
    void controller.playPage(target.pageId, target.sentences);
  }

  function handleToggleSound(): void {
    const controller = audioController;
    if (controller === null) {
      return;
    }
    const nextMuted = controller.toggleMuted();
    audioMix?.setMuted(nextMuted);
    writeSoundPreference(soundStorage, !nextMuted);
  }

  const initialRoute = resolveInitialRoute();
  let route = $state<ReaderRoute>(initialRoute);
  let committedHref = hrefForRoute(initialRoute);
  let portrait = $state(false);
  let swipeStart: SwipeStart | null = null;
  let routeViewEl = $state<HTMLElement | null>(null);
  let calmState = $state<CalmState>(DEFAULT_CALM_STATE);
  let calmController: ReturnType<typeof createCalmMode> | null = null;
  let hasMountedRoute = false;
  let navigationVersion = 0;
  const routeRunner = createMotionTransitionRunner();
  let audioSnapshot = $state<AudioControllerSnapshot>(IDLE_AUDIO_SNAPSHOT);
  let audioController: AudioController | null = null;
  let audioMix: AudioMixController | null = null;
  let soundStorage: SoundStorage | null = null;
  let gestureOccurred = $state(false);
  let nextPagePrefetcher: NextPagePrefetcher | null = null;
  let prefetchVersion = 0;

  const grownUpsContent = buildGrownUpsContent(LIBRARY_STORIES.map((story) => story.manifest));

  const soundEnabled = $derived(!audioSnapshot.muted);
  const audioUnlocked = $derived(audioSnapshot.unlocked);
  const activeRoute = $derived(matchRouteInLibrary(route, LIBRARY_STORIES));
  const activeStory = $derived(
    activeRoute.kind === 'cover' || activeRoute.kind === 'story' || activeRoute.kind === 'end'
      ? findLibraryStory(LIBRARY_STORIES, activeRoute.storyId)
      : undefined,
  );
  const storyPage = $derived(
    activeRoute.kind === 'story' && activeStory !== undefined
      ? getStoryPage(activeStory.manifest, activeRoute.pageNumber)
      : undefined,
  );
  const endPage = $derived(
    activeStory === undefined ? undefined : getEndPage(activeStory.manifest),
  );
  const continueTarget = $derived(
    activeRoute.kind === 'cover' && activeStory !== undefined
      ? getContinueReadingTarget(LIBRARY_STORIES, activeStory.id, readProgressStorage())
      : null,
  );
  const activeNarrationTarget = $derived(narrationTargetForRoute(activeRoute));
  const activeNarrationSentences = $derived(
    activeNarrationTarget === null ? [] : activeNarrationTarget.sentences,
  );
  const activeNarrationPageId = $derived(
    activeNarrationTarget === null ? null : activeNarrationTarget.pageId,
  );
  const activeCurrentSentenceId = $derived(
    audioSnapshot.activePageId === activeNarrationPageId ? audioSnapshot.currentSentenceId : null,
  );
  const activeCurrentWordIndex = $derived(
    audioSnapshot.activePageId === activeNarrationPageId ? audioSnapshot.currentWordIndex : -1,
  );
  const narrationView = $derived<NarrationControlsView>({
    available: activeNarrationSentences.length > 0,
    snapshot: audioSnapshot,
    onListen: handleListen,
    onReplay: handleReplay,
    onToggleSound: handleToggleSound,
  });

  $effect(() => {
    if (typeof document === 'undefined') {
      return;
    }
    document.title = titleForRoute(activeRoute, activeStory);
  });

  $effect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') {
      return;
    }
    const routeForPrefetch = activeRoute;
    const viewElement = routeViewEl;
    const currentPage = storyPage;
    const canWarmNextPage = gestureOccurred && audioUnlocked;
    const version = prefetchVersion + 1;
    prefetchVersion = version;
    if (nextPagePrefetcher === null) {
      nextPagePrefetcher = createNextPagePrefetcher();
    }
    const prefetcher = nextPagePrefetcher;
    const abortController = new AbortController();

    if (
      routeForPrefetch.kind !== 'story' ||
      currentPage === undefined ||
      viewElement === null ||
      !canWarmNextPage
    ) {
      return () => {
        abortController.abort();
      };
    }

    void tick()
      .then(() => {
        if (version !== prefetchVersion || abortController.signal.aborted) {
          return undefined;
        }
        return waitForStoryPagePainted(viewElement, abortController.signal).then((painted) => {
          if (!painted || version !== prefetchVersion || abortController.signal.aborted) {
            return undefined;
          }
          return prefetcher.prefetchNextPage({
            route: routeForPrefetch,
            pagePainted: true,
            gestureOccurred: canWarmNextPage,
          });
        });
      })
      .catch(() => undefined);

    return () => {
      abortController.abort();
      prefetcher.cancel();
    };
  });

  function focusMainContent(): void {
    void tick().then(() => {
      const main = document.getElementById('reader-main');
      if (main instanceof HTMLElement) {
        main.focus({ preventScroll: true });
      }
    });
  }

  function syncViewportOrientation(): void {
    const next = isPortraitViewport({ height: window.innerHeight, width: window.innerWidth });
    if (next === portrait) {
      return;
    }
    const wasPortrait = portrait;
    portrait = next;
    if (next) {
      swipeStart = null;
      audioController?.pause();
      audioMix?.setSuspended(true);
      return;
    }
    if (wasPortrait) {
      if (document.visibilityState !== 'hidden') {
        audioMix?.setSuspended(false);
      }
      focusMainContent();
    }
  }

  function handleToggleCalm(): void {
    if (calmController === null) {
      return;
    }
    calmController.setInAppCalm(!calmState.inAppCalm);
  }

  function applyCalmState(state: CalmState): void {
    calmState = state;
    document.documentElement.dataset.calm = state.calm ? 'true' : 'false';
    routeRunner.setCalm(state.calm);
  }

  function completeNavigation(next: ReaderRoute, focus: boolean): void {
    navigationVersion += 1;
    routeRunner.settle();
    route = next;
    committedHref = hrefForRoute(next);
    saveProgressForRoute(next);
    if (focus && !portrait) {
      window.scrollTo(0, 0);
      focusMainContent();
    }
    syncNarrationForRoute(next);
    if (portrait) {
      return;
    }
    const version = navigationVersion;
    void tick().then(() => {
      if (
        version !== navigationVersion ||
        portrait ||
        !hasMountedRoute ||
        routeViewEl === null ||
        calmController === null ||
        next.kind === 'grown-ups'
      ) {
        return;
      }
      routeRunner.playEnter(routeViewEl);
    });
  }

  function navigateTo(next: ReaderRoute): void {
    const nextHref = hrefForRoute(next);
    if (next.kind !== 'not-found' && nextHref === committedHref) {
      return;
    }
    pushRoute(window.history, next);
    completeNavigation(next, true);
  }

  function handleDocumentClick(event: MouseEvent): void {
    if (
      portrait ||
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    const target = event.target;
    if (!(target instanceof Element)) {
      return;
    }

    const anchor = target.closest('a[href]');
    if (!(anchor instanceof HTMLAnchorElement)) {
      return;
    }
    if (anchor.hasAttribute('download')) {
      return;
    }

    const anchorTarget = anchor.getAttribute('target');
    if (anchorTarget !== null && anchorTarget !== '' && anchorTarget !== '_self') {
      return;
    }

    const rawHref = anchor.getAttribute('href');
    if (rawHref === null || rawHref.startsWith('#')) {
      return;
    }

    const url = new URL(anchor.href, window.location.href);
    if (url.origin !== window.location.origin || url.hash.length > 0) {
      return;
    }

    const parsed = resolveRouteFromPathname(url.pathname);
    event.preventDefault();

    if (anchor.hasAttribute('data-read-again')) {
      const storyId = anchor.dataset.storyId;
      if (storyId !== undefined && parsed.kind === 'cover' && parsed.storyId === storyId) {
        clearReaderProgress(readProgressStorage(), storyId);
      }
    }

    navigateTo(parsed);
  }

  function handleKeydown(event: KeyboardEvent): void {
    if (portrait || activeRoute.kind !== 'story') {
      return;
    }
    const direction = resolveKeyboardNavigation(event);
    if (direction === null) {
      return;
    }
    event.preventDefault();
    const navigation = getStoryPageNavigation(activeRoute.storyId, activeRoute.pageNumber);
    navigateTo(direction === 'back' ? navigation.back.route : navigation.next.route);
  }

  function handlePointerDown(event: PointerEvent): void {
    if (swipeStart !== null && event.isPrimary) {
      // Firefox can drop pointerup when the pointer is released outside the
      // viewport. A fresh primary press starts a new gesture.
      swipeStart = null;
    }
    if (portrait || activeRoute.kind !== 'story' || event.defaultPrevented || swipeStart !== null) {
      return;
    }
    if (event.pointerType === 'mouse' && event.button !== 0) {
      return;
    }
    const target = event.target;
    if (!(target instanceof Element) || isSwipeBlockedTarget(target)) {
      return;
    }
    swipeStart = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
  }

  function handlePointerUp(event: PointerEvent): void {
    if (portrait) return;
    if (swipeStart === null || event.pointerId !== swipeStart.pointerId) {
      return;
    }
    const start = swipeStart;
    swipeStart = null;
    if (activeRoute.kind !== 'story') {
      return;
    }
    const direction = resolveSwipeDirection(
      { x: start.x, y: start.y },
      { x: event.clientX, y: event.clientY },
    );
    if (direction === null) {
      return;
    }
    const navigation = getStoryPageNavigation(activeRoute.storyId, activeRoute.pageNumber);
    navigateTo(direction === 'back' ? navigation.back.route : navigation.next.route);
  }

  function handlePointerCancel(event: PointerEvent): void {
    if (swipeStart !== null && event.pointerId === swipeStart.pointerId) {
      swipeStart = null;
    }
  }

  function handleDragStart(event: DragEvent): void {
    event.preventDefault();
  }

  function handlePopState(): void {
    const rawPathname = window.location.pathname;
    const parsed = resolveRouteFromPathname(rawPathname);
    if (needsCanonicalReplace(parsed, rawPathname)) {
      replaceRoute(window.history, parsed);
    }
    completeNavigation(parsed, true);
  }

  onMount(() => {
    const storage = getBrowserSoundStorage();
    soundStorage = storage;
    const preference = readSoundPreference(storage);
    const controller = createAudioController({ muted: !preference.enabled });
    audioController = controller;
    audioSnapshot = controller.getSnapshot();
    const unsubscribe = controller.subscribe((next) => {
      audioSnapshot = next;
    });
    const manifest = loadStoryAudioManifest();
    const mix =
      manifest === null ? null : createAudioMixController({ manifest, narration: controller });
    audioMix = mix;
    if (mix !== null) {
      mix.setMuted(!preference.enabled);
    }
    const handleVisibilityChange = (): void => {
      if (document.visibilityState === 'hidden') {
        controller.pause();
        audioMix?.setSuspended(true);
      } else if (!portrait) {
        audioMix?.setSuspended(false);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    const rawPathname = window.location.pathname;
    const parsed = resolveRouteFromPathname(rawPathname);
    if (needsCanonicalReplace(parsed, rawPathname)) {
      replaceRoute(window.history, parsed);
    }
    route = parsed;
    committedHref = hrefForRoute(parsed);
    saveProgressForRoute(parsed);
    hasMountedRoute = true;

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      nextPagePrefetcher?.dispose();
      nextPagePrefetcher = null;
      unsubscribe();
      audioMix?.dispose();
      audioMix = null;
      audioController = null;
      soundStorage = null;
      controller.destroy();
    };
  });

  onMount(() => {
    const controller = createCalmMode();
    calmController = controller;
    applyCalmState(controller.getState());
    const unsubscribeCalm = controller.subscribe(applyCalmState);
    const visibilityLifecycle = createMotionLifecycle({
      onSuspend: () => routeRunner.suspend(),
      onResume: () => routeRunner.resume(),
    });
    if (visibilityLifecycle.isSuspended()) {
      routeRunner.suspend();
    }
    return () => {
      navigationVersion += 1;
      unsubscribeCalm();
      controller.destroy();
      calmController = null;
      visibilityLifecycle.dispose();
      routeRunner.dispose();
      document.documentElement.removeAttribute('data-calm');
    };
  });

  onMount(() => {
    syncViewportOrientation();
    window.addEventListener('resize', syncViewportOrientation);
    window.addEventListener('orientationchange', syncViewportOrientation);
    const screenOrientation = window.screen?.orientation;
    screenOrientation?.addEventListener('change', syncViewportOrientation);
    return () => {
      window.removeEventListener('resize', syncViewportOrientation);
      window.removeEventListener('orientationchange', syncViewportOrientation);
      screenOrientation?.removeEventListener('change', syncViewportOrientation);
    };
  });

  onMount(() => {
    function removeGestureListeners(): void {
      window.removeEventListener('pointerdown', markGesture);
      window.removeEventListener('keydown', markGesture);
      window.removeEventListener('click', markGesture);
    }
    function markGesture(): void {
      if (gestureOccurred) {
        return;
      }
      gestureOccurred = true;
      removeGestureListeners();
    }
    window.addEventListener('pointerdown', markGesture, { passive: true });
    window.addEventListener('keydown', markGesture);
    window.addEventListener('click', markGesture);
    return () => {
      removeGestureListeners();
    };
  });
</script>

<svelte:window
  onclick={handleDocumentClick}
  ondragstart={handleDragStart}
  onkeydown={handleKeydown}
  onpopstate={handlePopState}
  onpointerdown={handlePointerDown}
  onpointerup={handlePointerUp}
  onpointercancel={handlePointerCancel}
/>

<div class="reader-shell" data-orientation={portrait ? 'portrait' : 'landscape'}>
  {#if portrait}
    <OrientationGate />
  {/if}
  <div class="reader-shell__content" inert={portrait} aria-hidden={portrait ? 'true' : undefined}>
    <main id="reader-main" class="reader-main" tabindex="-1">
      <div class="reader-route" data-reader-route bind:this={routeViewEl}>
        {#if activeRoute.kind === 'library'}
          <LibraryView
            stories={LIBRARY_STORIES}
            calm={calmState.calm}
            {calmState}
            onToggleCalm={handleToggleCalm}
          />
        {:else if activeRoute.kind === 'cover' && activeStory !== undefined}
          <CoverView
            story={activeStory}
            {continueTarget}
            calm={calmState.calm}
            {calmState}
            onToggleCalm={handleToggleCalm}
            narration={narrationView}
            onStartStory={handleStartStory}
          />
        {:else if activeRoute.kind === 'story' && activeStory !== undefined && storyPage !== undefined}
          <StoryPageView
            story={activeStory}
            pageNumber={activeRoute.pageNumber}
            page={storyPage}
            calm={calmState.calm}
            {calmState}
            onToggleCalm={handleToggleCalm}
            narration={narrationView}
            narrationSentences={activeNarrationSentences}
            currentSentenceId={activeCurrentSentenceId}
            currentWordIndex={activeCurrentWordIndex}
            {soundEnabled}
            getSharedAudioContext={() => audioMix?.getSharedAudioContext() ?? null}
          />
        {:else if activeRoute.kind === 'end' && activeStory !== undefined && endPage !== undefined}
          <EndView
            story={activeStory}
            {endPage}
            calm={calmState.calm}
            {calmState}
            onToggleCalm={handleToggleCalm}
            narration={narrationView}
          />
        {:else if activeRoute.kind === 'grown-ups'}
          <GrownUpsView content={grownUpsContent} />
        {:else}
          <NotFoundView calm={calmState.calm} {calmState} onToggleCalm={handleToggleCalm} />
        {/if}
      </div>
    </main>
    <PwaUpdateNotice />
  </div>
</div>
