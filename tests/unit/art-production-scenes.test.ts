import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  composeProductionScene,
  getProductionSceneRecipe,
  KIT_LAYERS,
  KIT_PARALLAX_RANGES,
  KIT_SAFE_ZONE,
  listProductionSceneKeys,
  parseKitManifest,
  ProductionSceneRecipeSchema,
  SCENE_ASSET_BUDGETS,
  type ProductionSceneRecipe,
  type SceneKey,
} from '../../src/lib/art/index.ts';

const KIT_MANIFEST_PATH = join(process.cwd(), 'src/lib/art/kits/tortoise-and-hare/kit.json');
const BOOK_PATH = join(process.cwd(), 'stories/tortoise-and-hare/book.json');
const GALLERY_PATH = join(process.cwd(), 'docs/art/gallery/index.html');
const manifest = parseKitManifest(JSON.parse(readFileSync(KIT_MANIFEST_PATH, 'utf8')) as unknown);

interface BookTapMoment {
  accessibleLabel: string;
  id: string;
}

interface BookPage {
  id: string;
  sceneKey: string;
  tapMoment?: BookTapMoment;
}

interface BookFile {
  pages: BookPage[];
}

const book = JSON.parse(readFileSync(BOOK_PATH, 'utf8')) as BookFile;

const PRODUCTION_SCENE_KEYS: SceneKey[] = [
  'tortoise-and-hare-library',
  'tortoise-and-hare-cover',
  'tortoise-and-hare-page-1',
  'tortoise-and-hare-page-2',
  'tortoise-and-hare-page-3',
  'tortoise-and-hare-page-4',
  'tortoise-and-hare-page-5',
  'tortoise-and-hare-page-6',
  'tortoise-and-hare-page-7',
  'tortoise-and-hare-page-8',
  'tortoise-and-hare-end',
];

const STORY_PAGE_KEYS: SceneKey[] = PRODUCTION_SCENE_KEYS.filter((key) => /-page-\d$/.test(key));

function paletteHexLiterals(svg: string): string[] {
  const withoutTokenFallbacks = svg.replace(
    /var\(\s*--art-[a-z0-9-]+\s*,\s*#[0-9a-fA-F]{6}\s*\)/g,
    '',
  );
  return withoutTokenFallbacks.match(/#[0-9a-fA-F]{3,8}\b/g) ?? [];
}

function partById(partId: string) {
  const part = manifest.parts.find((candidate) => candidate.id === partId);
  if (part === undefined) {
    throw new Error(`Missing kit part ${partId}`);
  }
  return part;
}

describe('production scene registry', () => {
  it('registers every production view in deterministic order', () => {
    expect(listProductionSceneKeys()).toEqual(PRODUCTION_SCENE_KEYS);
  });

  it('matches the book scene keys for cover, story pages, and end', () => {
    const bookKeys = book.pages.map((page) => page.sceneKey);
    expect(bookKeys).toEqual(
      PRODUCTION_SCENE_KEYS.filter((key) => key !== 'tortoise-and-hare-library'),
    );
  });

  it('returns no recipe for an unknown scene key', () => {
    const unknownKey = 'tortoise-and-hare-page-9' as SceneKey;
    expect(getProductionSceneRecipe(unknownKey)).toBeUndefined();
  });

  it('rejects composing a recipe under an unknown scene key', () => {
    const recipe = structuredClone(getProductionSceneRecipe('tortoise-and-hare-page-1'));
    if (recipe === undefined) {
      throw new Error('Missing page 1 recipe');
    }
    recipe.sceneKey = 'tortoise-and-hare-page-9' as SceneKey;
    expect(() => composeProductionScene(recipe)).toThrow(/Invalid production scene recipe/);
  });
});

describe.each(PRODUCTION_SCENE_KEYS)('production scene %s', (sceneKey) => {
  const recipe = getProductionSceneRecipe(sceneKey);

  it('has a schema-valid recipe with canonical layers and lighting', () => {
    expect(recipe).toBeDefined();
    if (recipe === undefined) {
      throw new Error(`Missing recipe for ${sceneKey}`);
    }
    expect(ProductionSceneRecipeSchema.safeParse(recipe).success).toBe(true);
    expect(recipe.layers.map((layer) => layer.layer)).toEqual([...KIT_LAYERS]);
    for (const layer of recipe.layers) {
      const range = KIT_PARALLAX_RANGES[layer.layer];
      expect(layer.parallax).toBeGreaterThanOrEqual(range.min);
      expect(layer.parallax).toBeLessThanOrEqual(range.max);
      if (layer.layer === 'sky' || layer.layer === 'light-atmosphere') {
        expect(layer.lighting).toBe(recipe.lighting);
      } else {
        expect(layer.lighting).toBeUndefined();
      }
    }
  });

  it('keeps cast and interactive anchors inside the 4:3 safe zone', () => {
    if (recipe === undefined) {
      throw new Error(`Missing recipe for ${sceneKey}`);
    }
    for (const layer of recipe.layers) {
      if (layer.layer !== 'cast' && layer.layer !== 'interactive') {
        continue;
      }
      for (const placement of layer.placements) {
        expect(placement.x).toBeGreaterThanOrEqual(KIT_SAFE_ZONE.x);
        expect(placement.x).toBeLessThanOrEqual(KIT_SAFE_ZONE.x + KIT_SAFE_ZONE.width);
        expect(placement.y).toBeGreaterThanOrEqual(KIT_SAFE_ZONE.y);
        expect(placement.y).toBeLessThanOrEqual(KIT_SAFE_ZONE.y + KIT_SAFE_ZONE.height);
      }
    }
  });

  it('composes deterministically within every asset budget', () => {
    if (recipe === undefined) {
      throw new Error(`Missing recipe for ${sceneKey}`);
    }
    const first = composeProductionScene(recipe);
    const second = composeProductionScene(recipe);
    expect(second).toEqual(first);
    expect(first.sceneKey).toBe(sceneKey);
    expect(first.metrics.animatedPlacementCount).toBeLessThanOrEqual(
      SCENE_ASSET_BUDGETS.maxAnimatedPlacements,
    );
    expect(first.metrics.maxConcurrentAnimatedGroups).toBeLessThanOrEqual(
      SCENE_ASSET_BUDGETS.maxConcurrentAnimatedGroups,
    );
    expect(first.metrics.elementCount).toBeLessThanOrEqual(SCENE_ASSET_BUDGETS.maxElementCount);
    expect(first.metrics.rawSvgBytes).toBeLessThanOrEqual(SCENE_ASSET_BUDGETS.maxRawSvgBytes);
    expect(first.metrics.placementCount).toBeGreaterThan(0);
  });

  it('emits token-only SVG without text, raster, script, or external content', () => {
    if (recipe === undefined) {
      throw new Error(`Missing recipe for ${sceneKey}`);
    }
    const scene = composeProductionScene(recipe);
    expect(scene.svg).not.toMatch(/<text|<image|<script|<foreignObject/);
    expect(scene.svg).not.toMatch(/\son[a-z]+\s*=/i);
    const withoutNamespaces = scene.svg.replaceAll('http://www.w3.org/2000/svg', '');
    expect(withoutNamespaces).not.toMatch(/https?:\/\//);
    expect(paletteHexLiterals(scene.svg)).toEqual([]);
    expect(scene.svg).not.toMatch(/rgba\(|hsla\(/);
  });
});

describe('production story page hotspots', () => {
  it.each(STORY_PAGE_KEYS)('%s declares a safe-zone interactive hotspot', (sceneKey) => {
    const pageId = sceneKey.replace('tortoise-and-hare-', '');
    const recipe = getProductionSceneRecipe(sceneKey);
    if (recipe === undefined) {
      throw new Error(`Missing recipe for ${sceneKey}`);
    }
    const scene = composeProductionScene(recipe);
    expect(scene.hotspot).toBeDefined();
    const hotspot = scene.hotspot;
    expect(hotspot?.pageId).toBe(pageId);
    expect(hotspot?.selector).toBe(`[data-scene-placement="${hotspot?.placementId}"]`);

    const interactiveLayer = recipe.layers.find((layer) => layer.layer === 'interactive');
    const placement = interactiveLayer?.placements.find(
      (candidate) => candidate.id === hotspot?.placementId,
    );
    expect(placement).toBeDefined();
    if (placement === undefined || hotspot === undefined) {
      throw new Error(`Missing hotspot placement for ${sceneKey}`);
    }
    expect(hotspot.x).toBe(placement.x);
    expect(hotspot.y).toBe(placement.y);
    expect(hotspot.x).toBeGreaterThanOrEqual(KIT_SAFE_ZONE.x);
    expect(hotspot.x).toBeLessThanOrEqual(KIT_SAFE_ZONE.x + KIT_SAFE_ZONE.width);
    expect(hotspot.y).toBeGreaterThanOrEqual(KIT_SAFE_ZONE.y);
    expect(hotspot.y).toBeLessThanOrEqual(KIT_SAFE_ZONE.y + KIT_SAFE_ZONE.height);
  });

  it.each(STORY_PAGE_KEYS)('%s hotspot matches the manuscript tap moment', (sceneKey) => {
    const pageId = sceneKey.replace('tortoise-and-hare-', '');
    const bookPage = book.pages.find((page) => page.id === pageId);
    expect(bookPage?.tapMoment).toBeDefined();
    const scene = composeProductionScene(
      getProductionSceneRecipe(sceneKey) as ProductionSceneRecipe,
    );
    // Page 3 keeps its delivered-closeup label; every other page mirrors the book label.
    const expectedLabel =
      pageId === 'page-3' ? 'Three-daisy patch' : bookPage?.tapMoment?.accessibleLabel;
    expect(scene.hotspot?.label).toBe(expectedLabel);
  });

  it.each([
    'tortoise-and-hare-library',
    'tortoise-and-hare-cover',
    'tortoise-and-hare-end',
  ] as SceneKey[])('%s has no story hotspot', (sceneKey) => {
    const recipe = getProductionSceneRecipe(sceneKey);
    expect(recipe?.hotspot).toBeUndefined();
    const scene = composeProductionScene(recipe as ProductionSceneRecipe);
    expect(scene.hotspot).toBeUndefined();
  });
});

describe('production scene budget enforcement', () => {
  it('rejects recipes over the animated placement budget in schema and runtime', () => {
    const recipe = structuredClone(
      getProductionSceneRecipe('tortoise-and-hare-page-1'),
    ) as ProductionSceneRecipe;
    let animatedCount = recipe.layers
      .flatMap((layer) => layer.placements)
      .filter((placement) => placement.animated).length;
    for (const layer of recipe.layers) {
      for (const placement of layer.placements) {
        if (animatedCount >= SCENE_ASSET_BUDGETS.maxAnimatedPlacements + 1) {
          break;
        }
        if (!placement.animated && placement.anchor !== 'origin') {
          placement.animated = true;
          if (placement.rigGroups === undefined || placement.rigGroups.length === 0) {
            const firstPivot = partById(placement.part).pivots[0];
            if (firstPivot !== undefined) {
              placement.rigGroups = [firstPivot.part];
            }
          }
          animatedCount += 1;
        }
      }
    }
    expect(animatedCount).toBe(SCENE_ASSET_BUDGETS.maxAnimatedPlacements + 1);
    const parsed = ProductionSceneRecipeSchema.safeParse(recipe);
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      expect(parsed.error.issues.map((issue) => issue.message).join(' ')).toMatch(
        /animated placement budget/,
      );
    }
    expect(() => composeProductionScene(recipe)).toThrow(/animated placement budget/);
  });

  it('rejects composed scenes over the element budget', () => {
    const recipe = structuredClone(
      getProductionSceneRecipe('tortoise-and-hare-page-3'),
    ) as ProductionSceneRecipe;
    const midLayer = recipe.layers.find((layer) => layer.layer === 'mid');
    if (midLayer === undefined) {
      throw new Error('Missing mid layer');
    }
    for (let index = 0; index < 90; index += 1) {
      midLayer.placements.push({
        id: `oak-dupe-${index}`,
        part: 'prop-oak',
        role: 'Element budget stress placement',
        anchor: 'ground',
        x: 200 + ((index * 13) % 1200),
        y: 850,
      });
    }
    expect(() => composeProductionScene(recipe)).toThrow(/element budget/);
  });
});

describe('production kit gallery freshness', () => {
  it('exposes every catalog part in the generated gallery', () => {
    const galleryHtml = readFileSync(GALLERY_PATH, 'utf8');
    for (const part of manifest.parts) {
      expect(galleryHtml).toContain(`id="${part.id}"`);
      expect(galleryHtml).toContain(part.title);
    }
  });
});
