<script lang="ts">
  import { getProductionStageScene } from '../../lib/reader/index.ts';

  interface ProductionStoryStageProps {
    readonly storyId: string;
    readonly pageId: string;
  }

  let { storyId, pageId }: ProductionStoryStageProps = $props();

  const scene = $derived.by(() => {
    const resolved = getProductionStageScene(storyId, pageId);
    if (resolved === null) {
      throw new Error(`No produced scene exists for ${storyId}/${pageId}`);
    }
    return resolved;
  });
</script>

<!-- Produced stage art for any production view (library, cover, story pages,
     end). The scene SVG and metadata are inlined into the app shell at build
     time; reader-side hooks come from production-scene.ts. -->
{#key scene.sceneKey}
  <div class="production-scene" data-production-scene={scene.sceneKey} data-production-stage>
    {@html scene.svg}
  </div>
{/key}
