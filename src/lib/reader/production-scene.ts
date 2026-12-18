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
  // Every production recipe carries a layer-kind light placement; fall back to
  // the first light-atmosphere placement so a future recipe whose atmosphere is
  // a prop still gets the drift hook instead of breaking the reader build.
  const inAtmosphere = scene.placements.filter(
    (placement) => placement.layer === 'light-atmosphere',
  );
  const ambient =
    inAtmosphere.find((placement) => placement.partKind === 'layer') ?? inAtmosphere[0];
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
const INLINE_SCENE_TEMPLATE_SELECTOR = 'template[data-production-scene-template]';
const PRODUCTION_SCENE_ID_PREFIX = 'production-scene-';

function findInlineSceneTemplate(storyId: string, pageId: string): HTMLTemplateElement | null {
  if (typeof document === 'undefined') {
    return null;
  }
  const templates = document.querySelectorAll<HTMLTemplateElement>(INLINE_SCENE_TEMPLATE_SELECTOR);
  for (const template of templates) {
    if (template.dataset.storyId === storyId && template.dataset.pageId === pageId) {
      return template;
    }
  }
  return null;
}

function readInlineSceneMeta(template: HTMLTemplateElement): Omit<ProductionStageScene, 'svg'> {
  const metaElement = document.getElementById(`${template.id}-meta`);
  const raw = metaElement?.textContent ?? '';
  if (raw.trim().length === 0) {
    throw new Error(`Production scene template "${template.id}" is missing its inline metadata`);
  }
  const meta = JSON.parse(raw) as Omit<ProductionStageScene, 'svg'>;
  if (template.id !== `${PRODUCTION_SCENE_ID_PREFIX}${meta.sceneKey}`) {
    throw new Error(`Production scene template "${template.id}" metadata id mismatch`);
  }
  return meta;
}

function scopeIdList(value: string, prefix: string): string {
  return value
    .split(/\s+/)
    .filter((token) => token.length > 0)
    .map((token) => `${prefix}${token}`)
    .join(' ');
}

/**
 * Prefixes every inline SVG id (and its `url(#…)`, `href="#…"`,
 * `aria-labelledby`/`aria-describedby` references) with the scene key.
 * Production part ids are placement-scoped only, so scenes mounted at the
 * same time — the library background plus cover thumbnails — would
 * otherwise share ids such as `light-morning--…`, and `url(#…)` lookups
 * would resolve to the first mounted scene's definitions. Scoping at
 * reader-resolution time keeps the inline template bytes unchanged.
 */
function scopeSceneSvgIds(markup: string, sceneKey: string): string {
  const prefix = `${sceneKey}--`;
  return markup
    .replace(/\bid="([^"]+)"/g, (_match: string, id: string) => `id="${prefix}${id}"`)
    .replace(/\burl\(#([^)]+)\)/g, (_match: string, id: string) => `url(#${prefix}${id})`)
    .replace(
      /\b(xlink:href|href)="#([^"]+)"/g,
      (_match: string, attribute: string, id: string) => `${attribute}="#${prefix}${id}"`,
    )
    .replace(
      /\baria-labelledby="([^"]+)"/g,
      (_match: string, ids: string) => `aria-labelledby="${scopeIdList(ids, prefix)}"`,
    )
    .replace(
      /\baria-describedby="([^"]+)"/g,
      (_match: string, ids: string) => `aria-describedby="${scopeIdList(ids, prefix)}"`,
    );
}

/**
 * Resolves the reader-adapted production scene from the inline app-shell
 * template for a story page, or null when that page intentionally keeps the
 * placeholder stage art. The full derived SVG and metadata ship inside
 * `index.html`, so no runtime fetch or art-kit module graph is pulled into JS.
 */
export function getProductionStageScene(
  storyId: string,
  pageId: string,
): ProductionStageScene | null {
  if (storyId.length === 0 || pageId.length === 0) {
    return null;
  }
  const cacheKey = `${storyId}\u0000${pageId}`;
  const cached = STAGE_SCENE_CACHE.get(cacheKey);
  if (cached !== undefined) {
    return cached;
  }
  const template = findInlineSceneTemplate(storyId, pageId);
  if (template === null) {
    return null;
  }
  const meta = readInlineSceneMeta(template);
  const scene: ProductionStageScene = {
    ...meta,
    svg: scopeSceneSvgIds(template.innerHTML.trim(), meta.sceneKey),
  };
  STAGE_SCENE_CACHE.set(cacheKey, scene);
  return scene;
}
