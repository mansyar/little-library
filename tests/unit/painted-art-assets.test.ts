import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import sharp from 'sharp';
import { afterEach, describe, expect, it } from 'vitest';
import {
  PAINTED_ART_HEIGHT,
  PAINTED_ART_MAX_SCENE_BYTES,
  PAINTED_ART_MAX_TOTAL_BYTES,
  PAINTED_ART_WIDTH,
  expectedPaintedSceneKeys,
} from '../../src/lib/art/painted-art-schema.ts';
import {
  encodePaintedSceneWebp,
  main as optimizeMain,
  runOptimizePaintedArt,
} from '../../tools/assets/optimize-painted-art.ts';
import {
  paintedArtCheck,
  validatePaintedArtManifestAssets,
} from '../../tools/assets/validate-assets.ts';

const tempRoots: string[] = [];

afterEach(() => {
  for (const root of tempRoots.splice(0)) {
    rmSync(root, { force: true, recursive: true });
  }
});

function makeRoot(): string {
  const root = mkdtempSync(join(tmpdir(), 'little-library-painted-art-'));
  tempRoots.push(root);
  return root;
}

function writeRootFile(root: string, relativePath: string, contents: string | Buffer): void {
  const filePath = join(root, ...relativePath.split('/'));
  mkdirSync(dirname(filePath), { recursive: true });
  writeFileSync(filePath, contents);
}

function makePng(width: number, height: number): Buffer {
  const buffer = Buffer.alloc(33);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buffer, 0);
  buffer.writeUInt32BE(13, 8);
  buffer.write('IHDR', 12, 'ascii');
  buffer.writeUInt32BE(width, 16);
  buffer.writeUInt32BE(height, 20);
  return buffer;
}

function makeWebp(width: number, height: number, paddingBytes = 0): Buffer {
  const buffer = Buffer.alloc(30 + paddingBytes);
  buffer.write('RIFF', 0, 'ascii');
  buffer.writeUInt32LE(22, 4);
  buffer.write('WEBP', 8, 'ascii');
  buffer.write('VP8X', 12, 'ascii');
  buffer.writeUInt32LE(10, 16);
  buffer.writeUIntLE(width - 1, 24, 3);
  buffer.writeUIntLE(height - 1, 27, 3);
  return buffer;
}

interface FixtureScene {
  readonly sceneKey: string;
  readonly image: string;
  readonly width: number;
  readonly height: number;
  readonly master: string;
  readonly hotspot?: { placementId: string; label: string; x: number; y: number };
  readonly provenance?: { generator: string; generatedAt: string; source: string };
}

interface FixtureManifestScene {
  sceneKey: string;
  image: string;
  width: number;
  height: number;
  master: string;
  hotspot?: { placementId: string; label: string; x: number; y: number };
  overlay?: string;
  provenance: { generator: string; generatedAt: string; source: string };
}

interface FixtureManifest {
  schemaVersion: number;
  storyId: string;
  provenance: { generator: string; generatedAt: string; source: string };
  scenes: FixtureManifestScene[];
}

const SCENE_PROVENANCE = {
  generator: 'Qwen-Image 2.1 (GGUF, local ComfyUI build-time)',
  generatedAt: '2026-12-20',
  source: 'AI-generated for Little Library; no external links',
};

function sceneForSuffix(suffix: string): FixtureScene {
  return {
    sceneKey: `tortoise-and-hare-${suffix}`,
    image: `/art/tortoise-and-hare/${suffix}.webp`,
    width: PAINTED_ART_WIDTH,
    height: PAINTED_ART_HEIGHT,
    master: `docs/art/masters/tortoise-and-hare-${suffix}.png`,
    provenance: { ...SCENE_PROVENANCE },
    ...(suffix.startsWith('page-')
      ? {
          hotspot: {
            placementId: `hotspot-${suffix}`,
            label: `Hotspot for ${suffix}`,
            x: 400,
            y: 300,
          },
        }
      : {}),
  };
}

function makeManifest(scenes: readonly FixtureScene[]): FixtureManifest {
  return {
    schemaVersion: 1,
    storyId: 'tortoise-and-hare',
    provenance: {
      generator: 'AI build-time pipeline: Antigravity image-generator and Qwen-Image 2.1',
      generatedAt: '2026-12-20',
      source: 'AI-generated for Little Library; no external links',
    },
    scenes: scenes.map((scene) => {
      const entry: FixtureManifestScene = {
        sceneKey: scene.sceneKey,
        image: scene.image,
        width: scene.width,
        height: scene.height,
        master: scene.master,
        provenance: { ...(scene.provenance ?? SCENE_PROVENANCE) },
      };
      if (scene.hotspot !== undefined) {
        entry.hotspot = { ...scene.hotspot };
      }
      return entry;
    }),
  };
}

const MANIFEST_PATH = 'stories/tortoise-and-hare/art.json';

function createSyntheticFixture(
  scenes: readonly FixtureScene[] = [sceneForSuffix('page-3')],
): string {
  const root = makeRoot();
  writeRootFile(root, MANIFEST_PATH, `${JSON.stringify(makeManifest(scenes), null, 2)}\n`);
  for (const scene of scenes) {
    writeRootFile(root, scene.master, makePng(PAINTED_ART_WIDTH, PAINTED_ART_HEIGHT));
    writeRootFile(root, `public${scene.image}`, makeWebp(PAINTED_ART_WIDTH, PAINTED_ART_HEIGHT));
  }
  return root;
}

async function createOptimizerFixture(): Promise<string> {
  const root = makeRoot();
  writeRootFile(
    root,
    MANIFEST_PATH,
    `${JSON.stringify(makeManifest([sceneForSuffix('page-3')]), null, 2)}\n`,
  );
  const masterPath = join(root, 'docs/art/masters/tortoise-and-hare-page-3.png');
  mkdirSync(dirname(masterPath), { recursive: true });
  await sharp({
    create: {
      background: { b: 228, g: 243, r: 251 },
      channels: 3,
      height: PAINTED_ART_HEIGHT,
      width: PAINTED_ART_WIDTH,
    },
  })
    .png()
    .toFile(masterPath);
  return root;
}

function makeIo() {
  const logs: string[] = [];
  const errors: string[] = [];
  return {
    io: {
      error: (message: string) => errors.push(message),
      log: (message: string) => logs.push(message),
    },
    logs,
    errors,
  };
}

describe('painted art optimizer', () => {
  it('encodes byte-identical WebP derivatives from identical masters', async () => {
    const root = await createOptimizerFixture();
    const masterPath = join(root, 'docs/art/masters/tortoise-and-hare-page-3.png');
    const first = await encodePaintedSceneWebp(masterPath, {
      height: PAINTED_ART_HEIGHT,
      width: PAINTED_ART_WIDTH,
    });
    const second = await encodePaintedSceneWebp(masterPath, {
      height: PAINTED_ART_HEIGHT,
      width: PAINTED_ART_WIDTH,
    });
    expect(first.equals(second)).toBe(true);

    const metadata = await sharp(first).metadata();
    expect(metadata.format).toBe('webp');
    expect(metadata.width).toBe(PAINTED_ART_WIDTH);
    expect(metadata.height).toBe(PAINTED_ART_HEIGHT);
    expect(metadata.hasAlpha).toBe(false);
    expect(first.length).toBeLessThanOrEqual(PAINTED_ART_MAX_SCENE_BYTES);
  });

  it('writes deterministically, is idempotent and passes check mode after writing', async () => {
    const root = await createOptimizerFixture();
    const runtimePath = join(root, 'public/art/tortoise-and-hare/page-3.webp');

    const first = await runOptimizePaintedArt(root);
    expect(first).toEqual({
      changed: ['public/art/tortoise-and-hare/page-3.webp'],
      errors: [],
      files: 1,
      nonCanonical: [],
      ok: true,
    });
    const written = readFileSync(runtimePath);
    expect(written.length).toBeLessThanOrEqual(PAINTED_ART_MAX_SCENE_BYTES);

    const second = await runOptimizePaintedArt(root);
    expect(second).toEqual({
      changed: [],
      errors: [],
      files: 1,
      nonCanonical: [],
      ok: true,
    });
    expect(readFileSync(runtimePath).equals(written)).toBe(true);

    const check = await runOptimizePaintedArt(root, { check: true });
    expect(check).toEqual({
      changed: [],
      errors: [],
      files: 1,
      nonCanonical: [],
      ok: true,
    });
  });

  it('reports stale or missing WebPs in check mode without writing', async () => {
    const root = await createOptimizerFixture();
    const runtimePath = join(root, 'public/art/tortoise-and-hare/page-3.webp');
    const missingCheck = await runOptimizePaintedArt(root, { check: true });
    expect(missingCheck.ok).toBe(false);
    expect(missingCheck.nonCanonical).toEqual(['public/art/tortoise-and-hare/page-3.webp']);
    expect(missingCheck.changed).toEqual([]);

    writeRootFile(root, 'public/art/tortoise-and-hare/page-3.webp', Buffer.from('stale-bytes'));
    const staleCheck = await runOptimizePaintedArt(root, { check: true });
    expect(staleCheck.ok).toBe(false);
    expect(staleCheck.nonCanonical).toEqual(['public/art/tortoise-and-hare/page-3.webp']);
    expect(readFileSync(runtimePath, 'utf8')).toBe('stale-bytes');
  });

  it('computes all derivatives before writing and writes nothing when any scene fails', async () => {
    const root = makeRoot();
    const scenes = [sceneForSuffix('page-3'), sceneForSuffix('page-4')];
    writeRootFile(root, MANIFEST_PATH, JSON.stringify(makeManifest(scenes)));
    const goodMaster = join(root, 'docs/art/masters/tortoise-and-hare-page-3.png');
    mkdirSync(dirname(goodMaster), { recursive: true });
    await sharp({
      create: {
        background: { b: 228, g: 243, r: 251 },
        channels: 3,
        height: PAINTED_ART_HEIGHT,
        width: PAINTED_ART_WIDTH,
      },
    })
      .png()
      .toFile(goodMaster);
    writeRootFile(root, 'docs/art/masters/tortoise-and-hare-page-4.png', 'not-a-png');

    const result = await runOptimizePaintedArt(root);
    expect(result.ok).toBe(false);
    expect(result.changed).toEqual([]);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]).toContain('tortoise-and-hare-page-4');
    expect(result.nonCanonical).toContain('public/art/tortoise-and-hare/page-3.webp');
  });

  it('rejects masters with mismatched dimensions and invalid manifests', async () => {
    const root = makeRoot();
    writeRootFile(root, MANIFEST_PATH, JSON.stringify(makeManifest([sceneForSuffix('page-3')])));
    const masterPath = join(root, 'docs/art/masters/tortoise-and-hare-page-3.png');
    mkdirSync(dirname(masterPath), { recursive: true });
    await sharp({
      create: {
        background: { b: 228, g: 243, r: 251 },
        channels: 3,
        height: 800,
        width: 1280,
      },
    })
      .png()
      .toFile(masterPath);
    const wrongSize = await runOptimizePaintedArt(root);
    expect(wrongSize.ok).toBe(false);
    expect(wrongSize.errors.join('\n')).toContain('master is 1280x800, expected 1600x1000');

    const invalidRoot = makeRoot();
    writeRootFile(invalidRoot, MANIFEST_PATH, '{ not-json');
    const invalid = await runOptimizePaintedArt(invalidRoot);
    expect(invalid.ok).toBe(false);
    expect(invalid.errors.join('\n')).toContain('is not valid JSON');

    const schemaRoot = makeRoot();
    writeRootFile(schemaRoot, MANIFEST_PATH, JSON.stringify({ schemaVersion: 2 }));
    const schemaInvalid = await runOptimizePaintedArt(schemaRoot);
    expect(schemaInvalid.ok).toBe(false);
    expect(schemaInvalid.errors.join('\n')).toContain('schemaVersion');
  });

  it('supports CLI write/check modes, help and invalid arguments', async () => {
    const root = await createOptimizerFixture();

    const checkBefore = makeIo();
    expect(
      await optimizeMain(['node', 'optimize-painted-art.ts', root, '--check'], checkBefore.io),
    ).toBe(1);
    expect(checkBefore.errors.join('\n')).toContain('Stale or missing painted art WebPs (1)');
    expect(checkBefore.errors.join('\n')).toContain('public/art/tortoise-and-hare/page-3.webp');

    const write = makeIo();
    expect(await optimizeMain(['node', 'optimize-painted-art.ts', root], write.io)).toBe(0);
    expect(write.logs).toEqual(['Optimized 1 of 1 painted art WebP(s).']);

    const upToDate = makeIo();
    expect(await optimizeMain(['node', 'optimize-painted-art.ts', root], upToDate.io)).toBe(0);
    expect(upToDate.logs).toEqual(['All 1 painted art WebPs are up to date.']);

    const checkAfter = makeIo();
    expect(
      await optimizeMain(['node', 'optimize-painted-art.ts', root, '--check'], checkAfter.io),
    ).toBe(0);
    expect(checkAfter.logs).toEqual(['All 1 painted art WebPs match their masters.']);

    const help = makeIo();
    expect(await optimizeMain(['node', 'optimize-painted-art.ts', '--help'], help.io)).toBe(0);
    expect(help.logs[0]).toContain('Usage: node tools/assets/optimize-painted-art.ts');

    const badArgs = makeIo();
    expect(await optimizeMain(['node', 'optimize-painted-art.ts', '--nope'], badArgs.io)).toBe(1);
    expect(badArgs.errors[0]).toContain('Unknown or extra arguments');
  }, 30_000);
});

describe('painted art asset validator', () => {
  it('passes a complete 11-scene fixture and keeps base validation permissive for partial fixtures', () => {
    const suffixes = expectedPaintedSceneKeys('tortoise-and-hare').map((key) =>
      key.replace('tortoise-and-hare-', ''),
    );
    const completeRoot = createSyntheticFixture(suffixes.map((suffix) => sceneForSuffix(suffix)));
    expect(paintedArtCheck.run(completeRoot)).toEqual([]);
    expect(validatePaintedArtManifestAssets(completeRoot, { requireComplete: true })).toEqual([]);

    const partialRoot = createSyntheticFixture();
    expect(validatePaintedArtManifestAssets(partialRoot)).toEqual([]);
    expect(paintedArtCheck.run(partialRoot).join('\n')).toContain(
      'missing required scene "tortoise-and-hare-library"',
    );
    expect(
      validatePaintedArtManifestAssets(partialRoot, { requireComplete: true }).join('\n'),
    ).toContain('missing required scene "tortoise-and-hare-library"');
  });

  it('reports missing manifests, invalid JSON and schema-invalid manifests', () => {
    const emptyRoot = makeRoot();
    expect(validatePaintedArtManifestAssets(emptyRoot)).toEqual([
      'missing painted art manifest (expected stories/<story-id>/art.json)',
    ]);

    const badJsonRoot = createSyntheticFixture();
    writeRootFile(badJsonRoot, MANIFEST_PATH, '{ nope');
    expect(validatePaintedArtManifestAssets(badJsonRoot).join('\n')).toContain(
      'painted art manifest stories/tortoise-and-hare/art.json is not valid JSON',
    );

    const badSceneRoot = createSyntheticFixture();
    const manifest = makeManifest([sceneForSuffix('page-3')]);
    const badScene = manifest.scenes[0];
    if (badScene === undefined) throw new Error('Fixture scene missing');
    badScene.image = '/art/tortoise-and-hare/page-3.png';
    writeRootFile(badSceneRoot, MANIFEST_PATH, JSON.stringify(manifest));
    expect(validatePaintedArtManifestAssets(badSceneRoot).join('\n')).toContain(
      'must point to a .webp derivative file',
    );

    const wrongDimsRoot = createSyntheticFixture();
    const wrongDims = makeManifest([sceneForSuffix('page-3')]);
    const wrongDimsScene = wrongDims.scenes[0];
    if (wrongDimsScene === undefined) throw new Error('Fixture scene missing');
    wrongDimsScene.width = 1280;
    writeRootFile(wrongDimsRoot, MANIFEST_PATH, JSON.stringify(wrongDims));
    expect(validatePaintedArtManifestAssets(wrongDimsRoot).join('\n')).toContain(
      'width must be 1600 (found 1280)',
    );
  });

  it('reports missing masters and runtime WebPs plus invalid image files and dimensions', () => {
    const missingMasterRoot = createSyntheticFixture();
    rmSync(join(missingMasterRoot, 'docs/art/masters/tortoise-and-hare-page-3.png'));
    expect(validatePaintedArtManifestAssets(missingMasterRoot)).toContain(
      'painted art scene "tortoise-and-hare-page-3" (stories/tortoise-and-hare/art.json): missing PNG master docs/art/masters/tortoise-and-hare-page-3.png',
    );

    const missingWebpRoot = createSyntheticFixture();
    rmSync(join(missingWebpRoot, 'public/art/tortoise-and-hare/page-3.webp'));
    expect(validatePaintedArtManifestAssets(missingWebpRoot)).toContain(
      'painted art scene "tortoise-and-hare-page-3" (stories/tortoise-and-hare/art.json): missing runtime WebP public/art/tortoise-and-hare/page-3.webp (run pnpm optimize:art)',
    );

    const corruptImagesRoot = createSyntheticFixture();
    writeRootFile(corruptImagesRoot, 'docs/art/masters/tortoise-and-hare-page-3.png', 'not-png');
    writeRootFile(corruptImagesRoot, 'public/art/tortoise-and-hare/page-3.webp', 'not-webp');
    const corruptErrors = validatePaintedArtManifestAssets(corruptImagesRoot).join('\n');
    expect(corruptErrors).toContain('is not a valid PNG file');
    expect(corruptErrors).toContain('is not a valid WebP file');

    const wrongMasterDimsRoot = createSyntheticFixture();
    writeRootFile(
      wrongMasterDimsRoot,
      'docs/art/masters/tortoise-and-hare-page-3.png',
      makePng(800, 600),
    );
    writeRootFile(
      wrongMasterDimsRoot,
      'public/art/tortoise-and-hare/page-3.webp',
      makeWebp(1280, 800),
    );
    const wrongDimsErrors = validatePaintedArtManifestAssets(wrongMasterDimsRoot).join('\n');
    expect(wrongDimsErrors).toContain(
      'master docs/art/masters/tortoise-and-hare-page-3.png is 800x600, expected 1600x1000',
    );
    expect(wrongDimsErrors).toContain(
      'runtime WebP public/art/tortoise-and-hare/page-3.webp is 1280x800, expected 1600x1000',
    );
  });

  it('rejects over-budget scene files and over-budget totals', () => {
    const overBudgetRoot = createSyntheticFixture();
    writeRootFile(
      overBudgetRoot,
      'public/art/tortoise-and-hare/page-3.webp',
      makeWebp(PAINTED_ART_WIDTH, PAINTED_ART_HEIGHT, PAINTED_ART_MAX_SCENE_BYTES),
    );
    const sceneErrors = validatePaintedArtManifestAssets(overBudgetRoot);
    expect(
      sceneErrors.some(
        (error) =>
          error.includes('exceeds the 450 KB budget') &&
          error.includes(String(PAINTED_ART_MAX_SCENE_BYTES)),
      ),
    ).toBe(true);

    const totalOverRoot = makeRoot();
    const suffixes = expectedPaintedSceneKeys('tortoise-and-hare').map((key) =>
      key.replace('tortoise-and-hare-', ''),
    );
    const scenes = suffixes.map((suffix) => sceneForSuffix(suffix));
    writeRootFile(totalOverRoot, MANIFEST_PATH, JSON.stringify(makeManifest(scenes)));
    const perScenePadding = 430 * 1024;
    for (const scene of scenes) {
      writeRootFile(totalOverRoot, scene.master, makePng(PAINTED_ART_WIDTH, PAINTED_ART_HEIGHT));
      writeRootFile(
        totalOverRoot,
        `public${scene.image}`,
        makeWebp(PAINTED_ART_WIDTH, PAINTED_ART_HEIGHT, perScenePadding),
      );
    }
    expect(scenes.length * (30 + perScenePadding)).toBeGreaterThan(PAINTED_ART_MAX_TOTAL_BYTES);
    const totalErrors = validatePaintedArtManifestAssets(totalOverRoot);
    expect(totalErrors.some((error) => error.includes('exceeds the 4.5 MB budget'))).toBe(true);
    expect(totalErrors.some((error) => error.includes('450 KB budget'))).toBe(false);
  });

  it('validates structured provenance and rejects external links', () => {
    const externalLinkRoot = createSyntheticFixture();
    const manifest = makeManifest([sceneForSuffix('page-3')]);
    manifest.provenance.source = 'See https://example.com/art for provenance';
    writeRootFile(externalLinkRoot, MANIFEST_PATH, JSON.stringify(manifest));
    expect(validatePaintedArtManifestAssets(externalLinkRoot)).toContain(
      'painted art manifest stories/tortoise-and-hare/art.json: provenance must not contain external links',
    );

    const badDateRoot = createSyntheticFixture();
    const badDate = makeManifest([sceneForSuffix('page-3')]);
    badDate.provenance.generatedAt = '2026-13-40';
    writeRootFile(badDateRoot, MANIFEST_PATH, JSON.stringify(badDate));
    expect(validatePaintedArtManifestAssets(badDateRoot).join('\n')).toContain(
      'must be a valid calendar date',
    );

    const sceneLinkRoot = createSyntheticFixture();
    const sceneLink = makeManifest([sceneForSuffix('page-3')]);
    const sceneLinkScene = sceneLink.scenes[0];
    if (sceneLinkScene === undefined) throw new Error('Fixture scene missing');
    sceneLinkScene.provenance.generator = 'See https://example.com/art';
    writeRootFile(sceneLinkRoot, MANIFEST_PATH, JSON.stringify(sceneLink));
    expect(validatePaintedArtManifestAssets(sceneLinkRoot)).toContain(
      'painted art scene "tortoise-and-hare-page-3" (stories/tortoise-and-hare/art.json): provenance must not contain external links',
    );
  });

  it('reports missing required scenes and missing Story Page 1-8 anchors when complete validation is on', () => {
    const sparseRoot = createSyntheticFixture([sceneForSuffix('page-3')]);
    const sparseErrors = validatePaintedArtManifestAssets(sparseRoot, { requireComplete: true });
    expect(sparseErrors).toContain(
      'painted art manifest stories/tortoise-and-hare/art.json: missing required scene "tortoise-and-hare-page-1"',
    );

    const completeRoot = makeRoot();
    const suffixes = expectedPaintedSceneKeys('tortoise-and-hare').map((key) =>
      key.replace('tortoise-and-hare-', ''),
    );
    const scenes: FixtureScene[] = suffixes.map((suffix) => {
      const scene = sceneForSuffix(suffix);
      if (suffix === 'page-6') {
        return {
          height: scene.height,
          image: scene.image,
          master: scene.master,
          provenance: scene.provenance,
          sceneKey: scene.sceneKey,
          width: scene.width,
        };
      }
      return scene;
    });
    writeRootFile(completeRoot, MANIFEST_PATH, JSON.stringify(makeManifest(scenes)));
    for (const scene of scenes) {
      writeRootFile(completeRoot, scene.master, makePng(PAINTED_ART_WIDTH, PAINTED_ART_HEIGHT));
      writeRootFile(
        completeRoot,
        `public${scene.image}`,
        makeWebp(PAINTED_ART_WIDTH, PAINTED_ART_HEIGHT),
      );
    }
    expect(validatePaintedArtManifestAssets(completeRoot, { requireComplete: true })).toEqual([
      'painted art manifest stories/tortoise-and-hare/art.json: scene "tortoise-and-hare-page-6" is missing a Story Page hotspot anchor',
    ]);
  });
});
