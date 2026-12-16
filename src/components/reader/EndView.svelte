<script lang="ts">
  import type { EndPage } from '../../lib/book/index.ts';
  import type { LibraryStory, NarrationControlsView } from '../../lib/reader/index.ts';
  import {
    UNAVAILABLE_NARRATION_CONTROLS,
    createCoverRoute,
    deriveEndPageCopy,
    hrefForRoute,
  } from '../../lib/reader/index.ts';
  import { UI_STRINGS } from '../../lib/ui-strings.ts';
  import NarrationControls from './NarrationControls.svelte';
  import ReaderStage from './ReaderStage.svelte';

  interface EndViewProps {
    readonly story: LibraryStory;
    readonly endPage: EndPage;
    readonly narration?: NarrationControlsView;
  }

  let { story, endPage, narration = UNAVAILABLE_NARRATION_CONTROLS }: EndViewProps = $props();

  const copy = $derived(deriveEndPageCopy(endPage));
  const readAgainHref = $derived(hrefForRoute(createCoverRoute(story.id)));
</script>

<section class="reader-view end-view" aria-label={UI_STRINGS.endPage.regionLabel(story.title)}>
  <div class="reader-stage" data-reader-stage>
    <ReaderStage variant="end" />
  </div>
  <div class="reader-overlay reader-overlay--story">
    <header class="reader-topbar">
      <div class="reader-topbar__cluster">
        <p class="reader-wordmark">{UI_STRINGS.wordmark}</p>
        <h1 class="reader-story-heading">{story.title}</h1>
      </div>
      <p class="reader-indicator">{UI_STRINGS.endPage.indicator}</p>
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
