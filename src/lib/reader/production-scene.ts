import {
  getProductionScene,
  getProductionSceneRecipe,
  listProductionSceneKeys,
} from '../art/index.ts';
import type {
  ProductionScene,
  ProductionSceneLayer,
  ProductionSceneMetrics,
  ProductionScenePlacement,
  ProductionSceneRigGroup,
} from '../art/index.ts';

export interface ProductionStageHotspot {
  readonly placementId: string;
  readonly label: string;
  readonly selector: string;
  readonly x: number;
  readonly y: number;
}

export interface ProductionStageScene {
  readonly sceneKey: string;
  readonly storyId: string;
  readonly pageId: string;
  readonly kitId: string;
  readonly title: string;
  readonly summary: string;
  readonly lighting: string;
  readonly viewBox: string;
  readonly svg: string;
  readonly layers: readonly ProductionSceneLayer[];
  readonly placements: readonly ProductionScenePlacement[];
  readonly rigGroups: readonly ProductionSceneRigGroup[];
  readonly hotspot: ProductionStageHotspot | null;
  readonly metrics: ProductionSceneMetrics;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function adaptLayerParallaxHooks(svg: string, layers: readonly ProductionSceneLayer[]): string {
  let next = svg;
  for (const layer of layers) {
    const name = escapeRegExp(layer.layer);
    const pattern = new RegExp(
      `data-scene-layer="${name}" data-layer="${name}" data-parallax="[^"]+"`,
      'g',
    );
    const matches = next.match(pattern) ?? [];
    if (matches.length !== 1) {
      throw new Error(
        `Production scene layer "${layer.layer}" must declare exactly one reader parallax hook`,
      );
    }
    next = next.replace(
      pattern,
      `data-scene-layer="${layer.layer}" data-layer="${layer.layer}" data-parallax="${layer.layer}"`,
    );
  }
  return next;
}

function adaptAmbientHook(svg: string, scene: ProductionScene): string {
  const ambient = scene.placements.find(
    (placement) => placement.layer === 'light-atmosphere' && placement.partKind === 'layer',
  );
  if (ambient === undefined) {
    throw new Error(`Production scene "${scene.sceneKey}" is missing its ambient layer placement`);
  }
  const pattern = new RegExp(`<g data-scene-placement="${escapeRegExp(ambient.id)}"`, 'g');
  const matches = svg.match(pattern) ?? [];
  if (matches.length !== 1) {
    throw new Error(
      `Production scene "${scene.sceneKey}" ambient placement "${ambient.id}" must be unique`,
    );
  }
  return svg.replace(pattern, `<g data-ambient-drift data-scene-placement="${ambient.id}"`);
}

function formatPivotNumber(value: number): string {
  return String(Math.round(value * 1000) / 1000);
}

function attachRigPivotOrigins(svg: string, rigGroups: ProductionScene['rigGroups']): string {
  let next = svg;
  for (const rigGroup of rigGroups) {
    const marker = `${rigGroup.placementId}:${rigGroup.group}`;
    const pattern = new RegExp(`(<g[^>]*\\bdata-rig-group="${escapeRegExp(marker)}"[^>]*)(>)`, 'g');
    const matches = next.match(pattern) ?? [];
    if (matches.length !== 1) {
      throw new Error(
        `Production scene rig group "${marker}" must occur exactly once before pivot styling`,
      );
    }
    const pivotOrigin = `${formatPivotNumber(rigGroup.pivot.x)}px ${formatPivotNumber(rigGroup.pivot.y)}px`;
    next = next.replace(
      pattern,
      (_match, opening: string, close: string) =>
        `${opening} style="transform-box: view-box; transform-origin: ${pivotOrigin}"${close}`,
    );
  }
  return next;
}

/**
 * Adapts the validated inline production scene to the reader stage contract:
 * semantic layer names for the existing parallax collector, an ambient drift
 * hook on the atmospheric light layer, responsive slice fit, decorative SVG
 * semantics and explicit pivot origins for gentle rig gestures. No network or
 * DOM access happens here.
 */
export function adaptProductionSceneForReader(scene: ProductionScene): ProductionStageScene {
  if (!scene.svg.startsWith('<svg ')) {
    throw new Error(`Production scene "${scene.sceneKey}" must start with an inline svg root`);
  }
  const withLayers = adaptLayerParallaxHooks(scene.svg, scene.layers);
  const withAmbient = adaptAmbientHook(withLayers, scene);
  const withPivots = attachRigPivotOrigins(withAmbient, scene.rigGroups);
  const withoutRole = withPivots.replace(' role="img"', ' role="presentation"');
  const adaptedSvg = withoutRole.replace(
    '<svg ',
    `<svg class="production-scene-art" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false" data-production-scene="${scene.sceneKey}" `,
  );

  const hotspot =
    scene.hotspot === undefined
      ? null
      : {
          label: scene.hotspot.label,
          placementId: scene.hotspot.placementId,
          selector: scene.hotspot.selector,
          x: scene.hotspot.x,
          y: scene.hotspot.y,
        };

  return {
    hotspot,
    kitId: scene.kitId,
    layers: scene.layers,
    lighting: scene.lighting,
    metrics: scene.metrics,
    pageId: scene.pageId,
    placements: scene.placements,
    rigGroups: scene.rigGroups,
    sceneKey: scene.sceneKey,
    storyId: scene.storyId,
    summary: scene.summary,
    svg: adaptedSvg,
    title: scene.title,
    viewBox: scene.viewBox,
  };
}

const STAGE_SCENE_CACHE = new Map<string, ProductionStageScene>();

function findSceneKey(storyId: string, pageId: string): string | null {
  for (const sceneKey of listProductionSceneKeys()) {
    const recipe = getProductionSceneRecipe(sceneKey);
    if (recipe !== undefined && recipe.storyId === storyId && recipe.pageId === pageId) {
      return recipe.sceneKey;
    }
  }
  return null;
}

/**
 * Resolves the reader-adapted production scene for a story page, or null when
 * that page intentionally keeps the placeholder stage art.
 */
export function getProductionStageScene(
  storyId: string,
  pageId: string,
): ProductionStageScene | null {
  if (storyId.length === 0 || pageId.length === 0) {
    return null;
  }
  const sceneKey = findSceneKey(storyId, pageId);
  if (sceneKey === null) {
    return null;
  }
  const cached = STAGE_SCENE_CACHE.get(sceneKey);
  if (cached !== undefined) {
    return cached;
  }
  const scene = getProductionScene(sceneKey);
  if (scene === undefined) {
    return null;
  }
  const adapted = adaptProductionSceneForReader(scene);
  STAGE_SCENE_CACHE.set(sceneKey, adapted);
  return adapted;
}
