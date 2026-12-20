<script lang="ts">
  import type { PaintedArtScene } from '../../lib/reader/index.ts';
  import { paintedStageMotion } from './painted-stage-motion.ts';

  interface PaintedStageProps {
    readonly scene: PaintedArtScene;
    readonly calm?: boolean;
  }

  let { scene, calm = false }: PaintedStageProps = $props();

  let failedSceneKey = $state<string | null>(null);
  const failed = $derived(failedSceneKey === scene.sceneKey);

  function handleImageError(): void {
    failedSceneKey = scene.sceneKey;
  }
</script>

<!-- Painted stage art for a manifest scene. The decorative image uses
     slice-equivalent cover mapping with explicit dimensions, eager loading and
     an aria-hidden empty alt; a calm token/paper fallback replaces it only on a
     real image error. Motion and overlays are frozen under calm/reduced motion. -->
{#key scene.sceneKey}
  <div
    class="painted-stage"
    class:painted-stage--calm={calm}
    class:painted-stage--failed={failed}
    data-painted-stage={scene.sceneKey}
    data-painted-calm={calm || failed ? 'true' : 'false'}
    data-painted-overlay-preset={scene.overlay ?? 'none'}
    use:paintedStageMotion={{ calm: calm || failed }}
  >
    {#if failed}
      <div class="painted-stage__fallback" data-painted-fallback aria-hidden="true"></div>
    {:else}
      <div class="painted-stage__parallax" data-painted-parallax>
        <div class="painted-stage__drift" data-painted-drift>
          <img
            class="painted-stage__image"
            src={scene.image}
            width={scene.width}
            height={scene.height}
            alt=""
            aria-hidden="true"
            draggable="false"
            loading="eager"
            decoding="async"
            fetchpriority="high"
            onerror={handleImageError}
          />
        </div>
      </div>
    {/if}
    {#if scene.overlay === 'petals'}
      <div
        class="painted-stage__overlay painted-stage__overlay--petals"
        data-painted-overlay="petals"
        aria-hidden="true"
      >
        <span class="painted-stage__petal painted-stage__petal--1"></span>
        <span class="painted-stage__petal painted-stage__petal--2"></span>
        <span class="painted-stage__petal painted-stage__petal--3"></span>
        <span class="painted-stage__petal painted-stage__petal--4"></span>
      </div>
    {:else if scene.overlay === 'sunbeams'}
      <div
        class="painted-stage__overlay painted-stage__overlay--sunbeams"
        data-painted-overlay="sunbeams"
        aria-hidden="true"
      >
        <span class="painted-stage__sunbeam painted-stage__sunbeam--1"></span>
        <span class="painted-stage__sunbeam painted-stage__sunbeam--2"></span>
      </div>
    {:else if scene.overlay === 'butterflies'}
      <div
        class="painted-stage__overlay painted-stage__overlay--butterflies"
        data-painted-overlay="butterflies"
        aria-hidden="true"
      >
        <span class="painted-stage__butterfly painted-stage__butterfly--1"></span>
        <span class="painted-stage__butterfly painted-stage__butterfly--2"></span>
      </div>
    {/if}
  </div>
{/key}
