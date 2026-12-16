import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  BookManifestSchema,
  COVER_PAGE_ID,
  END_PAGE_ID,
  MAX_STORY_PAGE_WORDS,
  MIN_STORY_PAGE_WORDS,
  NarrationManifestSchema,
  STORY_PAGE_COUNT,
  STORY_PAGE_IDS,
  TOTAL_PAGE_COUNT,
  clipPathForSentence,
  composeCoverReadAloud,
  countWords,
  sceneKeyForPage,
  storyPageId,
  strictRelativePathError,
} from '../../src/lib/book/index.ts';
import type { BookManifest, NarrationManifest, StoryPage } from '../../src/lib/book/index.ts';

function fixturePath(...parts: string[]): string {
  return join(process.cwd(), 'tests', 'fixtures', 'books', ...parts);
}

function readJson(...parts: string[]): unknown {
  return JSON.parse(readFileSync(fixturePath(...parts), 'utf8'));
}

function loadValidBook(): BookManifest {
  return BookManifestSchema.parse(readJson('fixture-pond', 'book.json'));
}

function loadValidNarration(): NarrationManifest {
  return NarrationManifestSchema.parse(readJson('fixture-pond', 'narration.json'));
}

function expectFailure(
  result:
    | { readonly success: true; readonly data: unknown }
    | {
        readonly success: false;
        readonly error: {
          readonly issues: ReadonlyArray<{
            readonly path: ReadonlyArray<PropertyKey>;
            readonly message: string;
          }>;
        };
      },
  path: string,
  messagePart = '',
): true {
  if (result.success) {
    throw new Error(`Expected schema parse to fail at path "${path}"`);
  }
  const issues = result.error.issues.map((issue) => ({
    message: issue.message,
    path: issue.path.join('.'),
  }));
  const matched = issues.some(
    (issue) => issue.path === path && issue.message.includes(messagePart),
  );
  if (!matched) {
    throw new Error(
      `Expected an issue at "${path}" containing "${messagePart}", got ${JSON.stringify(issues)}`,
    );
  }
  return true;
}

function getStoryPage(book: BookManifest, index: number): StoryPage {
  const page = book.pages[index];
  if (page?.kind !== 'story') {
    throw new Error(`Expected story page at index ${index}`);
  }
  return page;
}

describe('valid book and narration fixtures', () => {
  it('accepts the valid book fixture and exposes the typed manifest shape', () => {
    const book: BookManifest = loadValidBook();

    expect(book.schemaVersion).toBe(1);
    expect(book.id).toBe('fixture-pond');
    expect(book.language).toBe('en-US');
    expect(book.title).toBe('The Fixture Pond');
    expect(book.subtitle).toBe('A Tiny Test Story');
    expect(book.credit).toBe('A synthetic fixture story for Little Library tests.');
    expect(book.source?.publicDomain).toBe(true);
    expect(book.narration?.manifest).toBe('narration.json');
    expect(book.pages).toHaveLength(TOTAL_PAGE_COUNT);
    expect(book.pages.map((page) => page.kind)).toEqual([
      'cover',
      ...Array.from({ length: STORY_PAGE_COUNT }, () => 'story'),
      'end',
    ]);
    expect(book.pages.map((page) => page.id)).toEqual([
      COVER_PAGE_ID,
      ...STORY_PAGE_IDS,
      END_PAGE_ID,
    ]);
    expect(new Set(book.pages.map((page) => page.sceneKey)).size).toBe(TOTAL_PAGE_COUNT);

    const cover = book.pages[0];
    if (cover?.kind !== 'cover') {
      throw new Error('Expected a cover page');
    }
    expect(cover.title).toBe(book.title);
    expect(cover.tagline).toBe(book.subtitle);
    expect(cover.credit).toBe(book.credit);
    expect(cover.readAloud).toBe(composeCoverReadAloud(cover.title, cover.tagline, cover.credit));

    const storyPages = book.pages.filter((page): page is StoryPage => page.kind === 'story');
    expect(storyPages).toHaveLength(STORY_PAGE_COUNT);
    expect(new Set(storyPages.map((page) => page.tapMoment.id)).size).toBe(STORY_PAGE_COUNT);
    storyPages.forEach((page, index) => {
      expect(page.id).toBe(storyPageId(index + 1));
      expect(countWords(page.readAloud)).toBeGreaterThanOrEqual(MIN_STORY_PAGE_WORDS);
      expect(countWords(page.readAloud)).toBeLessThanOrEqual(MAX_STORY_PAGE_WORDS);
    });

    const end = book.pages.at(-1);
    if (end?.kind !== 'end') {
      throw new Error('Expected an end page');
    }
    expect(end.moral).toBe('Small steps and kind friends make every practice brighter.');
    expect(end.readAloud).toContain(end.moral);
  });

  it('accepts optional book fields being omitted', () => {
    const book = structuredClone(loadValidBook());
    delete book.subtitle;
    delete book.source;
    delete book.narration;

    const parsed = BookManifestSchema.parse(book);
    expect(parsed.subtitle).toBeUndefined();
    expect(parsed.source).toBeUndefined();
    expect(parsed.narration).toBeUndefined();
  });

  it('accepts a nested strict relative narration manifest path', () => {
    const book = structuredClone(loadValidBook());
    book.narration = { manifest: 'manifests/fixture/narration.json' };
    expect(BookManifestSchema.safeParse(book).success).toBe(true);
  });

  it('accepts the valid narration fixture and keeps it coherent with the book fixture', () => {
    const book = loadValidBook();
    const narration: NarrationManifest = loadValidNarration();

    expect(narration.schemaVersion).toBe(1);
    expect(narration.storyId).toBe(book.id);
    expect(narration.language).toBe(book.language);
    expect(narration.voice.length).toBeGreaterThan(0);
    expect(narration.model.license).toBe('MIT');
    expect(narration.sentences.length).toBeGreaterThan(0);
    expect(new Set(narration.sentences.map((sentence) => sentence.id)).size).toBe(
      narration.sentences.length,
    );
    expect(new Set(narration.sentences.map((sentence) => sentence.timingSource))).toEqual(
      new Set(['model', 'estimated']),
    );

    const pageIds = new Set(book.pages.map((page) => page.id));
    for (const sentence of narration.sentences) {
      expect(pageIds.has(sentence.pageId)).toBe(true);
      expect(sentence.clip).toBe(clipPathForSentence(narration.storyId, sentence.id));
      expect(sentence.words.map((word) => word.text).join(' ')).toBe(sentence.text);
      expect(sentence.words.at(-1)?.endMs).toBeLessThanOrEqual(sentence.durationMs);
    }

    for (const page of book.pages) {
      const pageSentences = narration.sentences.filter((sentence) => sentence.pageId === page.id);
      expect(pageSentences.map((sentence) => sentence.text).join(' ')).toBe(page.readAloud);
    }
  });
});

describe('strict envelopes and schema versions', () => {
  it('rejects unknown keys in the book fixture', () => {
    expect(
      expectFailure(
        BookManifestSchema.safeParse(readJson('invalid', 'book-unknown-key.json')),
        '',
        'Unrecognized key: "extra"',
      ),
    ).toBe(true);
  });

  it('rejects unknown keys at nested book locations', () => {
    const book = structuredClone(loadValidBook()) as unknown as Record<string, unknown>;
    const pages = book.pages;
    if (!Array.isArray(pages)) {
      throw new Error('Expected pages array');
    }
    pages[1] = { ...(pages[1] as Record<string, unknown>), surprise: true };
    expect(
      expectFailure(BookManifestSchema.safeParse(book), 'pages.1', 'Unrecognized key: "surprise"'),
    ).toBe(true);

    const bookWithTapKey = structuredClone(loadValidBook());
    const page = bookWithTapKey.pages[1];
    if (page?.kind !== 'story') {
      throw new Error('Expected story page');
    }
    const tapMoment = { ...page.tapMoment, extra: 'nope' } as unknown;
    const mutated: unknown = {
      ...bookWithTapKey,
      pages: bookWithTapKey.pages.map((entry, index) =>
        index === 1 ? { ...entry, tapMoment } : entry,
      ),
    };
    expectFailure(
      BookManifestSchema.safeParse(mutated),
      'pages.1.tapMoment',
      'Unrecognized key: "extra"',
    );
  });

  it('rejects unknown keys in the narration fixture and nested narration objects', () => {
    expect(
      expectFailure(
        NarrationManifestSchema.safeParse(readJson('invalid', 'narration-unknown-key.json')),
        '',
        'Unrecognized key: "extra"',
      ),
    ).toBe(true);

    const narration = structuredClone(loadValidNarration()) as unknown as Record<string, unknown>;
    const model = narration.model;
    if (typeof model !== 'object' || model === null || Array.isArray(model)) {
      throw new Error('Expected narration model object');
    }
    narration.model = { ...(model as Record<string, unknown>), extra: true };
    expectFailure(
      NarrationManifestSchema.safeParse(narration),
      'model',
      'Unrecognized key: "extra"',
    );
  });

  it('rejects unsupported and missing schemaVersion values with clear messages', () => {
    expect(
      expectFailure(
        BookManifestSchema.safeParse(readJson('invalid', 'book-unsupported-version.json')),
        'schemaVersion',
        'Unsupported schemaVersion 2; expected 1',
      ),
    ).toBe(true);
    expectFailure(
      NarrationManifestSchema.safeParse(readJson('invalid', 'narration-unsupported-version.json')),
      'schemaVersion',
      'Unsupported schemaVersion 2; expected 1',
    );

    const withoutVersion = structuredClone(loadValidBook()) as unknown as Record<string, unknown>;
    delete withoutVersion.schemaVersion;
    expectFailure(
      BookManifestSchema.safeParse(withoutVersion),
      'schemaVersion',
      'schemaVersion is required and must be 1',
    );

    const fractionalVersion: unknown = { ...loadValidBook(), schemaVersion: 1.5 };
    expectFailure(
      BookManifestSchema.safeParse(fractionalVersion),
      'schemaVersion',
      'Unsupported schemaVersion 1.5; expected 1',
    );

    const stringVersion: unknown = { ...loadValidBook(), schemaVersion: '1' };
    expectFailure(
      BookManifestSchema.safeParse(stringVersion),
      'schemaVersion',
      'Unsupported schemaVersion "1"; expected 1',
    );
  });
});

describe('book manifest semantic rules', () => {
  it('rejects a wrong page count', () => {
    expect(
      expectFailure(
        BookManifestSchema.safeParse(readJson('invalid', 'book-wrong-page-count.json')),
        'pages',
        'Book must have exactly 10 pages',
      ),
    ).toBe(true);
  });

  it('rejects pages in the wrong order with kind and id issues', () => {
    const result = BookManifestSchema.safeParse(readJson('invalid', 'book-wrong-page-order.json'));
    expect(
      expectFailure(result, 'pages.0.kind', 'Page 1 must have kind "cover" (found "story")'),
    ).toBe(true);
    expectFailure(result, 'pages.0.id', 'Page 1 must have id "cover" (found "page-1")');
    expectFailure(result, 'pages.1.kind', 'Page 2 must have kind "story" (found "cover")');
    expectFailure(result, 'pages.1.id', 'Page 2 must have id "page-1" (found "cover")');
  });

  it('rejects a story page missing its tap moment', () => {
    expect(
      expectFailure(
        BookManifestSchema.safeParse(readJson('invalid', 'book-missing-tap-moment.json')),
        'pages.1.tapMoment',
      ),
    ).toBe(true);
  });

  it('rejects duplicate tap moment ids, scene keys and page ids', () => {
    expect(
      expectFailure(
        BookManifestSchema.safeParse(readJson('invalid', 'book-duplicate-tap-moment.json')),
        'pages.2.tapMoment.id',
        'Duplicate tapMoment id "page-1-tap"',
      ),
    ).toBe(true);
    expectFailure(
      BookManifestSchema.safeParse(readJson('invalid', 'book-duplicate-scene-key.json')),
      'pages.2.sceneKey',
      'Duplicate sceneKey "fixture-pond-page-1"',
    );
    expectFailure(
      BookManifestSchema.safeParse(readJson('invalid', 'book-duplicate-page-id.json')),
      'pages.2.id',
      'Duplicate page id "page-1"',
    );
  });

  it('enforces the story-page read-aloud word-count range', () => {
    expectFailure(
      BookManifestSchema.safeParse(readJson('invalid', 'book-word-count-out-of-range.json')),
      'pages.1.readAloud',
      'must contain 12-24 words (found 9)',
    );

    const book = loadValidBook();
    const page = getStoryPage(book, 4);
    const words24 = Array.from({ length: 24 }, (_, index) => `word${index + 1}`).join(' ');
    page.readAloud = words24;
    expect(BookManifestSchema.safeParse(book).success).toBe(true);

    page.readAloud = `${words24} extra`;
    expectFailure(
      BookManifestSchema.safeParse(book),
      'pages.4.readAloud',
      'must contain 12-24 words (found 25)',
    );
  });

  it('rejects unsafe narration manifest paths', () => {
    expect(
      expectFailure(
        BookManifestSchema.safeParse(readJson('invalid', 'book-invalid-manifest-escape.json')),
        'narration.manifest',
        'must not contain ".." path segments',
      ),
    ).toBe(true);
    expectFailure(
      BookManifestSchema.safeParse(readJson('invalid', 'book-invalid-manifest-absolute.json')),
      'narration.manifest',
      'must be a relative path, not an absolute path',
    );
    expectFailure(
      BookManifestSchema.safeParse(readJson('invalid', 'book-invalid-manifest-backslash.json')),
      'narration.manifest',
      'must use forward slashes only',
    );
  });
});

describe('narration manifest schema rules', () => {
  it.each([
    [
      'narration-unsupported-version.json',
      'schemaVersion',
      'Unsupported schemaVersion 2; expected 1',
    ],
    ['narration-duplicate-sentence-id.json', 'sentences.1.id', 'Duplicate sentence id "cover-1"'],
    [
      'narration-invalid-clip-escape.json',
      'sentences.0.clip',
      'must not contain ".." path segments',
    ],
    [
      'narration-invalid-clip-absolute.json',
      'sentences.0.clip',
      'must be a relative path, not an absolute path',
    ],
    [
      'narration-invalid-clip-wrong-story.json',
      'sentences.0.clip',
      'Sentence clip must be "audio/fixture-pond/cover-1.mp3"',
    ],
    ['narration-zero-duration.json', 'sentences.0.durationMs', 'must be > 0'],
    ['narration-empty-words.json', 'sentences.0.words', 'words must contain at least one word'],
    ['narration-empty-sentences.json', 'sentences', 'sentences must contain at least one sentence'],
    [
      'narration-word-out-of-range.json',
      'sentences.0.words.2.endMs',
      'must be <= sentence durationMs (1120)',
    ],
    [
      'narration-word-overlap.json',
      'sentences.0.words.1.startMs',
      'must be >= previous endMs (280)',
    ],
    [
      'narration-word-reversed.json',
      'sentences.0.words.0.endMs',
      'must be greater than startMs (0)',
    ],
    [
      'narration-invalid-timing-source.json',
      'sentences.0.timingSource',
      'expected one of "model"|"estimated"',
    ],
    ['narration-empty-word-text.json', 'sentences.0.words.0.text', 'must not be empty'],
  ])('rejects %s', (file, path, messagePart) => {
    expect(
      expectFailure(
        NarrationManifestSchema.safeParse(readJson('invalid', file)),
        path,
        messagePart,
      ),
    ).toBe(true);
  });

  it('rejects word tokens containing whitespace', () => {
    const spacedWord = structuredClone(loadValidNarration());
    const spacedSentence = spacedWord.sentences[0];
    if (spacedSentence?.words[0] === undefined) {
      throw new Error('Expected first sentence word');
    }
    spacedSentence.words[0].text = 'The Fixture';
    expect(
      expectFailure(
        NarrationManifestSchema.safeParse(spacedWord),
        'sentences.0.words.0.text',
        'must be a single word token without whitespace',
      ),
    ).toBe(true);

    const tabbedWord = structuredClone(loadValidNarration());
    const tabbedSentence = tabbedWord.sentences[0];
    if (tabbedSentence?.words[0] === undefined) {
      throw new Error('Expected first sentence word');
    }
    tabbedSentence.words[0].text = 'The\tFixture';
    expect(
      expectFailure(
        NarrationManifestSchema.safeParse(tabbedWord),
        'sentences.0.words.0.text',
        'must be a single word token without whitespace',
      ),
    ).toBe(true);
  });

  it('rejects negative word times, fractional timings and invalid language tags', () => {
    const negativeWord = structuredClone(loadValidNarration());
    const firstSentence = negativeWord.sentences[0];
    if (firstSentence?.words[0] === undefined) {
      throw new Error('Expected first sentence word');
    }
    firstSentence.words[0].startMs = -1;
    expect(
      expectFailure(
        NarrationManifestSchema.safeParse(negativeWord),
        'sentences.0.words.0.startMs',
        'must be >= 0',
      ),
    ).toBe(true);

    const fractionalWord = structuredClone(loadValidNarration());
    const fractionalSentence = fractionalWord.sentences[0];
    if (fractionalSentence?.words[0] === undefined) {
      throw new Error('Expected first sentence word');
    }
    fractionalSentence.words[0].endMs = 100.5;
    expectFailure(
      NarrationManifestSchema.safeParse(fractionalWord),
      'sentences.0.words.0.endMs',
      'must be an integer',
    );

    const fractionalDuration = structuredClone(loadValidNarration());
    const durationSentence = fractionalDuration.sentences[0];
    if (durationSentence === undefined) {
      throw new Error('Expected first sentence');
    }
    durationSentence.durationMs = 100.5;
    expectFailure(
      NarrationManifestSchema.safeParse(fractionalDuration),
      'sentences.0.durationMs',
      'must be an integer',
    );

    const badLanguage = structuredClone(loadValidNarration());
    badLanguage.language = 'english';
    expectFailure(
      NarrationManifestSchema.safeParse(badLanguage),
      'language',
      'must be a BCP 47 language tag',
    );

    const badSlug = structuredClone(loadValidNarration());
    badSlug.storyId = 'Fixture_Pond';
    expectFailure(
      NarrationManifestSchema.safeParse(badSlug),
      'storyId',
      'must be lowercase letters, digits, and single hyphens',
    );
  });
});

describe('book contract helpers', () => {
  it('exposes stable page identifiers and path builders', () => {
    expect(COVER_PAGE_ID).toBe('cover');
    expect(END_PAGE_ID).toBe('end');
    expect(STORY_PAGE_IDS).toEqual([
      'page-1',
      'page-2',
      'page-3',
      'page-4',
      'page-5',
      'page-6',
      'page-7',
      'page-8',
    ]);
    expect(TOTAL_PAGE_COUNT).toBe(10);
    expect(storyPageId(1)).toBe('page-1');
    expect(storyPageId(8)).toBe('page-8');
    expect(() => storyPageId(0)).toThrow(RangeError);
    expect(() => storyPageId(9)).toThrow(RangeError);
    expect(() => storyPageId(1.5)).toThrow(RangeError);
    expect(sceneKeyForPage('fixture-pond', 'page-1')).toBe('fixture-pond-page-1');
    expect(clipPathForSentence('fixture-pond', 'cover-1')).toBe('audio/fixture-pond/cover-1.mp3');
  });

  it('counts whitespace-delimited words and composes the cover read-aloud', () => {
    expect(countWords('')).toBe(0);
    expect(countWords('   \n\t ')).toBe(0);
    expect(countWords('  one   two\nthree ')).toBe(3);
    expect(composeCoverReadAloud('Title', 'Tagline', 'Credit')).toBe('Title. Tagline. Credit.');
    expect(composeCoverReadAloud('Title!', 'Tagline?', 'Credit.')).toBe('Title! Tagline? Credit.');
  });

  it('explains why unsafe relative paths are rejected', () => {
    expect(strictRelativePathError('')).toBe('must not be empty');
    expect(strictRelativePathError('audio\\clip.mp3')).toBe('must use forward slashes only');
    expect(strictRelativePathError('/audio/clip.mp3')).toBe(
      'must be a relative path, not an absolute path',
    );
    expect(strictRelativePathError('C:clip.mp3')).toBe('must be a relative path, not a drive path');
    expect(strictRelativePathError('https://example.com/clip.mp3')).toBe(
      'must not include a URL scheme',
    );
    expect(strictRelativePathError('audio/../clip.mp3')).toBe(
      'must not contain ".." path segments',
    );
    expect(strictRelativePathError('audio/./clip.mp3')).toBe('must not contain "." path segments');
    expect(strictRelativePathError('audio//clip.mp3')).toBe('must not contain empty path segments');
    expect(strictRelativePathError('audio/clip.mp3')).toBeUndefined();
  });
});

describe('schema module boundaries', () => {
  it('uses only zod and local modules with no Node built-ins or browser globals', () => {
    const bookDir = join(process.cwd(), 'src', 'lib', 'book');
    const files = readdirSync(bookDir).filter((file) => file.endsWith('.ts'));
    expect(files.length).toBeGreaterThan(0);

    for (const file of files) {
      const source = readFileSync(join(bookDir, file), 'utf8');
      const specifiers = [...source.matchAll(/from\s+['"]([^'"]+)['"]/g)].map(
        (match) => match[1] ?? '',
      );
      for (const specifier of specifiers) {
        expect(
          specifier === 'zod' || specifier.startsWith('./'),
          `${file} imports disallowed module ${specifier}`,
        ).toBe(true);
      }
      expect(source, `${file} references a Node or browser global`).not.toMatch(
        /\b(?:process|window|document|navigator|localStorage|sessionStorage|fetch|require)\b/,
      );
    }
  });
});
