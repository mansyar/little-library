<script lang="ts">
  import { UI_STRINGS } from '../../lib/ui-strings.ts';
  import LibraryNook from './LibraryNook.svelte';
</script>

<section class="reader-view not-found-view">
  <div class="reader-stage" data-reader-stage>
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
      </div>
    </div>
  </div>
</section>
