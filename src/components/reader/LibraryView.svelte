<script lang="ts">
  import type { CalmState } from '../../lib/motion/index.ts';
  import type { LibraryStory } from '../../lib/reader/index.ts';
  import { createCoverRoute, getCoverPage, hrefForRoute } from '../../lib/reader/index.ts';
  import { UI_STRINGS } from '../../lib/ui-strings.ts';
  import BookCoverArt from './BookCoverArt.svelte';
  import LibraryNook from './LibraryNook.svelte';
  import { DEFAULT_CALM_STATE } from './motion-runtime.ts';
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
</script>

<section class="reader-view library-view">
  <div class="reader-stage" data-reader-stage use:stageParallax={{ calm }}>
    <LibraryNook />
  </div>
  <div class="reader-overlay library-overlay">
    <header class="library-topbar" aria-label={UI_STRINGS.calmMode.regionLabel}>
      <ReaderCalmToggle {calmState} onToggle={onToggleCalm} />
    </header>
    <h1 class="library-wordmark">{UI_STRINGS.library.heading}</h1>
    {#if stories.length > 0}
      <div class="library-cards">
        {#each stories as story (story.id)}
          {@const cover = getCoverPage(story.manifest)}
          {@const subtitle = story.manifest.subtitle ?? cover?.tagline ?? ''}
          <a class="library-card" href={hrefForRoute(createCoverRoute(story.id))} tabindex="0">
            <div class="library-card__cover">
              <BookCoverArt />
              <div class="library-card__label">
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
