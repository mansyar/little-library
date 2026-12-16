<script lang="ts">
  import type { NarrationControlsView } from '../../lib/reader/index.ts';
  import {
    UNAVAILABLE_NARRATION_CONTROLS,
    resolveNarrationPrimaryAction,
  } from '../../lib/reader/index.ts';
  import { UI_STRINGS } from '../../lib/ui-strings.ts';

  interface NarrationControlsProps {
    readonly narration?: NarrationControlsView;
  }

  let { narration = UNAVAILABLE_NARRATION_CONTROLS }: NarrationControlsProps = $props();

  const snapshot = $derived(narration.snapshot);
  const primaryAction = $derived(resolveNarrationPrimaryAction(snapshot.state));
  const primaryLabel = $derived(
    primaryAction === 'pause'
      ? UI_STRINGS.narration.pause
      : primaryAction === 'resume'
        ? UI_STRINGS.narration.resume
        : UI_STRINGS.narration.listen,
  );
  const primaryAriaLabel = $derived(
    primaryAction === 'pause'
      ? UI_STRINGS.narration.pauseLabel
      : primaryAction === 'resume'
        ? UI_STRINGS.narration.resumeLabel
        : UI_STRINGS.narration.listenLabel,
  );
  const soundEnabled = $derived(!snapshot.muted);
  const playbackDisabled = $derived(snapshot.muted);
  const isLoading = $derived(snapshot.state === 'loading');
  const hasError = $derived(snapshot.state === 'error');
</script>

{#if narration.available}
  <div class="narration-controls" role="group" aria-label={UI_STRINGS.narration.controlsLabel}>
    <div class="reader-actions narration-controls__actions">
      <button
        type="button"
        class="reader-action reader-action--primary narration-action narration-action--playback"
        aria-label={primaryAriaLabel}
        aria-busy={isLoading}
        disabled={playbackDisabled}
        onclick={narration.onListen}
      >
        {primaryLabel}
      </button>
      <button
        type="button"
        class="reader-action reader-action--quiet narration-action narration-action--replay"
        aria-label={UI_STRINGS.narration.replayLabel}
        disabled={playbackDisabled}
        onclick={narration.onReplay}
      >
        {UI_STRINGS.narration.replay}
      </button>
      <button
        type="button"
        class="reader-action reader-action--quiet narration-action narration-action--sound"
        aria-label={UI_STRINGS.narration.soundToggleLabel}
        aria-pressed={soundEnabled}
        onclick={narration.onToggleSound}
      >
        <span>{UI_STRINGS.narration.sound}</span>
        <span class="narration-action__state" aria-hidden="true">
          {soundEnabled ? UI_STRINGS.narration.soundOn : UI_STRINGS.narration.soundOff}
        </span>
      </button>
    </div>
    {#if hasError}
      <p class="reader-caption narration-status narration-status--error" role="status">
        {UI_STRINGS.narration.error}
      </p>
    {:else if isLoading}
      <p class="reader-caption narration-status">{UI_STRINGS.narration.loading}</p>
    {/if}
  </div>
{/if}
