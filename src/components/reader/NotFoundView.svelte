<script lang="ts">
  import type { CalmState } from '../../lib/motion/index.ts';
  import { UI_STRINGS } from '../../lib/ui-strings.ts';
  import LibraryNook from './LibraryNook.svelte';
  import { DEFAULT_CALM_STATE } from './motion-runtime.ts';
  import ReaderCalmToggle from './ReaderCalmToggle.svelte';
  import { stageParallax } from './stage-parallax.ts';

  interface NotFoundViewProps {
    readonly calm?: boolean;
    readonly calmState?: CalmState;
    readonly onToggleCalm?: () => void;
  }

  let {
    calm = false,
    calmState = DEFAULT_CALM_STATE,
    onToggleCalm = () => {},
  }: NotFoundViewProps = $props();
</script>

<section class="reader-view not-found-view" aria-label={UI_STRINGS.notFound.regionLabel}>
  <div class="reader-stage" data-reader-stage use:stageParallax={{ calm }}>
    <LibraryNook />
  </div>
  <div class="reader-overlay not-found-overlay">
    <div class="reader-panel not-found-panel">
      <p class="reader-wordmark not-found-wordmark">{UI_STRINGS.wordmark}</p>
      <h1 class="reader-title">{UI_STRINGS.notFound.heading}</h1>
      <p class="reader-body">{UI_STRINGS.notFound.body}</p>
      <div class="reader-actions not-found-actions">
        <a class="reader-action reader-action--primary" href="/" tabindex="0">
          {UI_STRINGS.notFound.backToLibrary}
        </a>
        <ReaderCalmToggle {calmState} onToggle={onToggleCalm} />
      </div>
    </div>
  </div>
</section>
