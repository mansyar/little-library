<script lang="ts">
  import { onMount } from 'svelte';
  import { subscribeDocumentVisibility } from '../../lib/motion/index.ts';
  import {
    createProductionRigMotion,
    getProductionStageScene,
    type ProductionRigMotion,
  } from '../../lib/reader/index.ts';

  interface ProductionStoryStageProps {
    readonly storyId: string;
    readonly pageId: string;
    readonly calm?: boolean;
  }

  let { storyId, pageId, calm = false }: ProductionStoryStageProps = $props();

  const scene = $derived.by(() => {
    const resolved = getProductionStageScene(storyId, pageId);
    if (resolved === null) {
      throw new Error(`No produced scene exists for ${storyId}/${pageId}`);
    }
    return resolved;
  });

  let rootEl: HTMLDivElement | undefined = $state();
  let rig: ProductionRigMotion | null = null;

  onMount(() => {
    const instance = createProductionRigMotion({
      calm,
      root: () => rootEl,
    });
    rig = instance;
    instance.start();
    const unsubscribe = subscribeDocumentVisibility((hidden) => {
      if (hidden) {
        instance.suspend();
      } else {
        instance.resume();
      }
    });
    return () => {
      unsubscribe();
      instance.dispose();
      if (rig === instance) {
        rig = null;
      }
    };
  });

  $effect(() => {
    rig?.setCalm(calm);
  });
</script>

<!-- Produced Story Page 3 stage art. The inline scene is bundled at build time;
     reader-side parallax and rig hooks come from production-scene.ts. -->
{#key scene.sceneKey}
  <div
    class="production-scene"
    data-production-scene={scene.sceneKey}
    data-production-stage
    bind:this={rootEl}
  >
    {@html scene.svg}
  </div>
{/key}
