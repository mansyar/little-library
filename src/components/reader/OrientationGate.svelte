<script lang="ts">
  import { onMount } from 'svelte';
  import { UI_STRINGS } from '../../lib/ui-strings.ts';

  let headingEl: HTMLHeadingElement | null = $state(null);

  const copy = UI_STRINGS.orientationGate;

  onMount(() => {
    headingEl?.focus({ preventScroll: true });
  });
</script>

<section class="orientation-gate" aria-label={copy.regionLabel} data-orientation-gate>
  <div class="orientation-gate__card">
    <div class="orientation-gate__emblem" aria-hidden="true">
      <span class="orientation-gate__device"></span>
    </div>
    <h1
      id="orientation-gate-heading"
      class="orientation-gate__heading"
      tabindex="-1"
      bind:this={headingEl}
    >
      {copy.heading}
    </h1>
    <p class="orientation-gate__body">{copy.body}</p>
  </div>
</section>
