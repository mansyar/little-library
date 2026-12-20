<script lang="ts">
  import { onMount } from 'svelte';
  import {
    dismissPwaUpdate,
    getPwaUpdateState,
    refreshPwaUpdate,
    subscribePwaUpdate,
    type UpdateNoticeState,
  } from '../../lib/pwa/index.ts';
  import { UI_STRINGS } from '../../lib/ui-strings.ts';

  let noticeState = $state<UpdateNoticeState>('idle');

  onMount(() => {
    noticeState = getPwaUpdateState();
    return subscribePwaUpdate(() => {
      noticeState = getPwaUpdateState();
    });
  });

  function handleRefresh(): void {
    void refreshPwaUpdate();
  }

  function handleDismiss(): void {
    dismissPwaUpdate();
  }
</script>

{#if noticeState === 'ready' || noticeState === 'reloading'}
  <aside
    class="pwa-update-notice"
    aria-label={UI_STRINGS.updateNotice.regionLabel}
    data-pwa-update-notice
  >
    <p class="pwa-update-notice__message" role="status">{UI_STRINGS.updateNotice.message}</p>
    <div class="pwa-update-notice__actions">
      <button
        type="button"
        class="reader-action reader-action--primary pwa-update-notice__refresh"
        onclick={handleRefresh}
        disabled={noticeState === 'reloading'}
      >
        {UI_STRINGS.updateNotice.refresh}
      </button>
      <button
        type="button"
        class="reader-action reader-action--quiet pwa-update-notice__dismiss"
        onclick={handleDismiss}
        disabled={noticeState === 'reloading'}
      >
        {UI_STRINGS.updateNotice.dismiss}
      </button>
    </div>
  </aside>
{/if}
