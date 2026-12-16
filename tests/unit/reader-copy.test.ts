import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BookManifestSchema } from '../../src/lib/book/index.ts';
import type { BookManifest, EndPage } from '../../src/lib/book/index.ts';
import {
  LIBRARY_STORIES,
  READER_PROGRESS_STORAGE_KEY,
  createEndRoute,
  createStoryRoute,
  deriveEndClosingLine,
  deriveEndPageCopy,
  formatPageIndicator,
  getBookPage,
  getContinueReadingTarget,
  getCoverPage,
  getEndPage,
  getStoryPage,
  getStoryPageNavigation,
  recordReaderProgress,
} from '../../src/lib/reader/index.ts';
import type { LibraryStory, ProgressStorage } from '../../src/lib/reader/index.ts';

function loadValidManifest(): BookManifest {
  const path = join(process.cwd(), 'stories', 'tortoise-and-hare', 'book.json');
  return BookManifestSchema.parse(JSON.parse(readFileSync(path, 'utf8')));
}

function createMemoryStorage(): ProgressStorage & { readonly values: Map<string, string> } {
  const values = new Map<string, string>();
  return {
    values,
    getItem(key) {
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      values.set(key, value);
    },
    removeItem(key) {
      values.delete(key);
    },
  };
}

function loadRealEndPage(): EndPage {
  const manifest = loadValidManifest();
  const endPage = getEndPage(manifest);
  if (endPage === undefined) {
    throw new Error('Expected an end page in the story manifest');
  }
  return endPage;
}

describe('end-page closing line derivation', () => {
  it('removes the duplicated trailing moral from the real story end page', () => {
    const endPage = loadRealEndPage();
    const copy = deriveEndPageCopy(endPage);

    expect(copy.closingLine).toBe(
      'The sun dipped low over the meadow, and two friends walked home together: one steady step, one happy hop.',
    );
    expect(copy.moral).toBe('Move at your own pace, and cheer for your friends along the way.');
    expect(copy.closingLine).not.toContain(copy.moral);
  });

  it('tolerates case, whitespace and punctuation differences in the moral suffix', () => {
    const readAloud =
      'A quiet finish.   MOVE at your own pace — and cheer for your friends, along the way!!';
    const moral = 'Move at your own pace, and cheer for your friends along the way!';

    expect(deriveEndClosingLine(readAloud, moral)).toBe('A quiet finish.');
    expect(deriveEndClosingLine("Keep going. Don't give up!", "Don't give up.")).toBe(
      'Keep going.',
    );
  });

  it('returns an empty closing line when the read-aloud is only the moral', () => {
    expect(
      deriveEndClosingLine(
        'Move at your own pace, and cheer for your friends along the way.',
        'Move at your own pace, and cheer for your friends along the way.',
      ),
    ).toBe('');
  });

  it('falls back to the full read-aloud text when the moral does not match the suffix', () => {
    expect(deriveEndClosingLine('A different ending.', 'A missing moral.')).toBe(
      'A different ending.',
    );
    expect(
      deriveEndClosingLine(
        'Move at your own pace and then another sentence follows. Keep going.',
        'Move at your own pace',
      ),
    ).toBe('Move at your own pace and then another sentence follows. Keep going.');
    expect(deriveEndClosingLine('  Keep going.  ', '...')).toBe('Keep going.');
  });
});

describe('page indicators and story lookups', () => {
  it('formats page indicators for story pages', () => {
    expect(formatPageIndicator(1)).toBe('Page 1 of 8');
    expect(formatPageIndicator(8)).toBe('Page 8 of 8');
    expect(formatPageIndicator(2, 5)).toBe('Page 2 of 5');
    expect(() => formatPageIndicator(0)).toThrow(RangeError);
    expect(() => formatPageIndicator(9)).toThrow(RangeError);
    expect(() => formatPageIndicator(2.5)).toThrow(RangeError);
    expect(() => formatPageIndicator(2, 0)).toThrow(RangeError);
    expect(() => formatPageIndicator(2, 1.5)).toThrow(RangeError);
  });

  it('looks up cover, story and end pages from the manifest', () => {
    const manifest = loadValidManifest();

    expect(getBookPage(manifest, 'cover')?.kind).toBe('cover');
    expect(getBookPage(manifest, 'page-4')?.kind).toBe('story');
    expect(getBookPage(manifest, 'end')?.kind).toBe('end');
    expect(getBookPage(manifest, 'missing')).toBeUndefined();

    expect(getCoverPage(manifest)?.title).toBe('The Sunny Meadow Race');
    expect(getEndPage(manifest)?.moral).toBe(
      'Move at your own pace, and cheer for your friends along the way.',
    );
    expect(getStoryPage(manifest, 1)?.id).toBe('page-1');
    expect(getStoryPage(manifest, 8)?.id).toBe('page-8');
    expect(getStoryPage(manifest, 0)).toBeUndefined();
    expect(getStoryPage(manifest, 9)).toBeUndefined();
    expect(getStoryPage(manifest, 1.5)).toBeUndefined();

    const withoutEnd = structuredClone(manifest);
    withoutEnd.pages = withoutEnd.pages.filter((page) => page.kind !== 'end');
    expect(getCoverPage(withoutEnd)?.kind).toBe('cover');
    expect(getEndPage(withoutEnd)).toBeUndefined();
  });

  it('returns undefined when a story page slot has the wrong kind', () => {
    const manifest = loadValidManifest();
    const endPage = loadRealEndPage();
    manifest.pages = manifest.pages.map((page, index) => (index === 1 ? endPage : page));

    expect(getStoryPage(manifest, 1)).toBeUndefined();
  });
});

describe('story page Back/Next navigation targets', () => {
  it('navigates cover <- page-1 ... page-8 -> end', () => {
    const first = getStoryPageNavigation('sunny-story', 1);
    expect(first.back.route).toEqual({
      kind: 'cover',
      storyId: 'sunny-story',
      path: '/stories/sunny-story',
    });
    expect(first.back.href).toBe('/stories/sunny-story');
    expect(first.next.route).toEqual(createStoryRoute('sunny-story', 2));
    expect(first.next.href).toBe('/stories/sunny-story/page-2');

    const middle = getStoryPageNavigation('sunny-story', 4);
    expect(middle.back.route).toEqual(createStoryRoute('sunny-story', 3));
    expect(middle.back.href).toBe('/stories/sunny-story/page-3');
    expect(middle.next.route).toEqual(createStoryRoute('sunny-story', 5));
    expect(middle.next.href).toBe('/stories/sunny-story/page-5');

    const last = getStoryPageNavigation('sunny-story', 8);
    expect(last.back.route).toEqual(createStoryRoute('sunny-story', 7));
    expect(last.next.route).toEqual({
      kind: 'end',
      storyId: 'sunny-story',
      path: '/stories/sunny-story/end',
    });
    expect(last.next.href).toBe('/stories/sunny-story/end');
  });

  it('rejects out-of-range page numbers', () => {
    expect(() => getStoryPageNavigation('sunny-story', 0)).toThrow(RangeError);
    expect(() => getStoryPageNavigation('sunny-story', 9)).toThrow(RangeError);
  });
});

describe('Continue-reading eligibility', () => {
  it('returns a story-page target for valid saved progress', () => {
    const story = LIBRARY_STORIES.find((entry) => entry.id === 'tortoise-and-hare');
    if (story === undefined) {
      throw new Error('Expected the bundled tortoise-and-hare story');
    }

    const storage = createMemoryStorage();
    expect(getContinueReadingTarget(LIBRARY_STORIES, story.id, storage)).toBeNull();
    expect(getContinueReadingTarget(LIBRARY_STORIES, story.id, null)).toBeNull();

    expect(recordReaderProgress(storage, story.id, 'page-3')).toBe(true);
    const target = getContinueReadingTarget(LIBRARY_STORIES, story.id, storage);
    expect(target).toEqual({
      storyId: story.id,
      pageId: 'page-3',
      route: createStoryRoute(story.id, 3),
      href: `/stories/${story.id}/page-3`,
    });
  });

  it('supports saved end-page progress and excludes missing or corrupt state', () => {
    const storage = createMemoryStorage();
    recordReaderProgress(storage, 'tortoise-and-hare', 'end');
    expect(getContinueReadingTarget(LIBRARY_STORIES, 'tortoise-and-hare', storage)).toEqual({
      storyId: 'tortoise-and-hare',
      pageId: 'end',
      route: createEndRoute('tortoise-and-hare'),
      href: '/stories/tortoise-and-hare/end',
    });

    expect(getContinueReadingTarget(LIBRARY_STORIES, 'missing-story', storage)).toBeNull();

    storage.setItem(READER_PROGRESS_STORAGE_KEY, '{broken');
    expect(getContinueReadingTarget(LIBRARY_STORIES, 'tortoise-and-hare', storage)).toBeNull();

    storage.setItem(
      READER_PROGRESS_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        lastPageByStory: { 'tortoise-and-hare': 'cover', 'other-story': 'page-2' },
      }),
    );
    expect(getContinueReadingTarget(LIBRARY_STORIES, 'tortoise-and-hare', storage)).toBeNull();
  });

  it('returns null when the saved page is absent from the story manifest', () => {
    const manifest = structuredClone(loadValidManifest());
    manifest.pages = manifest.pages.filter((page) => page.id !== 'page-3');
    const brokenLibrary: LibraryStory[] = [
      {
        id: manifest.id,
        title: manifest.title,
        manifest,
        sourcePath: 'test/broken/book.json',
      },
    ];
    const storage = createMemoryStorage();
    expect(recordReaderProgress(storage, manifest.id, 'page-3')).toBe(true);

    expect(getContinueReadingTarget(brokenLibrary, manifest.id, storage)).toBeNull();
  });
});
