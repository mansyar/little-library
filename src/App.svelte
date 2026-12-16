<script lang="ts">
  import { onMount, tick } from 'svelte';
  import './styles/reader.css';
  import CoverView from './components/reader/CoverView.svelte';
  import EndView from './components/reader/EndView.svelte';
  import LibraryView from './components/reader/LibraryView.svelte';
  import NotFoundView from './components/reader/NotFoundView.svelte';
  import StoryPageView from './components/reader/StoryPageView.svelte';
  import { END_PAGE_ID } from './lib/book/index.ts';
  import type { NarrationSentence } from './lib/book/index.ts';
  import type {
    AudioController,
    AudioControllerSnapshot,
    LibraryStory,
    NarrationControlsView,
    ProgressStorage,
    ReaderRoute,
    SoundStorage,
  } from './lib/reader/index.ts';
  import {
    IDLE_AUDIO_SNAPSHOT,
    LIBRARY_STORIES,
    clearReaderProgress,
    createAudioController,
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

  function syncNarrationForRoute(next: ReaderRoute): void {
    const controller = audioController;
    if (controller === null) {
      return;
    }
    controller.stop();
    if (next.kind !== 'story') {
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
  }

  function handleListen(): void {
    const controller = audioController;
    if (controller === null || controller.muted) {
      return;
    }
    controller.unlock();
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
    void controller.playPage(target.pageId, target.sentences);
  }

  function handleReplay(): void {
    const controller = audioController;
    if (controller === null || controller.muted) {
      return;
    }
    controller.unlock();
    const target = narrationTargetForRoute(activeRoute);
    if (target === null || target.sentences.length === 0) {
      return;
    }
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
    writeSoundPreference(soundStorage, !nextMuted);
  }

  const initialRoute = resolveInitialRoute();
  let route = $state<ReaderRoute>(initialRoute);
  let committedHref = hrefForRoute(initialRoute);
  let swipeStart: SwipeStart | null = null;
  let audioSnapshot = $state<AudioControllerSnapshot>(IDLE_AUDIO_SNAPSHOT);
  let audioController: AudioController | null = null;
  let soundStorage: SoundStorage | null = null;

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

  function focusMainContent(): void {
    void tick().then(() => {
      const main = document.getElementById('reader-main');
      if (main instanceof HTMLElement) {
        main.focus({ preventScroll: true });
      }
    });
  }

  function completeNavigation(next: ReaderRoute, focus: boolean): void {
    route = next;
    committedHref = hrefForRoute(next);
    saveProgressForRoute(next);
    if (focus) {
      window.scrollTo(0, 0);
      focusMainContent();
    }
    syncNarrationForRoute(next);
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
    if (activeRoute.kind !== 'story') {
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
    if (activeRoute.kind !== 'story' || event.defaultPrevented || swipeStart !== null) {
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
    const handleVisibilityChange = (): void => {
      if (document.visibilityState === 'hidden') {
        controller.pause();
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

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      unsubscribe();
      audioController = null;
      soundStorage = null;
      controller.destroy();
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

<div class="reader-shell">
  <main id="reader-main" class="reader-main" tabindex="-1">
    {#if activeRoute.kind === 'library'}
      <LibraryView stories={LIBRARY_STORIES} />
    {:else if activeRoute.kind === 'cover' && activeStory !== undefined}
      <CoverView
        story={activeStory}
        {continueTarget}
        narration={narrationView}
        onStartStory={handleStartStory}
      />
    {:else if activeRoute.kind === 'story' && activeStory !== undefined && storyPage !== undefined}
      <StoryPageView
        story={activeStory}
        pageNumber={activeRoute.pageNumber}
        page={storyPage}
        narration={narrationView}
        narrationSentences={activeNarrationSentences}
        currentSentenceId={activeCurrentSentenceId}
        currentWordIndex={activeCurrentWordIndex}
      />
    {:else if activeRoute.kind === 'end' && activeStory !== undefined && endPage !== undefined}
      <EndView story={activeStory} {endPage} narration={narrationView} />
    {:else}
      <NotFoundView />
    {/if}
  </main>
</div>
