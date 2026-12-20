<script lang="ts">
  import { onMount } from 'svelte';
  import {
    createInstallManager,
    isStandaloneDisplayMode,
    type InstallManager,
    type InstallManagerState,
  } from '../../lib/pwa/index.ts';
  import { UI_STRINGS } from '../../lib/ui-strings.ts';

  let state = $state<InstallManagerState>({ available: false, dismissed: false });
  let manager: InstallManager | null = null;

  onMount(() => {
    if (typeof window === 'undefined') {
      return;
    }
    manager = createInstallManager({
      target: window,
      isStandalone: () =>
        isStandaloneDisplayMode(window, navigator as Navigator & { standalone?: boolean }),
    });
    const unsubscribe = manager.subscribe((next) => {
      state = next;
    });
    return () => {
      unsubscribe();
      manager?.destroy();
      manager = null;
    };
  });

  function handleInstall(): void {
    void manager?.promptInstall();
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
