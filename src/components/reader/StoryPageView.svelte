<script module lang="ts">
  export interface StoryLiveStatusOptions {
    readonly setMessage: (message: string) => void;
    readonly queue?: (callback: () => void) => void;
  }

  export interface StoryLiveStatus {
    announce(caption: string): void;
    reset(): void;
    onVisibilityChange(hidden: boolean): void;
  }

  export function createStoryLiveStatus(options: StoryLiveStatusOptions): StoryLiveStatus {
    const queue = options.queue ?? queueMicrotask;
    let token = 0;

    function reset(): void {
      token += 1;
      options.setMessage('');
    }

    function announce(caption: string): void {
      token += 1;
      const announcementToken = token;
      options.setMessage('');
      queue(() => {
        if (announcementToken !== token) {
          return;
        }
        options.setMessage(caption);
      });
    }

    function onVisibilityChange(hidden: boolean): void {
      if (!hidden) {
        return;
      }
      reset();
    }

    return { announce, reset, onVisibilityChange };
  }
</script>

<script lang="ts">
  import type { CalmState } from '../../lib/motion/index.ts';
  import { subscribeDocumentVisibility } from '../../lib/motion/index.ts';
  import type { NarrationSentence, StoryPage } from '../../lib/book/index.ts';
  import type {
    CueAudioContextLike,
    LibraryStory,
    NarrationControlsView,
  } from '../../lib/reader/index.ts';
  import {
    UNAVAILABLE_NARRATION_CONTROLS,
    buildReadAlongTokens,
    createProductionRigMotion,
    deriveProductionRigPlacements,
    deriveProductionRigResponse,
    formatPageIndicator,
    getPaintedArtScene,
    getPaintedHotspotAnchor,
    getProductionHotspotAnchor,
    getProductionStageScene,
    getStoryPageNavigation,
    resolveHotspot,
  } from '../../lib/reader/index.ts';
  import { UI_STRINGS } from '../../lib/ui-strings.ts';
  import { DEFAULT_CALM_STATE } from './motion-runtime.ts';
  import NarrationControls from './NarrationControls.svelte';
  import NarrationStatus from './NarrationStatus.svelte';
  import PaintedStage from './PaintedStage.svelte';
  import ProductionStoryStage from './ProductionStoryStage.svelte';
  import ReaderCalmToggle from './ReaderCalmToggle.svelte';
  import ReaderStage from './ReaderStage.svelte';
  import TapHotspot from './TapHotspot.svelte';
  import { stageParallax } from './stage-parallax.ts';

  interface StoryPageViewProps {
    readonly story: LibraryStory;
    readonly pageNumber: number;
    readonly page: StoryPage;
    readonly calm?: boolean;
    readonly calmState?: CalmState;
    readonly onToggleCalm?: () => void;
    readonly narration?: NarrationControlsView;
    readonly narrationSentences?: readonly NarrationSentence[];
    readonly currentSentenceId?: string | null;
    readonly currentWordIndex?: number;
    readonly soundEnabled?: boolean;
    readonly getSharedAudioContext?: (() => CueAudioContextLike | null) | null;
  }

  let {
    story,
    pageNumber,
    page,
    calm = false,
    calmState = DEFAULT_CALM_STATE,
    onToggleCalm = () => {},
    narration = UNAVAILABLE_NARRATION_CONTROLS,
    narrationSentences = [],
    currentSentenceId = null,
    currentWordIndex = -1,
    soundEnabled = true,
    getSharedAudioContext = null,
  }: StoryPageViewProps = $props();

  let liveMessage = $state('');
  let viewEl: HTMLElement | null = $state(null);
  const liveStatus = createStoryLiveStatus({
    setMessage: (message) => {
      liveMessage = message;
    },
  });

  const indicator = $derived(formatPageIndicator(pageNumber));
  const navigation = $derived(getStoryPageNavigation(story.id, pageNumber));
  const readAlongTokens = $derived(
    buildReadAlongTokens(page.readAloud, narrationSentences, currentSentenceId, currentWordIndex),
  );
  const hotspot = $derived(resolveHotspot(page));
  const captionId = $derived(hotspot === null ? null : `story-tap-caption-${hotspot.pageId}`);
  const paintedScene = $derived(getPaintedArtScene(story.id, page.sceneKey));
  const productionScene = $derived(
    paintedScene === null ? getProductionStageScene(story.id, page.id) : null,
  );
  const paintedHotspotAnchor = $derived(getPaintedHotspotAnchor(story.id, page.id));
  const productionHotspotAnchor = $derived(
    paintedScene === null ? getProductionHotspotAnchor(story.id, page.id) : null,
  );
  const activeHotspotAnchor = $derived(paintedHotspotAnchor ?? productionHotspotAnchor);
  const productionRig = $derived.by(() => {
    if (productionScene === null) {
      return null;
    }
    const response = deriveProductionRigResponse(productionScene);
    return createProductionRigMotion({
      placements: deriveProductionRigPlacements(productionScene),
      responses: response === null ? undefined : { [page.id]: response },
      root: () => viewEl,
    });
  });

  $effect(() => {
    // Invalidate pending microtask announcements when the page changes.
    void page.id;
    liveStatus.reset();
  });

  $effect(() => {
    const rig = productionRig;
    if (rig === null) {
      return;
    }
    rig.start();
    return () => {
      rig.dispose();
    };
  });

  $effect(() => {
    productionRig?.setCalm(calm);
  });

  $effect(() => {
    const rig = productionRig;
    return subscribeDocumentVisibility((hidden) => {
      liveStatus.onVisibilityChange(hidden);
      if (hidden) {
        rig?.suspend();
      } else {
        rig?.resume();
      }
    });
  });

  function announceCaption(caption: string): void {
    liveStatus.announce(caption);
  }
</script>

<section
  class="reader-view story-view"
  class:story-view--production={paintedScene !== null || productionScene !== null}
  aria-label={UI_STRINGS.storyPage.regionLabel(story.title, indicator)}
  bind:this={viewEl}
>
  {#key paintedScene?.sceneKey ?? productionScene?.sceneKey ?? page.id}
    <div
      class="reader-stage"
      data-reader-stage
      data-production-stage={productionScene !== null ? 'true' : 'false'}
      data-painted-stage={paintedScene !== null ? 'true' : 'false'}
      use:stageParallax={{ calm }}
    >
      {#if paintedScene !== null}
        <PaintedStage scene={paintedScene} {calm} />
      {:else if productionScene !== null}
        <ProductionStoryStage storyId={story.id} pageId={page.id} />
      {:else}
        <ReaderStage variant={pageNumber} />
      {/if}
    </div>
  {/key}
  <div class="reader-overlay reader-overlay--story">
    <header class="reader-topbar">
      <div class="reader-topbar__cluster">
        <p class="reader-wordmark">{UI_STRINGS.wordmark}</p>
        <h1 class="reader-story-heading">{story.title}</h1>
      </div>
      <div class="reader-topbar__controls">
        <p class="reader-indicator">{indicator}</p>
        <ReaderCalmToggle {calmState} onToggle={onToggleCalm} />
      </div>
    </header>
    <article class="reader-panel story-panel">
      <p class="reader-body story-read-aloud">
        {#each readAlongTokens as token (token.index)}{#if token.kind === 'word'}<span
              class="story-read-aloud__word"
              class:story-read-aloud__word--active={token.highlighted}
            >
              {token.text}
            </span>{:else}{token.text}{/if}{/each}
      </p>
      {#if hotspot !== null && captionId !== null}
        <p class="reader-caption story-tap-caption" id={captionId} data-story-tap-caption>
          {hotspot.caption}
        </p>
        <p
          class="sr-only story-tap-status"
          aria-live="polite"
          aria-atomic="true"
          data-story-tap-status
          data-status-label={UI_STRINGS.hotspot.statusLabel}
        >
          {liveMessage}
        </p>
      {/if}
      <NarrationControls {narration} showStatus={false} />
      <nav class="reader-actions story-controls" aria-label={UI_STRINGS.storyPage.controlsLabel}>
        <a class="reader-action reader-action--quiet" href={navigation.back.href} tabindex="0">
          {UI_STRINGS.storyPage.back}
        </a>
        <a class="reader-action reader-action--primary" href={navigation.next.href} tabindex="0">
          {UI_STRINGS.storyPage.next}
        </a>
      </nav>
      <!-- Keep transient narration status below navigation so loading/error messages never shift Back/Next mid-click. -->
      <NarrationStatus {narration} />
    </article>
  </div>
  {#if hotspot !== null && captionId !== null}
    {#key hotspot.pageId}
      <TapHotspot
        {hotspot}
        {captionId}
        {calm}
        {soundEnabled}
        motionAdapter={productionRig?.motion ?? null}
        productionAnchor={activeHotspotAnchor}
        {getSharedAudioContext}
        onAnnounce={announceCaption}
      />
    {/key}
  {/if}
</section>
