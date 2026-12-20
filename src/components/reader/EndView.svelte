<script lang="ts">
  import type { CalmState } from '../../lib/motion/index.ts';
  import type { EndPage } from '../../lib/book/index.ts';
  import type { LibraryStory, NarrationControlsView } from '../../lib/reader/index.ts';
  import {
    UNAVAILABLE_NARRATION_CONTROLS,
    createCoverRoute,
    deriveEndPageCopy,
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

  interface EndViewProps {
    readonly story: LibraryStory;
    readonly endPage: EndPage;
    readonly calm?: boolean;
    readonly calmState?: CalmState;
    readonly onToggleCalm?: () => void;
    readonly narration?: NarrationControlsView;
  }

  let {
    story,
    endPage,
    calm = false,
    calmState = DEFAULT_CALM_STATE,
    onToggleCalm = () => {},
    narration = UNAVAILABLE_NARRATION_CONTROLS,
  }: EndViewProps = $props();

  const paintedScene = $derived(getPaintedArtSceneForPage(story.id, endPage.id));
  const productionScene = $derived(
    paintedScene === null ? getProductionStageScene(story.id, endPage.id) : null,
  );
  const copy = $derived(deriveEndPageCopy(endPage));
  const readAgainHref = $derived(hrefForRoute(createCoverRoute(story.id)));
</script>

<section class="reader-view end-view" aria-label={UI_STRINGS.endPage.regionLabel(story.title)}>
  <div
    class="reader-stage"
    data-reader-stage
    use:stageParallax={{ calm }}
    use:productionStageMotion={{ scene: productionScene, calm }}
  >
    {#if paintedScene !== null}
      <PaintedStage scene={paintedScene} {calm} />
    {:else if productionScene !== null}
      <ProductionStoryStage storyId={story.id} pageId={endPage.id} />
    {:else}
      <ReaderStage variant="end" />
    {/if}
  </div>
  <div class="reader-overlay reader-overlay--story">
    <header class="reader-topbar">
      <div class="reader-topbar__cluster">
        <p class="reader-wordmark">{UI_STRINGS.wordmark}</p>
        <h1 class="reader-story-heading">{story.title}</h1>
      </div>
      <div class="reader-topbar__controls">
        <p class="reader-indicator">{UI_STRINGS.endPage.indicator}</p>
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
    <article class="reader-panel end-panel">
      <p class="reader-body end-closing">{copy.closingLine}</p>
      <aside class="end-moral" aria-label={UI_STRINGS.endPage.moralLabel}>
        <p class="end-moral__label">{UI_STRINGS.endPage.moralLabel}</p>
        <p class="reader-body end-moral__text">{copy.moral}</p>
      </aside>
      <p class="reader-caption end-credit">{story.manifest.credit}</p>
      <div class="reader-actions">
        <a
          class="reader-action reader-action--primary"
          href={readAgainHref}
          data-read-again="true"
          data-story-id={story.id}
          tabindex="0"
        >
          {UI_STRINGS.endPage.readAgain}
        </a>
        <a class="reader-action reader-action--quiet" href="/" tabindex="0">
          {UI_STRINGS.endPage.backToLibrary}
        </a>
      </div>
      <NarrationControls {narration} />
    </article>
  </div>
</section>
