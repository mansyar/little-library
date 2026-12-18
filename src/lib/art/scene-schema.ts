import { z } from 'zod';
import {
  KIT_LAYERS,
  KIT_LIGHTING_STATES,
  KIT_PARALLAX_RANGES,
  KIT_SAFE_ZONE,
  KitStageSchema,
  SLUG_PATTERN,
} from './kit-schema.ts';

export const SCENE_KEYS = [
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
] as const;
export type SceneKey = (typeof SCENE_KEYS)[number];

export const SCENE_ANCHORS = ['ground', 'center', 'origin'] as const;
export type SceneAnchor = (typeof SCENE_ANCHORS)[number];

export const SCENE_ASSET_BUDGETS = {
  /** Maximum number of placements marked `animated: true` in one scene. */
  maxAnimatedPlacements: 6,
  /** Maximum number of rig groups that may animate concurrently (one gesture at a time). */
  maxConcurrentAnimatedGroups: 1,
  maxElementCount: 1500,
  maxRawSvgBytes: 600 * 1024,
} as const;

const slugSchema = z
  .string()
  .min(1, 'must not be empty')
  .regex(SLUG_PATTERN, 'must be kebab-case (lowercase letters, digits, and single hyphens)');

const nonEmptyString = z
  .string()
  .min(1, 'must not be empty')
  .refine((value) => value.trim().length > 0, 'must not be blank');

export const ScenePlacementSchema = z
  .object({
    id: slugSchema,
    part: slugSchema,
    anchor: z.enum(SCENE_ANCHORS),
    x: z.number(),
    y: z.number(),
    scale: z.number().positive('must be greater than 0').optional(),
    rotation: z.number().optional(),
    flipX: z.boolean().optional(),
    opacity: z.number().min(0).max(1).optional(),
    expression: slugSchema.optional(),
    rigGroups: z.array(slugSchema).optional(),
    animated: z.boolean().optional(),
    role: nonEmptyString.optional(),
  })
  .strict()
  .superRefine((placement, context) => {
    if (placement.animated === true && (placement.rigGroups?.length ?? 0) === 0) {
      context.addIssue({
        code: 'custom',
        message: 'animated placements must declare at least one rig group',
        path: ['rigGroups'],
      });
    }
  });
export type ScenePlacement = z.infer<typeof ScenePlacementSchema>;

export const SceneLayerSchema = z
  .object({
    layer: z.enum(KIT_LAYERS),
    parallax: z.number().nonnegative('must be zero or greater'),
    lighting: z.enum(KIT_LIGHTING_STATES).optional(),
    placements: z.array(ScenePlacementSchema).min(1, 'placements must contain at least one part'),
  })
  .strict();
export type SceneLayer = z.infer<typeof SceneLayerSchema>;

export const SceneHotspotSchema = z
  .object({
    pageId: slugSchema,
    placementId: slugSchema,
    label: nonEmptyString,
  })
  .strict();
export type SceneHotspot = z.infer<typeof SceneHotspotSchema>;

export function isPointInSafeZone(x: number, y: number): boolean {
  return (
    x >= KIT_SAFE_ZONE.x &&
    x <= KIT_SAFE_ZONE.x + KIT_SAFE_ZONE.width &&
    y >= KIT_SAFE_ZONE.y &&
    y <= KIT_SAFE_ZONE.y + KIT_SAFE_ZONE.height
  );
}

export const ProductionSceneRecipeSchema = z
  .object({
    sceneKey: z.enum(SCENE_KEYS),
    storyId: slugSchema,
    pageId: slugSchema,
    kitId: slugSchema,
    title: nonEmptyString,
    summary: nonEmptyString,
    lighting: z.enum(KIT_LIGHTING_STATES),
    stage: KitStageSchema,
    layers: z.array(SceneLayerSchema).length(KIT_LAYERS.length),
    hotspot: SceneHotspotSchema.optional(),
  })
  .strict()
  .superRefine((recipe, ctx) => {
    const placementIds = new Set<string>();
    const placementLayers = new Map<string, string>();
    let animatedPlacementCount = 0;

    recipe.layers.forEach((sceneLayer, layerIndex) => {
      const expectedLayer = KIT_LAYERS[layerIndex];
      if (sceneLayer.layer !== expectedLayer) {
        ctx.addIssue({
          code: 'custom',
          path: ['layers', layerIndex, 'layer'],
          message: `layer must be "${expectedLayer}" to keep canonical depth order`,
        });
      }

      const range = KIT_PARALLAX_RANGES[sceneLayer.layer];
      if (sceneLayer.parallax < range.min || sceneLayer.parallax > range.max) {
        ctx.addIssue({
          code: 'custom',
          path: ['layers', layerIndex, 'parallax'],
          message: `parallax ${sceneLayer.parallax} is outside ${range.min}–${range.max} for layer "${sceneLayer.layer}"`,
        });
      }

      const needsLighting = sceneLayer.layer === 'sky' || sceneLayer.layer === 'light-atmosphere';
      if (needsLighting) {
        if (sceneLayer.lighting === undefined) {
          ctx.addIssue({
            code: 'custom',
            path: ['layers', layerIndex, 'lighting'],
            message: `lighting is required for layer "${sceneLayer.layer}"`,
          });
        } else if (sceneLayer.lighting !== recipe.lighting) {
          ctx.addIssue({
            code: 'custom',
            path: ['layers', layerIndex, 'lighting'],
            message: `lighting "${sceneLayer.lighting}" must match scene lighting "${recipe.lighting}"`,
          });
        }
      } else if (sceneLayer.lighting !== undefined) {
        ctx.addIssue({
          code: 'custom',
          path: ['layers', layerIndex, 'lighting'],
          message: 'lighting is only allowed on sky and light-atmosphere layers',
        });
      }

      sceneLayer.placements.forEach((placement, placementIndex) => {
        if (placementIds.has(placement.id)) {
          ctx.addIssue({
            code: 'custom',
            path: ['layers', layerIndex, 'placements', placementIndex, 'id'],
            message: `Duplicate placement id "${placement.id}"`,
          });
        }
        placementIds.add(placement.id);
        placementLayers.set(placement.id, sceneLayer.layer);
        if (placement.animated === true) {
          animatedPlacementCount += 1;
        }
        if (
          (sceneLayer.layer === 'cast' || sceneLayer.layer === 'interactive') &&
          !isPointInSafeZone(placement.x, placement.y)
        ) {
          ctx.addIssue({
            code: 'custom',
            path: ['layers', layerIndex, 'placements', placementIndex, 'x'],
            message: `Scene placement "${placement.id}" anchor (${placement.x}, ${placement.y}) must stay inside the 4:3 safe zone for layer "${sceneLayer.layer}"`,
          });
        }
      });
    });

    if (animatedPlacementCount > SCENE_ASSET_BUDGETS.maxAnimatedPlacements) {
      ctx.addIssue({
        code: 'custom',
        path: ['layers'],
        message: `Scene exceeds the animated placement budget: ${animatedPlacementCount} animated placements (max ${SCENE_ASSET_BUDGETS.maxAnimatedPlacements})`,
      });
    }

    if (recipe.hotspot !== undefined) {
      if (!placementIds.has(recipe.hotspot.placementId)) {
        ctx.addIssue({
          code: 'custom',
          path: ['hotspot', 'placementId'],
          message: `unknown placement "${recipe.hotspot.placementId}"`,
        });
      } else if (placementLayers.get(recipe.hotspot.placementId) !== 'interactive') {
        ctx.addIssue({
          code: 'custom',
          path: ['hotspot', 'placementId'],
          message: `hotspot placement "${recipe.hotspot.placementId}" must live in the interactive layer`,
        });
      }
    }
  });
export type ProductionSceneRecipe = z.infer<typeof ProductionSceneRecipeSchema>;
