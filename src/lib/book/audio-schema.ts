import { z } from 'zod';

import { COVER_PAGE_ID, END_PAGE_ID, STORY_PAGE_IDS } from './helpers.ts';
import { nonEmptyString, schemaVersionSchema, slugSchema } from './primitives.ts';

/**
 * Canonical page order for story audio views: cover, story pages, end.
 * A manifest must provide exactly one view per page id in this list.
 */
export const STORY_AUDIO_PAGE_IDS: readonly string[] = [
  COVER_PAGE_ID,
  ...STORY_PAGE_IDS,
  END_PAGE_ID,
];

const STORY_AUDIO_PAGE_ID_SET = new Set(STORY_AUDIO_PAGE_IDS);

/**
 * Clip paths are committed under `public/audio/<story>/` and live in
 * kind subdirectories. The manifest-level checks pin the story and
 * kind segments and pin the file name to the bed id, so traversal
 * (`../`), absolute, and web-URL paths all fail here.
 */
const AUDIO_CLIP_PATH_PATTERN =
  /^audio\/[a-z0-9]+(?:-[a-z0-9]+)*\/(ambience|music)\/[a-z0-9]+(?:-[a-z0-9]+)*\.mp3$/;

/** How the deterministic local generator produced the committed beds. */
export const AudioGeneratorSchema = z
  .object({
    name: nonEmptyString,
    version: nonEmptyString,
    license: nonEmptyString,
    sampleRate: z.literal(44100),
    format: z.literal('mp3'),
    bitrateKbps: z.number().int().positive(),
  })
  .strict();

/**
 * One synthesized ambience or music bed. `pageId` records the primary
 * (first) page a shared bed serves; `views` carry the full mapping.
 */
export const AudioBedSchema = z
  .object({
    id: slugSchema,
    pageId: slugSchema,
    kind: z.enum(['ambience', 'music']),
    clip: z
      .string()
      .regex(
        AUDIO_CLIP_PATH_PATTERN,
        'clip must be a committed audio/<story>/<kind>/<bed>.mp3 path',
      ),
    durationMs: z.number().int().positive().max(120000),
    loop: z.boolean(),
    mood: nonEmptyString,
  })
  .strict();

/** Per-page soundscape mapping. `musicId` may be null for a silent bed. */
export const AudioViewSchema = z
  .object({
    pageId: slugSchema,
    ambienceId: slugSchema,
    musicId: slugSchema.nullable(),
    endPolicy: z.enum(['loop', 'fade-to-quiet']),
  })
  .strict();

/**
 * Story audio manifest tying deterministic ambience/music beds to the
 * views of one book. Cross-references, exact page coverage, clip path
 * conventions, and loop/end policies are enforced here so a broken
 * manifest fails loudly at import instead of failing silently at
 * playback.
 */
export const StoryAudioManifestSchema = z
  .object({
    schemaVersion: schemaVersionSchema,
    storyId: slugSchema,
    generator: AudioGeneratorSchema,
    beds: z.array(AudioBedSchema).min(1),
    views: z.array(AudioViewSchema).min(1),
  })
  .strict()
  .superRefine((manifest, ctx) => {
    const bedById = new Map<string, AudioBed>();
    const clipOwners = new Map<string, number>();

    manifest.beds.forEach((bed, index) => {
      if (bedById.has(bed.id)) {
        ctx.addIssue({
          code: 'custom',
          message: `duplicate bed id "${bed.id}"`,
          path: ['beds', index, 'id'],
        });
      } else {
        bedById.set(bed.id, bed);
      }
      if (clipOwners.has(bed.clip)) {
        ctx.addIssue({
          code: 'custom',
          message: `duplicate clip path "${bed.clip}"`,
          path: ['beds', index, 'clip'],
        });
      } else {
        clipOwners.set(bed.clip, index);
      }
      if (!STORY_AUDIO_PAGE_ID_SET.has(bed.pageId)) {
        ctx.addIssue({
          code: 'custom',
          message: `unknown bed page id "${bed.pageId}"`,
          path: ['beds', index, 'pageId'],
        });
      }
      const expectedClip = `audio/${manifest.storyId}/${bed.kind}/${bed.id}.mp3`;
      if (bed.clip !== expectedClip) {
        ctx.addIssue({
          code: 'custom',
          message: `clip must be "${expectedClip}"`,
          path: ['beds', index, 'clip'],
        });
      }
    });

    const hasAmbience = manifest.beds.some((bed) => bed.kind === 'ambience');
    const hasMusic = manifest.beds.some((bed) => bed.kind === 'music');
    if (!hasAmbience || !hasMusic) {
      ctx.addIssue({
        code: 'custom',
        message: 'manifest needs at least one ambience and one music bed',
        path: ['beds'],
      });
    }

    const seenPageIds = new Set<string>();
    manifest.views.forEach((view, index) => {
      if (seenPageIds.has(view.pageId)) {
        ctx.addIssue({
          code: 'custom',
          message: `duplicate view for page "${view.pageId}"`,
          path: ['views', index, 'pageId'],
        });
      }
      seenPageIds.add(view.pageId);
      if (!STORY_AUDIO_PAGE_ID_SET.has(view.pageId)) {
        ctx.addIssue({
          code: 'custom',
          message: `unknown view page id "${view.pageId}"`,
          path: ['views', index, 'pageId'],
        });
      }

      const ambience = bedById.get(view.ambienceId);
      if (ambience === undefined) {
        ctx.addIssue({
          code: 'custom',
          message: `view references missing ambience bed "${view.ambienceId}"`,
          path: ['views', index, 'ambienceId'],
        });
      } else if (ambience.kind !== 'ambience') {
        ctx.addIssue({
          code: 'custom',
          message: `ambienceId "${view.ambienceId}" is not an ambience bed`,
          path: ['views', index, 'ambienceId'],
        });
      }

      let music: AudioBed | undefined;
      if (view.musicId !== null) {
        music = bedById.get(view.musicId);
        if (music === undefined) {
          ctx.addIssue({
            code: 'custom',
            message: `view references missing music bed "${view.musicId}"`,
            path: ['views', index, 'musicId'],
          });
        } else if (music.kind !== 'music') {
          ctx.addIssue({
            code: 'custom',
            message: `musicId "${view.musicId}" is not a music bed`,
            path: ['views', index, 'musicId'],
          });
        }
      }

      if (view.pageId === END_PAGE_ID) {
        if (view.endPolicy !== 'fade-to-quiet') {
          ctx.addIssue({
            code: 'custom',
            message: 'end view must fade to quiet',
            path: ['views', index, 'endPolicy'],
          });
        }
        if (music !== undefined && music.loop) {
          ctx.addIssue({
            code: 'custom',
            message: 'end view music bed must not loop',
            path: ['views', index, 'musicId'],
          });
        }
      } else {
        if (view.endPolicy !== 'loop') {
          ctx.addIssue({
            code: 'custom',
            message: `view "${view.pageId}" must loop`,
            path: ['views', index, 'endPolicy'],
          });
        }
        if (ambience !== undefined && !ambience.loop) {
          ctx.addIssue({
            code: 'custom',
            message: 'non-end ambience beds must loop',
            path: ['views', index, 'ambienceId'],
          });
        }
        if (music !== undefined && !music.loop) {
          ctx.addIssue({
            code: 'custom',
            message: 'non-end music beds must loop',
            path: ['views', index, 'musicId'],
          });
        }
      }
    });

    for (const pageId of STORY_AUDIO_PAGE_IDS) {
      if (!seenPageIds.has(pageId)) {
        ctx.addIssue({
          code: 'custom',
          message: `missing view for page "${pageId}"`,
          path: ['views'],
        });
      }
    }
  });

export type AudioGeneratorMetadata = z.infer<typeof AudioGeneratorSchema>;
export type AudioBed = z.infer<typeof AudioBedSchema>;
export type AudioView = z.infer<typeof AudioViewSchema>;
export type StoryAudioManifest = z.infer<typeof StoryAudioManifestSchema>;

/** Parses and validates a story audio manifest, throwing a ZodError. */
export function parseAudioManifest(input: unknown): StoryAudioManifest {
  return StoryAudioManifestSchema.parse(input);
}
