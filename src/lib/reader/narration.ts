import { NarrationManifestSchema } from '../book/index.ts';
import type { NarrationManifest, NarrationSentence } from '../book/index.ts';
import { LIBRARY_STORIES } from './library.ts';
import type { LibraryStory } from './library.ts';

/** Eager module map shape returned by Vite's `import.meta.glob`. */
export type NarrationModuleMap = Readonly<Record<string, unknown>>;

/** A validated narration manifest mapped to a story's pages and sentence ids. */
export interface StoryNarration {
  readonly storyId: string;
  readonly manifest: NarrationManifest;
  readonly sourcePath: string;
  readonly sentencesByPage: Readonly<Record<string, readonly NarrationSentence[]>>;
  readonly sentencesById: Readonly<Record<string, NarrationSentence>>;
}

/** Minimal story shape used to check narration page ids against book pages. */
export type StoryBookReference = Pick<LibraryStory, 'id' | 'manifest'>;

const EMPTY_SENTENCES: readonly NarrationSentence[] = Object.freeze([]);
const STORY_NARRATION_PATH = /(?:^|\/)stories\/([a-z0-9]+(?:-[a-z0-9]+)*)\/narration\.json$/;

function compareText(left: string, right: string): number {
  return left.localeCompare(right, 'en');
}

function parseNarrationModule(moduleValue: unknown): unknown {
  if (typeof moduleValue !== 'string') {
    return moduleValue;
  }

  try {
    return JSON.parse(moduleValue) as unknown;
  } catch {
    return undefined;
  }
}

function storyIdFromPath(sourcePath: string): string | null {
  const match = STORY_NARRATION_PATH.exec(sourcePath);
  return match?.[1] ?? null;
}

function indexSentences(
  manifest: NarrationManifest,
): Pick<StoryNarration, 'sentencesByPage' | 'sentencesById'> {
  const sentencesByPage: Record<string, NarrationSentence[]> = Object.create(null);
  const sentencesById: Record<string, NarrationSentence> = Object.create(null);

  for (const sentence of manifest.sentences) {
    const pageSentences = sentencesByPage[sentence.pageId];
    if (pageSentences === undefined) {
      sentencesByPage[sentence.pageId] = [sentence];
    } else {
      pageSentences.push(sentence);
    }
    sentencesById[sentence.id] = sentence;
  }

  return { sentencesByPage, sentencesById };
}

function manifestFitsStory(manifest: NarrationManifest, story: StoryBookReference): boolean {
  if (manifest.storyId !== story.id) {
    return false;
  }

  const pageIds = new Set(story.manifest.pages.map((page) => page.id));
  return manifest.sentences.every((sentence) => pageIds.has(sentence.pageId));
}

/**
 * Validates narration modules and maps each valid manifest to its story pages.
 * Raw JSON module text is parsed guardedly before schema validation. Entries are
 * processed in sorted source-path order; invalid manifests, paths that do not
 * name their manifest story, and sentences for unknown book pages are excluded
 * whole rather than partially used. The first valid manifest for a story id wins.
 */
export function buildNarrationFromModules(
  modules: NarrationModuleMap,
  stories?: readonly StoryBookReference[],
): StoryNarration[] {
  const storyById =
    stories === undefined ? null : new Map(stories.map((story) => [story.id, story]));
  const sourcePaths = Object.keys(modules).toSorted(compareText);
  const narrations: StoryNarration[] = [];
  const seenStoryIds = new Set<string>();

  for (const sourcePath of sourcePaths) {
    const pathStoryId = storyIdFromPath(sourcePath);
    if (pathStoryId === null) {
      continue;
    }

    const result = NarrationManifestSchema.safeParse(parseNarrationModule(modules[sourcePath]));
    if (!result.success) {
      continue;
    }

    const manifest = result.data;
    if (manifest.storyId !== pathStoryId) {
      continue;
    }

    if (storyById !== null) {
      const story = storyById.get(manifest.storyId);
      if (story === undefined || !manifestFitsStory(manifest, story)) {
        continue;
      }
    }

    if (seenStoryIds.has(manifest.storyId)) {
      continue;
    }

    seenStoryIds.add(manifest.storyId);
    narrations.push({
      storyId: manifest.storyId,
      manifest,
      sourcePath,
      ...indexSentences(manifest),
    });
  }

  narrations.sort((left, right) => compareText(left.storyId, right.storyId));
  return narrations;
}

const storyNarrationModules: NarrationModuleMap = import.meta.glob(
  '../../../stories/*/narration.json',
  {
    eager: true,
    query: '?raw',
    import: 'default',
  },
);

/** Builds a fresh narration list from the manifests bundled under `stories/`. */
export function discoverNarrations(): StoryNarration[] {
  return buildNarrationFromModules(storyNarrationModules, LIBRARY_STORIES);
}

/** Validated narration discovered at build time and sorted by story id. */
export const STORY_NARRATIONS: readonly StoryNarration[] = discoverNarrations();

export function findStoryNarration(
  storyId: string,
  narrations: readonly StoryNarration[] = STORY_NARRATIONS,
): StoryNarration | undefined {
  return narrations.find((narration) => narration.storyId === storyId);
}

/** Returns the ordered sentence list for a page, or an empty list when none exists. */
export function getPageSentences(
  narration: StoryNarration | undefined,
  pageId: string,
): readonly NarrationSentence[] {
  if (narration === undefined || !Object.hasOwn(narration.sentencesByPage, pageId)) {
    return EMPTY_SENTENCES;
  }

  return narration.sentencesByPage[pageId] ?? EMPTY_SENTENCES;
}

/** Returns the ordered sentence list for a story page directly by ids. */
export function getPageNarration(
  storyId: string,
  pageId: string,
  narrations: readonly StoryNarration[] = STORY_NARRATIONS,
): readonly NarrationSentence[] {
  return getPageSentences(findStoryNarration(storyId, narrations), pageId);
}

export function findNarrationSentence(
  narration: StoryNarration | undefined,
  sentenceId: string,
): NarrationSentence | undefined {
  if (narration === undefined || !Object.hasOwn(narration.sentencesById, sentenceId)) {
    return undefined;
  }

  return narration.sentencesById[sentenceId];
}
