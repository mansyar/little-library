import {
  getHotspotPreset,
  HOTSPOT_SAFE_INSET,
  HOTSPOT_STAGE_HEIGHT,
  HOTSPOT_STAGE_WIDTH,
  type HotspotPageId,
  type HotspotPagePreset,
  type HotspotPoint,
} from './hotspots.ts';
import { getProductionStageScene } from './production-scene.ts';

/**
 * Derived, reader-side hotspot anchor metadata read from the composed production
 * scene. The source of truth for Page 3 daisy placement stays in the art recipe;
 * this module only adapts its validated coordinates onto the existing hotspot
 * preset contract for safe-zone clamping and projection.
 */
export interface ProductionHotspotAnchor {
  readonly pageId: HotspotPageId;
  readonly placementId: string;
  readonly selector: string;
  readonly label: string;
  readonly position: HotspotPoint;
  readonly preset: HotspotPagePreset;
  readonly safeZone: {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
  };
}

const ANCHOR_CACHE = new Map<string, ProductionHotspotAnchor | null>();

function isInsideStageSafeInset(position: HotspotPoint): boolean {
  return (
    position.x >= HOTSPOT_SAFE_INSET &&
    position.x <= HOTSPOT_STAGE_WIDTH - HOTSPOT_SAFE_INSET &&
    position.y >= 0 &&
    position.y <= HOTSPOT_STAGE_HEIGHT
  );
}

function buildAnchor(storyId: string, pageId: string): ProductionHotspotAnchor | null {
  const scene = getProductionStageScene(storyId, pageId);
  if (scene === null || scene.hotspot === null) {
    return null;
  }
  if (scene.hotspot.placementId !== 'daisy-patch' || scene.pageId !== pageId) {
    return null;
  }
  const position: HotspotPoint = { x: scene.hotspot.x, y: scene.hotspot.y };
  if (!isInsideStageSafeInset(position)) {
    return null;
  }
  const base = getHotspotPreset(pageId as HotspotPageId);
  if (base === null || base.visualKey !== 'daisy-sway-petals') {
    return null;
  }
  const preset: HotspotPagePreset =
    base.position.x === position.x && base.position.y === position.y ? base : { ...base, position };
  return {
    label: scene.hotspot.label,
    pageId: pageId as HotspotPageId,
    placementId: scene.hotspot.placementId,
    position,
    preset,
    safeZone: {
      height: HOTSPOT_STAGE_HEIGHT,
      width: HOTSPOT_STAGE_WIDTH,
      x: HOTSPOT_SAFE_INSET,
      y: 0,
    },
    selector: scene.hotspot.selector,
  };
}

/**
 * Resolves the production daisy hotspot anchor for a story page, or null when
 * the page has no production scene or no approved interactive placement.
 */
export function getProductionHotspotAnchor(
  storyId: string,
  pageId: string,
): ProductionHotspotAnchor | null {
  const cacheKey = `${storyId}\u0000${pageId}`;
  const cached = ANCHOR_CACHE.get(cacheKey);
  if (cached !== undefined) {
    return cached;
  }
  const anchor = buildAnchor(storyId, pageId);
  ANCHOR_CACHE.set(cacheKey, anchor);
  return anchor;
}

export function getProductionHotspotPreset(
  storyId: string,
  pageId: string,
): HotspotPagePreset | null {
  return getProductionHotspotAnchor(storyId, pageId)?.preset ?? null;
}
