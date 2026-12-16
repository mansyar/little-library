<script lang="ts">
  import type { CalmState } from '../../lib/motion/index.ts';
  import { UI_STRINGS } from '../../lib/ui-strings.ts';

  interface ReaderCalmToggleProps {
    readonly calmState: CalmState;
    readonly onToggle: () => void;
  }

  let { calmState, onToggle }: ReaderCalmToggleProps = $props();
</script>

<button
  type="button"
  class="reader-action reader-action--quiet reader-calm-toggle"
  class:reader-calm-toggle--active={calmState.calm}
  aria-pressed={calmState.calm ? 'true' : 'false'}
  aria-label={UI_STRINGS.calmMode.actionLabel(calmState.calm, calmState.forcedBySystem)}
  data-calm-toggle
  data-forced-by-system={calmState.forcedBySystem ? 'true' : 'false'}
  onclick={onToggle}
>
  <span class="reader-calm-toggle__dot" aria-hidden="true"></span>
  <span class="reader-calm-toggle__text">
    <span class="reader-calm-toggle__label">
      {calmState.calm ? UI_STRINGS.calmMode.onLabel : UI_STRINGS.calmMode.offLabel}
    </span>
    {#if calmState.forcedBySystem}
      <span class="reader-calm-toggle__meta">{UI_STRINGS.calmMode.forcedBySystem}</span>
    {/if}
  </span>
</button>
