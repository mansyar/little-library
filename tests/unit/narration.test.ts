import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BookManifestSchema, NarrationManifestSchema } from '../../src/lib/book/index.ts';
import type { BookManifest, NarrationManifest } from '../../src/lib/book/index.ts';
import { clipPathForSentence } from '../../src/lib/book/helpers.ts';
import {
  STORY_NARRATIONS,
  buildNarrationFromModules,
  discoverNarrations,
  findNarrationSentence,
  findStoryNarration,
  getPageNarration,
  getPageSentences,
} from '../../src/lib/reader/index.ts';
import type { StoryBookReference } from '../../src/lib/reader/index.ts';

function readFixtureFile(name: string): string {
  return readFileSync(
    join(process.cwd(), 'tests', 'fixtures', 'books', 'fixture-pond', name),
    'utf8',
  );
}

function loadFixtureNarrationRaw(): string {
  return readFixtureFile('narration.json');
}

function loadFixtureNarration(): NarrationManifest {
  return NarrationManifestSchema.parse(JSON.parse(loadFixtureNarrationRaw()));
}

function loadFixtureBook(): StoryBookReference {
  const manifest: BookManifest = BookManifestSchema.parse(JSON.parse(readFixtureFile('book.json')));
  return { id: manifest.id, manifest };
}

function createStoryReference(id: string): StoryBookReference {
  const base = loadFixtureBook();
  const manifest: BookManifest = structuredClone(base.manifest);
  manifest.id = id;
  return { id, manifest };
}

function narrationForStory(storyId: string, original: NarrationManifest): NarrationManifest {
  const manifest = structuredClone(original);
  manifest.storyId = storyId;
  for (const sentence of manifest.sentences) {
    sentence.clip = clipPathForSentence(storyId, sentence.id);
  }
  return manifest;
}

describe('bundled narration discovery', () => {
  it('discovers the bundled tortoise-and-hare narration deterministically', () => {
    expect(STORY_NARRATIONS.length).toBeGreaterThan(0);

    const narration = findStoryNarration('tortoise-and-hare');
    expect(narration).toBeDefined();
    expect(narration?.storyId).toBe('tortoise-and-hare');
    expect(narration?.sourcePath).toContain('stories/tortoise-and-hare/narration.json');
    expect(narration?.manifest.sentences.length).toBeGreaterThan(0);

    expect(discoverNarrations()).toEqual(STORY_NARRATIONS);
    expect(STORY_NARRATIONS.map((entry) => entry.storyId).toSorted()).toEqual(
      STORY_NARRATIONS.map((entry) => entry.storyId),
    );
  });

  it('maps sentence ids and page ids to pages for the bundled story', () => {
    const narration = findStoryNarration('tortoise-and-hare');
    expect(narration).toBeDefined();
    if (narration === undefined) {
      return;
    }

    const pageSentences = getPageSentences(narration, 'page-1');
    expect(pageSentences.length).toBeGreaterThan(0);
    const firstSentence = pageSentences[0];
    expect(firstSentence).toBeDefined();
    if (firstSentence === undefined) {
      return;
    }

    expect(firstSentence.pageId).toBe('page-1');
    expect(getPageNarration('tortoise-and-hare', 'page-1')).toEqual(pageSentences);
    expect(findNarrationSentence(narration, firstSentence.id)).toEqual(firstSentence);
    expect(narration.sentencesByPage['page-1']).toEqual(pageSentences);
  });

  it('returns empty results for unknown stories, pages, sentences and fixtures', () => {
    const narration = findStoryNarration('tortoise-and-hare');
    expect(findStoryNarration('missing-story')).toBeUndefined();
    expect(findStoryNarration('fixture-pond')).toBeUndefined();
    expect(getPageSentences(undefined, 'page-1')).toEqual([]);
    expect(getPageSentences(narration, 'missing-page')).toEqual([]);
    expect(getPageSentences(narration, 'constructor')).toEqual([]);
    expect(getPageSentences(narration, '__proto__')).toEqual([]);
    expect(getPageNarration('missing-story', 'page-1')).toEqual([]);
    expect(getPageNarration('tortoise-and-hare', 'page-1', [])).toEqual([]);
    expect(findNarrationSentence(narration, 'missing-sentence')).toBeUndefined();
    expect(findNarrationSentence(narration, 'constructor')).toBeUndefined();
    expect(findNarrationSentence(undefined, 'cover-1')).toBeUndefined();
    expect(buildNarrationFromModules({})).toEqual([]);
  });
});

describe('narration manifest validation and mapping', () => {
  it('validates raw JSON text and maps model-timed fixture sentences to pages', () => {
    const book = loadFixtureBook();
    const raw = loadFixtureNarrationRaw();
    const narrations = buildNarrationFromModules(
      { '../../stories/fixture-pond/narration.json': raw },
      [book],
    );

    expect(narrations).toHaveLength(1);
    const narration = narrations[0];
    expect(narration?.storyId).toBe('fixture-pond');
    expect(narration?.sourcePath).toBe('../../stories/fixture-pond/narration.json');
    expect(narration?.manifest.sentences[0]?.timingSource).toBe('model');

    const coverSentences = getPageSentences(narration, 'cover');
    expect(coverSentences.length).toBeGreaterThan(0);
    expect(coverSentences[0]?.id).toBe('cover-1');
    expect(coverSentences[1]?.id).toBe('cover-2');
    expect(narration?.sentencesById['cover-1']).toEqual(coverSentences[0]);
    expect(findNarrationSentence(narration, 'cover-1')).toEqual(coverSentences[0]);
  });

  it('accepts already-parsed manifest objects as well as raw strings', () => {
    const book = loadFixtureBook();
    const manifest = loadFixtureNarration();
    const narrations = buildNarrationFromModules(
      { '../../stories/fixture-pond/narration.json': manifest },
      [book],
    );
    expect(narrations).toHaveLength(1);
    expect(narrations[0]?.storyId).toBe('fixture-pond');
  });

  it('excludes invalid, malformed, mismatched and non-story modules without throwing', () => {
    const book = loadFixtureBook();
    const validRaw = loadFixtureNarrationRaw();
    const validManifest = loadFixtureNarration();
    const wrongPage = structuredClone(validManifest);
    const wrongPageSentence = wrongPage.sentences[0];
    if (wrongPageSentence !== undefined) {
      wrongPageSentence.pageId = 'page-missing';
    }

    const narrations = buildNarrationFromModules(
      {
        '../../stories/broken-json/narration.json': '{not json',
        '../../stories/non-string/narration.json': 42,
        '../../stories/non-object/narration.json': null,
        '../../stories/Bad_Id/narration.json': validRaw,
        'unrelated/fixture-pond/narration.json': validRaw,
        '../../stories/wrong-story/narration.json': JSON.stringify(
          narrationForStory('fixture-pond', validManifest),
        ),
        '../../stories/fixture-pond/other.json': validRaw,
        '../../stories/fixture-pond/narration.json': validRaw,
      },
      [book],
    );

    expect(narrations).toHaveLength(1);
    expect(narrations[0]?.storyId).toBe('fixture-pond');
    expect(narrations[0]?.sourcePath).toBe('../../stories/fixture-pond/narration.json');

    const wrongPageNarrations = buildNarrationFromModules(
      {
        '../../stories/a-fixture-pond/narration.json': JSON.stringify(wrongPage),
        '../../stories/fixture-pond/narration.json': validRaw,
      },
      [book],
    );
    expect(wrongPageNarrations).toHaveLength(1);
    expect(wrongPageNarrations[0]?.sourcePath).toBe('../../stories/fixture-pond/narration.json');
  });

  it('filters against known library stories when provided', () => {
    const book = loadFixtureBook();
    const raw = loadFixtureNarrationRaw();

    expect(
      buildNarrationFromModules({ '../../stories/fixture-pond/narration.json': raw }, []),
    ).toEqual([]);
    expect(
      buildNarrationFromModules({ '../../stories/fixture-pond/narration.json': raw }, [
        createStoryReference('other-story'),
      ]),
    ).toEqual([]);
    expect(
      buildNarrationFromModules({ '../../stories/fixture-pond/narration.json': raw }),
    ).toHaveLength(1);
    expect(
      buildNarrationFromModules({ '../../stories/fixture-pond/narration.json': raw }, [book]),
    ).toHaveLength(1);
  });

  it('keeps the first valid manifest by sorted path for duplicate story ids', () => {
    const book = loadFixtureBook();
    const first = loadFixtureNarration();
    const duplicate = structuredClone(first);
    duplicate.voice = 'second-narrator';

    const narrations = buildNarrationFromModules(
      {
        '../../z-copy/stories/fixture-pond/narration.json': JSON.stringify(duplicate),
        '../../a-copy/stories/fixture-pond/narration.json': JSON.stringify(first),
      },
      [book],
    );

    expect(narrations).toHaveLength(1);
    expect(narrations[0]?.sourcePath).toBe('../../a-copy/stories/fixture-pond/narration.json');
    expect(narrations[0]?.manifest.voice).toBe(first.voice);

    const laterValid = buildNarrationFromModules(
      {
        '../../a-copy/stories/fixture-pond/narration.json': '{broken',
        '../../z-copy/stories/fixture-pond/narration.json': JSON.stringify(duplicate),
      },
      [book],
    );
    expect(laterValid).toHaveLength(1);
    expect(laterValid[0]?.manifest.voice).toBe('second-narrator');
  });

  it('sorts discovered narrations by story id regardless of module order', () => {
    const original = loadFixtureNarration();
    const zetaStory = createStoryReference('zeta-story');
    const alphaStory = createStoryReference('alpha-story');
    const polys = {
      '../../stories/zeta-story/narration.json': JSON.stringify(
        narrationForStory('zeta-story', original),
      ),
      '../../stories/alpha-story/narration.json': JSON.stringify(
        narrationForStory('alpha-story', original),
      ),
    };

    const narrations = buildNarrationFromModules(polys, [zetaStory, alphaStory]);
    expect(narrations.map((entry) => entry.storyId)).toEqual(['alpha-story', 'zeta-story']);

    const reversedModules = Object.fromEntries(Object.entries(polys).toReversed());
    const reversed = buildNarrationFromModules(reversedModules, [zetaStory, alphaStory]);
    expect(reversed.map((entry) => entry.storyId)).toEqual(['alpha-story', 'zeta-story']);
  });
});
