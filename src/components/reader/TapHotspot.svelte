<script module lang="ts">
  import { HOTSPOT_STAGE_HEIGHT, HOTSPOT_STAGE_WIDTH } from '../../lib/reader/index.ts';
  import type { HotspotPoint } from '../../lib/reader/index.ts';

  export const HOTSPOT_TARGET_SIZE = 72;
  export const HOTSPOT_VIEWPORT_MARGIN = 8;
  export const HOTSPOT_SAFE_AREA_CLEARANCE = 70;
  export const HOTSPOT_CUE_VIEWPORT_RADIUS = 79;

  export interface HotspotAvoidRect {
    readonly left: number;
    readonly right: number;
    readonly top: number;
    readonly bottom: number;
  }

  export interface HotspotViewportMetrics {
    readonly stageWidth: number;
    readonly stageHeight: number;
    readonly viewportWidth: number;
    readonly viewportHeight: number;
  }

  export interface HotspotProjection {
    readonly rawX: number;
    readonly rawY: number;
    readonly centerX: number;
    readonly centerY: number;
    readonly left: number;
    readonly top: number;
    readonly size: number;
    readonly scale: number;
    readonly clampedX: boolean;
    readonly clampedY: boolean;
  }

  function positiveOr(value: number, fallback: number): number {
    return Number.isFinite(value) && value > 0 ? value : fallback;
  }

  function clamp(value: number, min: number, max: number): number {
    return Math.min(Math.max(value, min), max);
  }

  /**
   * Projects a 1600x1000 placeholder-stage point through the same
   * `xMidYMid slice` fit the stage SVG uses and clamps the native target's
   * center so the full target stays inside the viewport.
   */
  export function projectHotspot(
    point: HotspotPoint,
    metrics: HotspotViewportMetrics,
    avoid: readonly HotspotAvoidRect[] = [],
  ): HotspotProjection {
    const stageWidth = positiveOr(metrics.stageWidth, 1280);
    const stageHeight = positiveOr(metrics.stageHeight, 800);
    const viewportWidth = positiveOr(metrics.viewportWidth, stageWidth);
    const viewportHeight = positiveOr(metrics.viewportHeight, stageHeight);
    const scale = Math.max(stageWidth / HOTSPOT_STAGE_WIDTH, stageHeight / HOTSPOT_STAGE_HEIGHT);
    const offsetX = (stageWidth - HOTSPOT_STAGE_WIDTH * scale) / 2;
    const offsetY = (stageHeight - HOTSPOT_STAGE_HEIGHT * scale) / 2;
    const rawX = offsetX + point.x * scale;
    const rawY = offsetY + point.y * scale;
    const size = HOTSPOT_TARGET_SIZE;
    const half = size / 2;
    const targetMargin = half + HOTSPOT_VIEWPORT_MARGIN;
    const cueMargin = Math.max(
      targetMargin,
      HOTSPOT_CUE_VIEWPORT_RADIUS * scale + HOTSPOT_VIEWPORT_MARGIN,
    );
    const horizontalMargin = avoid.length > 0 ? cueMargin : targetMargin;
    const minX = horizontalMargin;
    const maxX = Math.max(minX, viewportWidth - horizontalMargin);
    const minY = half + HOTSPOT_VIEWPORT_MARGIN;
    const maxY = Math.max(minY, viewportHeight - half - HOTSPOT_VIEWPORT_MARGIN);
    let centerX = clamp(rawX, minX, maxX);
    let centerY = clamp(rawY, minY, maxY);

    if (avoid.length > 0) {
      const clearance = HOTSPOT_SAFE_AREA_CLEARANCE;
      const overlaps = (x: number, y: number): boolean =>
        avoid.some(
          (rect) =>
            x > rect.left - clearance &&
            x < rect.right + clearance &&
            y > rect.top - clearance &&
            y < rect.bottom + clearance,
        );
      if (overlaps(centerX, centerY)) {
        const candidates = avoid.flatMap((rect) => [
          { x: rect.right + clearance, y: centerY },
          { x: rect.left - clearance, y: centerY },
          { x: centerX, y: rect.bottom + clearance },
          { x: centerX, y: rect.top - clearance },
        ]);
        const inBounds = (candidate: { x: number; y: number }): boolean =>
          candidate.x >= minX && candidate.x <= maxX && candidate.y >= minY && candidate.y <= maxY;
        const safe = candidates.find(
          (candidate) => inBounds(candidate) && !overlaps(candidate.x, candidate.y),
        );
        if (safe !== undefined) {
          centerX = safe.x;
          centerY = safe.y;
        } else {
          // Compact and short viewports have no in-viewport safe spot beside the
          // panel, so stack the hotspot below every avoided region instead of
          // leaving it over reading copy.
          const cueRadius = (HOTSPOT_CUE_VIEWPORT_RADIUS + 4) * scale;
          const stackClearance = Math.max(clearance, cueRadius + HOTSPOT_VIEWPORT_MARGIN);
          const stackMarginX = Math.max(horizontalMargin, cueRadius + HOTSPOT_VIEWPORT_MARGIN);
          const stackMinX = stackMarginX;
          const stackMaxX = Math.max(stackMinX, viewportWidth - stackMarginX);
          const stackTop = Math.max(...avoid.map((rect) => rect.bottom));
          centerX = clamp(centerX, stackMinX, stackMaxX);
          centerY = stackTop + stackClearance;
        }
      }
    }

    return {
      rawX,
      rawY,
      centerX,
      centerY,
      left: centerX - half,
      top: centerY - half,
      size,
      scale,
      clampedX: centerX !== rawX,
      clampedY: centerY !== rawY,
    };
  }
</script>

<script lang="ts">
  import { onMount } from 'svelte';
  import type {
    CueAudioContextLike,
    HotspotController,
    HotspotControllerSnapshot,
    HotspotModel,
    HotspotMotionAdapter,
    PaintedHotspotAnchor,
  } from '../../lib/reader/index.ts';
  import { createCueAudioEngine, createHotspotController } from '../../lib/reader/index.ts';
  import { UI_STRINGS } from '../../lib/ui-strings.ts';

  interface TapHotspotProps {
    readonly hotspot: HotspotModel;
    readonly captionId: string;
    readonly calm?: boolean;
    readonly soundEnabled?: boolean;
    readonly motionAdapter?: HotspotMotionAdapter | null;
    readonly productionAnchor?: PaintedHotspotAnchor | null;
    readonly getSharedAudioContext?: (() => CueAudioContextLike | null) | null;
    readonly onAnnounce?: (caption: string) => void;
  }

  let {
    hotspot,
    captionId,
    calm = false,
    soundEnabled = true,
    motionAdapter = null,
    productionAnchor = null,
    getSharedAudioContext = null,
    onAnnounce = () => {},
  }: TapHotspotProps = $props();

  let layerEl: HTMLDivElement | null = $state(null);
  let controller: HotspotController | null = $state.raw(null);
  let snapshot = $state<HotspotControllerSnapshot | null>(null);
  let active = $state(false);
  let metrics = $state<HotspotViewportMetrics>({
    stageWidth: 1280,
    stageHeight: 800,
    viewportWidth: 1280,
    viewportHeight: 800,
  });
  let avoidRects = $state.raw<readonly HotspotAvoidRect[]>([]);

  const stagePreset = $derived(productionAnchor?.preset ?? hotspot.preset);
  const productionDaisies = $derived(productionAnchor !== null);
  const projection = $derived(projectHotspot(stagePreset.position, metrics, avoidRects));
  const cueStageX = $derived(
    stagePreset.position.x + (projection.centerX - projection.rawX) / projection.scale,
  );
  const cueStageY = $derived(
    stagePreset.position.y + (projection.centerY - projection.rawY) / projection.scale,
  );
  const visualKey = $derived(stagePreset.visualKey);
  const calmForDisplay = $derived(calm || snapshot?.calm === true);
  const activeGeneration = $derived(snapshot?.generation ?? 0);
  const responseClassName = $derived.by(() => {
    if (!active) {
      return '';
    }
    const calmVariant = snapshot?.calmVariant ?? null;
    if (snapshot?.calm === true && calmVariant !== null) {
      return `${calmVariant.className} hotspot-response--running`;
    }
    return `${stagePreset.className} hotspot-response--running`;
  });
  const activeCalmVariant = $derived(
    active && snapshot?.calm === true && snapshot.calmVariant !== null
      ? snapshot.calmVariant.kind
      : null,
  );

  function measure(): void {
    if (layerEl === null || typeof window === 'undefined') {
      return;
    }
    const rect = layerEl.getBoundingClientRect();
    const view = layerEl.closest('.reader-view');
    metrics = {
      stageWidth: rect.width > 0 ? rect.width : window.innerWidth,
      stageHeight: rect.height > 0 ? rect.height : window.innerHeight,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    };
    const nextAvoid: HotspotAvoidRect[] = [];
    for (const target of ['.reader-topbar', '.reader-panel']) {
      const element = view?.querySelector(target) ?? null;
      const bounds = element?.getBoundingClientRect() ?? null;
      if (bounds !== null && bounds.width > 0 && bounds.height > 0) {
        nextAvoid.push({
          left: bounds.left - rect.left,
          right: bounds.right - rect.left,
          top: bounds.top - rect.top,
          bottom: bounds.bottom - rect.top,
        });
      }
    }
    avoidRects = nextAvoid;
  }

  function handleActivate(): void {
    const current = controller;
    if (current === null) {
      return;
    }
    if (current.activate(hotspot.pageId)) {
      onAnnounce(hotspot.caption);
    }
  }

  onMount(() => {
    measure();
    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && layerEl !== null) {
      resizeObserver = new ResizeObserver(() => measure());
      resizeObserver.observe(layerEl);
      const view = layerEl.closest('.reader-view');
      for (const selector of ['.reader-topbar', '.reader-panel']) {
        const element = view?.querySelector(selector) ?? null;
        if (element !== null) {
          resizeObserver.observe(element);
        }
      }
    }
    window.addEventListener('resize', measure, { passive: true });

    const audio = createCueAudioEngine({
      getSharedAudioContext: () => getSharedAudioContext?.() ?? null,
    });
    const instance = createHotspotController({
      audio,
      motion: motionAdapter,
      initialCalm: calm,
      initialSoundEnabled: soundEnabled,
      initialPageId: hotspot.pageId,
      onSnapshot: (next) => {
        snapshot = next;
        active = next.active;
      },
    });
    controller = instance;
    snapshot = instance.getSnapshot();
    active = snapshot.active;

    return () => {
      window.removeEventListener('resize', measure);
      resizeObserver?.disconnect();
      controller = null;
      instance.dispose();
    };
  });

  $effect(() => {
    controller?.setCalm(calm);
  });

  $effect(() => {
    controller?.setSoundEnabled(soundEnabled);
  });

  $effect(() => {
    controller?.setPage(hotspot.pageId);
  });
</script>

<div
  class="tap-hotspot-layer"
  role="group"
  aria-label={UI_STRINGS.hotspot.regionLabel}
  data-hotspot-page={hotspot.pageId}
  data-hotspot-visual={visualKey}
  data-hotspot-calm={calmForDisplay ? 'true' : 'false'}
  data-hotspot-production={productionDaisies ? 'true' : 'false'}
  data-hotspot-anchor={productionAnchor?.placementId}
  bind:this={layerEl}
>
  <svg
    class="tap-hotspot-art"
    viewBox="0 0 1600 1000"
    preserveAspectRatio="xMidYMid slice"
    aria-hidden="true"
    focusable="false"
  >
    <g
      class="{stagePreset.cueClassName} hotspot-cue--production"
      class:hotspot-cue--production-active={productionDaisies}
      transform="translate({cueStageX} {cueStageY})"
      data-hotspot-cue
      data-hotspot-production={productionDaisies ? 'true' : 'false'}
    >
      <circle class="hotspot-cue__glow" r="82" fill="var(--art-meadow-buttercup)" />
      <circle
        class="hotspot-cue__ring hotspot-cue__shimmer"
        r="60"
        fill="none"
        stroke="var(--art-ui-cue)"
        stroke-width="4"
        stroke-dasharray="14 12"
        stroke-linecap="round"
      />
      <circle
        class="hotspot-cue__ring"
        r="47"
        fill="var(--art-meadow-cream)"
        fill-opacity="0.82"
        stroke="var(--art-ui-cue)"
        stroke-width="7"
      />
      <path
        class="hotspot-cue__mark"
        d="M0 -25 L8 -8 L25 0 L8 8 L0 25 L-8 8 L-25 0 L-8 -8 Z"
        fill="var(--art-ui-cue)"
      />
      <circle r="6" fill="var(--art-ui-surface)" />
      <path
        d="M0 -64 L0 -55 M0 64 L0 55 M-64 0 L-55 0 M64 0 L55 0"
        fill="none"
        stroke="var(--art-ui-cue)"
        stroke-width="5"
        stroke-linecap="round"
      />
    </g>

    {#if active}
      {#key activeGeneration}
        <g
          class={responseClassName}
          transform="translate({cueStageX} {cueStageY})"
          data-hotspot-response
          data-hotspot-visual-part={visualKey}
          data-hotspot-calm-variant={activeCalmVariant ?? 'none'}
          data-hotspot-production={productionDaisies ? 'true' : 'false'}
        >
          <circle class="hotspot-response__calm-glow" r="92" fill="var(--art-meadow-buttercup)" />

          {#if visualKey === 'butterfly-flutter'}
            <g class="hotspot-visual hotspot-visual--butterfly">
              <ellipse
                cx="0"
                cy="76"
                rx="42"
                ry="10"
                fill="var(--art-light-shadow)"
                opacity="0.16"
              />
              <g class="hotspot-butterfly__flight">
                <g class="hotspot-butterfly__wing hotspot-butterfly__wing--left">
                  <path
                    d="M-4 2 C-50 -62 -92 -30 -58 10 C-94 36 -48 68 -6 26 Z"
                    fill="var(--art-char-butterfly)"
                    stroke="var(--art-char-butterfly-deep)"
                    stroke-width="5"
                    stroke-linejoin="round"
                  />
                  <circle cx="-42" cy="-10" r="9" fill="var(--art-meadow-blossom)" />
                  <circle cx="-40" cy="30" r="7" fill="var(--art-meadow-cream)" />
                </g>
                <g class="hotspot-butterfly__wing hotspot-butterfly__wing--right">
                  <path
                    d="M4 2 C50 -62 92 -30 58 10 C94 36 48 68 6 26 Z"
                    fill="var(--art-char-butterfly)"
                    stroke="var(--art-char-butterfly-deep)"
                    stroke-width="5"
                    stroke-linejoin="round"
                  />
                  <circle cx="42" cy="-10" r="9" fill="var(--art-meadow-blossom)" />
                  <circle cx="40" cy="30" r="7" fill="var(--art-meadow-cream)" />
                </g>
                <ellipse cx="0" cy="14" rx="7" ry="26" fill="var(--art-ui-ink)" />
                <path
                  d="M-3 -10 C-12 -32 -26 -34 -30 -22 M3 -10 C12 -32 26 -34 30 -22"
                  fill="none"
                  stroke="var(--art-ui-ink)"
                  stroke-width="4"
                  stroke-linecap="round"
                />
              </g>
            </g>
          {:else if visualKey === 'bluebird-bob-notes'}
            <g class="hotspot-visual hotspot-visual--bluebird">
              <ellipse
                cx="0"
                cy="54"
                rx="48"
                ry="10"
                fill="var(--art-light-shadow)"
                opacity="0.16"
              />
              <g class="hotspot-bluebird__bob">
                <path d="M-30 8 L-72 -8 L-62 18 L-32 26 Z" fill="var(--art-char-bluebird-deep)" />
                <ellipse cx="0" cy="8" rx="38" ry="30" fill="var(--art-char-bluebird)" />
                <circle cx="26" cy="-14" r="24" fill="var(--art-char-bluebird)" />
                <path
                  class="hotspot-bluebird__wing"
                  d="M-14 -4 C-50 -44 -10 -56 10 -14 C6 2 -4 6 -14 -4 Z"
                  fill="var(--art-char-bluebird-deep)"
                />
                <circle cx="35" cy="-18" r="5" fill="var(--art-ui-ink)" />
                <path d="M46 -12 L66 -7 L46 -1 Z" fill="var(--art-meadow-gold)" />
                <path
                  d="M20 -36 C10 -50 4 -58 12 -64 C22 -56 26 -46 24 -36 Z"
                  fill="var(--art-char-bluebird-deep)"
                />
              </g>
              <g transform="translate(-56 -50)">
                <g class="hotspot-bluebird__note hotspot-bluebird__note--1">
                  <circle cx="0" cy="0" r="7" fill="var(--art-ui-cue)" />
                  <path
                    d="M7 -2 L7 -26 L20 -20 L20 -15 L12 -19 L12 -2 Z"
                    fill="var(--art-ui-cue)"
                  />
                </g>
              </g>
              <g transform="translate(66 -70)">
                <g class="hotspot-bluebird__note hotspot-bluebird__note--2">
                  <circle cx="0" cy="0" r="6" fill="var(--art-ui-cue)" />
                  <path
                    d="M6 -2 L6 -22 L17 -17 L17 -13 L10 -16 L10 -2 Z"
                    fill="var(--art-ui-cue)"
                  />
                </g>
              </g>
              <g transform="translate(82 -16)">
                <g class="hotspot-bluebird__note hotspot-bluebird__note--3">
                  <circle cx="0" cy="0" r="5" fill="var(--art-ui-cue)" />
                  <path d="M5 -2 L5 -18 L14 -14 L14 -10 L8 -13 L8 -2 Z" fill="var(--art-ui-cue)" />
                </g>
              </g>
            </g>
          {:else if visualKey === 'daisy-sway-petals'}
            <g
              class="hotspot-visual hotspot-visual--daisy"
              class:hotspot-visual--production-daisies={productionDaisies}
            >
              <ellipse
                cx="0"
                cy="82"
                rx="82"
                ry="12"
                fill="var(--art-light-shadow)"
                opacity="0.14"
              />
              <path
                d="M-52 74 C-50 32 -46 10 -42 -6 M0 76 C0 30 4 2 2 -16 M52 74 C50 34 46 16 44 2"
                fill="none"
                stroke="var(--art-meadow-leaf-deep)"
                stroke-width="6"
                stroke-linecap="round"
              />
              <path
                d="M-46 44 C-70 30 -76 48 -54 56 M36 44 C62 30 66 50 44 56"
                fill="var(--art-meadow-leaf)"
                stroke="var(--art-meadow-leaf-deep)"
                stroke-width="4"
                stroke-linejoin="round"
              />
              <g transform="translate(-42 -8)">
                <g class="hotspot-daisy__head hotspot-daisy__head--1">
                  <circle
                    cx="0"
                    cy="-17"
                    r="12"
                    fill="var(--art-meadow-white)"
                    stroke="var(--art-meadow-paper-deep)"
                    stroke-width="3"
                  />
                  <circle
                    cx="16"
                    cy="-5"
                    r="12"
                    fill="var(--art-meadow-white)"
                    stroke="var(--art-meadow-paper-deep)"
                    stroke-width="3"
                  />
                  <circle
                    cx="10"
                    cy="14"
                    r="12"
                    fill="var(--art-meadow-white)"
                    stroke="var(--art-meadow-paper-deep)"
                    stroke-width="3"
                  />
                  <circle
                    cx="-10"
                    cy="14"
                    r="12"
                    fill="var(--art-meadow-white)"
                    stroke="var(--art-meadow-paper-deep)"
                    stroke-width="3"
                  />
                  <circle
                    cx="-16"
                    cy="-5"
                    r="12"
                    fill="var(--art-meadow-white)"
                    stroke="var(--art-meadow-paper-deep)"
                    stroke-width="3"
                  />
                  <circle
                    r="9"
                    fill="var(--art-meadow-sunflower)"
                    stroke="var(--art-meadow-gold)"
                    stroke-width="3"
                  />
                </g>
              </g>
              <g transform="translate(2 -18)">
                <g class="hotspot-daisy__head hotspot-daisy__head--2">
                  <circle
                    cx="0"
                    cy="-15"
                    r="11"
                    fill="var(--art-meadow-white)"
                    stroke="var(--art-meadow-paper-deep)"
                    stroke-width="3"
                  />
                  <circle
                    cx="14"
                    cy="-4"
                    r="11"
                    fill="var(--art-meadow-white)"
                    stroke="var(--art-meadow-paper-deep)"
                    stroke-width="3"
                  />
                  <circle
                    cx="9"
                    cy="12"
                    r="11"
                    fill="var(--art-meadow-white)"
                    stroke="var(--art-meadow-paper-deep)"
                    stroke-width="3"
                  />
                  <circle
                    cx="-9"
                    cy="12"
                    r="11"
                    fill="var(--art-meadow-white)"
                    stroke="var(--art-meadow-paper-deep)"
                    stroke-width="3"
                  />
                  <circle
                    cx="-14"
                    cy="-4"
                    r="11"
                    fill="var(--art-meadow-white)"
                    stroke="var(--art-meadow-paper-deep)"
                    stroke-width="3"
                  />
                  <circle
                    r="8"
                    fill="var(--art-meadow-sunflower)"
                    stroke="var(--art-meadow-gold)"
                    stroke-width="3"
                  />
                </g>
              </g>
              <g transform="translate(44 2)">
                <g class="hotspot-daisy__head hotspot-daisy__head--3">
                  <circle
                    cx="0"
                    cy="-16"
                    r="11"
                    fill="var(--art-meadow-white)"
                    stroke="var(--art-meadow-paper-deep)"
                    stroke-width="3"
                  />
                  <circle
                    cx="15"
                    cy="-5"
                    r="11"
                    fill="var(--art-meadow-white)"
                    stroke="var(--art-meadow-paper-deep)"
                    stroke-width="3"
                  />
                  <circle
                    cx="9"
                    cy="13"
                    r="11"
                    fill="var(--art-meadow-white)"
                    stroke="var(--art-meadow-paper-deep)"
                    stroke-width="3"
                  />
                  <circle
                    cx="-9"
                    cy="13"
                    r="11"
                    fill="var(--art-meadow-white)"
                    stroke="var(--art-meadow-paper-deep)"
                    stroke-width="3"
                  />
                  <circle
                    cx="-15"
                    cy="-5"
                    r="11"
                    fill="var(--art-meadow-white)"
                    stroke="var(--art-meadow-paper-deep)"
                    stroke-width="3"
                  />
                  <circle
                    r="8"
                    fill="var(--art-meadow-sunflower)"
                    stroke="var(--art-meadow-gold)"
                    stroke-width="3"
                  />
                </g>
              </g>
              <g transform="translate(-76 -28)">
                <g class="hotspot-daisy__petal hotspot-daisy__petal--1">
                  <ellipse
                    cx="0"
                    cy="0"
                    rx="7"
                    ry="11"
                    fill="var(--art-meadow-blossom)"
                    stroke="var(--art-meadow-paper-deep)"
                    stroke-width="2"
                  />
                </g>
              </g>
              <g transform="translate(76 -42)">
                <g class="hotspot-daisy__petal hotspot-daisy__petal--2">
                  <ellipse
                    cx="0"
                    cy="0"
                    rx="6"
                    ry="10"
                    fill="var(--art-meadow-white)"
                    stroke="var(--art-meadow-paper-deep)"
                    stroke-width="2"
                  />
                </g>
              </g>
            </g>
          {:else if visualKey === 'oak-leaf-drift'}
            <g class="hotspot-visual hotspot-visual--oak">
              <path
                class="hotspot-oak__branch"
                d="M-82 24 C-42 4 -8 -10 54 -18 M-34 4 C-20 -18 -8 -26 4 -34 M22 -8 C36 8 46 14 62 18"
                fill="none"
                stroke="var(--art-meadow-shell-deep)"
                stroke-width="8"
                stroke-linecap="round"
              />
              <g transform="translate(-26 -22)">
                <g class="hotspot-oak__leaf hotspot-oak__leaf--branch">
                  <path
                    d="M0 0 C20 -26 54 -20 60 4 C38 28 8 24 0 0 Z"
                    fill="var(--art-meadow-leaf)"
                    stroke="var(--art-meadow-leaf-deep)"
                    stroke-width="4"
                    stroke-linejoin="round"
                  />
                  <path
                    d="M6 2 C22 2 38 2 52 2"
                    fill="none"
                    stroke="var(--art-meadow-leaf-deep)"
                    stroke-width="3"
                    stroke-linecap="round"
                  />
                </g>
              </g>
              <g transform="translate(6 -38) rotate(-28)">
                <g class="hotspot-oak__leaf hotspot-oak__leaf--branch">
                  <path
                    d="M0 0 C18 -24 48 -18 54 4 C34 26 8 22 0 0 Z"
                    fill="var(--art-meadow-olive)"
                    stroke="var(--art-meadow-leaf-deep)"
                    stroke-width="4"
                    stroke-linejoin="round"
                  />
                  <path
                    d="M6 2 C20 2 34 2 46 2"
                    fill="none"
                    stroke="var(--art-meadow-leaf-deep)"
                    stroke-width="3"
                    stroke-linecap="round"
                  />
                </g>
              </g>
              <g transform="translate(-18 6) rotate(38)">
                <g class="hotspot-oak__leaf hotspot-oak__leaf--drift hotspot-oak__leaf--1">
                  <path
                    d="M0 0 C16 -20 44 -16 50 4 C30 24 8 20 0 0 Z"
                    fill="var(--art-meadow-leaf)"
                    stroke="var(--art-meadow-leaf-deep)"
                    stroke-width="4"
                    stroke-linejoin="round"
                  />
                  <path
                    d="M6 2 C18 2 30 2 42 2"
                    fill="none"
                    stroke="var(--art-meadow-leaf-deep)"
                    stroke-width="3"
                    stroke-linecap="round"
                  />
                </g>
              </g>
              <g transform="translate(48 -44) rotate(-12)">
                <g class="hotspot-oak__leaf hotspot-oak__leaf--drift hotspot-oak__leaf--2">
                  <path
                    d="M0 0 C14 -18 40 -14 46 4 C28 22 8 18 0 0 Z"
                    fill="var(--art-meadow-olive)"
                    stroke="var(--art-meadow-leaf-deep)"
                    stroke-width="4"
                    stroke-linejoin="round"
                  />
                  <path
                    d="M6 2 C18 2 28 2 38 2"
                    fill="none"
                    stroke="var(--art-meadow-leaf-deep)"
                    stroke-width="3"
                    stroke-linecap="round"
                  />
                </g>
              </g>
            </g>
          {:else if visualKey === 'snail-peek-sparkles'}
            <g class="hotspot-visual hotspot-visual--snail">
              <ellipse
                cx="-4"
                cy="52"
                rx="62"
                ry="12"
                fill="var(--art-light-shadow)"
                opacity="0.14"
              />
              <path
                d="M-62 36 C-38 14 34 12 62 34 C42 50 -38 52 -62 36 Z"
                fill="var(--art-meadow-leaf)"
                stroke="var(--art-meadow-leaf-deep)"
                stroke-width="4"
              />
              <g class="hotspot-snail__body">
                <path
                  d="M-42 28 C-28 20 8 20 24 28 C34 34 28 46 14 46 L-38 46 C-52 46 -54 34 -42 28 Z"
                  fill="var(--art-char-snail-body)"
                  stroke="var(--art-meadow-shell-deep)"
                  stroke-width="4"
                />
                <g class="hotspot-snail__head">
                  <path
                    d="M14 30 C26 18 38 14 46 18 C54 22 52 36 42 40 C32 42 22 38 14 30 Z"
                    fill="var(--art-char-snail-body)"
                    stroke="var(--art-meadow-shell-deep)"
                    stroke-width="4"
                  />
                  <path
                    d="M40 18 C40 4 44 -4 48 -8 M46 20 C54 8 60 2 66 0"
                    fill="none"
                    stroke="var(--art-meadow-shell-deep)"
                    stroke-width="4"
                    stroke-linecap="round"
                  />
                  <circle cx="48" cy="-8" r="5" fill="var(--art-ui-ink)" />
                  <circle cx="66" cy="0" r="5" fill="var(--art-ui-ink)" />
                </g>
                <circle
                  cx="-14"
                  cy="6"
                  r="30"
                  fill="var(--art-char-snail-shell)"
                  stroke="var(--art-meadow-shell-deep)"
                  stroke-width="5"
                />
                <path
                  d="M-32 8 C-30 -10 -10 -18 4 -6 C14 4 8 20 -6 20 C-16 20 -20 10 -14 4"
                  fill="none"
                  stroke="var(--art-meadow-shell-deep)"
                  stroke-width="5"
                  stroke-linecap="round"
                />
              </g>
              <g transform="translate(58 -48)">
                <path
                  class="hotspot-sparkle hotspot-sparkle--1"
                  d="M0 -12 L4 -4 L12 0 L4 4 L0 12 L-4 4 L-12 0 L-4 -4 Z"
                  fill="var(--art-meadow-sunflower)"
                />
              </g>
              <g transform="translate(82 -16)">
                <path
                  class="hotspot-sparkle hotspot-sparkle--2"
                  d="M0 -9 L3 -3 L9 0 L3 3 L0 9 L-3 3 L-9 0 L-3 -3 Z"
                  fill="var(--art-ui-cue)"
                />
              </g>
              <g transform="translate(44 -68)">
                <path
                  class="hotspot-sparkle hotspot-sparkle--3"
                  d="M0 -8 L3 -3 L8 0 L3 3 L0 8 L-3 3 L-8 0 L-3 -3 Z"
                  fill="var(--art-meadow-sunflower)"
                />
              </g>
            </g>
          {:else if visualKey === 'bell-flower-swing-rings'}
            <g class="hotspot-visual hotspot-visual--bell">
              <path
                d="M0 78 C0 36 0 4 0 -30"
                fill="none"
                stroke="var(--art-meadow-leaf-deep)"
                stroke-width="7"
                stroke-linecap="round"
              />
              <path
                d="M2 44 C28 22 46 34 30 48 C18 54 6 50 2 44 Z"
                fill="var(--art-meadow-leaf)"
                stroke="var(--art-meadow-leaf-deep)"
                stroke-width="4"
              />
              <g class="hotspot-bell__ring hotspot-bell__ring--1">
                <circle
                  cx="0"
                  cy="-10"
                  r="52"
                  fill="none"
                  stroke="var(--art-ui-cue)"
                  stroke-width="5"
                />
              </g>
              <g class="hotspot-bell__ring hotspot-bell__ring--2">
                <circle
                  cx="0"
                  cy="-10"
                  r="68"
                  fill="none"
                  stroke="var(--art-meadow-sunflower)"
                  stroke-width="4"
                />
              </g>
              <g transform="translate(0 -22)">
                <g class="hotspot-bell__swing">
                  <path
                    d="M-32 -18 C-38 18 -18 40 0 40 C18 40 38 18 32 -18 C18 -28 -18 -28 -32 -18 Z"
                    fill="var(--art-char-bluebird)"
                    stroke="var(--art-char-bluebird-deep)"
                    stroke-width="5"
                    stroke-linejoin="round"
                  />
                  <path
                    d="M-14 14 C-8 26 -2 32 0 34 C2 32 8 26 14 14"
                    fill="none"
                    stroke="var(--art-meadow-cream)"
                    stroke-width="4"
                    stroke-linecap="round"
                  />
                  <circle
                    cx="0"
                    cy="42"
                    r="7"
                    fill="var(--art-meadow-sunflower)"
                    stroke="var(--art-meadow-gold)"
                    stroke-width="3"
                  />
                  <path
                    d="M-32 -18 C-16 -10 16 -10 32 -18"
                    fill="none"
                    stroke="var(--art-meadow-leaf-deep)"
                    stroke-width="6"
                    stroke-linecap="round"
                  />
                </g>
              </g>
            </g>
          {:else if visualKey === 'daisy-basket-shower'}
            <g class="hotspot-visual hotspot-visual--basket">
              <ellipse
                cx="0"
                cy="56"
                rx="70"
                ry="12"
                fill="var(--art-light-shadow)"
                opacity="0.14"
              />
              <path
                d="M-48 2 C-46 -56 46 -56 48 2"
                fill="none"
                stroke="var(--art-meadow-shell-deep)"
                stroke-width="9"
                stroke-linecap="round"
              />
              <path
                d="M-58 0 L58 0 L44 48 L-44 48 Z"
                fill="var(--art-meadow-shell)"
                stroke="var(--art-meadow-shell-deep)"
                stroke-width="5"
                stroke-linejoin="round"
              />
              <path
                d="M-42 14 L42 14 M-36 30 L36 30 M-20 2 L-14 46 M0 2 L0 46 M20 2 L14 46"
                fill="none"
                stroke="var(--art-meadow-shell-deep)"
                stroke-width="3"
                stroke-linecap="round"
              />
              <g transform="translate(-22 -18)">
                <circle
                  cx="0"
                  cy="-10"
                  r="8"
                  fill="var(--art-meadow-white)"
                  stroke="var(--art-meadow-paper-deep)"
                  stroke-width="2"
                />
                <circle
                  cx="10"
                  cy="2"
                  r="8"
                  fill="var(--art-meadow-white)"
                  stroke="var(--art-meadow-paper-deep)"
                  stroke-width="2"
                />
                <circle
                  cx="-10"
                  cy="2"
                  r="8"
                  fill="var(--art-meadow-white)"
                  stroke="var(--art-meadow-paper-deep)"
                  stroke-width="2"
                />
                <circle
                  r="6"
                  fill="var(--art-meadow-sunflower)"
                  stroke="var(--art-meadow-gold)"
                  stroke-width="2"
                />
              </g>
              <g transform="translate(24 -24)">
                <circle
                  cx="0"
                  cy="-9"
                  r="7"
                  fill="var(--art-meadow-blossom)"
                  stroke="var(--art-meadow-paper-deep)"
                  stroke-width="2"
                />
                <circle
                  cx="9"
                  cy="2"
                  r="7"
                  fill="var(--art-meadow-blossom)"
                  stroke="var(--art-meadow-paper-deep)"
                  stroke-width="2"
                />
                <circle
                  cx="-9"
                  cy="2"
                  r="7"
                  fill="var(--art-meadow-blossom)"
                  stroke="var(--art-meadow-paper-deep)"
                  stroke-width="2"
                />
                <circle
                  r="5"
                  fill="var(--art-meadow-sunflower)"
                  stroke="var(--art-meadow-gold)"
                  stroke-width="2"
                />
              </g>
              <g transform="translate(-62 -58)">
                <g class="hotspot-basket__petal hotspot-basket__petal--1">
                  <ellipse
                    cx="0"
                    cy="0"
                    rx="7"
                    ry="11"
                    fill="var(--art-meadow-blossom)"
                    stroke="var(--art-meadow-paper-deep)"
                    stroke-width="2"
                  />
                </g>
              </g>
              <g transform="translate(10 -78)">
                <g class="hotspot-basket__petal hotspot-basket__petal--2">
                  <ellipse
                    cx="0"
                    cy="0"
                    rx="6"
                    ry="10"
                    fill="var(--art-meadow-white)"
                    stroke="var(--art-meadow-paper-deep)"
                    stroke-width="2"
                  />
                </g>
              </g>
              <g transform="translate(66 -52)">
                <g class="hotspot-basket__petal hotspot-basket__petal--3">
                  <ellipse
                    cx="0"
                    cy="0"
                    rx="6"
                    ry="10"
                    fill="var(--art-meadow-blossom)"
                    stroke="var(--art-meadow-paper-deep)"
                    stroke-width="2"
                  />
                </g>
              </g>
              <g transform="translate(-24 -66)">
                <g class="hotspot-basket__leaf hotspot-basket__leaf--1">
                  <path
                    d="M0 0 C12 -14 30 -12 34 0 C22 12 6 10 0 0 Z"
                    fill="var(--art-meadow-leaf)"
                    stroke="var(--art-meadow-leaf-deep)"
                    stroke-width="3"
                  />
                </g>
              </g>
            </g>
          {:else if visualKey === 'clover-glow-sparkles'}
            <g class="hotspot-visual hotspot-visual--clover">
              <circle
                class="hotspot-clover__glow"
                cx="0"
                cy="-4"
                r="76"
                fill="var(--art-meadow-buttercup)"
                opacity="0.45"
              />
              <path
                class="hotspot-clover__stem"
                d="M0 34 C0 56 -6 72 -12 86"
                fill="none"
                stroke="var(--art-meadow-leaf-deep)"
                stroke-width="7"
                stroke-linecap="round"
              />
              <g class="hotspot-clover__leaves">
                <g transform="translate(0 -4)">
                  <path
                    d="M0 0 C-34 -10 -34 -44 0 -34 C34 -44 34 -10 0 0 Z"
                    fill="var(--art-meadow-clover)"
                    stroke="var(--art-meadow-leaf-deep)"
                    stroke-width="4"
                  />
                  <path
                    d="M0 0 C34 -10 34 -44 0 -34 C-34 -44 -34 -10 0 0 Z"
                    fill="var(--art-meadow-leaf)"
                    stroke="var(--art-meadow-leaf-deep)"
                    stroke-width="4"
                  />
                  <path
                    d="M0 0 C-34 10 -34 44 0 34 C34 44 34 10 0 0 Z"
                    fill="var(--art-meadow-clover)"
                    stroke="var(--art-meadow-leaf-deep)"
                    stroke-width="4"
                  />
                  <path
                    d="M0 0 C34 10 34 44 0 34 C-34 44 -34 10 0 0 Z"
                    fill="var(--art-meadow-leaf)"
                    stroke="var(--art-meadow-leaf-deep)"
                    stroke-width="4"
                  />
                  <circle
                    r="6"
                    fill="var(--art-meadow-cream)"
                    stroke="var(--art-meadow-leaf-deep)"
                    stroke-width="3"
                  />
                </g>
              </g>
              <g transform="translate(-66 -62)">
                <path
                  class="hotspot-sparkle hotspot-sparkle--1"
                  d="M0 -12 L4 -4 L12 0 L4 4 L0 12 L-4 4 L-12 0 L-4 -4 Z"
                  fill="var(--art-meadow-sunflower)"
                />
              </g>
              <g transform="translate(68 -50)">
                <path
                  class="hotspot-sparkle hotspot-sparkle--2"
                  d="M0 -10 L3 -3 L10 0 L3 3 L0 10 L-3 3 L-10 0 L-3 -3 Z"
                  fill="var(--art-ui-cue)"
                />
              </g>
              <g transform="translate(52 -82)">
                <path
                  class="hotspot-sparkle hotspot-sparkle--3"
                  d="M0 -9 L3 -3 L9 0 L3 3 L0 9 L-3 3 L-9 0 L-3 -3 Z"
                  fill="var(--art-meadow-sunflower)"
                />
              </g>
              <g transform="translate(-48 -86)">
                <path
                  class="hotspot-sparkle hotspot-sparkle--4"
                  d="M0 -8 L3 -3 L8 0 L3 3 L0 8 L-3 3 L-8 0 L-3 -3 Z"
                  fill="var(--art-meadow-sunflower)"
                />
              </g>
            </g>
          {/if}
        </g>
      {/key}
    {/if}
  </svg>

  <button
    type="button"
    class="tap-hotspot"
    aria-label={hotspot.accessibleLabel}
    aria-describedby={captionId}
    data-hotspot-button
    data-hotspot-page={hotspot.pageId}
    data-hotspot-active={active ? 'true' : 'false'}
    data-hotspot-anchor={productionAnchor?.placementId}
    style="left: {projection.left}px; top: {projection.top}px; width: {projection.size}px; height: {projection.size}px;"
    onclick={handleActivate}
  ></button>
</div>
