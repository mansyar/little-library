import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  composeProductionScene,
  getProductionScene,
  getProductionSceneRecipe,
  KIT_BLEED,
  KIT_BLEED_VIEW_BOX,
  KIT_LAYERS,
  KIT_LIGHTING_STATES,
  KIT_PARALLAX_RANGES,
  KIT_SAFE_ZONE,
  KIT_STAGE_HEIGHT,
  KIT_STAGE_WIDTH,
  listProductionSceneKeys,
  parseKitManifest,
  ProductionSceneRecipeSchema,
  SCENE_ASSET_BUDGETS,
  TORTOISE_AND_HARE_PAGE_3_RECIPE,
  type ProductionSceneRecipe,
  type SceneKey,
} from '../../src/lib/art/index.ts';
import { getRigMotionPreset } from '../../src/lib/motion/rig.ts';

const SCENE_KEY: SceneKey = 'tortoise-and-hare-page-3';
const KIT_MANIFEST_PATH = join(process.cwd(), 'src/lib/art/kits/tortoise-and-hare/kit.json');
const manifest = parseKitManifest(JSON.parse(readFileSync(KIT_MANIFEST_PATH, 'utf8')) as unknown);

function layerOf(recipe: ProductionSceneRecipe, layerName: string) {
  const layer = recipe.layers.find((candidate) => candidate.layer === layerName);
  if (layer === undefined) {
    throw new Error(`Missing test layer ${layerName}`);
  }
  return layer;
}

function placementOf(recipe: ProductionSceneRecipe, placementId: string) {
  for (const layer of recipe.layers) {
    const placement = layer.placements.find((candidate) => candidate.id === placementId);
    if (placement !== undefined) {
      return placement;
    }
  }
  throw new Error(`Missing test placement ${placementId}`);
}

function cloneRecipe(): ProductionSceneRecipe {
  return structuredClone(TORTOISE_AND_HARE_PAGE_3_RECIPE);
}

function paletteHexLiterals(svg: string): string[] {
  const withoutTokenFallbacks = svg.replace(
    /var\(\s*--art-[a-z0-9-]+\s*,\s*#[0-9a-fA-F]{6}\s*\)/g,
    '',
  );
  return withoutTokenFallbacks.match(/#[0-9a-fA-F]{3,8}\b/g) ?? [];
}

describe('Page 3 production scene recipe', () => {
  it('is registered under the scene key with complete stage metadata', () => {
    expect(listProductionSceneKeys()).toEqual([
      'tortoise-and-hare-library',
      'tortoise-and-hare-cover',
      'tortoise-and-hare-page-1',
      'tortoise-and-hare-page-2',
      SCENE_KEY,
      'tortoise-and-hare-page-4',
      'tortoise-and-hare-page-5',
      'tortoise-and-hare-page-6',
      'tortoise-and-hare-page-7',
      'tortoise-and-hare-page-8',
      'tortoise-and-hare-end',
    ]);
    const recipe = getProductionSceneRecipe(SCENE_KEY);
    expect(recipe).toBe(TORTOISE_AND_HARE_PAGE_3_RECIPE);
    expect(ProductionSceneRecipeSchema.safeParse(recipe).success).toBe(true);

    expect(recipe?.sceneKey).toBe('tortoise-and-hare-page-3');
    expect(recipe?.storyId).toBe('tortoise-and-hare');
    expect(recipe?.pageId).toBe('page-3');
    expect(recipe?.kitId).toBe('tortoise-and-hare');
    expect(recipe?.lighting).toBe('midday');
    expect(KIT_LIGHTING_STATES).toContain(recipe?.lighting);
    expect(recipe?.stage).toEqual({
      width: KIT_STAGE_WIDTH,
      height: KIT_STAGE_HEIGHT,
      safeZone: KIT_SAFE_ZONE,
      bleed: KIT_BLEED,
    });
  });

  it('declares all seven layers once in canonical depth order with valid parallax hooks', () => {
    const recipe = getProductionSceneRecipe(SCENE_KEY);
    expect(recipe?.layers.map((layer) => layer.layer)).toEqual(KIT_LAYERS);
    for (const layer of recipe?.layers ?? []) {
      const range = KIT_PARALLAX_RANGES[layer.layer];
      expect(layer.parallax).toBeGreaterThanOrEqual(range.min);
      expect(layer.parallax).toBeLessThanOrEqual(range.max);
      expect(layer.placements.length).toBeGreaterThan(0);
    }
    const lightingLayers = (recipe?.layers ?? []).filter(
      (layer) => layer.layer === 'sky' || layer.layer === 'light-atmosphere',
    );
    expect(lightingLayers.map((layer) => layer.lighting)).toEqual(['midday', 'midday']);
    const ids = (recipe?.layers ?? []).flatMap((layer) =>
      layer.placements.map((placement) => placement.id),
    );
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('rejects recipes with broken ordering, parallax, lighting or hotspot placement', () => {
    const wrongOrder = cloneRecipe();
    wrongOrder.layers.reverse();
    expect(ProductionSceneRecipeSchema.safeParse(wrongOrder).success).toBe(false);

    const badParallax = cloneRecipe();
    layerOf(badParallax, 'cast').parallax = 0.2;
    expect(ProductionSceneRecipeSchema.safeParse(badParallax).success).toBe(false);

    const missingLighting = cloneRecipe();
    delete layerOf(missingLighting, 'sky').lighting;
    expect(ProductionSceneRecipeSchema.safeParse(missingLighting).success).toBe(false);

    const wrongLighting = cloneRecipe();
    layerOf(wrongLighting, 'light-atmosphere').lighting = 'morning';
    expect(ProductionSceneRecipeSchema.safeParse(wrongLighting).success).toBe(false);

    const strayLighting = cloneRecipe();
    layerOf(strayLighting, 'cast').lighting = 'midday';
    expect(ProductionSceneRecipeSchema.safeParse(strayLighting).success).toBe(false);

    const duplicatePlacement = cloneRecipe();
    layerOf(duplicatePlacement, 'far').placements[1]!.id = 'far-hills';
    expect(ProductionSceneRecipeSchema.safeParse(duplicatePlacement).success).toBe(false);

    const missingHotspotTarget = cloneRecipe();
    if (missingHotspotTarget.hotspot !== undefined) {
      missingHotspotTarget.hotspot.placementId = 'missing-placement';
    }
    expect(ProductionSceneRecipeSchema.safeParse(missingHotspotTarget).success).toBe(false);

    const nonInteractiveHotspot = cloneRecipe();
    if (nonInteractiveHotspot.hotspot !== undefined) {
      nonInteractiveHotspot.hotspot.placementId = 'hare';
    }
    expect(ProductionSceneRecipeSchema.safeParse(nonInteractiveHotspot).success).toBe(false);

    expect(ProductionSceneRecipeSchema.safeParse({ sceneKey: SCENE_KEY }).success).toBe(false);
  });
});

describe('Page 3 production scene composition', () => {
  it('looks up and caches the composed scene by scene key', () => {
    expect(getProductionScene('unknown-scene')).toBeUndefined();
    expect(getProductionSceneRecipe('unknown-scene')).toBeUndefined();
    const first = getProductionScene(SCENE_KEY);
    expect(first).toBeDefined();
    expect(getProductionScene(SCENE_KEY)).toBe(first);
    expect(first?.sceneKey).toBe(SCENE_KEY);
    expect(first?.viewBox).toBe('0 0 1600 1000');
  });

  it('composes all seven layers in order with the Page 3 beat map cast and props', () => {
    const scene = getProductionScene(SCENE_KEY);
    expect(scene).toBeDefined();
    if (scene === undefined) {
      return;
    }
    expect(scene.layers.map((layer) => layer.layer)).toEqual(KIT_LAYERS);
    expect(scene.svg).toContain('viewBox="0 0 1600 1000" width="1600" height="1000" role="img"');
    expect(scene.svg).toContain(`data-scene-safe-zone="133.33 0 1333.33 1000"`);

    const layerOpenTags = KIT_LAYERS.map((layer) => `<g data-scene-layer="${layer}"`);
    let lastIndex = -1;
    for (const tag of layerOpenTags) {
      const index = scene.svg.indexOf(tag);
      expect(index).toBeGreaterThan(lastIndex);
      lastIndex = index;
    }

    const placementsByLayer = new Map(
      scene.layers.map((layer) => [layer.layer, layer.placementIds]),
    );
    expect(placementsByLayer.get('sky')).toEqual(['sky-midday']);
    expect(placementsByLayer.get('far')).toEqual(['far-hills', 'far-treeline']);
    expect(placementsByLayer.get('mid')).toEqual([
      'mid-meadow-ground',
      'winding-path',
      'oak-ahead',
    ]);
    expect(placementsByLayer.get('interactive')).toEqual(['daisy-patch']);
    expect(placementsByLayer.get('foreground')).toEqual([
      'foreground-left',
      'foreground-right',
      'foreground-petals-left',
      'foreground-petals-right',
    ]);
    expect(placementsByLayer.get('light-atmosphere')).toEqual([
      'light-midday',
      'drifting-petals-high',
      'drifting-petals-mid',
    ]);

    const byId = new Map(scene.placements.map((placement) => [placement.id, placement]));
    expect(byId.get('hare')).toMatchObject({
      part: 'char-hare',
      layer: 'cast',
      expression: 'cheerful-pride',
      animated: true,
    });
    expect(byId.get('tortoise')).toMatchObject({
      part: 'char-tortoise',
      layer: 'cast',
      expression: 'peaceful-hum',
      animated: true,
    });
    expect(byId.get('motion-trail')?.part).toBe('prop-motion-trail');
    expect(byId.get('hum-notes')?.part).toBe('prop-music-notes');
    expect(byId.get('daisy-patch')?.part).toBe('prop-daisy-patch');
    expect(
      scene.placements.filter((placement) => placement.part === 'char-butterfly'),
    ).toHaveLength(2);
    expect(
      scene.placements.filter((placement) => placement.part === 'prop-petal-accent').length,
    ).toBeGreaterThanOrEqual(3);

    expect(placementsByLayer.get('cast')).toContain('motion-trail');
    expect(placementsByLayer.get('cast')).toContain('hum-notes');
    expect(placementsByLayer.get('cast')).toContain('wildflower-bluebell-upper');
  });

  it('covers every new Page 3 kit part with only catalogued parts and unique DOM ids', () => {
    const scene = getProductionScene(SCENE_KEY);
    expect(scene).toBeDefined();
    if (scene === undefined) {
      return;
    }
    const catalogIds = new Set(manifest.parts.map((part) => part.id));
    for (const placement of scene.placements) {
      expect(catalogIds.has(placement.part)).toBe(true);
    }
    for (const neededPart of [
      'prop-motion-trail',
      'prop-music-notes',
      'prop-petal-accent',
      'prop-daisy-patch',
    ]) {
      expect(scene.placements.some((placement) => placement.part === neededPart)).toBe(true);
    }

    const ids = [...scene.svg.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
    expect(ids.length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);
    expect(scene.svg).toContain('id="hare--char-hare"');
    expect(scene.svg).toContain('id="hare--char-hare-title"');
    expect(scene.svg).toContain('aria-labelledby="hare--char-hare-title hare--char-hare-desc"');
  });

  it('activates the requested character expressions and hides the other expressions', () => {
    const scene = getProductionScene(SCENE_KEY);
    expect(scene).toBeDefined();
    if (scene === undefined) {
      return;
    }
    function expressionTag(expressionId: string): string {
      const match = new RegExp(`<g\\b[^>]*data-expression="${expressionId}"[^>]*>`).exec(
        scene?.svg ?? '',
      );
      expect(match, `missing expression group ${expressionId}`).not.toBeNull();
      return match?.[0] ?? '';
    }

    expect(expressionTag('cheerful-pride')).not.toContain('display="none"');
    expect(expressionTag('joyful-grin')).toContain('display="none"');
    expect(expressionTag('peaceful-hum')).not.toContain('display="none"');
    expect(expressionTag('calm-smile')).toContain('display="none"');
    expect(scene.svg).toContain('data-scene-expression="cheerful-pride"');
    expect(scene.svg).toContain('data-scene-expression="peaceful-hum"');
  });

  it('exposes rig pivots, explicit animation metrics, safe-zone anchors and hotspot metadata', () => {
    const scene = getProductionScene(SCENE_KEY);
    expect(scene).toBeDefined();
    if (scene === undefined) {
      return;
    }
    const hareRig = scene.rigGroups.find(
      (group) => group.placementId === 'hare' && group.group === 'head',
    );
    expect(hareRig).toEqual({
      animated: true,
      group: 'head',
      part: 'char-hare',
      pivot: { x: 170, y: 160 },
      placementId: 'hare',
      selector: '[data-scene-placement="hare"] [data-rig-group="hare:head"]',
    });
    expect(scene.svg).toContain('data-rig-group="hare:head"');
    expect(scene.svg).toContain('data-rig-group="daisy-patch:bloom-center"');

    expect(scene.rigGroups).toHaveLength(36);
    expect(scene.metrics.animatedPlacementCount).toBe(6);
    expect(scene.metrics.animatedPlacementCount).toBeLessThanOrEqual(
      SCENE_ASSET_BUDGETS.maxAnimatedPlacements,
    );
    expect(scene.metrics.animatedRigGroupCount).toBe(30);
    expect(scene.metrics.rigGroupCount).toBe(36);
    expect(scene.metrics.maxConcurrentAnimatedGroups).toBe(
      SCENE_ASSET_BUDGETS.maxConcurrentAnimatedGroups,
    );
    expect(getRigMotionPreset(false).maxConcurrentGestures).toBe(
      scene.metrics.maxConcurrentAnimatedGroups,
    );
    expect(scene.svg.match(/data-scene-animated="true"/g)).toHaveLength(6);
    for (const group of ['petal-one', 'petal-three', 'petal-four']) {
      expect(scene.svg).toContain(`data-rig-group="drifting-petals-high:${group}"`);
      expect(
        scene.rigGroups.find(
          (rigGroup) => rigGroup.placementId === 'drifting-petals-high' && rigGroup.group === group,
        )?.animated,
      ).toBe(true);
    }
    const animatedIds = scene.placements
      .filter((placement) => placement.animated)
      .map((placement) => placement.id);
    expect(animatedIds).toEqual([
      'hare',
      'tortoise',
      'hum-notes',
      'butterfly-near-patch',
      'daisy-patch',
      'drifting-petals-high',
    ]);

    expect(scene.hotspot).toEqual({
      label: 'Three-daisy patch',
      pageId: 'page-3',
      placementId: 'daisy-patch',
      selector: '[data-scene-placement="daisy-patch"]',
      x: 1000,
      y: 760,
    });
    const criticalPlacements = scene.placements.filter(
      (placement) => placement.layer === 'cast' || placement.layer === 'interactive',
    );
    expect(criticalPlacements.length).toBeGreaterThan(10);
    expect(criticalPlacements.every((placement) => placement.withinSafeZone)).toBe(true);
    for (const placement of criticalPlacements) {
      expect(placement.x).toBeGreaterThanOrEqual(KIT_SAFE_ZONE.x);
      expect(placement.x).toBeLessThanOrEqual(KIT_SAFE_ZONE.x + KIT_SAFE_ZONE.width);
      expect(placement.y).toBeGreaterThanOrEqual(KIT_SAFE_ZONE.y);
      expect(placement.y).toBeLessThanOrEqual(KIT_SAFE_ZONE.y + KIT_SAFE_ZONE.height);
    }

    expect(scene.svg).toContain(
      `viewBox="${KIT_BLEED_VIEW_BOX}" x="-160" y="-100" width="1920" height="1200"`,
    );
  });

  it('stays inside asset budgets and never emits rasters, text, scripts or external links', () => {
    const scene = getProductionScene(SCENE_KEY);
    expect(scene).toBeDefined();
    if (scene === undefined) {
      return;
    }
    expect(scene.metrics.rawSvgBytes).toBeLessThanOrEqual(SCENE_ASSET_BUDGETS.maxRawSvgBytes);
    expect(scene.metrics.elementCount).toBeLessThanOrEqual(SCENE_ASSET_BUDGETS.maxElementCount);
    expect(scene.metrics.placementCount).toBe(27);
    expect(scene.metrics.rawSvgBytes).toBeGreaterThan(0);

    expect(scene.svg).not.toMatch(/<(?:text|image|script|foreignObject)\b/i);
    expect(scene.svg).not.toMatch(/\bon[a-z]+\s*=/i);
    const withoutNamespace = scene.svg.replace(/xmlns="http:\/\/www\.w3\.org\/2000\/svg"/g, '');
    expect(withoutNamespace).not.toMatch(/https?:\/\//i);
    expect(withoutNamespace).not.toMatch(/\b(?:href|src)=["']\/\//i);
    expect(scene.svg).not.toMatch(/\b(?:fetch|XMLHttpRequest)\b/);

    expect(scene.svg).toContain('var(--art-');
    expect(paletteHexLiterals(scene.svg)).toEqual([]);
    expect(scene.svg).not.toMatch(/\b(?:rgba?|hsla?)\(/i);
  });

  it('composes deterministically from the bundled SVG sources', () => {
    const first = composeProductionScene(TORTOISE_AND_HARE_PAGE_3_RECIPE);
    const second = composeProductionScene(TORTOISE_AND_HARE_PAGE_3_RECIPE);
    expect(second.svg).toBe(first.svg);
    expect(second.metrics).toEqual(first.metrics);
  });
});

function prepareInvalidRecipe(mutator: (recipe: ProductionSceneRecipe) => void): () => unknown {
  const recipe = cloneRecipe();
  mutator(recipe);
  return () => composeProductionScene(recipe);
}

describe('production scene compose validation', () => {
  it('rejects invalid schema input and animated placements without rig groups before composing', () => {
    expect(() =>
      composeProductionScene({ sceneKey: SCENE_KEY } as unknown as ProductionSceneRecipe),
    ).toThrow(/Invalid production scene recipe/);
    expect(
      prepareInvalidRecipe((recipe) => {
        delete placementOf(recipe, 'hare').rigGroups;
      }),
    ).toThrow(/animated placements must declare at least one rig group/);
    expect(
      prepareInvalidRecipe((recipe) => {
        placementOf(recipe, 'hare').rigGroups = [];
      }),
    ).toThrow(/animated placements must declare at least one rig group/);
    expect(
      prepareInvalidRecipe((recipe) => {
        placementOf(recipe, 'drifting-petals-high').rigGroups = [];
      }),
    ).toThrow(/animated placements must declare at least one rig group/);
    expect(
      ProductionSceneRecipeSchema.safeParse(
        (() => {
          const recipe = cloneRecipe();
          delete placementOf(recipe, 'hare').rigGroups;
          return recipe;
        })(),
      ).success,
    ).toBe(false);
  });

  it('rejects unknown or mismatched kit references', () => {
    expect(
      prepareInvalidRecipe((recipe) => {
        recipe.kitId = 'other-kit';
      }),
    ).toThrow(/does not match bundled kit/);
    expect(
      prepareInvalidRecipe((recipe) => {
        recipe.stage.width = 1200;
      }),
    ).toThrow(/Invalid production scene recipe/);
    expect(
      prepareInvalidRecipe((recipe) => {
        placementOf(recipe, 'hare').part = 'char-missing';
      }),
    ).toThrow(/unknown kit part "char-missing"/);
    expect(
      prepareInvalidRecipe((recipe) => {
        placementOf(recipe, 'hare').expression = 'unknown-expression';
      }),
    ).toThrow(/unknown expression "unknown-expression"/);
    expect(
      prepareInvalidRecipe((recipe) => {
        placementOf(recipe, 'hum-notes').rigGroups = ['missing-group'];
      }),
    ).toThrow(/unknown rig group "missing-group"/);
    expect(
      prepareInvalidRecipe((recipe) => {
        placementOf(recipe, 'hum-notes').rigGroups = ['note-low', 'note-low'];
      }),
    ).toThrow(/duplicate rig group "note-low"/);
    expect(
      prepareInvalidRecipe((recipe) => {
        placementOf(recipe, 'motion-trail').anchor = 'ground';
      }),
    ).toThrow(/has no ground point/);
  });

  it('rejects layer, safe-zone and hotspot placement violations', () => {
    expect(
      prepareInvalidRecipe((recipe) => {
        layerOf(recipe, 'sky').placements[0]!.part = 'layer-far-hills';
      }),
    ).toThrow(/puts layer part "layer-far-hills"/);

    expect(
      prepareInvalidRecipe((recipe) => {
        const sky = layerOf(recipe, 'sky');
        sky.placements[0]!.x = 10;
      }),
    ).toThrow(/must use origin anchor at 0,0/);

    expect(
      prepareInvalidRecipe((recipe) => {
        placementOf(recipe, 'hare').x = 20;
      }),
    ).toThrow(/must stay inside the 4:3 safe zone/);

    expect(
      prepareInvalidRecipe((recipe) => {
        placementOf(recipe, 'hare').part = 'layer-far-hills';
      }),
    ).toThrow(/puts layer part "layer-far-hills"/);
  });

  it('rejects mismatched layer lighting and invalid hotspot coordinates', () => {
    expect(
      prepareInvalidRecipe((recipe) => {
        const sky = layerOf(recipe, 'sky');
        sky.lighting = 'golden-hour';
        layerOf(recipe, 'light-atmosphere').lighting = 'golden-hour';
        recipe.lighting = 'golden-hour';
      }),
    ).toThrow(/lighting mismatch/);

    expect(
      prepareInvalidRecipe((recipe) => {
        if (recipe.hotspot !== undefined) {
          recipe.hotspot.placementId = 'hare';
        }
      }),
    ).toThrow(
      /hotspot placement|must live in the interactive layer|Invalid production scene recipe/,
    );

    expect(
      prepareInvalidRecipe((recipe) => {
        const patch = placementOf(recipe, 'daisy-patch');
        patch.x = 40;
        if (recipe.hotspot !== undefined) {
          recipe.hotspot.placementId = 'daisy-patch';
        }
      }),
    ).toThrow(/must stay inside the 4:3 safe zone/);
  });
});
