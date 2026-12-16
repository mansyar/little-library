import { z } from 'zod';
import {
  COVER_PAGE_ID,
  END_PAGE_ID,
  MAX_STORY_PAGE_WORDS,
  MIN_STORY_PAGE_WORDS,
  STORY_PAGE_COUNT,
  TOTAL_PAGE_COUNT,
  countWords,
  storyPageId,
} from './helpers.ts';
import {
  languageSchema,
  nonEmptyString,
  relativePathSchema,
  schemaVersionSchema,
  slugSchema,
} from './primitives.ts';

export const TapMomentSchema = z
  .object({
    id: slugSchema,
    cue: nonEmptyString,
    response: nonEmptyString,
    caption: nonEmptyString,
    accessibleLabel: nonEmptyString,
  })
  .strict();

export type TapMoment = z.infer<typeof TapMomentSchema>;

export const BookSourceSchema = z
  .object({
    fable: nonEmptyString,
    attribution: nonEmptyString,
    publicDomain: z.boolean(),
    notes: nonEmptyString.optional(),
  })
  .strict();

export type BookSource = z.infer<typeof BookSourceSchema>;

export const BookNarrationReferenceSchema = z
  .object({
    manifest: relativePathSchema,
  })
  .strict();

export type BookNarrationReference = z.infer<typeof BookNarrationReferenceSchema>;

export const CoverPageSchema = z
  .object({
    kind: z.literal('cover'),
    id: z.literal(COVER_PAGE_ID),
    sceneKey: slugSchema,
    readAloud: nonEmptyString,
    title: nonEmptyString,
    tagline: nonEmptyString,
    credit: nonEmptyString,
  })
  .strict();

export type CoverPage = z.infer<typeof CoverPageSchema>;

export const StoryPageSchema = z
  .object({
    kind: z.literal('story'),
    id: slugSchema,
    sceneKey: slugSchema,
    readAloud: nonEmptyString,
    tapMoment: TapMomentSchema,
  })
  .strict();

export type StoryPage = z.infer<typeof StoryPageSchema>;

export const EndPageSchema = z
  .object({
    kind: z.literal('end'),
    id: z.literal(END_PAGE_ID),
    sceneKey: slugSchema,
    readAloud: nonEmptyString,
    moral: nonEmptyString,
  })
  .strict();

export type EndPage = z.infer<typeof EndPageSchema>;

export const BookPageSchema = z.discriminatedUnion('kind', [
  CoverPageSchema,
  StoryPageSchema,
  EndPageSchema,
]);

export type BookPage = z.infer<typeof BookPageSchema>;

export const BookManifestSchema = z
  .object({
    schemaVersion: schemaVersionSchema,
    id: slugSchema,
    title: nonEmptyString,
    subtitle: nonEmptyString.optional(),
    credit: nonEmptyString,
    language: languageSchema,
    source: BookSourceSchema.optional(),
    narration: BookNarrationReferenceSchema.optional(),
    pages: z.array(BookPageSchema).min(1, 'pages must contain at least one page'),
  })
  .strict()
  .superRefine((manifest, ctx) => {
    const { pages } = manifest;

    if (pages.length !== TOTAL_PAGE_COUNT) {
      ctx.addIssue({
        code: 'custom',
        path: ['pages'],
        message: `Book must have exactly ${TOTAL_PAGE_COUNT} pages: cover, page-1..page-${STORY_PAGE_COUNT}, end (found ${pages.length})`,
      });
    }

    const expectedKinds: string[] = [
      'cover',
      ...Array.from({ length: STORY_PAGE_COUNT }, () => 'story'),
      'end',
    ];
    const expectedIds: string[] = [
      COVER_PAGE_ID,
      ...Array.from({ length: STORY_PAGE_COUNT }, (_, index) => storyPageId(index + 1)),
      END_PAGE_ID,
    ];
    const pageIds = new Set<string>();
    const sceneKeys = new Set<string>();
    const tapMomentIds = new Set<string>();

    pages.forEach((page, index) => {
      if (index < TOTAL_PAGE_COUNT) {
        const expectedKind = expectedKinds[index];
        const expectedId = expectedIds[index];
        if (expectedKind !== undefined && page.kind !== expectedKind) {
          ctx.addIssue({
            code: 'custom',
            path: ['pages', index, 'kind'],
            message: `Page ${index + 1} must have kind "${expectedKind}" (found "${page.kind}")`,
          });
        }
        if (expectedId !== undefined && page.id !== expectedId) {
          ctx.addIssue({
            code: 'custom',
            path: ['pages', index, 'id'],
            message: `Page ${index + 1} must have id "${expectedId}" (found "${page.id}")`,
          });
        }
      }

      if (pageIds.has(page.id)) {
        ctx.addIssue({
          code: 'custom',
          path: ['pages', index, 'id'],
          message: `Duplicate page id "${page.id}"`,
        });
      }
      pageIds.add(page.id);

      if (sceneKeys.has(page.sceneKey)) {
        ctx.addIssue({
          code: 'custom',
          path: ['pages', index, 'sceneKey'],
          message: `Duplicate sceneKey "${page.sceneKey}"`,
        });
      }
      sceneKeys.add(page.sceneKey);

      if (page.kind === 'story') {
        if (tapMomentIds.has(page.tapMoment.id)) {
          ctx.addIssue({
            code: 'custom',
            path: ['pages', index, 'tapMoment', 'id'],
            message: `Duplicate tapMoment id "${page.tapMoment.id}"`,
          });
        }
        tapMomentIds.add(page.tapMoment.id);

        const wordCount = countWords(page.readAloud);
        if (wordCount < MIN_STORY_PAGE_WORDS || wordCount > MAX_STORY_PAGE_WORDS) {
          ctx.addIssue({
            code: 'custom',
            path: ['pages', index, 'readAloud'],
            message: `Story page read-aloud must contain ${MIN_STORY_PAGE_WORDS}-${MAX_STORY_PAGE_WORDS} words (found ${wordCount})`,
          });
        }
      }
    });
  });

export type BookManifest = z.infer<typeof BookManifestSchema>;
