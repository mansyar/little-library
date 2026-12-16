import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BookManifestSchema } from '../../src/lib/book/index.ts';
import type { BookManifest } from '../../src/lib/book/index.ts';
import {
  LIBRARY_STORIES,
  buildLibraryFromModules,
  discoverLibrary,
  findLibraryStory,
} from '../../src/lib/reader/index.ts';

function loadValidManifest(): BookManifest {
  const path = join(process.cwd(), 'stories', 'tortoise-and-hare', 'book.json');
  return BookManifestSchema.parse(JSON.parse(readFileSync(path, 'utf8')));
}

function createStory(id: string, title: string): BookManifest {
  const manifest = structuredClone(loadValidManifest());
  manifest.id = id;
  manifest.title = title;
  return manifest;
}

describe('library discovery and validation', () => {
  it('discovers the bundled story manifests deterministically', () => {
    expect(LIBRARY_STORIES.length).toBeGreaterThan(0);

    const story = findLibraryStory(LIBRARY_STORIES, 'tortoise-and-hare');
    expect(story).toBeDefined();
    expect(story?.title).toBe('The Sunny Meadow Race');
    expect(story?.manifest.id).toBe('tortoise-and-hare');
    expect(story?.manifest.pages).toHaveLength(10);
    expect(story?.sourcePath).toContain('stories/tortoise-and-hare/book.json');

    expect(discoverLibrary()).toEqual(LIBRARY_STORIES);
  });

  it('returns an empty array for an empty module map', () => {
    expect(buildLibraryFromModules({})).toEqual([]);
  });

  it('validates manifests and sorts by title then id regardless of input order', () => {
    const modules = {
      '../../stories/zeta/book.json': createStory('zeta-story', 'Zeta Meadow'),
      '../../stories/apple-b/book.json': createStory('apple-b', 'Apple Orchard'),
      '../../stories/apple-a/book.json': createStory('apple-a', 'Apple Orchard'),
      '../../stories/beta/book.json': createStory('beta-story', 'Beta Brook'),
    };

    const library = buildLibraryFromModules(modules);
    expect(library.map((story) => story.id)).toEqual([
      'apple-a',
      'apple-b',
      'beta-story',
      'zeta-story',
    ]);
    expect(library.map((story) => story.title)).toEqual([
      'Apple Orchard',
      'Apple Orchard',
      'Beta Brook',
      'Zeta Meadow',
    ]);

    const reversed = buildLibraryFromModules(
      Object.fromEntries(Object.entries(modules).toReversed()),
    );
    expect(reversed.map((story) => story.id)).toEqual(library.map((story) => story.id));
  });

  it('excludes invalid manifests without throwing', () => {
    const library = buildLibraryFromModules({
      '../../stories/invalid-null/book.json': null,
      '../../stories/invalid-shape/book.json': { schemaVersion: 1, id: 'broken' },
      '../../stories/invalid-string/book.json': 'not a manifest',
      '../../stories/valid/book.json': createStory('valid-story', 'A Valid Story'),
    });

    expect(library).toHaveLength(1);
    expect(library[0]?.id).toBe('valid-story');
  });

  it('excludes malformed JSON module text and keeps valid raw manifests', () => {
    const validRaw = readFileSync(
      join(process.cwd(), 'stories', 'tortoise-and-hare', 'book.json'),
      'utf8',
    );
    const library = buildLibraryFromModules({
      '../../stories/broken-json/book.json': '{not json',
      '../../stories/valid-raw/book.json': validRaw,
    });

    expect(library).toHaveLength(1);
    expect(library[0]?.id).toBe('tortoise-and-hare');
  });

  it('keeps the first valid manifest by sorted source path for duplicate ids', () => {
    const library = buildLibraryFromModules({
      '../../stories/z-copy/book.json': createStory('same-story', 'Z Copy Title'),
      '../../stories/a-copy/book.json': createStory('same-story', 'A Copy Title'),
      '../../stories/invalid-first/book.json': { invalid: true },
      '../../stories/m-invalid/book.json': { invalid: true },
    });

    expect(library).toHaveLength(1);
    expect(library[0]?.title).toBe('A Copy Title');
    expect(library[0]?.sourcePath).toBe('../../stories/a-copy/book.json');
  });

  it('keeps a later valid entry when an earlier duplicate path is invalid', () => {
    const library = buildLibraryFromModules({
      '../../stories/a-broken/book.json': { invalid: true },
      '../../stories/b-valid/book.json': createStory('same-story', 'Valid Winner'),
    });

    expect(library).toHaveLength(1);
    expect(library[0]?.sourcePath).toBe('../../stories/b-valid/book.json');
  });

  it('finds stories by id and returns undefined for unknown ids', () => {
    const library = buildLibraryFromModules({
      'a/book.json': createStory('story-a', 'Story A'),
    });

    expect(findLibraryStory(library, 'story-a')?.title).toBe('Story A');
    expect(findLibraryStory(library, 'missing-story')).toBeUndefined();
  });
});
