<script module lang="ts">
  /**
   * Loop-safe local logger for caught render errors: repeats of the same error
   * object are ignored, entries are capped, and logger failures are swallowed.
   */
  export function createErrorBoundaryLogger(
    log: (message: string, error: unknown) => void,
  ): (error: unknown) => void {
    const seen = new WeakSet<object>();
    let entries = 0;
    return (error: unknown): void => {
      if (entries >= 3) return;
      if (typeof error === 'object' && error !== null) {
        if (seen.has(error)) return;
        seen.add(error);
      }
      entries += 1;
      try {
        log('[Little Library] error', error);
      } catch {
        // Local diagnostics only: never let logging re-trigger the boundary.
      }
    };
  }
</script>

<script lang="ts">
  import App from '../../App.svelte';
  import { UI_STRINGS } from '../../lib/ui-strings.ts';

  const heading = $derived(UI_STRINGS.error.heading);

  const logBoundaryError = createErrorBoundaryLogger((message, error) => {
    console.error(message, error);
  });

  function focusFallbackHeading(node: HTMLElement) {
    queueMicrotask(() => {
      if (node.isConnected) node.focus();
    });
    return {};
  }
</script>

<!-- Top-level calm recovery screen: local-only logging, no telemetry or
     network calls, focused heading, Reload and a plain Back to library link. -->
<svelte:boundary onerror={logBoundaryError}>
  {#snippet failed()}
    <main class="error-boundary">
      <h1 tabindex="-1" use:focusFallbackHeading>
        {heading}
      </h1>
      <p>{UI_STRINGS.error.body}</p>
      <div>
        <button type="button" class="reader-action" onclick={() => window.location.reload()}>
          {UI_STRINGS.error.reload}
        </button>
        <a class="reader-action" href="/">
          {UI_STRINGS.notFound.backToLibrary}
        </a>
      </div>
    </main>
  {/snippet}
  <App />
</svelte:boundary>
