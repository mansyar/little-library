import { z } from 'zod';
import { strictRelativePathError } from './helpers.ts';

export const schemaVersionSchema = z.literal(1, {
  error: (issue) => {
    if (issue.input === undefined) {
      return 'schemaVersion is required and must be 1';
    }
    const received = JSON.stringify(issue.input) ?? String(issue.input);
    return `Unsupported schemaVersion ${received}; expected 1`;
  },
});

export const nonEmptyString = z
  .string()
  .min(1, 'must not be empty')
  .refine((value) => value.trim().length > 0, 'must not be blank');

export const slugSchema = z
  .string()
  .min(1, 'must not be empty')
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'must be lowercase letters, digits, and single hyphens');

export const languageSchema = z
  .string()
  .regex(/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/, 'must be a BCP 47 language tag such as "en-US"');

export const relativePathSchema = z
  .string()
  .min(1, 'must not be empty')
  .superRefine((value, ctx) => {
    const error = strictRelativePathError(value);
    if (error !== undefined) {
      ctx.addIssue({ code: 'custom', message: error });
    }
  });
