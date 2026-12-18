import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
const MIX_CONSTANT_NAMES = [
  'AMBIENCE_BASE_GAIN',
  'MUSIC_BASE_GAIN',
  'MASTER_BASE_GAIN',
  'DUCK_FACTOR',
  'FADE_IN_MS',
  'CROSSFADE_MS',
  'DUCK_DOWN_MS',
  'DUCK_UP_MS',
  'END_FADE_MS',
] as const;

interface AudioBed {
  clip: string;
  id: string;
  pageId: string;
}

interface AudioView {
  ambienceId?: string;
  musicId?: string;
  pageId: string;
}

interface AudioManifest {
  beds: AudioBed[];
  views: AudioView[];
}

interface NarrationEntry {
  clip: string;
}

interface NarrationManifest {
  sentences?: NarrationEntry[];
  entries?: NarrationEntry[];
}

const PACK_PATH = join(process.cwd(), 'docs', 'audio', 'listening-review.md');
const GUIDE_PATH = join(process.cwd(), 'docs', 'audio', 'story-audio.md');
const MIX_PATH = join(process.cwd(), 'src', 'lib', 'reader', 'audio-mix.ts');

function readPack(): string {
  return readFileSync(PACK_PATH, 'utf8');
}

function readAudioManifest(): AudioManifest {
  const raw = readFileSync(
    join(process.cwd(), 'stories', 'tortoise-and-hare', 'audio.json'),
    'utf8',
  );
  return JSON.parse(raw) as AudioManifest;
}

function readNarrationManifest(): NarrationManifest {
  const raw = readFileSync(
    join(process.cwd(), 'stories', 'tortoise-and-hare', 'narration.json'),
    'utf8',
  );
  return JSON.parse(raw) as NarrationManifest;
}

function extractSourceConstants(): Map<string, string> {
  const source = readFileSync(MIX_PATH, 'utf8');
  const constants = new Map<string, string>();
  for (const name of MIX_CONSTANT_NAMES) {
    const pattern = new RegExp(`export const ${name} = ([0-9.]+);`);
    const match = pattern.exec(source);
    expect(match, `${name} must be exported from audio-mix.ts`).not.toBeNull();
    constants.set(name, (match as RegExpExecArray)[1]);
  }
  return constants;
}

function extractPackConstants(pack: string): Map<string, string> {
  const constants = new Map<string, string>();
  for (const name of MIX_CONSTANT_NAMES) {
    const pattern = new RegExp(`\\|\\s*${name}\\s*\\|\\s*([^|]+?)\\s*\\|`);
    const match = pattern.exec(pack);
    expect(match, `${name} must appear in the listening pack`).not.toBeNull();
    constants.set(name, (match as RegExpExecArray)[1].trim());
  }
  return constants;
}

describe('story audio listening review pack', () => {
  it('lists every bed clip, view pageId and narration clip', () => {
    const pack = readPack();
    const audio = readAudioManifest();
    const narration = readNarrationManifest();
    const narrationEntries = narration.sentences ?? narration.entries ?? [];

    expect(audio.views.length).toBeGreaterThan(0);
    expect(narrationEntries.length).toBeGreaterThan(0);

    const bedsById = new Map(audio.beds.map((bed) => [bed.id, bed]));
    for (const bed of audio.beds) {
      expect(pack).toContain(bed.clip);
      expect(pack).toContain(bed.pageId);
    }

    for (const view of audio.views) {
      expect(pack).toContain(view.pageId);
      expect(pack).toContain((bedsById.get(view.ambienceId as string) as AudioBed).clip);
      expect(pack).toContain((bedsById.get(view.musicId as string) as AudioBed).clip);
    }

    for (const entry of narrationEntries) {
      expect(pack).toContain(entry.clip);
    }
  });

  it('contains no build-output paths and keeps the approval checklist unchecked', () => {
    const pack = readPack();

    expect(pack).not.toContain('dist/');
    expect(pack).toContain('## Human approval checklist');
    expect(pack).toContain('- [ ]');
    expect(pack).not.toContain('- [x]');
    expect(pack).not.toContain('- [X]');
    expect(pack).toContain('does not self-approve');
  });

  it('mirrors every mix constant from audio-mix.ts', () => {
    const pack = readPack();
    const sourceConstants = extractSourceConstants();
    const packConstants = extractPackConstants(pack);

    expect(packConstants).toEqual(sourceConstants);
  });

  it('has a story-audio guide that links the listening pack', () => {
    const guide = readFileSync(GUIDE_PATH, 'utf8');

    expect(guide).toContain('](listening-review.md)');
    expect(guide).toContain('Human listening approval');
    expect(guide).toContain('duck');
  });
});
