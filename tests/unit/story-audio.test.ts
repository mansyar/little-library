import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { BookManifestSchema } from '../../src/lib/book/index.ts';
import {
  parseAudioManifest,
  STORY_AUDIO_PAGE_IDS,
  StoryAudioManifestSchema,
} from '../../src/lib/book/audio-schema.ts';
import type { StoryAudioManifest } from '../../src/lib/book/audio-schema.ts';

const MAX_TOTAL_AUDIO_BYTES = 2.5 * 1024 * 1024;

function readJson(relativePath: string): unknown {
  return JSON.parse(readFileSync(join(process.cwd(), relativePath), 'utf-8')) as unknown;
}

function readBookPageIds(): string[] {
  const book = BookManifestSchema.parse(readJson('stories/tortoise-and-hare/book.json'));
  return book.pages.map((page) => page.id);
}

const manifest = parseAudioManifest(readJson('stories/tortoise-and-hare/audio.json'));

function cloneManifest(): StoryAudioManifest {
  return structuredClone(manifest);
}

describe('bundled story audio manifest', () => {
  it('parses and records the deterministic generator', () => {
    expect(manifest.schemaVersion).toBe(1);
    expect(manifest.storyId).toBe('tortoise-and-hare');
    expect(manifest.generator).toEqual({
      name: 'little-library-audio',
      version: '1.0.0',
      license: 'MIT',
      sampleRate: 44100,
      format: 'mp3',
      bitrateKbps: 64,
    });
  });

  it('covers exactly the book pages in canonical order', () => {
    const viewPageIds = manifest.views.map((view) => view.pageId);
    expect(viewPageIds).toEqual(readBookPageIds());
    expect(viewPageIds).toEqual([...STORY_AUDIO_PAGE_IDS]);
  });

  it('commits real clips within the total size budget', () => {
    let totalBytes = 0;
    for (const bed of manifest.beds) {
      const stats = statSync(join(process.cwd(), 'public', bed.clip));
      expect(stats.isFile()).toBe(true);
      expect(stats.size).toBeGreaterThan(0);
      totalBytes += stats.size;
    }
    expect(totalBytes).toBeGreaterThan(0);
    expect(totalBytes).toBeLessThanOrEqual(MAX_TOTAL_AUDIO_BYTES);
  });

  it('keeps bed durations in the committed range', () => {
    for (const bed of manifest.beds) {
      expect(bed.durationMs).toBeGreaterThanOrEqual(8000);
      expect(bed.durationMs).toBeLessThanOrEqual(25000);
      expect(bed.mood.length).toBeGreaterThan(0);
    }
  });

  it('references every bed from at least one view', () => {
    const referenced = new Set<string>();
    for (const view of manifest.views) {
      referenced.add(view.ambienceId);
      if (view.musicId !== null) {
        referenced.add(view.musicId);
      }
    }
    for (const bed of manifest.beds) {
      expect(referenced.has(bed.id)).toBe(true);
    }
  });

  it('loops every non-end view and fades only the end view', () => {
    for (const view of manifest.views) {
      const expectedPolicy = view.pageId === 'end' ? 'fade-to-quiet' : 'loop';
      expect(view.endPolicy).toBe(expectedPolicy);
    }
    expect(manifest.views.every((view) => view.musicId !== null)).toBe(true);
    const eveningBed = manifest.beds.find((bed) => bed.id === 'evening-resolve');
    expect(eveningBed?.loop).toBe(false);
    const loopingBeds = manifest.beds.filter((bed) => bed.id !== 'evening-resolve');
    for (const bed of loopingBeds) {
      expect(bed.loop).toBe(true);
    }
  });
});

describe('story audio schema rejection', () => {
  it('rejects a duplicate bed id', () => {
    const draft = cloneManifest();
    draft.beds[1].id = draft.beds[0].id;
    expect(StoryAudioManifestSchema.safeParse(draft).success).toBe(false);
  });

  it('rejects a duplicate clip path', () => {
    const draft = cloneManifest();
    draft.beds[1].clip = draft.beds[0].clip;
    expect(StoryAudioManifestSchema.safeParse(draft).success).toBe(false);
  });

  it('rejects a view referencing a missing ambience bed', () => {
    const draft = cloneManifest();
    draft.views[0].ambienceId = 'missing-bed';
    expect(StoryAudioManifestSchema.safeParse(draft).success).toBe(false);
  });

  it('rejects a view referencing a missing music bed', () => {
    const draft = cloneManifest();
    draft.views[0].musicId = 'missing-bed';
    expect(StoryAudioManifestSchema.safeParse(draft).success).toBe(false);
  });

  it('rejects an ambience view wired to a music bed', () => {
    const draft = cloneManifest();
    draft.views[0].ambienceId = 'morning-melody';
    expect(StoryAudioManifestSchema.safeParse(draft).success).toBe(false);
  });

  it('rejects a music view wired to an ambience bed', () => {
    const draft = cloneManifest();
    draft.views[0].musicId = 'morning-meadow';
    expect(StoryAudioManifestSchema.safeParse(draft).success).toBe(false);
  });

  it('rejects a missing page view', () => {
    const draft = cloneManifest();
    draft.views = draft.views.filter((view) => view.pageId !== 'page-4');
    expect(StoryAudioManifestSchema.safeParse(draft).success).toBe(false);
  });

  it('rejects a duplicate page view', () => {
    const draft = cloneManifest();
    draft.views.push({ ...draft.views[0] });
    expect(StoryAudioManifestSchema.safeParse(draft).success).toBe(false);
  });

  it('rejects an unknown view page id', () => {
    const draft = cloneManifest();
    draft.views[0].pageId = 'page-99';
    expect(StoryAudioManifestSchema.safeParse(draft).success).toBe(false);
  });

  it('rejects an unknown bed primary page id', () => {
    const draft = cloneManifest();
    draft.beds[0].pageId = 'page-99';
    expect(StoryAudioManifestSchema.safeParse(draft).success).toBe(false);
  });

  it('rejects traversal, absolute, and web-URL clip paths', () => {
    const badClips = [
      '../audio/tortoise-and-hare/ambience/morning-meadow.mp3',
      '/audio/tortoise-and-hare/ambience/morning-meadow.mp3',
      'https://example.com/morning-meadow.mp3',
      'audio/tortoise-and-hare/ambience/../../morning-meadow.mp3',
    ];
    for (const clip of badClips) {
      const draft = cloneManifest();
      draft.beds[0].clip = clip;
      expect(StoryAudioManifestSchema.safeParse(draft).success).toBe(false);
    }
  });

  it('rejects clips outside the story, kind, or bed naming convention', () => {
    const badClips = [
      'audio/other-story/ambience/morning-meadow.mp3',
      'audio/tortoise-and-hare/music/morning-meadow.mp3',
      'audio/tortoise-and-hare/ambience/someone-else.mp3',
    ];
    for (const clip of badClips) {
      const draft = cloneManifest();
      draft.beds[0].clip = clip;
      expect(StoryAudioManifestSchema.safeParse(draft).success).toBe(false);
    }
  });

  it('rejects a looping end view and a fading non-end view', () => {
    const loopingEnd = cloneManifest();
    for (const view of loopingEnd.views) {
      if (view.pageId === 'end') {
        view.endPolicy = 'loop';
      }
    }
    expect(StoryAudioManifestSchema.safeParse(loopingEnd).success).toBe(false);

    const fadingPage = cloneManifest();
    fadingPage.views[0].endPolicy = 'fade-to-quiet';
    expect(StoryAudioManifestSchema.safeParse(fadingPage).success).toBe(false);
  });

  it('rejects loop-policy mismatches on referenced beds', () => {
    const loopingEvening = cloneManifest();
    for (const bed of loopingEvening.beds) {
      if (bed.id === 'evening-resolve') {
        bed.loop = true;
      }
    }
    expect(StoryAudioManifestSchema.safeParse(loopingEvening).success).toBe(false);

    const nonLoopingMorning = cloneManifest();
    for (const bed of nonLoopingMorning.beds) {
      if (bed.id === 'morning-melody') {
        bed.loop = false;
      }
    }
    expect(StoryAudioManifestSchema.safeParse(nonLoopingMorning).success).toBe(false);
  });

  it('rejects blank generator metadata and non-positive durations', () => {
    const blankName = cloneManifest();
    blankName.generator.name = '';
    expect(StoryAudioManifestSchema.safeParse(blankName).success).toBe(false);

    const zeroDuration = cloneManifest();
    zeroDuration.beds[0].durationMs = 0;
    expect(StoryAudioManifestSchema.safeParse(zeroDuration).success).toBe(false);
  });
});
