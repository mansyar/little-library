import {
  formatKitIssues,
  KIT_BLEED,
  KIT_BLEED_VIEW_BOX,
  parseKitManifest,
  type KitLayer,
  type KitLighting,
  type KitManifest,
  type KitPart,
  type KitPoint,
  type KitStage,
} from './kit-schema.ts';
import {
  isPointInSafeZone,
  ProductionSceneRecipeSchema,
  SCENE_ASSET_BUDGETS,
  SCENE_KEYS,
  type ProductionSceneRecipe,
  type SceneAnchor,
  type SceneKey,
  type ScenePlacement,
} from './scene-schema.ts';
import {
  TORTOISE_AND_HARE_COVER_RECIPE,
  TORTOISE_AND_HARE_END_RECIPE,
  TORTOISE_AND_HARE_LIBRARY_RECIPE,
  TORTOISE_AND_HARE_PAGE_1_RECIPE,
  TORTOISE_AND_HARE_PAGE_2_RECIPE,
  TORTOISE_AND_HARE_PAGE_3_RECIPE,
  TORTOISE_AND_HARE_PAGE_4_RECIPE,
  TORTOISE_AND_HARE_PAGE_5_RECIPE,
  TORTOISE_AND_HARE_PAGE_6_RECIPE,
  TORTOISE_AND_HARE_PAGE_7_RECIPE,
  TORTOISE_AND_HARE_PAGE_8_RECIPE,
} from './scenes/index.ts';
import kitManifestRaw from './kits/tortoise-and-hare/kit.json?raw';

const kitSvgModules = import.meta.glob<string>('./kits/tortoise-and-hare/**/*.svg', {
  eager: true,
  query: '?raw',
  import: 'default',
});

const KIT_MANIFEST: KitManifest = parseKitManifest(JSON.parse(kitManifestRaw) as unknown);
const KIT_PARTS_BY_ID = new Map<string, KitPart>(KIT_MANIFEST.parts.map((part) => [part.id, part]));

interface ViewBox {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

interface PreparedPlacement {
  readonly part: KitPart;
  readonly placement: ProductionScenePlacement;
  readonly rigGroups: readonly ProductionSceneRigGroup[];
  readonly markup: string;
}

export interface ProductionScenePlacement {
  readonly id: string;
  readonly part: string;
  readonly partKind: KitPart['kind'];
  readonly layer: KitLayer;
  readonly anchor: SceneAnchor;
  readonly x: number;
  readonly y: number;
  readonly expression?: string;
  readonly animated: boolean;
  readonly rigGroups: readonly string[];
  readonly withinSafeZone: boolean;
}

export interface ProductionSceneRigGroup {
  readonly placementId: string;
  readonly part: string;
  readonly group: string;
  readonly pivot: KitPoint;
  readonly selector: string;
  readonly animated: boolean;
}

export interface ProductionSceneLayer {
  readonly layer: KitLayer;
  readonly parallax: number;
  readonly lighting?: KitLighting;
  readonly placementIds: readonly string[];
}

export interface ProductionSceneHotspot {
  readonly pageId: string;
  readonly placementId: string;
  readonly label: string;
  readonly x: number;
  readonly y: number;
  readonly selector: string;
}

export interface ProductionSceneMetrics {
  readonly rawSvgBytes: number;
  readonly elementCount: number;
  readonly placementCount: number;
  /** Placements marked `animated: true` (each declares at least one pivot group). */
  readonly animatedPlacementCount: number;
  /** Every composed pivot group across animated and static placements. */
  readonly rigGroupCount: number;
  /** Pivot groups belonging to an animated placement (available to the rig). */
  readonly animatedRigGroupCount: number;
  /** Contract limit for rig groups animating at once; the rig schedules one gesture at a time. */
  readonly maxConcurrentAnimatedGroups: number;
}

export interface ProductionScene {
  readonly sceneKey: SceneKey;
  readonly storyId: string;
  readonly pageId: string;
  readonly kitId: string;
  readonly title: string;
  readonly summary: string;
  readonly lighting: KitLighting;
  readonly stage: KitStage;
  readonly viewBox: string;
  readonly layers: readonly ProductionSceneLayer[];
  readonly placements: readonly ProductionScenePlacement[];
  readonly rigGroups: readonly ProductionSceneRigGroup[];
  readonly hotspot?: ProductionSceneHotspot;
  readonly metrics: ProductionSceneMetrics;
  readonly svg: string;
}

const XML_ESCAPES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
};

function escapeXml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => XML_ESCAPES[character] ?? character);
}

function formatNumber(value: number): string {
  const rounded = Math.round(value * 1000) / 1000;
  return Object.is(rounded, -0) ? '0' : String(rounded);
}

function parseRootAttributes(attributesSource: string): Map<string, string> {
  const attributes = new Map<string, string>();
  for (const match of attributesSource.matchAll(/([:\w-]+)="([^"]*)"/g)) {
    const name = match[1];
    const value = match[2];
    if (name !== undefined && value !== undefined) {
      attributes.set(name, value);
    }
  }
  return attributes;
}

function parseViewBox(rawValue: string | undefined): ViewBox {
  const raw = rawValue?.trim() ?? '';
  const tokens = raw.split(/\s+/);
  const values = tokens.map(Number);
  const [x, y, width, height] = values;
  if (
    tokens.length !== 4 ||
    values.some((value) => !Number.isFinite(value)) ||
    x === undefined ||
    y === undefined ||
    width === undefined ||
    height === undefined ||
    width <= 0 ||
    height <= 0
  ) {
    throw new Error(`Invalid kit SVG viewBox "${raw}"`);
  }
  return { height, width, x, y };
}

function resolveKitSvg(part: KitPart): string {
  const suffix = `/${part.file}`;
  for (const [modulePath, source] of Object.entries(kitSvgModules)) {
    if (modulePath.replaceAll('\\', '/').endsWith(suffix)) {
      return source;
    }
  }
  throw new Error(`Missing bundled SVG source for kit part "${part.id}" (${part.file})`);
}

function scopeIdList(value: string, prefix: string): string {
  return value
    .split(/\s+/)
    .filter((token) => token.length > 0)
    .map((token) => `${prefix}${token}`)
    .join(' ');
}

function scopeSvgIds(markup: string, placementId: string): string {
  const prefix = `${placementId}--`;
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

function applyExpression(
  markup: string,
  placementId: string,
  expressionId: string | undefined,
): string {
  if (expressionId === undefined) {
    return markup;
  }
  let matched = false;
  const next = markup.replace(
    /<g\b([^>]*\bdata-expression="([^"]+)"[^>]*)>/g,
    (match: string, attributes: string, id: string) => {
      if (id === expressionId) {
        matched = true;
        return `<g${attributes.replace(/\s+display="none"/g, '')}>`;
      }
      if (/\s+display="none"/.test(attributes)) {
        return match;
      }
      return `<g${attributes} display="none">`;
    },
  );
  if (!matched) {
    throw new Error(
      `Scene placement "${placementId}" requested unknown expression "${expressionId}"`,
    );
  }
  return next;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function markRigGroups(
  markup: string,
  placementId: string,
  groups: readonly string[] | undefined,
): string {
  if (groups === undefined) {
    return markup;
  }
  let next = markup;
  for (const group of groups) {
    const pattern = new RegExp(`<g\\b([^>]*\\bdata-part="${escapeRegExp(group)}"[^>]*)>`);
    if (!pattern.test(next)) {
      throw new Error(`Scene placement "${placementId}" references unknown rig group "${group}"`);
    }
    next = next.replace(
      pattern,
      (_match: string, attributes: string) =>
        `<g${attributes} data-rig-group="${placementId}:${group}">`,
    );
  }
  return next;
}

function resolveAnchor(
  part: KitPart,
  placement: ScenePlacement,
  viewBox: ViewBox,
): { readonly x: number; readonly y: number } {
  switch (placement.anchor) {
    case 'ground': {
      if (part.ground === undefined) {
        throw new Error(
          `Scene placement "${placement.id}" uses ground anchor but kit part "${part.id}" has no ground point`,
        );
      }
      return part.ground;
    }
    case 'center':
      return { x: viewBox.x + viewBox.width / 2, y: viewBox.y + viewBox.height / 2 };
    default:
      return { x: viewBox.x, y: viewBox.y };
  }
}

function buildTransform(
  placement: ScenePlacement,
  anchor: { readonly x: number; readonly y: number },
): string | undefined {
  const scale = placement.scale ?? 1;
  const scaleX = placement.flipX === true ? -scale : scale;
  const scaleY = scale;
  const rotation = placement.rotation ?? 0;

  if (
    placement.x === 0 &&
    placement.y === 0 &&
    rotation === 0 &&
    scaleX === 1 &&
    scaleY === 1 &&
    anchor.x === 0 &&
    anchor.y === 0
  ) {
    return undefined;
  }

  const transforms = [`translate(${formatNumber(placement.x)} ${formatNumber(placement.y)})`];
  if (rotation !== 0) {
    transforms.push(`rotate(${formatNumber(rotation)})`);
  }
  if (scaleX !== 1 || scaleY !== 1) {
    transforms.push(`scale(${formatNumber(scaleX)} ${formatNumber(scaleY)})`);
  }
  if (anchor.x !== 0 || anchor.y !== 0) {
    transforms.push(`translate(${formatNumber(-anchor.x)} ${formatNumber(-anchor.y)})`);
  }
  return transforms.join(' ');
}

function ensureUniqueRigGroups(placement: ScenePlacement): void {
  const seen = new Set<string>();
  for (const group of placement.rigGroups ?? []) {
    if (seen.has(group)) {
      throw new Error(`Scene placement "${placement.id}" lists duplicate rig group "${group}"`);
    }
    seen.add(group);
  }
}

function preparePlacement(
  recipe: ProductionSceneRecipe,
  layer: ProductionSceneRecipe['layers'][number],
  placement: ScenePlacement,
): PreparedPlacement {
  const part = KIT_PARTS_BY_ID.get(placement.part);
  if (part === undefined) {
    throw new Error(
      `Scene "${recipe.sceneKey}" placement "${placement.id}" references unknown kit part "${placement.part}"`,
    );
  }

  if (part.kind === 'layer') {
    if (part.layer !== layer.layer) {
      throw new Error(
        `Scene placement "${placement.id}" puts layer part "${part.id}" (layer "${part.layer}") on layer "${layer.layer}"`,
      );
    }
    if (
      placement.anchor !== 'origin' ||
      placement.x !== 0 ||
      placement.y !== 0 ||
      (placement.scale !== undefined && placement.scale !== 1) ||
      (placement.rotation !== undefined && placement.rotation !== 0) ||
      placement.flipX === true
    ) {
      throw new Error(
        `Scene layer placement "${placement.id}" must use origin anchor at 0,0 with identity scale and rotation`,
      );
    }
    if (part.lighting !== undefined && part.lighting !== recipe.lighting) {
      throw new Error(
        `Scene placement "${placement.id}" lighting mismatch: part "${part.id}" is "${part.lighting}" but recipe lighting is "${recipe.lighting}"`,
      );
    }
  }

  if (
    (layer.layer === 'cast' || layer.layer === 'interactive') &&
    part.kind !== 'layer' &&
    !isPointInSafeZone(placement.x, placement.y)
  ) {
    throw new Error(
      `Scene placement "${placement.id}" anchor (${placement.x}, ${placement.y}) must stay inside the 4:3 safe zone for layer "${layer.layer}"`,
    );
  }

  if (placement.expression !== undefined) {
    const expressions = part.expressions ?? [];
    if (!expressions.some((expression) => expression.id === placement.expression)) {
      throw new Error(
        `Scene placement "${placement.id}" requests unknown expression "${placement.expression}" for kit part "${part.id}"`,
      );
    }
  }

  ensureUniqueRigGroups(placement);
  const pivotMap = new Map(part.pivots.map((pivot) => [pivot.part, pivot]));
  const rigGroups: ProductionSceneRigGroup[] = [];
  for (const group of placement.rigGroups ?? []) {
    const pivot = pivotMap.get(group);
    if (pivot === undefined) {
      throw new Error(
        `Scene placement "${placement.id}" references unknown rig group "${group}" for kit part "${part.id}"`,
      );
    }
    rigGroups.push({
      animated: placement.animated === true,
      group,
      part: part.id,
      pivot: { x: pivot.x, y: pivot.y },
      placementId: placement.id,
      selector: `[data-scene-placement="${placement.id}"] [data-rig-group="${placement.id}:${group}"]`,
    });
  }

  const rawSource = resolveKitSvg(part);
  const rootMatch = /^\s*<svg\b([^>]*)>([\s\S]*)<\/svg>\s*$/.exec(rawSource);
  if (rootMatch === null) {
    throw new Error(`Kit SVG for part "${part.id}" must have an <svg> root`);
  }
  const rawRootAttributesSource = rootMatch[1] ?? '';
  const rawInner = rootMatch[2] ?? '';
  const rootAttributes = parseRootAttributes(rawRootAttributesSource);
  const viewBoxText = (rootAttributes.get('viewBox') ?? '').trim().replace(/\s+/g, ' ');
  const viewBox = parseViewBox(viewBoxText);

  if (part.kind === 'layer') {
    if (viewBoxText !== KIT_BLEED_VIEW_BOX) {
      throw new Error(
        `Kit layer part "${part.id}" must use bleed viewBox "${KIT_BLEED_VIEW_BOX}" (found "${viewBoxText}")`,
      );
    }
  } else if (viewBox.x !== 0 || viewBox.y !== 0) {
    throw new Error(
      `Kit part "${part.id}" must use a local viewBox starting at "0 0" (found "${viewBoxText}")`,
    );
  }

  const anchor = resolveAnchor(part, placement, viewBox);
  const scopedInner = scopeSvgIds(rawInner, placement.id);
  const expressionInner = applyExpression(scopedInner, placement.id, placement.expression);
  const inner = markRigGroups(expressionInner, placement.id, placement.rigGroups);

  const nestedAttributeNames = [
    'xmlns',
    'id',
    'viewBox',
    'x',
    'y',
    'width',
    'height',
    'role',
    'aria-labelledby',
    'aria-describedby',
  ];
  const nestedAttributes: string[] = [
    'xmlns="http://www.w3.org/2000/svg"',
    `id="${placement.id}--${part.id}"`,
    `viewBox="${viewBoxText}"`,
  ];
  if (part.kind === 'layer') {
    nestedAttributes.push(
      `x="${formatNumber(KIT_BLEED.x)}"`,
      `y="${formatNumber(KIT_BLEED.y)}"`,
      `width="${formatNumber(KIT_BLEED.width)}"`,
      `height="${formatNumber(KIT_BLEED.height)}"`,
    );
  } else {
    nestedAttributes.push(
      'x="0"',
      'y="0"',
      `width="${formatNumber(viewBox.width)}"`,
      `height="${formatNumber(viewBox.height)}"`,
    );
  }

  const skipped = new Set(nestedAttributeNames);
  if (part.kind === 'layer') {
    skipped.add('data-layer');
    skipped.add('data-parallax');
    skipped.add('data-lighting');
  }
  for (const [name, value] of [...rootAttributes.entries()].toSorted(([left], [right]) =>
    left.localeCompare(right),
  )) {
    if (
      skipped.has(name) ||
      name === 'role' ||
      name === 'aria-labelledby' ||
      name === 'aria-describedby'
    ) {
      continue;
    }
    nestedAttributes.push(`${name}="${value}"`);
  }
  const role = rootAttributes.get('role');
  if (role !== undefined) {
    nestedAttributes.push(`role="${escapeXml(role)}"`);
  }
  const labelledBy = rootAttributes.get('aria-labelledby');
  if (labelledBy !== undefined) {
    nestedAttributes.push(
      `aria-labelledby="${escapeXml(scopeIdList(labelledBy, `${placement.id}--`))}"`,
    );
  }
  const describedBy = rootAttributes.get('aria-describedby');
  if (describedBy !== undefined) {
    nestedAttributes.push(
      `aria-describedby="${escapeXml(scopeIdList(describedBy, `${placement.id}--`))}"`,
    );
  }

  const nestedSvg = `<svg ${nestedAttributes.join(' ')}>${inner}</svg>`;
  const transform = buildTransform(placement, anchor);
  const wrapperAttributes = [
    `data-scene-placement="${placement.id}"`,
    `data-kit-part="${part.id}"`,
    `data-anchor="${placement.anchor}"`,
    ...(placement.expression !== undefined
      ? [`data-scene-expression="${placement.expression}"`]
      : []),
    ...(placement.animated === true ? ['data-scene-animated="true"'] : []),
    ...(placement.opacity !== undefined ? [`opacity="${formatNumber(placement.opacity)}"`] : []),
    ...(transform !== undefined ? [`transform="${transform}"`] : []),
  ];
  const markup = `<g ${wrapperAttributes.join(' ')}>${nestedSvg}</g>`;

  return {
    markup,
    part,
    placement: {
      anchor: placement.anchor,
      animated: placement.animated === true,
      expression: placement.expression,
      id: placement.id,
      layer: layer.layer,
      part: part.id,
      partKind: part.kind,
      rigGroups: placement.rigGroups ?? [],
      withinSafeZone: isPointInSafeZone(placement.x, placement.y),
      x: placement.x,
      y: placement.y,
    },
    rigGroups,
  };
}

function assertBundledKitMatch(recipe: ProductionSceneRecipe): void {
  if (recipe.kitId !== KIT_MANIFEST.id) {
    throw new Error(
      `Scene "${recipe.sceneKey}" kit "${recipe.kitId}" does not match bundled kit "${KIT_MANIFEST.id}"`,
    );
  }
  if (
    recipe.stage.width !== KIT_MANIFEST.stage.width ||
    recipe.stage.height !== KIT_MANIFEST.stage.height ||
    recipe.stage.safeZone.x !== KIT_MANIFEST.stage.safeZone.x ||
    recipe.stage.safeZone.y !== KIT_MANIFEST.stage.safeZone.y ||
    recipe.stage.safeZone.width !== KIT_MANIFEST.stage.safeZone.width ||
    recipe.stage.safeZone.height !== KIT_MANIFEST.stage.safeZone.height ||
    recipe.stage.bleed.x !== KIT_MANIFEST.stage.bleed.x ||
    recipe.stage.bleed.y !== KIT_MANIFEST.stage.bleed.y ||
    recipe.stage.bleed.width !== KIT_MANIFEST.stage.bleed.width ||
    recipe.stage.bleed.height !== KIT_MANIFEST.stage.bleed.height
  ) {
    throw new Error(`Scene "${recipe.sceneKey}" stage does not match bundled kit stage`);
  }
}

function countElements(svg: string): number {
  return (svg.match(/<[A-Za-z][\w:-]*\b/g) ?? []).length;
}

/** Validates and compiles a production scene recipe into inline-ready SVG and metadata. */
export function composeProductionScene(recipeInput: ProductionSceneRecipe): ProductionScene {
  const parsed = ProductionSceneRecipeSchema.safeParse(recipeInput);
  if (!parsed.success) {
    throw new Error(
      `Invalid production scene recipe:\n${formatKitIssues(parsed.error).join('\n')}`,
    );
  }
  const recipe = parsed.data;
  assertBundledKitMatch(recipe);

  const layers: ProductionSceneLayer[] = [];
  const placements: ProductionScenePlacement[] = [];
  const rigGroups: ProductionSceneRigGroup[] = [];
  const layerMarkups: string[] = [];

  for (const layer of recipe.layers) {
    const placementMarkups: string[] = [];
    const placementIds: string[] = [];
    for (const placement of layer.placements) {
      const prepared = preparePlacement(recipe, layer, placement);
      placementMarkups.push(prepared.markup);
      placementIds.push(prepared.placement.id);
      placements.push(prepared.placement);
      rigGroups.push(...prepared.rigGroups);
    }
    layers.push({
      layer: layer.layer,
      lighting: layer.lighting,
      parallax: layer.parallax,
      placementIds,
    });
    const layerAttributes = [
      `data-scene-layer="${layer.layer}"`,
      `data-layer="${layer.layer}"`,
      `data-parallax="${formatNumber(layer.parallax)}"`,
      ...(layer.lighting !== undefined ? [`data-lighting="${layer.lighting}"`] : []),
    ];
    layerMarkups.push(`<g ${layerAttributes.join(' ')}>${placementMarkups.join('')}</g>`);
  }

  let hotspot: ProductionSceneHotspot | undefined;
  if (recipe.hotspot !== undefined) {
    const hotspotPlacement = placements.find(
      (placement) => placement.id === recipe.hotspot?.placementId,
    );
    if (hotspotPlacement === undefined) {
      throw new Error(
        `Scene "${recipe.sceneKey}" hotspot references unknown placement "${recipe.hotspot.placementId}"`,
      );
    }
    if (hotspotPlacement.layer !== 'interactive') {
      throw new Error(
        `Scene "${recipe.sceneKey}" hotspot placement "${hotspotPlacement.id}" must live in the interactive layer`,
      );
    }
    if (!isPointInSafeZone(hotspotPlacement.x, hotspotPlacement.y)) {
      throw new Error(
        `Scene "${recipe.sceneKey}" hotspot placement "${hotspotPlacement.id}" must stay inside the 4:3 safe zone`,
      );
    }
    hotspot = {
      label: recipe.hotspot.label,
      pageId: recipe.hotspot.pageId,
      placementId: hotspotPlacement.id,
      selector: `[data-scene-placement="${hotspotPlacement.id}"]`,
      x: hotspotPlacement.x,
      y: hotspotPlacement.y,
    };
  }

  const stage = recipe.stage;
  const viewBox = `0 0 ${formatNumber(stage.width)} ${formatNumber(stage.height)}`;
  const safeZoneText = `${formatNumber(stage.safeZone.x)} ${formatNumber(stage.safeZone.y)} ${formatNumber(stage.safeZone.width)} ${formatNumber(stage.safeZone.height)}`;
  const rootAttributes = [
    'xmlns="http://www.w3.org/2000/svg"',
    `id="${recipe.sceneKey}"`,
    `viewBox="${viewBox}"`,
    `width="${formatNumber(stage.width)}"`,
    `height="${formatNumber(stage.height)}"`,
    'role="img"',
    `aria-labelledby="${recipe.sceneKey}-title ${recipe.sceneKey}-desc"`,
    `data-scene-key="${recipe.sceneKey}"`,
    `data-kit-id="${recipe.kitId}"`,
    `data-lighting="${recipe.lighting}"`,
    `data-scene-safe-zone="${safeZoneText}"`,
  ];
  const svg = `<svg ${rootAttributes.join(' ')}><title id="${recipe.sceneKey}-title">${escapeXml(recipe.title)}</title><desc id="${recipe.sceneKey}-desc">${escapeXml(recipe.summary)}</desc>${layerMarkups.join('')}</svg>`;

  const metrics: ProductionSceneMetrics = {
    animatedPlacementCount: placements.filter((placement) => placement.animated).length,
    animatedRigGroupCount: rigGroups.filter((group) => group.animated).length,
    elementCount: countElements(svg),
    maxConcurrentAnimatedGroups: SCENE_ASSET_BUDGETS.maxConcurrentAnimatedGroups,
    placementCount: placements.length,
    rawSvgBytes: new TextEncoder().encode(svg).byteLength,
    rigGroupCount: rigGroups.length,
  };
  if (metrics.animatedPlacementCount > SCENE_ASSET_BUDGETS.maxAnimatedPlacements) {
    throw new Error(
      `Scene "${recipe.sceneKey}" exceeds the animated placement budget (${metrics.animatedPlacementCount} > ${SCENE_ASSET_BUDGETS.maxAnimatedPlacements})`,
    );
  }
  if (metrics.elementCount > SCENE_ASSET_BUDGETS.maxElementCount) {
    throw new Error(
      `Scene "${recipe.sceneKey}" exceeds the element budget (${metrics.elementCount} > ${SCENE_ASSET_BUDGETS.maxElementCount})`,
    );
  }
  if (metrics.rawSvgBytes > SCENE_ASSET_BUDGETS.maxRawSvgBytes) {
    throw new Error(
      `Scene "${recipe.sceneKey}" exceeds the raw SVG budget (${metrics.rawSvgBytes} bytes > ${SCENE_ASSET_BUDGETS.maxRawSvgBytes})`,
    );
  }

  return {
    hotspot,
    kitId: recipe.kitId,
    layers,
    lighting: recipe.lighting,
    metrics,
    pageId: recipe.pageId,
    placements,
    rigGroups,
    sceneKey: recipe.sceneKey,
    stage,
    storyId: recipe.storyId,
    summary: recipe.summary,
    svg,
    title: recipe.title,
    viewBox,
  };
}

const PRODUCTION_SCENE_RECIPES: Readonly<Record<SceneKey, ProductionSceneRecipe>> = {
  'tortoise-and-hare-library': TORTOISE_AND_HARE_LIBRARY_RECIPE,
  'tortoise-and-hare-cover': TORTOISE_AND_HARE_COVER_RECIPE,
  'tortoise-and-hare-page-1': TORTOISE_AND_HARE_PAGE_1_RECIPE,
  'tortoise-and-hare-page-2': TORTOISE_AND_HARE_PAGE_2_RECIPE,
  'tortoise-and-hare-page-3': TORTOISE_AND_HARE_PAGE_3_RECIPE,
  'tortoise-and-hare-page-4': TORTOISE_AND_HARE_PAGE_4_RECIPE,
  'tortoise-and-hare-page-5': TORTOISE_AND_HARE_PAGE_5_RECIPE,
  'tortoise-and-hare-page-6': TORTOISE_AND_HARE_PAGE_6_RECIPE,
  'tortoise-and-hare-page-7': TORTOISE_AND_HARE_PAGE_7_RECIPE,
  'tortoise-and-hare-page-8': TORTOISE_AND_HARE_PAGE_8_RECIPE,
  'tortoise-and-hare-end': TORTOISE_AND_HARE_END_RECIPE,
};
const SCENE_CACHE = new Map<string, ProductionScene>();

/** Bundled scene keys in deterministic registry order. */
export function listProductionSceneKeys(): readonly SceneKey[] {
  return SCENE_KEYS;
}

/** Looks up a bundled scene recipe by key, returning undefined for unknown keys. */
export function getProductionSceneRecipe(sceneKey: string): ProductionSceneRecipe | undefined {
  if (!(SCENE_KEYS as readonly string[]).includes(sceneKey)) {
    return undefined;
  }
  return PRODUCTION_SCENE_RECIPES[sceneKey as SceneKey];
}

/** Returns the cached, validated inline SVG scene for a key, or undefined when unknown. */
export function getProductionScene(sceneKey: string): ProductionScene | undefined {
  const recipe = getProductionSceneRecipe(sceneKey);
  if (recipe === undefined) {
    return undefined;
  }
  const cached = SCENE_CACHE.get(recipe.sceneKey);
  if (cached !== undefined) {
    return cached;
  }
  const composed = composeProductionScene(recipe);
  SCENE_CACHE.set(recipe.sceneKey, composed);
  return composed;
}
