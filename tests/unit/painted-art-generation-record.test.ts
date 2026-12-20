import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

interface GenerationPromptScene {
  readonly sceneKey: string;
  readonly generator: string;
  readonly generatedAt: string;
  readonly prompt: string;
  readonly fullPrompt: string;
  readonly seed: number | string;
  readonly settings:
    | string
    | {
        readonly steps: number;
        readonly cfg: number;
        readonly samplerName: string;
        readonly scheduler: string;
        readonly width: number;
        readonly height: number;
        readonly resolution?: number;
        readonly negativePrompt: string;
        readonly referenceResolution: number;
        readonly styleReference: boolean;
        readonly referenceImage: string;
        readonly lora: string;
      };
  readonly styleReference: boolean | string;
  readonly masterPath: string;
  readonly masterBytes: number;
  readonly masterSha256: string;
}

interface GenerationPromptRecord {
  readonly schemaVersion: number;
  readonly storyId: string;
  readonly generatedAt: string;
  readonly sharedPromptPieces: {
    readonly prefix: string;
    readonly style: string;
    readonly referenceNote: string;
  };
  readonly qwenImage21Runtime: {
    readonly comfyUIVersion: string;
    readonly models: readonly {
      readonly file: string;
      readonly bytes: number;
      readonly sha256: string;
    }[];
    readonly workflowJsonFiles: readonly string[];
  };
  readonly masters: readonly {
    readonly scene: string;
    readonly sceneKey: string;
    readonly masterPath: string;
    readonly width: number;
    readonly height: number;
    readonly masterBytes: number;
    readonly masterSha256: string;
    readonly runtimeWebpPath: string;
    readonly runtimeWebpBytes: number;
    readonly runtimeWebpSha256: string;
  }[];
  readonly scenes: Readonly<Record<string, GenerationPromptScene>>;
}

const ROOT = process.cwd();
const RECORD_JSON_PATH = 'docs/art/painted-art-generation-prompts.json';
const RECORD_DOC_PATH = 'docs/art/painted-art-generation.md';
const EXPECTED_SCENES = [
  'library',
  'cover',
  'page-1',
  'page-2',
  'page-3',
  'page-4',
  'page-5',
  'page-6',
  'page-7',
  'page-8',
  'end',
] as const;

function readRepoFile(relativePath: string): string {
  return readFileSync(join(ROOT, relativePath), 'utf8');
}

function sha256(relativePath: string): string {
  return createHash('sha256')
    .update(readFileSync(join(ROOT, relativePath)))
    .digest('hex');
}

function loadRecord(): GenerationPromptRecord {
  return JSON.parse(readRepoFile(RECORD_JSON_PATH)) as GenerationPromptRecord;
}

describe('painted art generation method record', () => {
  it('inventories all 11 masters with verified dimensions, byte sizes, hashes and runtime WebPs', () => {
    const record = loadRecord();
    const doc = readRepoFile(RECORD_DOC_PATH);
    expect(record.schemaVersion).toBe(1);
    expect(record.storyId).toBe('tortoise-and-hare');
    expect(record.generatedAt).toBe('2026-12-20');
    expect(record.masters).toHaveLength(11);
    expect(record.masters.map((master) => master.scene).toSorted()).toEqual(
      [...EXPECTED_SCENES].toSorted(),
    );

    for (const master of record.masters) {
      const masterAbsolute = join(ROOT, master.masterPath);
      expect(existsSync(masterAbsolute)).toBe(true);
      expect(statSync(masterAbsolute).size).toBe(master.masterBytes);
      expect(sha256(master.masterPath)).toBe(master.masterSha256);
      expect(master.masterSha256).toMatch(/^[0-9a-f]{64}$/);
      expect(master.width).toBe(1600);
      expect(master.height).toBe(1000);
      expect(master.masterPath).toBe(`docs/art/masters/tortoise-and-hare-${master.scene}.png`);
      expect(master.runtimeWebpPath).toBe(`public/art/tortoise-and-hare/${master.scene}.webp`);

      const webpAbsolute = join(ROOT, master.runtimeWebpPath);
      expect(existsSync(webpAbsolute)).toBe(true);
      expect(statSync(webpAbsolute).size).toBe(master.runtimeWebpBytes);
      expect(sha256(master.runtimeWebpPath)).toBe(master.runtimeWebpSha256);

      expect(doc).toContain(master.masterPath);
      expect(doc).toContain(master.masterSha256);
      expect(doc).toContain(master.masterBytes.toLocaleString('en-US'));
      expect(doc).toContain(master.runtimeWebpPath);
      expect(doc).toContain(master.runtimeWebpSha256);
    }
  });

  it('records known Qwen-Image 2.1 prompts/seeds/settings and marks Antigravity spike unknowns honestly', () => {
    const record = loadRecord();
    expect(Object.keys(record.scenes)).toEqual([...EXPECTED_SCENES]);

    for (const scene of ['page-3', 'page-7'] as const) {
      const entry = record.scenes[scene];
      if (entry === undefined) {
        throw new Error(`Missing generation record scene ${scene}`);
      }
      expect(entry.generator).toBe('Antigravity image-generator (Nano Banana Gemini image model)');
      expect(entry.generatedAt).toBe('2026-12-20');
      expect(entry.prompt).toMatch(/unknown \/ not captured/);
      expect(entry.fullPrompt).toMatch(/unknown \/ not captured/);
      expect(String(entry.seed)).toMatch(/unknown \/ not captured/);
      expect(String(entry.settings)).toMatch(/unknown \/ not captured/);
      expect(entry.masterSha256).toBe(
        record.masters.find((master) => master.scene === scene)?.masterSha256,
      );
    }

    const qwenSequences = [
      'library',
      'cover',
      'page-1',
      'page-2',
      'page-4',
      'page-5',
      'page-6',
      'page-8',
      'end',
    ] as const;
    for (const scene of qwenSequences) {
      const entry = record.scenes[scene];
      if (entry === undefined) {
        throw new Error(`Missing generation record scene ${scene}`);
      }
      expect(entry.generator).toBe('Qwen-Image 2.1 (GGUF, local ComfyUI build-time)');
      expect(entry.generatedAt).toBe('2026-12-20');
      expect(entry.prompt.length).toBeGreaterThan(80);
      expect(entry.fullPrompt.startsWith(record.sharedPromptPieces.prefix)).toBe(true);
      expect(entry.fullPrompt).toContain(record.sharedPromptPieces.style);
      expect(typeof entry.seed).toBe('number');
      expect(Number.isInteger(entry.seed)).toBe(true);
      expect(entry.styleReference).toBe(scene !== 'cover');
      expect(typeof entry.settings).toBe('object');
      if (typeof entry.settings === 'string') {
        throw new Error(`Expected Qwen settings object for ${scene}`);
      }
      expect(entry.settings.steps).toBe(25);
      expect(entry.settings.cfg).toBe(1);
      expect(entry.settings.samplerName).toBe('euler');
      expect(entry.settings.scheduler).toBe('simple');
      expect(entry.settings.width).toBe(1280);
      expect(entry.settings.height).toBe(800);
      expect(entry.settings.referenceResolution).toBe(1024);
      expect(entry.settings.negativePrompt).toBe('');
      expect(entry.settings.lora).toBe('none used');
      const usesReference = scene !== 'cover';
      expect(entry.settings.styleReference).toBe(usesReference);
      expect(entry.settings.referenceImage.includes('painted-ref.png')).toBe(usesReference);
      expect(entry.settings.referenceImage.includes('none')).toBe(!usesReference);
      expect(entry.fullPrompt.includes(record.sharedPromptPieces.referenceNote)).toBe(
        usesReference,
      );
    }
  });

  it('keeps model hashes, workflow examples and downstream determinism statements in sync', () => {
    const record = loadRecord();
    const doc = readRepoFile(RECORD_DOC_PATH);
    expect(record.qwenImage21Runtime.models).toHaveLength(3);
    for (const model of record.qwenImage21Runtime.models) {
      expect(model.file.length).toBeGreaterThan(0);
      expect(model.sha256).toMatch(/^[0-9a-f]{64}$/);
      expect(doc).toContain(model.file);
      expect(doc).toContain(model.sha256);
      expect(doc).toContain(model.bytes.toLocaleString('en-US'));
    }
    expect(record.qwenImage21Runtime.comfyUIVersion).toBe('0.38.2');

    const withReferencePath = 'docs/art/qwen-image-2.1-painted-with-reference.api.json';
    const textOnlyPath = 'docs/art/qwen-image-2.1-painted-text-only.api.json';
    expect(record.qwenImage21Runtime.workflowJsonFiles).toEqual([withReferencePath, textOnlyPath]);
    for (const path of record.qwenImage21Runtime.workflowJsonFiles) {
      expect(existsSync(join(ROOT, path))).toBe(true);
      expect(doc).toContain(`./${path.split('/').at(-1)}`);
    }

    const withReference = JSON.parse(readRepoFile(withReferencePath)) as {
      prompt: Record<string, { class_type: string; inputs: Record<string, unknown> }>;
    };
    expect(withReference.prompt['1']?.class_type).toBe('UnetLoaderGGUF');
    expect(withReference.prompt['4']?.inputs['images.image_1']).toEqual(['9', 0]);
    expect(withReference.prompt['9']?.class_type).toBe('LoadImage');
    expect(withReference.prompt['6']?.inputs.seed).toBe(record.scenes['page-1']?.seed);
    expect(withReference.prompt['6']?.inputs.steps).toBe(25);
    expect(withReference.prompt['6']?.inputs.cfg).toBe(1);
    expect(withReference.prompt['6']?.inputs.sampler_name).toBe('euler');
    expect(withReference.prompt['6']?.inputs.scheduler).toBe('simple');

    const textOnly = JSON.parse(readRepoFile(textOnlyPath)) as {
      prompt: Record<string, { class_type: string; inputs: Record<string, unknown> }>;
    };
    expect(textOnly.prompt['4']?.inputs.images).toEqual({});
    expect(textOnly.prompt['9']).toBeUndefined();
    expect(textOnly.prompt['6']?.inputs.seed).toBe(record.scenes['cover']?.seed);

    for (const phrase of [
      'source of truth',
      'non-deterministic',
      'not bit-reproducible',
      'deterministic and reproducible',
      'unknown / not captured',
      'pnpm optimize:art',
      'pnpm validate:assets',
      'pnpm review:art',
      'pnpm verify:full',
      '/prompt',
    ]) {
      expect(doc).toContain(phrase);
    }
    for (const relativeLink of [
      './painted-art.md',
      './style-bible.md',
      './asset-conventions.md',
      './fidelity-checklist.md',
      './painted-art-generation-prompts.json',
      './qwen-image-2.1-painted-with-reference.api.json',
      './qwen-image-2.1-painted-text-only.api.json',
      '../../stories/tortoise-and-hare/art.json',
    ]) {
      expect(doc).toContain(relativeLink);
    }
    for (const docPath of [
      'docs/art/painted-art.md',
      'docs/art/fidelity-checklist.md',
      'docs/art/asset-conventions.md',
      'README.md',
    ]) {
      expect(readRepoFile(docPath)).toContain('painted-art-generation.md');
    }
  });
});
