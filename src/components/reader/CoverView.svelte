<script lang="ts">
  import type { CalmState } from '../../lib/motion/index.ts';
  import type {
    ContinueReadingTarget,
    LibraryStory,
    NarrationControlsView,
  } from '../../lib/reader/index.ts';
  import {
    UNAVAILABLE_NARRATION_CONTROLS,
    createStoryRoute,
    getCoverPage,
    getPaintedArtSceneForPage,
    getProductionStageScene,
    hrefForGrownUps,
    hrefForRoute,
  } from '../../lib/reader/index.ts';
  import { UI_STRINGS } from '../../lib/ui-strings.ts';
  import { DEFAULT_CALM_STATE } from './motion-runtime.ts';
  import NarrationControls from './NarrationControls.svelte';
  import PaintedStage from './PaintedStage.svelte';
  import ProductionStoryStage from './ProductionStoryStage.svelte';
  import { productionStageMotion } from './production-stage-motion.ts';
  import ReaderCalmToggle from './ReaderCalmToggle.svelte';
  import ReaderStage from './ReaderStage.svelte';
  import { stageParallax } from './stage-parallax.ts';

  interface CoverViewProps {
    readonly story: LibraryStory;
    readonly continueTarget: ContinueReadingTarget | null;
    readonly calm?: boolean;
    readonly calmState?: CalmState;
    readonly onToggleCalm?: () => void;
    readonly narration?: NarrationControlsView;
    readonly onStartStory?: () => void;
  }

  let {
    story,
    continueTarget,
    calm = false,
    calmState = DEFAULT_CALM_STATE,
    onToggleCalm = () => {},
    narration = UNAVAILABLE_NARRATION_CONTROLS,
    onStartStory,
  }: CoverViewProps = $props();

  const cover = $derived(getCoverPage(story.manifest));
  const coverPageId = $derived(cover?.id ?? 'cover');
  const paintedScene = $derived(getPaintedArtSceneForPage(story.id, coverPageId));
  const productionScene = $derived(
    paintedScene === null ? getProductionStageScene(story.id, coverPageId) : null,
  );
  const title = $derived(cover?.title ?? story.title);
  const tagline = $derived(cover?.tagline ?? story.manifest.subtitle ?? '');
  const credit = $derived(cover?.credit ?? story.manifest.credit);
</script>

<section class="reader-view cover-view" aria-label={UI_STRINGS.cover.regionLabel(title)}>
  <div
    class="reader-stage"
    data-reader-stage
    use:stageParallax={{ calm }}
    use:productionStageMotion={{ scene: productionScene, calm }}
  >
    {#if paintedScene !== null}
      <PaintedStage scene={paintedScene} {calm} />
    {:else if productionScene !== null}
      <ProductionStoryStage storyId={story.id} pageId={coverPageId} />
    {:else}
      <ReaderStage variant="cover" />
    {/if}
  </div>
  <div class="reader-overlay cover-overlay">
    <header class="reader-topbar">
      <p class="reader-wordmark">{UI_STRINGS.wordmark}</p>
      <div class="reader-topbar__controls">
        <a class="reader-action reader-action--quiet" href="/" tabindex="0">
          {UI_STRINGS.cover.backToLibrary}
        </a>
        <a
          class="reader-action reader-action--quiet grown-ups-entry-link"
          href={hrefForGrownUps()}
          tabindex="0"
        >
          {UI_STRINGS.grownUps.linkLabel}
        </a>
        <ReaderCalmToggle {calmState} onToggle={onToggleCalm} />
      </div>
    </header>
    <div class="cover-content">
      <article class="reader-panel cover-panel">
        <div class="cover-panel__heading">
          <h1 class="reader-title cover-title">{title}</h1>
          {#if tagline.length > 0}
            <p class="reader-body cover-tagline">{tagline}</p>
          {/if}
        </div>
        <p class="reader-caption cover-credit">{credit}</p>
        <div class="reader-actions">
          <a
            class="reader-action reader-action--primary"
            href={hrefForRoute(createStoryRoute(story.id, 1))}
            tabindex="0"
            onclick={() => onStartStory?.()}
          >
            {UI_STRINGS.cover.startStory}
          </a>
          {#if continueTarget !== null}
            <a
              class="reader-action reader-action--secondary"
              href={continueTarget.href}
              tabindex="0"
            >
              {UI_STRINGS.cover.continueReading}
            </a>
          {/if}
        </div>
        <NarrationControls {narration} />
      </article>
    </div>
  </div>
</section>
