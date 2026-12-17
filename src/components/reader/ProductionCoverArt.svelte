<script lang="ts">
  import type { ProductionStageScene } from '../../lib/reader/index.ts';

  interface Props {
    scene: ProductionStageScene;
  }

  let { scene }: Props = $props();
</script>

<div
  class="library-card__production-cover"
  data-production-cover={scene.sceneKey}
  aria-hidden="true"
>
  {@html scene.svg}
</div>

<style>
  .library-card__production-cover {
    position: absolute;
    inset: 0;
    overflow: hidden;
  }

  .library-card__production-cover :global(svg) {
    display: block;
    width: 100%;
    height: 100%;
  }
</style>
