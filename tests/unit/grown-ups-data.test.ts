import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BookManifestSchema, NarrationManifestSchema } from '../../src/lib/book/index.ts';
import type { BookManifest, NarrationManifest } from '../../src/lib/book/index.ts';
import {
  LICENCE_LEDGER,
  LICENCE_LEDGER_CATEGORY_IDS,
  NARRATION_DISCLOSURE,
  PRIVACY_NOTE,
  buildGrownUpsContent,
  deriveStoryCredits,
  validateGrownUpsContent,
  validateLicenceLedger,
  validateNarrationDisclosure,
  validatePrivacyNote,
  validateStoryCredits,
} from '../../src/lib/grown-ups/index.ts';
import type { LicenceLedgerCategory, LicenceLedgerEntry } from '../../src/lib/grown-ups/index.ts';

function readRepoFile(...parts: string[]): string {
  return readFileSync(join(process.cwd(), ...parts), 'utf8');
}

function loadBookManifest(): BookManifest {
  const raw = readRepoFile('stories', 'tortoise-and-hare', 'book.json');
  return BookManifestSchema.parse(JSON.parse(raw));
}

function loadNarrationManifest(): NarrationManifest {
  const raw = readRepoFile('stories', 'tortoise-and-hare', 'narration.json');
  return NarrationManifestSchema.parse(JSON.parse(raw));
}

function loadPackageDependencies(): Record<string, string> {
  const raw = readRepoFile('package.json');
  const parsed = JSON.parse(raw) as { dependencies?: Record<string, string> };
  return parsed.dependencies ?? {};
}

function ledgerEntry(id: string): LicenceLedgerEntry {
  const entry = LICENCE_LEDGER.flatMap((category) => category.entries).find(
    (candidate) => candidate.id === id,
  );
  if (entry === undefined) {
    throw new Error(`missing ledger entry: ${id}`);
  }
  return entry;
}

function ledgerCategory(id: string): LicenceLedgerCategory {
  const category = LICENCE_LEDGER.find((candidate) => candidate.id === id);
  if (category === undefined) {
    throw new Error(`missing ledger category: ${id}`);
  }
  return category;
}

describe('grown-ups story credits', () => {
  it('derives the tortoise-and-hare credit from the validated manifest', () => {
    const manifest = loadBookManifest();
    const content = buildGrownUpsContent([manifest]);

    expect(content.storyCredits.heading).toBe('Story credits');
    expect(content.storyCredits.credits).toHaveLength(1);
    expect(content.storyCredits.credits[0]).toEqual(
      expect.objectContaining({
        id: manifest.id,
        title: manifest.title,
        subtitle: manifest.subtitle,
        credit: manifest.credit,
        sourceFable: manifest.source?.fable,
        sourceAttribution: manifest.source?.attribution,
        publicDomain: true,
      }),
    );
    expect(validateStoryCredits(content.storyCredits.credits)).toEqual([]);
  });

  it('keeps the graceful zero-story state valid', () => {
    const content = buildGrownUpsContent([]);

    expect(content.storyCredits.credits).toEqual([]);
    expect(content.storyCredits.emptyMessage).not.toBe('');
    expect(validateGrownUpsContent(content)).toEqual([]);
  });

  it('marks the public-domain status as unknown when a manifest has no source', () => {
    const credits = deriveStoryCredits([
      { id: 'no-source', title: 'A story without a source', credit: 'Credits here' },
    ]);

    expect(credits[0]).toEqual(
      expect.objectContaining({
        id: 'no-source',
        publicDomain: null,
        sourceFable: undefined,
        sourceAttribution: undefined,
      }),
    );
  });

  it('reports duplicate ids, missing fields and external URLs in credits', () => {
    const issues = validateStoryCredits([
      {
        id: 'dup',
        title: '',
        credit: 'See https://example.com for more',
        publicDomain: null,
      },
      { id: 'dup', title: 'Second', credit: 'Fine', publicDomain: false },
    ]);

    const joined = issues.join('\n');
    expect(joined).toContain('duplicate story credit id: dup');
    expect(joined).toContain('missing an id, title or credit');
    expect(joined).toContain('external URL');
  });
});

describe('grown-ups licence ledger sync', () => {
  it('matches the app code entry to LICENSE', () => {
    const licenceText = readRepoFile('LICENSE');
    const entry = ledgerEntry('app-code');

    expect(entry.licence).toBe('MIT');
    expect(licenceText).toContain('MIT License');
    expect(licenceText).toContain(entry.provenance);
    expect(readRepoFile('docs', 'dependency-licenses.md')).toContain('MIT licensed');
  });

  it('matches runtime dependency versions to package.json and the dependency docs', () => {
    const dependencies = loadPackageDependencies();
    const dependencyDoc = readRepoFile('docs', 'dependency-licenses.md');
    const cases = [
      { entryId: 'runtime-motion', packageName: 'motion' },
      { entryId: 'runtime-svelte', packageName: 'svelte' },
      { entryId: 'runtime-zod', packageName: 'zod' },
    ];

    for (const { entryId, packageName } of cases) {
      const entry = ledgerEntry(entryId);
      expect(entry.version).toBe(dependencies[packageName]);
      expect(entry.licence).toBe('MIT');
      expect(entry.distributionStatus).toBe('Bundled with the app');
      expect(dependencyDoc).toContain(`\`${packageName}\``);
      expect(dependencyDoc).toContain(entry.version ?? '');
      expect(dependencyDoc).toContain('| MIT');
    }
  });

  it('matches the font entries to the dependency docs and OFL texts', () => {
    const dependencyDoc = readRepoFile('docs', 'dependency-licenses.md');
    const andika = ledgerEntry('font-andika');
    const fredoka = ledgerEntry('font-fredoka');
    const andikaOfl = readRepoFile('public', 'fonts', 'licenses', 'Andika-OFL.txt');
    const fredokaOfl = readRepoFile('public', 'fonts', 'licenses', 'Fredoka-OFL.txt');

    for (const entry of [andika, fredoka]) {
      expect(entry.licence).toBe('SIL Open Font License 1.1');
      expect(dependencyDoc).toContain(entry.name);
      expect(dependencyDoc).toContain(entry.licence);
      expect(entry.distributionStatus).toBe('Bundled with the app');
    }
    expect(andikaOfl).toContain('SIL Open Font License, Version 1.1');
    expect(andikaOfl).toContain('SIL International');
    expect(fredokaOfl).toContain('SIL Open Font License, Version 1.1');
    expect(fredokaOfl).toContain('The Fredoka Project Authors');
    expect(fredoka.provenance).toBe('The Fredoka Project Authors');
  });

  it('matches the story and artwork entries to the book source status and AI provenance', () => {
    const manifest = loadBookManifest();
    const artManifest = JSON.parse(readRepoFile('stories', 'tortoise-and-hare', 'art.json')) as {
      readonly provenance: { readonly generator: string; readonly source: string };
      readonly scenes: readonly {
        readonly sceneKey: string;
        readonly provenance: { readonly generator: string; readonly source: string };
      }[];
    };
    const entry = ledgerEntry('story-art');
    const illustrations = ledgerEntry('story-art-illustrations');
    const dependencyDoc = readRepoFile('docs', 'dependency-licenses.md');
    const grownUpsDoc = readRepoFile('docs', 'grown-ups.md');

    expect(manifest.source?.publicDomain).toBe(true);
    expect(manifest.source?.fable ?? '').toContain('The Tortoise and the Hare');
    expect(entry.licence).toContain('public-domain');
    expect(entry.provenance).toContain('original');
    expect(entry.distributionStatus).toBe('Shipped as a story asset');

    expect(illustrations.distributionStatus).toBe('Shipped as a story asset');
    expect(illustrations.name).toContain('illustrations');
    expect(illustrations.provenance).toContain('AI-generated at build time');
    expect(illustrations.provenance).toContain('Antigravity image-generator');
    expect(illustrations.provenance).toContain('Nano Banana Gemini image model');
    expect(illustrations.provenance).toContain('Qwen-Image 2.1');
    expect(illustrations.provenance).toContain('No runtime AI calls');
    expect(illustrations.notes).toContain(
      'final-art approval was granted at the merge gate on 2026-12-21',
    );
    expect(JSON.stringify(illustrations)).not.toMatch(/https?:\/\/|www\./);

    expect(artManifest.provenance.generator).toContain('Antigravity image-generator');
    expect(artManifest.provenance.generator).toContain('Qwen-Image 2.1');
    expect(artManifest.provenance.source).toContain('no runtime AI calls');
    expect(artManifest.scenes).toHaveLength(11);
    for (const scene of artManifest.scenes) {
      expect(scene.provenance.generator.length).toBeGreaterThan(0);
      expect(scene.provenance.source).not.toMatch(/https?:\/\/|www\./);
    }
    const anchorScenes = artManifest.scenes.filter(
      (scene) =>
        scene.sceneKey === 'tortoise-and-hare-page-3' ||
        scene.sceneKey === 'tortoise-and-hare-page-7',
    );
    const localScenes = artManifest.scenes.filter(
      (scene) =>
        scene.sceneKey !== 'tortoise-and-hare-page-3' &&
        scene.sceneKey !== 'tortoise-and-hare-page-7',
    );
    expect(anchorScenes).toHaveLength(2);
    expect(localScenes).toHaveLength(9);
    expect(
      anchorScenes.every((scene) =>
        scene.provenance.generator.includes('Antigravity image-generator'),
      ),
    ).toBe(true);
    expect(
      localScenes.every((scene) => scene.provenance.generator.includes('Qwen-Image 2.1')),
    ).toBe(true);

    expect(dependencyDoc).toContain('`sharp`');
    expect(dependencyDoc).toContain('0.35.6');
    expect(dependencyDoc).toContain('Apache-2.0');
    expect(dependencyDoc).toContain('Antigravity image-generator');
    expect(dependencyDoc).toContain('Qwen-Image 2.1');
    expect(dependencyDoc).not.toContain('`svgo`');
    expect(grownUpsDoc).toContain('Antigravity image-generator');
    expect(grownUpsDoc).toContain('Qwen-Image 2.1');
    expect(grownUpsDoc).toContain('no runtime AI calls');
    expect(grownUpsDoc).toContain('story-art-illustrations');
  });

  it('matches the narration model and clips entries to the narration manifest and docs', () => {
    const narration = loadNarrationManifest();
    const narrationDoc = readRepoFile('docs', 'audio', 'narration.md');
    const model = ledgerEntry('narration-model');
    const clips = ledgerEntry('narration-clips');

    expect(model.version).toBe(narration.model.version);
    expect(model.licence).toBe(narration.model.license);
    expect(model.provenance).toContain(narration.model.id);
    expect(model.provenance).toContain(narration.model.revision);
    expect(model.distributionStatus).toBe('Local only — not redistributed');
    expect(narrationDoc).toContain(narration.model.id);
    expect(narrationDoc).toContain(narration.model.revision);
    expect(narrationDoc).toContain(narration.model.license);

    expect(clips.provenance).toContain(narration.voice);
    expect(clips.provenance.toLowerCase()).toContain('generated locally');
    expect(clips.distributionStatus).toBe('Shipped as a story asset');
  });

  it('matches local-only tool entries to the narration runtime and dependency docs', () => {
    const narration = loadNarrationManifest();
    const dependencyDoc = readRepoFile('docs', 'dependency-licenses.md');
    const narrationDoc = readRepoFile('docs', 'audio', 'narration.md');
    const kokoroOnnx = ledgerEntry('tool-kokoro-onnx');
    const onnxruntime = ledgerEntry('tool-onnxruntime');
    const ffmpeg = ledgerEntry('tool-ffmpeg');
    const phonemizer = ledgerEntry('tool-phonemizer');
    const espeakNg = ledgerEntry('tool-espeak-ng');

    expect(narration.model.runtime).toContain(kokoroOnnx.version ?? '');
    expect(narration.model.runtime).toContain(onnxruntime.version ?? '');
    expect(kokoroOnnx.licence).toBe('MIT');
    expect(onnxruntime.licence).toBe('MIT');

    for (const entry of [ffmpeg, phonemizer]) {
      expect(entry.distributionStatus).toBe('Local only — not redistributed');
      expect(dependencyDoc).toContain(entry.version ?? '');
      expect(narrationDoc).toContain(entry.version ?? '');
    }
    expect(ffmpeg.licence).toBe('GPLv3');
    expect(phonemizer.licence).toBe('GPLv3+');
    expect(espeakNg.version).toContain('0.2.4');
    expect(espeakNg.licence).toBe('GPLv3');
    expect(dependencyDoc).toContain('espeakng-loader');
    expect(dependencyDoc).toContain('0.2.4');
    expect(narrationDoc).toContain('espeakng-loader==0.2.4');
  });

  it('covers every required category and contains no external URLs', () => {
    expect(LICENCE_LEDGER.map((category) => category.id)).toEqual([...LICENCE_LEDGER_CATEGORY_IDS]);
    expect(ledgerCategory('fonts').entries.map((entry) => entry.id)).toEqual([
      'font-andika',
      'font-fredoka',
    ]);
    expect(validateLicenceLedger(LICENCE_LEDGER)).toEqual([]);
    expect(JSON.stringify(LICENCE_LEDGER)).not.toMatch(/https?:\/\//);
  });

  it('reports duplicate ids, missing fields, empty categories and external URLs', () => {
    const issues = validateLicenceLedger([
      {
        id: 'app-code',
        title: '',
        entries: [
          {
            id: 'entry',
            name: 'See www.example.com',
            scope: '',
            licence: 'MIT',
            provenance: '',
            distributionStatus: 'Bundled with the app',
          },
        ],
      },
      {
        id: 'app-code',
        title: 'Again',
        entries: [
          {
            id: 'entry',
            name: 'Copy',
            scope: 'Scope',
            licence: 'MIT',
            provenance: 'Somewhere',
            distributionStatus: 'Bundled with the app',
          },
        ],
      },
      { id: 'fonts', title: 'Fonts', entries: [] },
    ]);

    const joined = issues.join('\n');
    expect(joined).toContain('duplicate licence category id: app-code');
    expect(joined).toContain('duplicate licence entry id: entry');
    expect(joined).toContain('missing a title');
    expect(joined).toContain('missing a name, scope, licence or provenance');
    expect(joined).toContain('fonts has no entries');
    expect(joined).toContain('external URL');
    expect(validateLicenceLedger([])).toContain('licence ledger has no categories');
  });
});

describe('grown-ups narration disclosure sync', () => {
  it('matches the voice and model fields to the narration manifest', () => {
    const narration = loadNarrationManifest();

    expect(NARRATION_DISCLOSURE.voice).toBe(narration.voice);
    expect(NARRATION_DISCLOSURE.modelId).toBe(narration.model.id);
    expect(NARRATION_DISCLOSURE.modelVersion).toBe(narration.model.version);
    expect(NARRATION_DISCLOSURE.modelRevision).toBe(narration.model.revision);
    expect(NARRATION_DISCLOSURE.modelRuntime).toBe(narration.model.runtime);
    expect(NARRATION_DISCLOSURE.modelLicence).toBe(narration.model.license);
  });

  it('stays in step with the narration docs on voice approval', () => {
    const narrationDoc = readRepoFile('docs', 'audio', 'narration.md');
    const dependencyDoc = readRepoFile('docs', 'dependency-licenses.md');

    expect(narrationDoc).toContain(NARRATION_DISCLOSURE.voice);
    expect(narrationDoc).toContain(NARRATION_DISCLOSURE.modelRevision);
    expect(narrationDoc).toContain(NARRATION_DISCLOSURE.modelRuntime);
    expect(narrationDoc.toLowerCase()).toContain('pending human listening');
    expect(NARRATION_DISCLOSURE.voiceStatus.toLowerCase()).toContain('pending');
    expect(dependencyDoc).toContain('hexgrad/Kokoro-82M');
    expect(dependencyDoc).toContain(NARRATION_DISCLOSURE.modelVersion);
  });

  it('states the synthetic, locally generated nature of the voice', () => {
    expect(NARRATION_DISCLOSURE.isSynthetic).toBe(true);
    expect(NARRATION_DISCLOSURE.generatedLocally).toBe(true);
    expect(NARRATION_DISCLOSURE.humanRecording).toBe(false);
    expect(NARRATION_DISCLOSURE.summary).toMatch(/computer-generated/i);
    expect(NARRATION_DISCLOSURE.summary).toMatch(/not a recording of a person/i);
    expect(validateNarrationDisclosure(NARRATION_DISCLOSURE)).toEqual([]);
  });

  it('reports disclosures that hide the synthetic voice or duplicate facts', () => {
    const humanClaim = validateNarrationDisclosure({
      ...NARRATION_DISCLOSURE,
      isSynthetic: false,
      generatedLocally: false,
      humanRecording: true,
      summary: 'A person read this story aloud.',
      voice: '',
    });
    const humanJoined = humanClaim.join('\n');
    expect(humanJoined).toContain('missing a required field');
    expect(humanJoined).toContain('synthetic');
    expect(humanJoined).toContain('generated locally');
    expect(humanJoined).toContain('human recording');

    const duplicateFacts = validateNarrationDisclosure({
      ...NARRATION_DISCLOSURE,
      facts: [
        { label: 'Voice', value: 'af_heart' },
        { label: 'Voice', value: 'af_heart' },
      ],
    });
    expect(duplicateFacts.join('\n')).toContain('duplicate narration fact label: Voice');

    const blankFact = validateNarrationDisclosure({
      ...NARRATION_DISCLOSURE,
      facts: [{ label: 'Voice', value: '' }],
    });
    expect(blankFact).toContain('narration disclosure fact is missing a label or value');

    const noFacts = validateNarrationDisclosure({ ...NARRATION_DISCLOSURE, facts: [] });
    expect(noFacts).toContain('narration disclosure has no facts');
  });
});

describe('grown-ups privacy note sync', () => {
  it('names exactly the storage keys used by the app', () => {
    const expectedKeys = [
      'little-library.reader.progress',
      'little-library.reader.sound',
      'little-library.motion.calm.v1',
    ];

    expect(PRIVACY_NOTE.storageEntries.map((entry) => entry.storageKey)).toEqual(expectedKeys);
    expect(readRepoFile('src', 'lib', 'reader', 'progress.ts')).toContain(
      `'${expectedKeys[0] ?? ''}'`,
    );
    expect(readRepoFile('src', 'lib', 'reader', 'sound-preference.ts')).toContain(
      `'${expectedKeys[1] ?? ''}'`,
    );
    expect(readRepoFile('src', 'lib', 'motion', 'calm.ts')).toContain(`'${expectedKeys[2] ?? ''}'`);
  });

  it('states the no-accounts, no-ads and no-tracking promises', () => {
    const joined = [PRIVACY_NOTE.summary, ...PRIVACY_NOTE.statements, PRIVACY_NOTE.clearingNote]
      .join(' ')
      .toLowerCase();

    expect(joined).toContain('no accounts');
    expect(joined).toContain('no ads');
    expect(joined).toContain('no tracking');
    expect(joined).toContain('analytics');
    expect(joined).toContain('third-party');
    expect(joined).toContain('no server-side');
    expect(PRIVACY_NOTE.clearingNote.toLowerCase()).toContain('clearing');
    expect(PRIVACY_NOTE.clearingNote.toLowerCase()).toContain('browser');
    expect(validatePrivacyNote(PRIVACY_NOTE)).toEqual([]);
  });

  it('reports missing storage keys and empty statements', () => {
    const issues = validatePrivacyNote({
      ...PRIVACY_NOTE,
      statements: ['', 'No ads.'],
      storageEntries: PRIVACY_NOTE.storageEntries.slice(1),
    });

    const joined = issues.join('\n');
    expect(joined).toContain('empty statement');
    expect(joined).toContain('missing storage key: little-library.reader.progress');
  });
});

describe('grown-ups content validation', () => {
  it('validates the assembled content for the current library', () => {
    const content = buildGrownUpsContent([loadBookManifest()]);

    expect(validateGrownUpsContent(content)).toEqual([]);
    expect(content.narration).toBe(NARRATION_DISCLOSURE);
    expect(content.privacy).toBe(PRIVACY_NOTE);
    expect(content.licenceLedger).toBe(LICENCE_LEDGER);
  });

  it('reports a ledger that is missing a required category', () => {
    const content = buildGrownUpsContent([loadBookManifest()]);
    const issues = validateGrownUpsContent({
      ...content,
      licenceLedger: content.licenceLedger.slice(0, 2),
    });

    expect(issues.join('\n')).toContain('missing category: fonts');
    expect(issues.join('\n')).toContain('missing category: narration');
  });
});

describe('grown-ups documentation sync', () => {
  it('pins the narration voice, pending-approval status and model in docs/grown-ups.md', () => {
    const doc = readRepoFile('docs', 'grown-ups.md');

    expect(doc).toContain(NARRATION_DISCLOSURE.voice);
    expect(doc).toContain(NARRATION_DISCLOSURE.modelId);
    expect(doc).toContain('human listening approval is still');
    expect(doc).toContain('pending');
  });

  it('pins the three storage keys in docs/grown-ups.md', () => {
    const doc = readRepoFile('docs', 'grown-ups.md');

    expect(PRIVACY_NOTE.storageEntries).toHaveLength(3);
    for (const entry of PRIVACY_NOTE.storageEntries) {
      expect(doc).toContain(entry.storageKey);
    }
  });

  it('points readers at the ledger source, budgets and update path in docs/grown-ups.md', () => {
    const doc = readRepoFile('docs', 'grown-ups.md');

    expect(doc).toContain('LICENCE_LEDGER');
    expect(doc).toContain('src/lib/grown-ups/data.ts');
    expect(doc).toContain('Updating this page and its docs');
    expect(doc).toContain('96.40 KB gzip');
    expect(doc).toContain('7.38 KB gzip');
    expect(doc).toContain('70 entries');
    expect(doc).toContain('5,250,006');
  });

  it('discloses AI-generated illustrations consistently across docs and the ledger', () => {
    const grownUpsDoc = readRepoFile('docs', 'grown-ups.md');
    const dependencyDoc = readRepoFile('docs', 'dependency-licenses.md');
    const entry = ledgerEntry('story-art-illustrations');

    for (const doc of [grownUpsDoc, dependencyDoc]) {
      expect(doc).toContain('AI-generated at build time');
      expect(doc).toContain('Antigravity image-generator');
      expect(doc).toContain('Qwen-Image 2.1');
      expect(doc).toContain('no runtime AI calls');
      expect(doc).not.toMatch(/https?:\/\//);
    }
    expect(grownUpsDoc).toContain('Human final-art approval was granted on 2026-12-21');
    expect(entry.notes).toContain('final-art approval was granted at the merge gate on 2026-12-21');
  });
});
