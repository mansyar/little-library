import {
  validatePaintedArtManifestInput,
  type PaintedArtManifest,
  type PaintedArtScene,
} from '../art/painted-art-schema.ts';
import {
  getHotspotPreset,
  HOTSPOT_SAFE_INSET,
  HOTSPOT_STAGE_HEIGHT,
  HOTSPOT_STAGE_WIDTH,
  isHotspotPageId,
  type HotspotPageId,
  type HotspotPoint,
  type HotspotPagePreset,
} from './hotspots.ts';
import type { StoryModuleMap } from './library.ts';

export type {
  PaintedArtManifest,
  PaintedArtOverlayPreset,
  PaintedArtScene,
} from '../art/painted-art-schema.ts';

/**
 * Derived, reader-side hotspot anchor metadata for a painted story-page stage.
 * The manifest anchor is validated inside the stage safe zone and adapted onto
 * the existing hotspot preset contract for projection and panel avoidance.
 */
export interface PaintedHotspotAnchor {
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

/**
 * Fail-closed painted art manifest loader. Manifests are eagerly globbed as raw
 * JSON at build time, guarded-parsed and validated with the strict painted art
 * schema; invalid or malformed manifests are excluded without throwing so views
 * without valid painted art keep the token fallback stage path.
 */
export function buildPaintedArtManifestMap(
  modules: StoryModuleMap,
): Map<string, PaintedArtManifest> {
  const sourcePaths = Object.keys(modules).toSorted((left, right) =>
    left.localeCompare(right, 'en'),
  );
  const manifests = new Map<string, PaintedArtManifest>();

  for (const sourcePath of sourcePaths) {
    const moduleValue = modules[sourcePath];
    let parsed: unknown = moduleValue;
    if (typeof moduleValue === 'string') {
      try {
        parsed = JSON.parse(moduleValue) as unknown;
      } catch {
        continue;
      }
    }
    const errors = validatePaintedArtManifestInput(parsed, { requireComplete: true });
    if (errors.length > 0) {
      continue;
    }
    const manifest = parsed as PaintedArtManifest;
    if (manifests.has(manifest.storyId)) {
      continue;
    }
    manifests.set(manifest.storyId, manifest);
  }

  return manifests;
}

const storyArtModules: StoryModuleMap = import.meta.glob('../../../stories/*/art.json', {
  eager: true,
  query: '?raw',
  import: 'default',
});

/** Validated painted art manifests keyed by story id, discovered at build time. */
export const PAINTED_ART_MANIFESTS: ReadonlyMap<string, PaintedArtManifest> =
  buildPaintedArtManifestMap(storyArtModules);

/** Returns a story's validated painted art manifest, or null when none is valid. */
export function getPaintedArtManifest(storyId: string): PaintedArtManifest | null {
  return PAINTED_ART_MANIFESTS.get(storyId) ?? null;
}

/**
 * Resolves one painted scene by its book scene key (for example
 * `tortoise-and-hare-page-3`). Returns null when the story or scene is not
 * painted, so callers keep the token fallback stage.
 */
export function getPaintedArtScene(storyId: string, sceneKey: string): PaintedArtScene | null {
  if (storyId.length === 0 || sceneKey.length === 0) {
    return null;
  }
  const manifest = PAINTED_ART_MANIFESTS.get(storyId);
  if (manifest === undefined) {
    return null;
  }
  return manifest.scenes.find((scene) => scene.sceneKey === sceneKey) ?? null;
}

/**
 * Resolves a painted scene for a book page id (`cover`, `page-1`..`page-8`,
 * `end`) using the story scene-key convention.
 */
export function getPaintedArtSceneForPage(storyId: string, pageId: string): PaintedArtScene | null {
  return getPaintedArtScene(storyId, `${storyId}-${pageId}`);
}

function isInsideStageSafeInset(position: HotspotPoint): boolean {
  return (
    position.x >= HOTSPOT_SAFE_INSET &&
    position.x <= HOTSPOT_STAGE_WIDTH - HOTSPOT_SAFE_INSET &&
    position.y >= 0 &&
    position.y <= HOTSPOT_STAGE_HEIGHT
  );
}

/**
 * Derives the existing TapHotspot production anchor contract from a painted
 * scene's manifest hotspot coordinates. The anchor only exists for story pages
 * with a painted hotspot; the preset keeps its visual key and calm variant and
 * only its stage position is replaced.
 */
export function getPaintedHotspotAnchor(
  storyId: string,
  pageId: string,
): PaintedHotspotAnchor | null {
  if (!isHotspotPageId(pageId)) {
    return null;
  }
  const scene = getPaintedArtSceneForPage(storyId, pageId);
  if (scene === null || scene.hotspot === undefined) {
    return null;
  }
  const position: HotspotPoint = { x: scene.hotspot.x, y: scene.hotspot.y };
  if (!isInsideStageSafeInset(position)) {
    return null;
  }
  const base = getHotspotPreset(pageId);
  if (base === null) {
    return null;
  }
  const preset: HotspotPagePreset =
    base.position.x === position.x && base.position.y === position.y ? base : { ...base, position };
  return {
    label: scene.hotspot.label,
    pageId,
    placementId: scene.hotspot.placementId,
    position,
    preset,
    safeZone: {
      height: HOTSPOT_STAGE_HEIGHT,
      width: HOTSPOT_STAGE_WIDTH,
      x: HOTSPOT_SAFE_INSET,
      y: 0,
    },
    selector: `[data-painted-stage="${scene.sceneKey}"]`,
  };
}
