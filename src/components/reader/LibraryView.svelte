<script lang="ts">
  import type { CalmState } from '../../lib/motion/index.ts';
  import type { LibraryStory } from '../../lib/reader/index.ts';
  import {
    createCoverRoute,
    getCoverPage,
    getPaintedArtSceneForPage,
    getProductionStageScene,
    hrefForGrownUps,
    hrefForRoute,
  } from '../../lib/reader/index.ts';
  import { UI_STRINGS } from '../../lib/ui-strings.ts';
  import BookCoverArt from './BookCoverArt.svelte';
  import LibraryNook from './LibraryNook.svelte';
  import PaintedStage from './PaintedStage.svelte';
  import ProductionCoverArt from './ProductionCoverArt.svelte';
  import { DEFAULT_CALM_STATE } from './motion-runtime.ts';
  import ProductionStoryStage from './ProductionStoryStage.svelte';
  import { productionStageMotion } from './production-stage-motion.ts';
  import ReaderCalmToggle from './ReaderCalmToggle.svelte';
  import { stageParallax } from './stage-parallax.ts';

  interface LibraryViewProps {
    readonly stories: readonly LibraryStory[];
    readonly calm?: boolean;
    readonly calmState?: CalmState;
    readonly onToggleCalm?: () => void;
  }

  let {
    stories,
    calm = false,
    calmState = DEFAULT_CALM_STATE,
    onToggleCalm = () => {},
  }: LibraryViewProps = $props();

  const libraryStoryId = $derived(stories[0]?.id ?? 'tortoise-and-hare');
  const paintedLibraryScene = $derived(getPaintedArtSceneForPage(libraryStoryId, 'library'));
  const productionLibraryScene = $derived(
    paintedLibraryScene === null ? getProductionStageScene(libraryStoryId, 'library') : null,
  );
</script>

<section class="reader-view library-view">
  <div
    class="reader-stage"
    data-reader-stage
    use:stageParallax={{ calm }}
    use:productionStageMotion={{ scene: productionLibraryScene, calm }}
  >
    {#if paintedLibraryScene !== null}
      <PaintedStage scene={paintedLibraryScene} {calm} />
    {:else if productionLibraryScene !== null}
      <ProductionStoryStage storyId={libraryStoryId} pageId="library" />
    {:else}
      <LibraryNook />
    {/if}
  </div>
  <div class="reader-overlay library-overlay">
    <header class="library-topbar">
      <a
        class="reader-action reader-action--quiet grown-ups-entry-link"
        href={hrefForGrownUps()}
        tabindex="0"
      >
        {UI_STRINGS.grownUps.linkLabel}
      </a>
      <ReaderCalmToggle {calmState} onToggle={onToggleCalm} />
    </header>
    <h1 class="library-wordmark">{UI_STRINGS.library.heading}</h1>
    {#if stories.length > 0}
      <div class="library-cards">
        {#each stories as story (story.id)}
          {@const cover = getCoverPage(story.manifest)}
          {@const subtitle = story.manifest.subtitle ?? cover?.tagline ?? ''}
          {@const coverPageId = cover?.id ?? 'cover'}
          {@const paintedCoverScene = getPaintedArtSceneForPage(story.id, coverPageId)}
          {@const coverScene =
            paintedCoverScene === null ? getProductionStageScene(story.id, coverPageId) : null}
          <a class="library-card" href={hrefForRoute(createCoverRoute(story.id))} tabindex="0">
            <div class="library-card__cover">
              {#if paintedCoverScene !== null}
                <PaintedStage scene={paintedCoverScene} calm={true} />
              {:else if coverScene !== null}
                <ProductionCoverArt scene={coverScene} />
              {:else}
                <BookCoverArt />
              {/if}
              <div class="library-card__label" style="position: relative; z-index: 1;">
                <h2 class="library-card__title">{story.title}</h2>
                {#if subtitle.length > 0}
                  <p class="library-card__subtitle">{subtitle}</p>
                {/if}
              </div>
            </div>
            <span class="library-card__action reader-action reader-action--primary">
              {UI_STRINGS.library.openAction}<span class="sr-only"> {story.title}</span>
            </span>
          </a>
        {/each}
      </div>
    {:else}
      <div class="library-empty reader-panel">
        <h2 class="reader-title">{UI_STRINGS.library.emptyHeading}</h2>
        <p class="reader-body">{UI_STRINGS.library.emptyBody}</p>
      </div>
    {/if}
  </div>
</section>
