import { z } from 'zod';

export const KIT_SCHEMA_VERSION = 1 as const;
export const KIT_STAGE_WIDTH = 1600;
export const KIT_STAGE_HEIGHT = 1000;
export const KIT_SAFE_ZONE = { height: 1000, width: 1333.33, x: 133.33, y: 0 } as const;
export const KIT_BLEED = { height: 1200, width: 1920, x: -160, y: -100 } as const;
export const KIT_BLEED_VIEW_BOX = '-160 -100 1920 1200';

export const KIT_PART_KINDS = ['character', 'prop', 'layer'] as const;
export const KIT_LAYERS = [
  'sky',
  'far',
  'mid',
  'cast',
  'interactive',
  'foreground',
  'light-atmosphere',
] as const;
export const KIT_LIGHTING_STATES = ['morning', 'midday', 'golden-hour'] as const;

export type KitPartKind = (typeof KIT_PART_KINDS)[number];
export type KitLayer = (typeof KIT_LAYERS)[number];
export type KitLighting = (typeof KIT_LIGHTING_STATES)[number];

/**
 * Asset-conventions parallax guidance by global depth layer.
 * Interactive cues inherit the plane they belong to, so their range spans mid/cast.
 */
export const KIT_PARALLAX_RANGES: Readonly<
  Record<KitLayer, { readonly min: number; readonly max: number }>
> = {
  sky: { max: 0.15, min: 0 },
  far: { max: 0.35, min: 0.2 },
  mid: { max: 0.65, min: 0.45 },
  cast: { max: 0.9, min: 0.75 },
  interactive: { max: 0.9, min: 0.45 },
  foreground: { max: 1.2, min: 1.05 },
  'light-atmosphere': { max: 0.3, min: 0 },
};

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const slugSchema = z
  .string()
  .min(1, 'must not be empty')
  .regex(SLUG_PATTERN, 'must be kebab-case (lowercase letters, digits, and single hyphens)');

const nonEmptyString = z
  .string()
  .min(1, 'must not be empty')
  .refine((value) => value.trim().length > 0, 'must not be blank');

const schemaVersionSchema = z.literal(KIT_SCHEMA_VERSION, {
  error: (issue) => {
    if (issue.input === undefined) {
      return 'schemaVersion is required and must be 1';
    }
    const received = JSON.stringify(issue.input) ?? String(issue.input);
    return `Unsupported schemaVersion ${received}; expected ${KIT_SCHEMA_VERSION}`;
  },
});

const kitRelativeFileSchema = z
  .string()
  .min(1, 'must not be empty')
  .superRefine((value, ctx) => {
    if (value.includes('\\')) {
      ctx.addIssue({ code: 'custom', message: 'must use forward slashes' });
      return;
    }
    if (value.startsWith('/') || /^[a-z]:/i.test(value)) {
      ctx.addIssue({ code: 'custom', message: 'must be a kit-relative path' });
      return;
    }
    const segments = value.split('/');
    if (segments.some((segment) => segment.length === 0 || segment === '.' || segment === '..')) {
      ctx.addIssue({ code: 'custom', message: 'must not contain empty, "." or ".." segments' });
      return;
    }
    if (!value.endsWith('.svg')) {
      ctx.addIssue({ code: 'custom', message: 'must point to an .svg file' });
    }
  });

const coordinateSchema = z.number().positive('must be greater than 0');

const pointSchema = z.object({ x: coordinateSchema, y: coordinateSchema }).strict();

export const KitPointSchema = pointSchema;
export type KitPoint = z.infer<typeof pointSchema>;

export const KitPivotSchema = z
  .object({
    part: slugSchema,
    x: coordinateSchema,
    y: coordinateSchema,
  })
  .strict();
export type KitPivot = z.infer<typeof KitPivotSchema>;

export const KitExpressionSchema = z
  .object({
    id: slugSchema,
    label: nonEmptyString,
    default: z.boolean(),
  })
  .strict();
export type KitExpression = z.infer<typeof KitExpressionSchema>;

export const KitStageSchema = z
  .object({
    width: z.literal(KIT_STAGE_WIDTH),
    height: z.literal(KIT_STAGE_HEIGHT),
    safeZone: z
      .object({
        x: z.literal(KIT_SAFE_ZONE.x),
        y: z.literal(KIT_SAFE_ZONE.y),
        width: z.literal(KIT_SAFE_ZONE.width),
        height: z.literal(KIT_SAFE_ZONE.height),
      })
      .strict(),
    bleed: z
      .object({
        x: z.literal(KIT_BLEED.x),
        y: z.literal(KIT_BLEED.y),
        width: z.literal(KIT_BLEED.width),
        height: z.literal(KIT_BLEED.height),
      })
      .strict(),
  })
  .strict();
export type KitStage = z.infer<typeof KitStageSchema>;

export const KitPartSchema = z
  .object({
    id: slugSchema,
    title: nonEmptyString,
    summary: nonEmptyString,
    file: kitRelativeFileSchema,
    kind: z.enum(KIT_PART_KINDS),
    layer: z.enum(KIT_LAYERS),
    tags: z.array(slugSchema),
    pivots: z.array(KitPivotSchema),
    ground: pointSchema.optional(),
    expressions: z.array(KitExpressionSchema).min(1, 'must not be empty when present').optional(),
    lighting: z.enum(KIT_LIGHTING_STATES).optional(),
    parallax: z.number().nonnegative('must be zero or greater').optional(),
  })
  .strict()
  .superRefine((part, ctx) => {
    const pivotParts = new Set<string>();
    part.pivots.forEach((pivot, index) => {
      if (pivotParts.has(pivot.part)) {
        ctx.addIssue({
          code: 'custom',
          path: ['pivots', index, 'part'],
          message: `Duplicate pivot part "${pivot.part}"`,
        });
      }
      pivotParts.add(pivot.part);
    });

    if (part.expressions !== undefined) {
      if (part.kind !== 'character') {
        ctx.addIssue({
          code: 'custom',
          path: ['expressions'],
          message: 'expressions are only allowed on character parts',
        });
      }
      const defaultCount = part.expressions.filter((expression) => expression.default).length;
      if (defaultCount !== 1) {
        ctx.addIssue({
          code: 'custom',
          path: ['expressions'],
          message: `expressions must declare exactly one default (found ${defaultCount})`,
        });
      }
      const expressionIds = new Set<string>();
      part.expressions.forEach((expression, index) => {
        if (expressionIds.has(expression.id)) {
          ctx.addIssue({
            code: 'custom',
            path: ['expressions', index, 'id'],
            message: `Duplicate expression id "${expression.id}"`,
          });
        }
        expressionIds.add(expression.id);
      });
    }

    if (part.kind === 'layer' && part.parallax === undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['parallax'],
        message: 'parallax is required for layer parts',
      });
    }
    if (part.kind !== 'layer' && part.parallax !== undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['parallax'],
        message: 'parallax is only allowed on layer parts',
      });
    }
  });
export type KitPart = z.infer<typeof KitPartSchema>;

export const KitManifestSchema = z
  .object({
    schemaVersion: schemaVersionSchema,
    id: slugSchema,
    title: nonEmptyString,
    storyId: slugSchema,
    stage: KitStageSchema,
    parts: z.array(KitPartSchema).min(1, 'parts must contain at least one part'),
  })
  .strict()
  .superRefine((manifest, ctx) => {
    const partIds = new Set<string>();
    const partFiles = new Set<string>();
    manifest.parts.forEach((part, index) => {
      if (partIds.has(part.id)) {
        ctx.addIssue({
          code: 'custom',
          path: ['parts', index, 'id'],
          message: `Duplicate part id "${part.id}"`,
        });
      }
      partIds.add(part.id);
      if (partFiles.has(part.file)) {
        ctx.addIssue({
          code: 'custom',
          path: ['parts', index, 'file'],
          message: `Duplicate part file "${part.file}"`,
        });
      }
      partFiles.add(part.file);
    });
  });
export type KitManifest = z.infer<typeof KitManifestSchema>;

/** Formats Zod issue paths with dot/bracket notation for actionable validator messages. */
export function formatKitIssuePath(path: readonly PropertyKey[]): string {
  if (path.length === 0) {
    return '(root)';
  }
  return path
    .map((segment, index) => {
      if (typeof segment === 'number') {
        return `[${segment}]`;
      }
      const key = String(segment);
      return index === 0 ? key : `.${key}`;
    })
    .join('');
}

/** Formats Zod issues as `path: message` lines with no Node or browser globals. */
export function formatKitIssues(error: z.ZodError): string[] {
  return error.issues.map((issue) => `${formatKitIssuePath(issue.path)}: ${issue.message}`);
}

/** Parses and validates a kit catalog, throwing a path-aware ZodError on failure. */
export function parseKitManifest(input: unknown): KitManifest {
  return KitManifestSchema.parse(input);
}
