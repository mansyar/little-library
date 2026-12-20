<script lang="ts">
  import { onMount } from 'svelte';
  import {
    getPwaInstallState,
    promptPwaInstall,
    startPwaInstallRuntime,
    subscribePwaInstall,
    type InstallManagerState,
  } from '../../lib/pwa/index.ts';
  import { UI_STRINGS } from '../../lib/ui-strings.ts';

  let state = $state<InstallManagerState>({ available: false, dismissed: false });

  onMount(() => {
    startPwaInstallRuntime();
    state = getPwaInstallState();
    return subscribePwaInstall(() => {
      state = getPwaInstallState();
    });
  });

  function handleInstall(): void {
    void promptPwaInstall();
  }
</script>

{#if state.available && !state.dismissed}
  <button
    type="button"
    class="reader-action reader-action--quiet pwa-install-control"
    aria-label={UI_STRINGS.install.actionLabel}
    onclick={handleInstall}
  >
    {UI_STRINGS.install.label}
  </button>
{/if}
