<script lang="ts">
  import type { NarrationControlsView } from '../../lib/reader/index.ts';
  import { UNAVAILABLE_NARRATION_CONTROLS } from '../../lib/reader/index.ts';
  import { UI_STRINGS } from '../../lib/ui-strings.ts';

  interface NarrationStatusProps {
    readonly narration?: NarrationControlsView;
  }

  let { narration = UNAVAILABLE_NARRATION_CONTROLS }: NarrationStatusProps = $props();

  const snapshot = $derived(narration.snapshot);
  const isLoading = $derived(snapshot.state === 'loading');
  const hasError = $derived(snapshot.state === 'error');
</script>

{#if narration.available}
  {#if hasError}
    <p
      class="reader-caption narration-status narration-status--error"
      role="status"
      aria-atomic="true"
    >
      {UI_STRINGS.narration.error}
    </p>
  {:else if isLoading}
    <p class="reader-caption narration-status" role="status" aria-atomic="true">
      {UI_STRINGS.narration.loading}
    </p>
  {/if}
{/if}
