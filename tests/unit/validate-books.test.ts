import { spawnSync } from 'node:child_process';
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { main, runValidation } from '../../tools/content/validate-books.ts';

const FIXTURE_STORY_DIR = join(process.cwd(), 'tests', 'fixtures', 'books', 'fixture-pond');
const INVALID_FIXTURES_DIR = join(process.cwd(), 'tests', 'fixtures', 'books', 'invalid');
const VALIDATOR_CLI = join(process.cwd(), 'tools', 'content', 'validate-books.ts');

const tempRoots: string[] = [];

afterEach(() => {
  for (const root of tempRoots.splice(0)) {
    rmSync(root, { force: true, recursive: true });
  }
});

function createValidRepo(): string {
  const root = mkdtempSync(join(tmpdir(), 'little-library-content-'));
  tempRoots.push(root);
  const storyDir = join(root, 'stories', 'fixture-pond');
  cpSync(FIXTURE_STORY_DIR, storyDir, { recursive: true });
  cpSync(join(FIXTURE_STORY_DIR, 'public'), join(root, 'public'), { recursive: true });
  rmSync(join(storyDir, 'public'), { force: true, recursive: true });
  return root;
}

function createEmptyRepo(): string {
  const root = mkdtempSync(join(tmpdir(), 'little-library-content-'));
  tempRoots.push(root);
  return root;
}

function writeFile(root: string, relativePath: string, contents: string): void {
  const filePath = join(root, relativePath);
  mkdirSync(dirname(filePath), { recursive: true });
  writeFileSync(filePath, contents);
}

function bookPath(root: string): string {
  return join(root, 'stories', 'fixture-pond', 'book.json');
}

function manuscriptPath(root: string): string {
  return join(root, 'stories', 'fixture-pond', 'manuscript.md');
}

function narrationPath(root: string): string {
  return join(root, 'stories', 'fixture-pond', 'narration.json');
}

function readJson(filePath: string): Record<string, unknown> {
  return JSON.parse(readFileSync(filePath, 'utf8')) as Record<string, unknown>;
}

function writeJson(filePath: string, value: unknown): void {
  writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`);
}

function editBook(
  root: string,
  mutate: (book: Record<string, unknown>, pages: Array<Record<string, unknown>>) => void,
): void {
  const book = readJson(bookPath(root));
  const pages = book.pages as Array<Record<string, unknown>>;
  mutate(book, pages);
  writeJson(bookPath(root), book);
}

function editNarration(
  root: string,
  mutate: (narration: Record<string, unknown>, sentences: Array<Record<string, unknown>>) => void,
): void {
  const narration = readJson(narrationPath(root));
  const sentences = narration.sentences as Array<Record<string, unknown>>;
  mutate(narration, sentences);
  writeJson(narrationPath(root), narration);
}

function editManuscript(root: string, mutate: (text: string) => string): void {
  const before = readFileSync(manuscriptPath(root), 'utf8');
  writeFileSync(manuscriptPath(root), mutate(before));
}

function captureIo(): {
  io: { log: (message: string) => void; error: (message: string) => void };
  logged: string[];
  errored: string[];
} {
  const logged: string[] = [];
  const errored: string[] = [];
  return {
    errored,
    io: {
      error: (message: string) => {
        errored.push(message);
      },
      log: (message: string) => {
        logged.push(message);
      },
    },
    logged,
  };
}

describe('validate-books repository validation', () => {
  it('validates the real tortoise-and-hare story', () => {
    const result = runValidation(process.cwd());
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.books).toHaveLength(1);
    expect(result.books[0]).toMatchObject({
      directory: 'stories/tortoise-and-hare',
      file: 'stories/tortoise-and-hare/book.json',
      storyId: 'tortoise-and-hare',
    });
    expect(result.summary).toContain('Content validation passed');
  });

  it('validates the fixture-pond story with sibling manuscript and narration', () => {
    const root = createValidRepo();
    const result = runValidation(root);
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.books).toHaveLength(1);
    expect(result.books[0]?.storyId).toBe('fixture-pond');
  });

  it('auto-detects sibling narration.json when book.narration is omitted', () => {
    const root = createValidRepo();
    editBook(root, (book) => {
      delete book.narration;
    });
    const result = runValidation(root);
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it('allows narration to be absent when it is not referenced', () => {
    const root = createValidRepo();
    editBook(root, (book) => {
      delete book.narration;
    });
    rmSync(narrationPath(root), { force: true });
    const result = runValidation(root);
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it('follows a declared narration manifest in a subdirectory', () => {
    const root = createValidRepo();
    const storyDir = join(root, 'stories', 'fixture-pond');
    const nested = join(storyDir, 'manifests', 'narration.json');
    mkdirSync(dirname(nested), { recursive: true });
    writeFileSync(nested, readFileSync(narrationPath(root)));
    rmSync(narrationPath(root), { force: true });
    editBook(root, (book) => {
      book.narration = { manifest: 'manifests/narration.json' };
    });
    const result = runValidation(root);
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it('rejects a declared narration manifest that is missing', () => {
    const root = createValidRepo();
    editBook(root, (book) => {
      book.narration = { manifest: 'missing-narration.json' };
    });
    const result = runValidation(root);
    expect(result.ok).toBe(false);
    expect(result.errors).toEqual(
      expect.arrayContaining([
        expect.stringContaining('stories/fixture-pond/book.json: narration.manifest:'),
      ]),
    );
    expect(result.errors.join('\n')).toContain('missing-narration.json');
    expect(result.errors.join('\n')).toContain('does not exist');
  });

  it('reports a missing stories directory', () => {
    const root = createEmptyRepo();
    const result = runValidation(root);
    expect(result.ok).toBe(false);
    expect(result.errors).toEqual(['stories: missing stories directory "stories"']);
    expect(result.summary).toContain('Content validation failed');
  });

  it('reports when no book manifests exist under stories', () => {
    const root = createEmptyRepo();
    mkdirSync(join(root, 'stories', 'empty-story'), { recursive: true });
    const result = runValidation(root);
    expect(result.ok).toBe(false);
    expect(result.errors).toEqual([
      'stories: no book manifests found under "stories" (expected stories/*/book.json)',
    ]);
  });

  it('reports malformed book JSON with file and root path', () => {
    const root = createEmptyRepo();
    writeFile(root, 'stories/broken/book.json', '{ not valid json');
    const result = runValidation(root);
    expect(result.ok).toBe(false);
    expect(result.errors).toEqual([
      expect.stringMatching(/^stories\/broken\/book\.json: <root>: invalid JSON/),
    ]);
  });
});

describe('validate-books strict schema failures', () => {
  const bookFixtures = readdirSync(INVALID_FIXTURES_DIR)
    .filter((name) => name.startsWith('book-'))
    .toSorted();

  it.each(bookFixtures)('rejects invalid book fixture %s with a located error', (fixture) => {
    const root = createEmptyRepo();
    const contents = readFileSync(join(INVALID_FIXTURES_DIR, fixture), 'utf8');
    writeFile(root, 'stories/invalid/book.json', contents);
    const result = runValidation(root);
    expect(result.ok).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
    for (const error of result.errors) {
      expect(error).toMatch(/^stories\/invalid\/book\.json: [^:]+: .+/);
    }
  });

  it('names unknown keys and unsupported schema versions clearly', () => {
    const unknownRoot = createEmptyRepo();
    writeFile(
      unknownRoot,
      'stories/invalid/book.json',
      readFileSync(join(INVALID_FIXTURES_DIR, 'book-unknown-key.json'), 'utf8'),
    );
    const unknownResult = runValidation(unknownRoot);
    expect(unknownResult.errors.join('\n')).toContain('extra');
    expect(unknownResult.errors.join('\n')).toContain('Unrecognized key');

    const versionRoot = createEmptyRepo();
    writeFile(
      versionRoot,
      'stories/invalid/book.json',
      readFileSync(join(INVALID_FIXTURES_DIR, 'book-unsupported-version.json'), 'utf8'),
    );
    const versionResult = runValidation(versionRoot);
    expect(versionResult.errors.join('\n')).toContain('schemaVersion');
    expect(versionResult.errors.join('\n')).toContain('Unsupported schemaVersion 2; expected 1');
  });

  const narrationFixtures = readdirSync(INVALID_FIXTURES_DIR)
    .filter((name) => name.startsWith('narration-'))
    .toSorted();

  it.each(narrationFixtures)(
    'rejects invalid narration fixture %s with a located error',
    (fixture) => {
      const root = createValidRepo();
      writeFileSync(narrationPath(root), readFileSync(join(INVALID_FIXTURES_DIR, fixture), 'utf8'));
      const result = runValidation(root);
      expect(result.ok).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
      for (const error of result.errors) {
        expect(error).toMatch(/^stories\/fixture-pond\/narration\.json: [^:]+: .+/);
      }
    },
  );

  it('rejects malformed narration JSON with file and root path', () => {
    const root = createValidRepo();
    writeFileSync(narrationPath(root), '{ not valid json');
    const result = runValidation(root);
    expect(result.ok).toBe(false);
    expect(result.errors).toEqual([
      expect.stringMatching(/^stories\/fixture-pond\/narration\.json: <root>: invalid JSON/),
    ]);
  });

  it('rejects semantic scene key, cover, and end-page inconsistencies', () => {
    const root = createValidRepo();
    editBook(root, (book, pages) => {
      book.title = 'A Different Title';
      book.subtitle = 'A Different Subtitle';
      book.credit = 'Different credit.';
      const cover = pages[0] as Record<string, unknown>;
      const storyPage = pages[1] as Record<string, unknown>;
      const end = pages[9] as Record<string, unknown>;
      storyPage.sceneKey = 'not-fixture-pond-page-1';
      cover.title = 'Mismatch Title';
      cover.tagline = 'Mismatch Tagline';
      cover.credit = 'Mismatch Credit.';
      cover.readAloud = 'Mismatch read aloud.';
      end.readAloud = 'The pond grew quiet as the first stars appeared above the water.';
    });
    const result = runValidation(root);
    expect(result.ok).toBe(false);
    const message = result.errors.join('\n');
    expect(message).toContain('pages.1.sceneKey: must be "fixture-pond-page-1"');
    expect(message).toContain('pages.0.title: must match manifest title');
    expect(message).toContain('pages.0.tagline: must match manifest subtitle');
    expect(message).toContain('pages.0.credit: must match manifest credit');
    expect(message).toContain('pages.0.readAloud: must be');
    expect(message).toContain('pages.9.readAloud: must include the moral line');
  });
});

describe('validate-books manuscript cross-checks', () => {
  it('reports a missing manuscript file', () => {
    const root = createValidRepo();
    rmSync(manuscriptPath(root), { force: true });
    const result = runValidation(root);
    expect(result.ok).toBe(false);
    expect(result.errors).toEqual([
      expect.stringMatching(
        /^stories\/fixture-pond\/manuscript\.md: missing manuscript file for stories\/fixture-pond\/book\.json$/,
      ),
    ]);
  });

  it('rejects malformed, missing, extra, and out-of-order page headings', () => {
    const missingRoot = createValidRepo();
    editManuscript(missingRoot, (text) => text.replace('## Story Page 4\n', ''));
    const missingResult = runValidation(missingRoot);
    expect(missingResult.ok).toBe(false);
    expect(missingResult.errors.join('\n')).toContain(
      'stories/fixture-pond/manuscript.md: page headings: expected exactly 10',
    );
    expect(missingResult.errors.join('\n')).toContain('expected "## Story Page 4"');

    const noHeadingRoot = createValidRepo();
    editManuscript(noHeadingRoot, (text) => text.replace(/^## /gm, '### '));
    const noHeadingResult = runValidation(noHeadingRoot);
    expect(noHeadingResult.ok).toBe(false);
    expect(noHeadingResult.errors.join('\n')).toContain('found none');

    const wrongRoot = createValidRepo();
    editManuscript(wrongRoot, (text) => text.replace('## Story Page 2', '## Story Page 9'));
    const wrongResult = runValidation(wrongRoot);
    expect(wrongResult.ok).toBe(false);
    expect(wrongResult.errors.join('\n')).toContain('expected "## Story Page 2"');
    expect(wrongResult.errors.join('\n')).toContain('found "## Story Page 9"');

    const missingEndRoot = createValidRepo();
    editManuscript(missingEndRoot, (text) => text.replace('## End Page\n', ''));
    const missingEndResult = runValidation(missingEndRoot);
    expect(missingEndResult.ok).toBe(false);
    expect(missingEndResult.errors.join('\n')).toContain('missing "## End Page"');

    const extraRoot = createValidRepo();
    editManuscript(extraRoot, (text) => `${text}\n## Bonus Page\n`);
    const extraResult = runValidation(extraRoot);
    expect(extraResult.ok).toBe(false);
    expect(extraResult.errors.join('\n')).toContain('unexpected heading "## Bonus Page"');
  });

  it('requires a title heading in the manuscript', () => {
    const root = createValidRepo();
    editManuscript(root, (text) => text.replace('# The Fixture Pond\n', 'The Fixture Pond\n'));
    const result = runValidation(root);
    expect(result.ok).toBe(false);
    expect(result.errors).toEqual([
      'stories/fixture-pond/manuscript.md: missing "# Title" heading',
    ]);
  });

  it('uses cover fields before top-level fallbacks and strips emphasis from credit', () => {
    const root = createValidRepo();
    editManuscript(root, (text) =>
      text
        .replace('**Title:** The Fixture Pond\n\n', '')
        .replace('**Tagline:** A Tiny Test Story\n\n', '')
        .replace('**Credit:** A synthetic fixture story for Little Library tests.\n\n', ''),
    );
    editManuscript(root, (text) =>
      text.replace(
        'A synthetic fixture story for Little Library tests.\n\n## Cover',
        'A synthetic fixture story for _Little Library_ tests.\n\n## Cover',
      ),
    );
    const result = runValidation(root);
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it('parses a plain-line tagline and credit when no ### heading is present', () => {
    const root = createValidRepo();
    editManuscript(root, (text) =>
      text
        .replace(
          '### A Tiny Test Story\n\nA synthetic fixture story for Little Library tests.',
          'A Tiny Test Story\n\nA synthetic fixture story for Little Library tests.',
        )
        .replace('**Title:** The Fixture Pond\n\n', '')
        .replace('**Tagline:** A Tiny Test Story\n\n', '')
        .replace('**Credit:** A synthetic fixture story for Little Library tests.\n\n', ''),
    );
    const result = runValidation(root);
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it('rejects manuscript cover mismatches and missing cover fields', () => {
    const root = createValidRepo();
    editBook(root, (_book, pages) => {
      const cover = pages[0] as Record<string, unknown>;
      cover.title = 'Wrong Title';
      cover.tagline = 'Wrong Tagline';
      cover.credit = 'Wrong Credit.';
      cover.readAloud = 'Wrong read aloud.';
    });
    editManuscript(root, (text) =>
      text.replace('**Illustration brief:** A calm fixture pond scene for schema tests.\n\n', ''),
    );
    const result = runValidation(root);
    expect(result.ok).toBe(false);
    const message = result.errors.join('\n');
    expect(message).toContain('pages.0.title: must match manuscript title "The Fixture Pond"');
    expect(message).toContain('pages.0.tagline: must match manuscript tagline "A Tiny Test Story"');
    expect(message).toContain(
      'pages.0.credit: must match manuscript credit "A synthetic fixture story for Little Library tests."',
    );
    expect(message).toContain('Cover: missing required field "Illustration brief"');
  });

  it('rejects empty and duplicate cover/manuscript fields', () => {
    const root = createValidRepo();
    editManuscript(root, (text) =>
      text
        .replace(
          '**Title:** The Fixture Pond\n\n',
          '**Title:** The Fixture Pond\n\n**Title:** Again\n\n',
        )
        .replace(
          '**Credit:** A synthetic fixture story for Little Library tests.',
          '**Credit:**   ',
        ),
    );
    const result = runValidation(root);
    expect(result.ok).toBe(false);
    const message = result.errors.join('\n');
    expect(message).toContain('Cover: field "Title" must appear once (found 2)');
    expect(message).toContain('Cover: field "Credit" must not be empty');
  });

  it('normalizes whitespace and preserves punctuation, case, and spelling', () => {
    const root = createValidRepo();
    editManuscript(root, (text) =>
      text
        .replace(
          '**Read-aloud:** Pip the duck waddled down to the quiet, sparkling pond early one morning.',
          '**Read-aloud:** Pip the duck   waddled down to the quiet, sparkling pond early one morning.',
        )
        .replace('**Tap moment:** Cue: A small lily pad', '**Tap moment:** Cue: A small   lily pad')
        .replace(
          '**Tap moment:** Cue: A small   lily pad floats beside the tall green reeds. Tap response: The lily pad bobs gently on the water. On-screen text: "The lily pad bobs!" Accessible alternative: A focusable button named "Lily pad by the pond".',
          '**Tap moment:** Cue: A small   lily pad floats beside the tall green reeds.\nTap response: The lily pad bobs gently on the water.\nOn-screen text: “The lily pad bobs!”\nAccessible alternative: A focusable button named “Lily pad by the pond”.',
        ),
    );
    const normalizedResult = runValidation(root);
    expect(normalizedResult.ok).toBe(true);
    expect(normalizedResult.errors).toEqual([]);

    const punctuationRoot = createValidRepo();
    editManuscript(punctuationRoot, (text) =>
      text.replace('Pip the duck waddled down', 'Pip the Duck waddled down'),
    );
    const punctuationResult = runValidation(punctuationRoot);
    expect(punctuationResult.ok).toBe(false);
    expect(punctuationResult.errors.join('\n')).toContain(
      'pages.1.readAloud: must match manuscript read-aloud text',
    );
  });

  it('rejects story read-aloud and tap-moment mismatches', () => {
    const root = createValidRepo();
    editBook(root, (_book, pages) => {
      const storyPage = pages[1] as Record<string, unknown>;
      const tap = storyPage.tapMoment as Record<string, unknown>;
      storyPage.readAloud =
        'Pip the duck waddled down to the quiet, sparkling pond very early one morning.';
      tap.cue = 'A different cue.';
      tap.response = 'A different response.';
      tap.caption = 'A different caption!';
      tap.accessibleLabel = 'A different label';
    });
    const result = runValidation(root);
    expect(result.ok).toBe(false);
    const message = result.errors.join('\n');
    expect(message).toContain('pages.1.readAloud: must match manuscript read-aloud text');
    expect(message).toContain('pages.1.tapMoment.cue: must match manuscript Tap moment cue');
    expect(message).toContain(
      'pages.1.tapMoment.response: must match manuscript Tap moment response',
    );
    expect(message).toContain(
      'pages.1.tapMoment.caption: must match manuscript Tap moment caption',
    );
    expect(message).toContain(
      'pages.1.tapMoment.accessibleLabel: must match manuscript Tap moment accessibleLabel',
    );
  });

  it('rejects missing, duplicate, incomplete, and out-of-order tap moments', () => {
    const missingRoot = createValidRepo();
    editManuscript(missingRoot, (text) =>
      text.replace(
        '**Tap moment:** Cue: A small lily pad floats beside the tall green reeds. Tap response: The lily pad bobs gently on the water. On-screen text: "The lily pad bobs!" Accessible alternative: A focusable button named "Lily pad by the pond".\n\n',
        '',
      ),
    );
    expect(runValidation(missingRoot).errors.join('\n')).toContain(
      'Story Page 1: missing required field "Tap moment"',
    );

    const duplicateRoot = createValidRepo();
    editManuscript(duplicateRoot, (text) =>
      text.replace(
        '**Tap moment:** Cue: A small lily pad',
        '**Tap moment:** Cue: A small lily pad floats beside the tall green reeds. Tap response: The lily pad bobs gently on the water. On-screen text: "The lily pad bobs!" Accessible alternative: A focusable button named "Lily pad by the pond".\n\n**Tap moment:** Cue: A small lily pad',
      ),
    );
    expect(runValidation(duplicateRoot).errors.join('\n')).toContain(
      'Story Page 1: field "Tap moment" must appear once (found 2)',
    );

    const incompleteRoot = createValidRepo();
    editManuscript(incompleteRoot, (text) =>
      text.replace(
        'Tap response: The lily pad bobs gently on the water. On-screen text: "The lily pad bobs!" Accessible alternative: A focusable button named "Lily pad by the pond".',
        'Tap response: ',
      ),
    );
    expect(runValidation(incompleteRoot).errors.join('\n')).toContain(
      'missing "On-screen text:", "Accessible alternative:"',
    );

    const orderRoot = createValidRepo();
    editManuscript(orderRoot, (text) =>
      text.replace(
        'Cue: A small lily pad floats beside the tall green reeds. Tap response: The lily pad bobs gently on the water.',
        'Tap response: The lily pad bobs gently on the water. Cue: A small lily pad floats beside the tall green reeds.',
      ),
    );
    expect(runValidation(orderRoot).errors.join('\n')).toContain(
      'Tap moment segments must appear in order',
    );
  });

  it('rejects non-empty Tap moment fields on cover and end page sections', () => {
    const root = createValidRepo();
    editManuscript(root, (text) =>
      text
        .replace(
          '**Narration & sound:** A short welcoming fixture narration note.\n',
          '**Narration & sound:** A short welcoming fixture narration note.\n\n**Tap moment:** Cue: A cover cue. Tap response: A cover response. On-screen text: "Cover tap!" Accessible alternative: A button named "Cover tap".\n',
        )
        .replace(
          '**Narration & sound:** A gentle closing fixture narration note.\n',
          '**Narration & sound:** A gentle closing fixture narration note.\n\n**Tap moment:** Cue: An end cue. Tap response: An end response. On-screen text: "End tap!" Accessible alternative: A button named "End tap".\n',
        ),
    );
    const result = runValidation(root);
    expect(result.ok).toBe(false);
    expect(result.errors).toEqual([
      'stories/fixture-pond/manuscript.md: Cover: field "Tap moment" is not supported on Cover or End Page sections in schemaVersion 1',
      'stories/fixture-pond/manuscript.md: End Page: field "Tap moment" is not supported on Cover or End Page sections in schemaVersion 1',
    ]);
  });

  it('rejects missing story-page fields and out-of-range manuscript word counts', () => {
    const root = createValidRepo();
    editManuscript(root, (text) =>
      text
        .replace(
          '**Read-aloud:** Pip splashed both orange feet and sent bright ripples dancing across the cool water.',
          '**Read-aloud:** Too short.',
        )
        .replace(
          '**Illustration brief:** A simple fixture illustration brief.\n\n**Tap moment:** Cue: A bright dragonfly',
          '**Tap moment:** Cue: A bright dragonfly',
        )
        .replace(
          '**Narration & sound:** A simple fixture narration note.\n\n## Story Page 3',
          '## Story Page 3',
        ),
    );
    const result = runValidation(root);
    expect(result.ok).toBe(false);
    const message = result.errors.join('\n');
    expect(message).toContain('Story Page 2 Read-aloud: must contain 12-24');
    expect(message).toContain('Story Page 2: missing required field "Illustration brief"');
    expect(message).toContain('Story Page 2: missing required field "Narration & sound"');
  });

  it('rejects end-page read-aloud and moral mismatches', () => {
    const root = createValidRepo();
    editBook(root, (_book, pages) => {
      const end = pages[9] as Record<string, unknown>;
      end.readAloud =
        'The pond grew quiet as the first stars appeared above the water. Another moral.';
      end.moral = 'Another moral.';
    });
    const result = runValidation(root);
    expect(result.ok).toBe(false);
    const message = result.errors.join('\n');
    expect(message).toContain('pages.9.readAloud: must match manuscript end read-aloud text');
    expect(message).toContain('pages.9.moral: must match manuscript moral');
  });
});

describe('validate-books narration cross-checks', () => {
  it('rejects a storyId mismatch', () => {
    const root = createValidRepo();
    editNarration(root, (narration, sentences) => {
      narration.storyId = 'other-story';
      for (const sentence of sentences) {
        sentence.clip = `audio/other-story/${String(sentence.id)}.mp3`;
      }
    });
    const result = runValidation(root);
    expect(result.ok).toBe(false);
    const message = result.errors.join('\n');
    expect(message).toContain('storyId: must match book id "fixture-pond" (found "other-story")');
    expect(message).toContain('clip path must stay under "public/audio/fixture-pond/"');
  });

  it('rejects an unknown narration page id', () => {
    const root = createValidRepo();
    writeFile(root, 'public/audio/fixture-pond/extra-1.mp3', 'synthetic');
    editNarration(root, (_narration, sentences) => {
      sentences.push({
        clip: 'audio/fixture-pond/extra-1.mp3',
        durationMs: 560,
        id: 'extra-1',
        pageId: 'page-9',
        text: 'Extra page.',
        timingSource: 'estimated',
        words: [
          { endMs: 280, startMs: 0, text: 'Extra' },
          { endMs: 560, startMs: 320, text: 'page.' },
        ],
      });
    });
    const result = runValidation(root);
    expect(result.ok).toBe(false);
    const message = result.errors.join('\n');
    expect(message).toContain('sentences.13.pageId: unknown page id "page-9"');
  });

  it('rejects a narration missing sentences for a book page', () => {
    const root = createValidRepo();
    editNarration(root, (_narration, sentences) => {
      const filtered = sentences.filter((sentence) => sentence.pageId !== 'page-4');
      sentences.splice(0, sentences.length, ...filtered);
    });
    const result = runValidation(root);
    expect(result.ok).toBe(false);
    const message = result.errors.join('\n');
    expect(message).toContain('missing sentences for page "page-4"');
  });

  it('rejects narration sentences that are out of page order', () => {
    const root = createValidRepo();
    editNarration(root, (_narration, sentences) => {
      const pageOneIndex = sentences.findIndex((sentence) => sentence.pageId === 'page-1');
      const pageTwoIndex = sentences.findIndex((sentence) => sentence.pageId === 'page-2');
      const pageOne = sentences[pageOneIndex];
      const pageTwo = sentences[pageTwoIndex];
      if (pageOne === undefined || pageTwo === undefined) {
        throw new Error('fixture is missing expected pages');
      }
      sentences[pageOneIndex] = pageTwo;
      sentences[pageTwoIndex] = pageOne;
    });
    const result = runValidation(root);
    expect(result.ok).toBe(false);
    const message = result.errors.join('\n');
    expect(message).toContain('sentence for page "page-1" is out of page order');
  });

  it('rejects sentences that do not reconstruct the page read-aloud text', () => {
    const root = createValidRepo();
    editNarration(root, (_narration, sentences) => {
      const coverOne = sentences[0];
      const coverTwo = sentences[1];
      if (coverOne === undefined || coverTwo === undefined) {
        throw new Error('fixture is missing cover sentences');
      }
      sentences[0] = coverTwo;
      sentences[1] = coverOne;
    });
    const result = runValidation(root);
    expect(result.ok).toBe(false);
    const message = result.errors.join('\n');
    expect(message).toContain(
      'sentences for page "cover" (book page 0) must reconstruct read-aloud text',
    );
  });

  it('rejects sentence text that differs from the page read-aloud text', () => {
    const root = createValidRepo();
    editNarration(root, (_narration, sentences) => {
      const first = sentences[3] as Record<string, unknown> | undefined;
      if (first === undefined) {
        throw new Error('fixture is missing page-1 sentence');
      }
      first.text = 'Wrong words here.';
      first.words = [
        { endMs: 280, startMs: 0, text: 'Wrong' },
        { endMs: 600, startMs: 320, text: 'words' },
        { endMs: 920, startMs: 640, text: 'here.' },
      ];
    });
    const result = runValidation(root);
    expect(result.ok).toBe(false);
    const message = result.errors.join('\n');
    expect(message).toContain('must reconstruct read-aloud text "Pip the duck');
    expect(message).toContain('(found "Wrong words here.")');
  });

  it('rejects word tokens containing whitespace', () => {
    const root = createValidRepo();
    editNarration(root, (_narration, sentences) => {
      const first = sentences[0] as Record<string, unknown> | undefined;
      const words = first?.words as Array<Record<string, unknown>> | undefined;
      const firstWord = words?.[0];
      if (firstWord === undefined) {
        throw new Error('fixture is missing cover word tokens');
      }
      firstWord.text = 'The Fixture';
    });
    const result = runValidation(root);
    expect(result.ok).toBe(false);
    expect(result.errors).toEqual([
      'stories/fixture-pond/narration.json: sentences.0.words.0.text: must be a single word token without whitespace',
    ]);
  });

  it('rejects word tokens that do not reconstruct the sentence text', () => {
    const root = createValidRepo();
    editNarration(root, (_narration, sentences) => {
      const first = sentences[0] as Record<string, unknown> | undefined;
      const words = first?.words as Array<Record<string, unknown>> | undefined;
      const firstWord = words?.[0];
      if (firstWord === undefined) {
        throw new Error('fixture is missing cover word tokens');
      }
      firstWord.text = 'Wrong';
    });
    const result = runValidation(root);
    expect(result.ok).toBe(false);
    const message = result.errors.join('\n');
    expect(message).toContain(
      'sentences.0.words: word tokens must reconstruct sentence text "The Fixture Pond." (found "Wrong Fixture Pond.")',
    );
  });

  it('rejects a narration clip file that does not exist on disk', () => {
    const root = createValidRepo();
    rmSync(join(root, 'public', 'audio', 'fixture-pond', 'end-1.mp3'), { force: true });
    const result = runValidation(root);
    expect(result.ok).toBe(false);
    expect(result.errors).toEqual(
      expect.arrayContaining([
        expect.stringContaining(
          'stories/fixture-pond/narration.json: sentences.11.clip: clip file "public/audio/fixture-pond/end-1.mp3" does not exist',
        ),
      ]),
    );
  });
});

describe('validate-books CLI behavior', () => {
  it('returns 0 and logs the summary for a valid repository root', () => {
    const capture = captureIo();
    const exitCode = main(['node', VALIDATOR_CLI, process.cwd()], capture.io);
    expect(exitCode).toBe(0);
    expect(capture.logged).toEqual([
      expect.stringContaining('Content validation passed: 1 story manifest validated'),
    ]);
    expect(capture.errored).toEqual([]);
  });

  it('defaults to the current working directory when no root arg is passed', () => {
    const capture = captureIo();
    const exitCode = main(['node', VALIDATOR_CLI], capture.io);
    expect(exitCode).toBe(0);
    expect(capture.logged.join('\n')).toContain('Content validation passed');
    expect(capture.errored).toEqual([]);
  });

  it('returns 1 and prints file and field details for an invalid repository', () => {
    const root = createValidRepo();
    editBook(root, (_book, pages) => {
      const storyPage = pages[1] as Record<string, unknown>;
      const tap = storyPage.tapMoment as Record<string, unknown>;
      tap.caption = 'Wrong caption!';
    });
    const capture = captureIo();
    const exitCode = main(['node', VALIDATOR_CLI, root], capture.io);
    expect(exitCode).toBe(1);
    expect(capture.logged).toEqual([]);
    expect(capture.errored[0]).toContain('Content validation failed');
    expect(capture.errored.join('\n')).toContain(
      '  - stories/fixture-pond/book.json: pages.1.tapMoment.caption:',
    );
  });

  it('exits non-zero from the executable CLI without a stack trace on failure', () => {
    const root = createValidRepo();
    editNarration(root, (_narration, sentences) => {
      const first = sentences[0] as Record<string, unknown> | undefined;
      const words = first?.words as Array<Record<string, unknown>> | undefined;
      const firstWord = words?.[0];
      if (firstWord === undefined) {
        throw new Error('fixture is missing cover word tokens');
      }
      firstWord.text = 'Wrong';
    });
    const failed = spawnSync(process.execPath, [VALIDATOR_CLI, root], {
      encoding: 'utf8',
    });
    expect(failed.status).toBe(1);
    expect(failed.stderr).toContain('stories/fixture-pond/narration.json: sentences.0.words:');
    expect(failed.stderr).not.toMatch(/\n\s+at /);

    const passed = spawnSync(process.execPath, [VALIDATOR_CLI], {
      cwd: process.cwd(),
      encoding: 'utf8',
    });
    expect(passed.status).toBe(0);
    expect(passed.stdout).toContain(
      'Content validation passed: 1 story manifest validated (stories/tortoise-and-hare/book.json).',
    );
  });
});
