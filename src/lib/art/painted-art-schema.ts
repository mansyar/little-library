import { z } from 'zod';

/**
 * Painted/hybrid book-art manifest schema. Every painted scene entry is
 * validated fail-closed: a declared scene must reference a WebP derivative and
 * a 1600x1000 PNG master with structured provenance, valid dimensions and (for
 * Story Pages 1-8) a hotspot anchor inside the interactive safe inset. Every
 * scene records its own provenance alongside the manifest-level pipeline
 * provenance. The completeness helper is kept separate so callers can validate
 * partial fixtures while committed manifests enable `requireComplete` for all
 * 11 views without a schema rewrite.
 */
export const PAINTED_ART_SCHEMA_VERSION = 1 as const;
export const PAINTED_ART_WIDTH = 1600;
export const PAINTED_ART_HEIGHT = 1000;
export const PAINTED_ART_HOTSPOT_SAFE_INSET = 120;
export const PAINTED_ART_MAX_SCENE_BYTES = 450 * 1024;
export const PAINTED_ART_MAX_TOTAL_BYTES = 4.5 * 1024 * 1024;

export const PAINTED_ART_OVERLAY_PRESETS = ['sunbeams', 'petals', 'butterflies'] as const;
export type PaintedArtOverlayPreset = (typeof PAINTED_ART_OVERLAY_PRESETS)[number];

export const PAINTED_STORY_SCENE_SUFFIXES = [
  'library',
  'cover',
  'page-1',
  'page-2',
  'page-3',
  'page-4',
  'page-5',
  'page-6',
  'page-7',
  'page-8',
  'end',
] as const;
export type PaintedStorySceneSuffix = (typeof PAINTED_STORY_SCENE_SUFFIXES)[number];

export const PAINTED_STORY_PAGE_SUFFIXES = [
  'page-1',
  'page-2',
  'page-3',
  'page-4',
  'page-5',
  'page-6',
  'page-7',
  'page-8',
] as const;

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const slugSchema = z
  .string()
  .min(1, 'must not be empty')
  .regex(SLUG_PATTERN, 'must be kebab-case (lowercase letters, digits, and single hyphens)');

const nonEmptyString = z
  .string()
  .min(1, 'must not be empty')
  .refine((value) => value.trim().length > 0, 'must not be blank');

const schemaVersionSchema = z.literal(PAINTED_ART_SCHEMA_VERSION, {
  error: (issue) => {
    if (issue.input === undefined) {
      return `schemaVersion is required and must be ${PAINTED_ART_SCHEMA_VERSION}`;
    }
    const received = JSON.stringify(issue.input) ?? String(issue.input);
    return `Unsupported schemaVersion ${received}; expected ${PAINTED_ART_SCHEMA_VERSION}`;
  },
});

function hasUnsafeSegments(value: string): boolean {
  return value
    .split('/')
    .some((segment) => segment.length === 0 || segment === '.' || segment === '..');
}

const paintedImagePathSchema = z
  .string()
  .min(1, 'must not be empty')
  .superRefine((value, ctx) => {
    if (value.includes('\\')) {
      ctx.addIssue({ code: 'custom', message: 'must use forward slashes' });
      return;
    }
    if (!value.startsWith('/art/')) {
      ctx.addIssue({
        code: 'custom',
        message: 'must be a root-relative runtime path under /art/',
      });
      return;
    }
    const relative = value.slice(1);
    if (hasUnsafeSegments(relative)) {
      ctx.addIssue({ code: 'custom', message: 'must not contain empty, "." or ".." segments' });
      return;
    }
    if (!value.endsWith('.webp')) {
      ctx.addIssue({ code: 'custom', message: 'must point to a .webp derivative file' });
    }
  });

const paintedMasterPathSchema = z
  .string()
  .min(1, 'must not be empty')
  .superRefine((value, ctx) => {
    if (value.includes('\\')) {
      ctx.addIssue({ code: 'custom', message: 'must use forward slashes' });
      return;
    }
    if (!value.startsWith('docs/art/masters/')) {
      ctx.addIssue({
        code: 'custom',
        message: 'must be a docs-only path under docs/art/masters/',
      });
      return;
    }
    if (hasUnsafeSegments(value)) {
      ctx.addIssue({ code: 'custom', message: 'must not contain empty, "." or ".." segments' });
      return;
    }
    if (!value.endsWith('.png')) {
      ctx.addIssue({ code: 'custom', message: 'must point to a .png master file' });
    }
  });

function isValidIsoDate(value: string): boolean {
  const [yearText, monthText, dayText] = value.split('-');
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return false;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

export const PaintedArtProvenanceSchema = z
  .object({
    generator: nonEmptyString,
    generatedAt: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'must be an ISO date (YYYY-MM-DD)')
      .refine(isValidIsoDate, 'must be a valid calendar date'),
    source: nonEmptyString,
  })
  .strict();
export type PaintedArtProvenance = z.infer<typeof PaintedArtProvenanceSchema>;

const stageWidthSchema = z.literal(PAINTED_ART_WIDTH, {
  error: (issue) => {
    const received = JSON.stringify(issue.input) ?? String(issue.input);
    return `width must be ${PAINTED_ART_WIDTH} (found ${received})`;
  },
});

const stageHeightSchema = z.literal(PAINTED_ART_HEIGHT, {
  error: (issue) => {
    const received = JSON.stringify(issue.input) ?? String(issue.input);
    return `height must be ${PAINTED_ART_HEIGHT} (found ${received})`;
  },
});

export const PaintedArtHotspotSchema = z
  .object({
    placementId: slugSchema,
    label: nonEmptyString,
    x: z.number().finite('must be a finite number'),
    y: z.number().finite('must be a finite number'),
  })
  .strict()
  .superRefine((hotspot, ctx) => {
    const minX = PAINTED_ART_HOTSPOT_SAFE_INSET;
    const maxX = PAINTED_ART_WIDTH - PAINTED_ART_HOTSPOT_SAFE_INSET;
    if (hotspot.x < minX || hotspot.x > maxX) {
      ctx.addIssue({
        code: 'custom',
        path: ['x'],
        message: `hotspot x must be inside the ${minX}..${maxX} safe inset (found ${hotspot.x})`,
      });
    }
    if (hotspot.y < 0 || hotspot.y > PAINTED_ART_HEIGHT) {
      ctx.addIssue({
        code: 'custom',
        path: ['y'],
        message: `hotspot y must be inside the 0..${PAINTED_ART_HEIGHT} stage bounds (found ${hotspot.y})`,
      });
    }
  });
export type PaintedArtHotspot = z.infer<typeof PaintedArtHotspotSchema>;

export const PaintedArtSceneSchema = z
  .object({
    sceneKey: slugSchema,
    image: paintedImagePathSchema,
    width: stageWidthSchema,
    height: stageHeightSchema,
    master: paintedMasterPathSchema,
    hotspot: PaintedArtHotspotSchema.optional(),
    overlay: z.enum(PAINTED_ART_OVERLAY_PRESETS).optional(),
    provenance: PaintedArtProvenanceSchema,
  })
  .strict();
export type PaintedArtScene = z.infer<typeof PaintedArtSceneSchema>;

export const PaintedArtManifestSchema = z
  .object({
    schemaVersion: schemaVersionSchema,
    storyId: slugSchema,
    provenance: PaintedArtProvenanceSchema,
    scenes: z.array(PaintedArtSceneSchema).min(1, 'scenes must contain at least one scene'),
  })
  .strict()
  .superRefine((manifest, ctx) => {
    const seenSceneKeys = new Set<string>();
    manifest.scenes.forEach((scene, index) => {
      if (seenSceneKeys.has(scene.sceneKey)) {
        ctx.addIssue({
          code: 'custom',
          path: ['scenes', index, 'sceneKey'],
          message: `Duplicate scene "${scene.sceneKey}"`,
        });
      }
      seenSceneKeys.add(scene.sceneKey);

      const prefix = `${manifest.storyId}-`;
      if (!scene.sceneKey.startsWith(prefix)) {
        ctx.addIssue({
          code: 'custom',
          path: ['scenes', index, 'sceneKey'],
          message: `sceneKey "${scene.sceneKey}" must start with "${prefix}"`,
        });
      } else {
        const suffix = scene.sceneKey.slice(prefix.length);
        if (!(PAINTED_STORY_SCENE_SUFFIXES as readonly string[]).includes(suffix)) {
          ctx.addIssue({
            code: 'custom',
            path: ['scenes', index, 'sceneKey'],
            message: `sceneKey "${scene.sceneKey}" must use a known story scene suffix (${PAINTED_STORY_SCENE_SUFFIXES.join(', ')})`,
          });
        }
      }

      const expectedImagePrefix = `/art/${manifest.storyId}/`;
      if (!scene.image.startsWith(expectedImagePrefix)) {
        ctx.addIssue({
          code: 'custom',
          path: ['scenes', index, 'image'],
          message: `image path must live under "${expectedImagePrefix}"`,
        });
      }

      const expectedMasterPrefix = `docs/art/masters/${manifest.storyId}-`;
      if (!scene.master.startsWith(expectedMasterPrefix)) {
        ctx.addIssue({
          code: 'custom',
          path: ['scenes', index, 'master'],
          message: `master path must live under "${expectedMasterPrefix}"`,
        });
      }
    });
  });
export type PaintedArtManifest = z.infer<typeof PaintedArtManifestSchema>;

export interface SchemaIssueLike {
  readonly code: string;
  readonly message: string;
  readonly path: ReadonlyArray<PropertyKey>;
  readonly keys?: readonly string[];
}

function formatIssuePath(path: ReadonlyArray<PropertyKey>): string {
  return path.length === 0 ? '<root>' : path.map((segment) => String(segment)).join('.');
}

/** Formats Zod issues into stable, human-actionable manifest errors. */
export function formatPaintedArtIssues(issues: readonly SchemaIssueLike[]): string[] {
  const errors: string[] = [];
  for (const issue of issues) {
    const basePath = formatIssuePath(issue.path);
    if (issue.code === 'unrecognized_keys' && issue.keys !== undefined && issue.keys.length > 0) {
      for (const key of issue.keys) {
        const keyPath = basePath === '<root>' ? key : `${basePath}.${key}`;
        errors.push(`${keyPath}: Unrecognized key: "${key}"`);
      }
      continue;
    }
    errors.push(`${basePath}: ${issue.message}`);
  }
  return errors;
}

/** Expected scene keys for a story's 11 painted views in canonical order. */
export function expectedPaintedSceneKeys(storyId: string): readonly string[] {
  return PAINTED_STORY_SCENE_SUFFIXES.map((suffix) => `${storyId}-${suffix}`);
}

/**
 * Checks that a schema-valid manifest covers all 11 views and supplies a
 * hotspot anchor for each Story Page 1-8 scene. Committed manifests and the
 * fail-closed loader enable this check in Phase 2.
 */
export function validatePaintedArtCompleteness(manifest: PaintedArtManifest): string[] {
  const errors: string[] = [];
  const bySceneKey = new Map(manifest.scenes.map((scene) => [scene.sceneKey, scene]));
  for (const sceneKey of expectedPaintedSceneKeys(manifest.storyId)) {
    if (!bySceneKey.has(sceneKey)) {
      errors.push(`missing required scene "${sceneKey}"`);
    }
  }
  for (const suffix of PAINTED_STORY_PAGE_SUFFIXES) {
    const sceneKey = `${manifest.storyId}-${suffix}`;
    const scene = bySceneKey.get(sceneKey);
    if (scene !== undefined && scene.hotspot === undefined) {
      errors.push(`scene "${sceneKey}" is missing a Story Page hotspot anchor`);
    }
  }
  return errors;
}

export interface PaintedArtManifestValidationOptions {
  readonly requireComplete?: boolean;
}

/** Validates raw manifest input and optionally enforces all-11-view completeness. */
export function validatePaintedArtManifestInput(
  input: unknown,
  options: PaintedArtManifestValidationOptions = {},
): string[] {
  const parsed = PaintedArtManifestSchema.safeParse(input);
  if (!parsed.success) {
    return formatPaintedArtIssues(parsed.error.issues);
  }
  const errors: string[] = [];
  if (options.requireComplete === true) {
    errors.push(...validatePaintedArtCompleteness(parsed.data));
  }
  return errors;
}
