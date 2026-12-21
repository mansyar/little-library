<script module lang="ts">
  export interface PaintedArtState {
    readonly sceneKey: string;
    readonly status: 'loading' | 'loaded' | 'failed';
  }

  export function createPaintedArtState(sceneKey: string): PaintedArtState {
    return { sceneKey, status: 'loading' };
  }

  export function settlePaintedArtLoad(
    state: PaintedArtState,
    sceneKey: string,
    next: 'loaded' | 'failed',
  ): PaintedArtState {
    return state.sceneKey === sceneKey && state.status === 'loading'
      ? { ...state, status: next }
      : state;
  }
</script>

<script lang="ts">
  import type { PaintedArtScene } from '../../lib/reader/index.ts';
  import { UI_STRINGS } from '../../lib/ui-strings.ts';
  import { paintedStageMotion } from './painted-stage-motion.ts';

  interface PaintedStageProps {
    readonly scene: PaintedArtScene;
    readonly calm?: boolean;
    readonly decorative?: boolean;
  }

  let { scene, calm = false, decorative = false }: PaintedStageProps = $props();

  let activeKey = $state('');
  let status = $state<'loading' | 'loaded' | 'failed'>('loading');
  const current = $derived(activeKey === scene.sceneKey ? status : 'loading');
  const failed = $derived(current === 'failed');

  function settle(sceneKey: string, next: 'loaded' | 'failed'): void {
    if (scene.sceneKey !== sceneKey) return;
    if (activeKey === sceneKey && status !== 'loading') return;
    activeKey = sceneKey;
    status = next;
  }

  function handleImageLoad(event: Event): void {
    const image = event.currentTarget as HTMLImageElement;
    const sceneKey = scene.sceneKey;
    if (image.naturalWidth === 0) return settle(sceneKey, 'failed');
    try {
      image.decode().then(
        () => settle(sceneKey, 'loaded'),
        () => settle(sceneKey, 'failed'),
      );
    } catch {
      settle(sceneKey, 'failed');
    }
  }

  function handleImageError(): void {
    settle(scene.sceneKey, 'failed');
  }
</script>

<!-- Painted stage art for a manifest scene. The decorative image uses
     slice-equivalent cover mapping with explicit dimensions, eager loading and
     an aria-hidden empty alt. Calm loading and unavailable notices stay readable
     over the token/paper fallback; Retry starts a fresh image attempt. Embedded
     decorative cards skip notices so an enclosing link keeps its own name.
     Motion and overlays are frozen under calm/reduced motion. -->
{#key scene.sceneKey}
  <div
    class="painted-stage"
    data-painted-stage={scene.sceneKey}
    data-painted-calm={calm || failed ? 'true' : 'false'}
    data-painted-state={current}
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
            onload={handleImageLoad}
            onerror={handleImageError}
          />
        </div>
      </div>
    {/if}
    {#if !decorative && current !== 'loaded'}
      <div class="painted-stage__notice">
        <p role="status">
          {failed ? UI_STRINGS.painted.unavailable : UI_STRINGS.painted.loading}
        </p>
        <button
          type="button"
          class="reader-action reader-action--secondary"
          onclick={() => {
            activeKey = scene.sceneKey;
            status = 'loading';
          }}
        >
          {UI_STRINGS.painted.retry}
        </button>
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
