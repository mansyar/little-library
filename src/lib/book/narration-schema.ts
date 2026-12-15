import { z } from 'zod';
import { clipPathForSentence } from './helpers.ts';
import {
  languageSchema,
  nonEmptyString,
  relativePathSchema,
  schemaVersionSchema,
  slugSchema,
} from './primitives.ts';

const nonNegativeInteger = z.number().int('must be an integer').min(0, 'must be >= 0');

export const NarrationWordSchema = z
  .object({
    text: nonEmptyString.refine(
      (value) => !/\s/.test(value),
      'must be a single word token without whitespace',
    ),
    startMs: nonNegativeInteger,
    endMs: nonNegativeInteger,
  })
  .strict();

export type NarrationWord = z.infer<typeof NarrationWordSchema>;

export const NarrationSentenceSchema = z
  .object({
    id: slugSchema,
    pageId: slugSchema,
    text: nonEmptyString,
    clip: relativePathSchema,
    durationMs: z.number().int('must be an integer').positive('must be > 0'),
    timingSource: z.enum(['model', 'estimated']),
    words: z.array(NarrationWordSchema).min(1, 'words must contain at least one word'),
  })
  .strict();

export type NarrationSentence = z.infer<typeof NarrationSentenceSchema>;

export const NarrationModelSchema = z
  .object({
    id: nonEmptyString,
    version: nonEmptyString,
    revision: nonEmptyString,
    runtime: nonEmptyString,
    license: nonEmptyString,
  })
  .strict();

export type NarrationModel = z.infer<typeof NarrationModelSchema>;

export const NarrationManifestSchema = z
  .object({
    schemaVersion: schemaVersionSchema,
    storyId: slugSchema,
    language: languageSchema,
    voice: nonEmptyString,
    model: NarrationModelSchema,
    sentences: z
      .array(NarrationSentenceSchema)
      .min(1, 'sentences must contain at least one sentence'),
  })
  .strict()
  .superRefine((manifest, ctx) => {
    const sentenceIds = new Set<string>();

    manifest.sentences.forEach((sentence, sentenceIndex) => {
      if (sentenceIds.has(sentence.id)) {
        ctx.addIssue({
          code: 'custom',
          path: ['sentences', sentenceIndex, 'id'],
          message: `Duplicate sentence id "${sentence.id}"`,
        });
      }
      sentenceIds.add(sentence.id);

      const expectedClip = clipPathForSentence(manifest.storyId, sentence.id);
      if (sentence.clip !== expectedClip) {
        ctx.addIssue({
          code: 'custom',
          path: ['sentences', sentenceIndex, 'clip'],
          message: `Sentence clip must be "${expectedClip}" (found "${sentence.clip}")`,
        });
      }

      let previousEndMs = 0;
      sentence.words.forEach((word, wordIndex) => {
        const basePath = ['sentences', sentenceIndex, 'words', wordIndex];
        if (word.endMs <= word.startMs) {
          ctx.addIssue({
            code: 'custom',
            path: [...basePath, 'endMs'],
            message: `Word endMs (${word.endMs}) must be greater than startMs (${word.startMs})`,
          });
        }
        if (word.endMs > sentence.durationMs) {
          ctx.addIssue({
            code: 'custom',
            path: [...basePath, 'endMs'],
            message: `Word endMs (${word.endMs}) must be <= sentence durationMs (${sentence.durationMs})`,
          });
        }
        if (word.startMs < previousEndMs) {
          ctx.addIssue({
            code: 'custom',
            path: [...basePath, 'startMs'],
            message: `Word startMs (${word.startMs}) must be >= previous endMs (${previousEndMs})`,
          });
        }
        previousEndMs = Math.max(previousEndMs, word.endMs);
      });
    });
  });

export type NarrationManifest = z.infer<typeof NarrationManifestSchema>;
