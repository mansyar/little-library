import { BookManifestSchema } from '../book/index.ts';
import type { BookManifest } from '../book/index.ts';

/** A validated story manifest discovered from `stories/[story-id]/book.json`. */
export interface LibraryStory {
  readonly id: string;
  readonly title: string;
  readonly manifest: BookManifest;
  readonly sourcePath: string;
}

/** Eager module map shape returned by Vite's `import.meta.glob`. */
export type StoryModuleMap = Readonly<Record<string, unknown>>;

function compareText(left: string, right: string): number {
  return left.localeCompare(right, 'en');
}

function compareStories(left: LibraryStory, right: LibraryStory): number {
  return compareText(left.title, right.title) || compareText(left.id, right.id);
}

function parseStoryModule(moduleValue: unknown): unknown {
  if (typeof moduleValue !== 'string') {
    return moduleValue;
  }

  try {
    return JSON.parse(moduleValue) as unknown;
  } catch {
    return undefined;
  }
}

/**
 * Validates story modules and returns a deterministic title-then-id sorted library.
 * Raw JSON module text is parsed guardedly before schema validation; entries are processed
 * in source-path order, invalid manifests are excluded and the first valid manifest for a
 * duplicate story id wins.
 */
export function buildLibraryFromModules(modules: StoryModuleMap): LibraryStory[] {
  const sourcePaths = Object.keys(modules).toSorted(compareText);
  const stories: LibraryStory[] = [];
  const seenStoryIds = new Set<string>();

  for (const sourcePath of sourcePaths) {
    const result = BookManifestSchema.safeParse(parseStoryModule(modules[sourcePath]));
    if (!result.success) {
      continue;
    }

    const manifest = result.data;
    if (seenStoryIds.has(manifest.id)) {
      continue;
    }

    seenStoryIds.add(manifest.id);
    stories.push({
      id: manifest.id,
      title: manifest.title,
      manifest,
      sourcePath,
    });
  }

  stories.sort(compareStories);
  return stories;
}

const storyBookModules: StoryModuleMap = import.meta.glob('../../../stories/*/book.json', {
  eager: true,
  query: '?raw',
  import: 'default',
});

/** Builds a fresh library list from the manifests bundled under `stories/`. */
export function discoverLibrary(): LibraryStory[] {
  return buildLibraryFromModules(storyBookModules);
}

/** The validated story library discovered at build time and sorted title then id. */
export const LIBRARY_STORIES: readonly LibraryStory[] = discoverLibrary();

export function findLibraryStory(
  library: readonly LibraryStory[],
  storyId: string,
): LibraryStory | undefined {
  return library.find((story) => story.id === storyId);
}
