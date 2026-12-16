<script lang="ts">
  import type { CalmState } from '../../lib/motion/index.ts';
  import type { StoryPage } from '../../lib/book/index.ts';
  import type { LibraryStory } from '../../lib/reader/index.ts';
  import { formatPageIndicator, getStoryPageNavigation } from '../../lib/reader/index.ts';
  import { UI_STRINGS } from '../../lib/ui-strings.ts';
  import { DEFAULT_CALM_STATE } from './motion-runtime.ts';
  import ReaderCalmToggle from './ReaderCalmToggle.svelte';
  import ReaderStage from './ReaderStage.svelte';
  import { stageParallax } from './stage-parallax.ts';

  interface StoryPageViewProps {
    readonly story: LibraryStory;
    readonly pageNumber: number;
    readonly page: StoryPage;
    readonly calm?: boolean;
    readonly calmState?: CalmState;
    readonly onToggleCalm?: () => void;
  }

  let {
    story,
    pageNumber,
    page,
    calm = false,
    calmState = DEFAULT_CALM_STATE,
    onToggleCalm = () => {},
  }: StoryPageViewProps = $props();

  const indicator = $derived(formatPageIndicator(pageNumber));
  const navigation = $derived(getStoryPageNavigation(story.id, pageNumber));
</script>

<section
  class="reader-view story-view"
  aria-label={UI_STRINGS.storyPage.regionLabel(story.title, indicator)}
>
  <div class="reader-stage" data-reader-stage use:stageParallax={{ calm }}>
    <ReaderStage variant={pageNumber} />
  </div>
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
      <p class="reader-body story-read-aloud">{page.readAloud}</p>
      <nav class="reader-actions story-controls" aria-label={UI_STRINGS.storyPage.controlsLabel}>
        <a class="reader-action reader-action--quiet" href={navigation.back.href} tabindex="0">
          {UI_STRINGS.storyPage.back}
        </a>
        <a class="reader-action reader-action--primary" href={navigation.next.href} tabindex="0">
          {UI_STRINGS.storyPage.next}
        </a>
      </nav>
    </article>
  </div>
</section>
