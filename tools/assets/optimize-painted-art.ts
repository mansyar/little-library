import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';
import {
  validatePaintedArtManifestInput,
  type PaintedArtScene,
} from '../../src/lib/art/painted-art-schema.ts';

export const PAINTED_ART_STORIES_ROOT = 'stories';
export const PAINTED_ART_PUBLIC_ROOT = 'public';
export const PAINTED_ART_WEBP_OPTIONS = {
  effort: 6,
  quality: 82,
  smartSubsample: false,
} as const;

export interface PaintedArtOptimizeCliIo {
  log: (message: string) => void;
  error: (message: string) => void;
}

export interface PaintedArtOptimizeResult {
  ok: boolean;
  files: number;
  changed: string[];
  nonCanonical: string[];
  errors: string[];
}

interface PaintedArtSceneTarget {
  readonly manifestRelativePath: string;
  readonly sceneKey: string;
  readonly scene: PaintedArtScene;
  readonly runtimeRelativePath: string;
  readonly runtimeAbsolutePath: string;
  readonly masterAbsolutePath: string;
}

interface EncodedScene {
  readonly target: PaintedArtSceneTarget;
  readonly bytes: Buffer;
}

function toPosixPath(value: string): string {
  return value.split(path.sep).join('/');
}

function findManifestPaths(root: string): string[] {
  const storiesRoot = path.join(root, PAINTED_ART_STORIES_ROOT);
  if (!fs.existsSync(storiesRoot)) {
    return [];
  }
  const entries = fs
    .readdirSync(storiesRoot, { withFileTypes: true })
    .toSorted((left, right) => left.name.localeCompare(right.name, 'en'));
  const manifests: string[] = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) {
      continue;
    }
    const relative = `${PAINTED_ART_STORIES_ROOT}/${entry.name}/art.json`;
    if (fs.existsSync(path.join(root, relative))) {
      manifests.push(relative);
    }
  }
  return manifests;
}

function collectSceneTargets(root: string): {
  readonly targets: PaintedArtSceneTarget[];
  readonly errors: string[];
} {
  const manifestPaths = findManifestPaths(root);
  if (manifestPaths.length === 0) {
    return {
      targets: [],
      errors: ['No painted art manifests found under stories/*/art.json'],
    };
  }

  const targets: PaintedArtSceneTarget[] = [];
  const errors: string[] = [];
  const seenRuntimePaths = new Map<string, string>();

  for (const manifestRelativePath of manifestPaths) {
    const manifestPath = path.join(root, ...manifestRelativePath.split('/'));
    let parsed: unknown;
    try {
      parsed = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as unknown;
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      errors.push(`${manifestRelativePath}: is not valid JSON (${detail})`);
      continue;
    }

    const issues = validatePaintedArtManifestInput(parsed);
    if (issues.length > 0) {
      for (const issue of issues) {
        errors.push(`${manifestRelativePath}: ${issue}`);
      }
      continue;
    }

    const manifest = parsed as {
      readonly scenes: readonly PaintedArtScene[];
    };
    for (const scene of manifest.scenes) {
      const runtimeRelativePath = `${PAINTED_ART_PUBLIC_ROOT}${scene.image}`;
      const runtimeAbsolutePath = path.join(
        root,
        PAINTED_ART_PUBLIC_ROOT,
        ...scene.image.slice(1).split('/'),
      );
      const owner = seenRuntimePaths.get(runtimeRelativePath);
      if (owner !== undefined) {
        errors.push(
          `scene "${scene.sceneKey}" (${manifestRelativePath}) reuses runtime image ${runtimeRelativePath} already declared by "${owner}"`,
        );
        continue;
      }
      seenRuntimePaths.set(runtimeRelativePath, scene.sceneKey);
      targets.push({
        manifestRelativePath,
        sceneKey: scene.sceneKey,
        scene,
        runtimeRelativePath,
        runtimeAbsolutePath,
        masterAbsolutePath: path.join(root, ...scene.master.split('/')),
      });
    }
  }

  return { targets, errors };
}

/**
 * Deterministically encodes one painted master PNG into its runtime WebP
 * derivative. The master dimensions must match the manifest exactly; metadata
 * is stripped and fixed encoder options keep repeated runs byte-identical.
 */
export async function encodePaintedSceneWebp(
  masterAbsolutePath: string,
  scene: Pick<PaintedArtScene, 'width' | 'height'>,
  label = 'painted scene',
): Promise<Buffer> {
  if (!fs.existsSync(masterAbsolutePath) || !fs.statSync(masterAbsolutePath).isFile()) {
    throw new Error(`${label}: missing master PNG ${toPosixPath(masterAbsolutePath)}`);
  }
  let metadata: sharp.Metadata;
  try {
    metadata = await sharp(masterAbsolutePath, { failOn: 'error' }).metadata();
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`${label}: cannot read master PNG (${detail})`, { cause: error });
  }
  if (metadata.format !== 'png') {
    throw new Error(`${label}: master must be a PNG (found ${metadata.format ?? 'unknown'})`);
  }
  if (metadata.width !== scene.width || metadata.height !== scene.height) {
    throw new Error(
      `${label}: master is ${metadata.width ?? 0}x${metadata.height ?? 0}, expected ${scene.width}x${scene.height}`,
    );
  }

  try {
    return await sharp(masterAbsolutePath, { failOn: 'error' })
      .removeAlpha()
      .webp(PAINTED_ART_WEBP_OPTIONS)
      .toBuffer();
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`${label}: failed to encode WebP (${detail})`, { cause: error });
  }
}

/**
 * Computes every painted WebP derivative in memory before writing anything.
 * In check mode, missing or byte-mismatched derivatives are reported without
 * writing so verification catches stale or non-deterministic output.
 */
export async function runOptimizePaintedArt(
  root = process.cwd(),
  options: { check?: boolean } = {},
): Promise<PaintedArtOptimizeResult> {
  const resolvedRoot = path.resolve(root);
  const { targets, errors } = collectSceneTargets(resolvedRoot);

  const encoded: EncodedScene[] = [];
  for (const target of targets) {
    try {
      const bytes = await encodePaintedSceneWebp(
        target.masterAbsolutePath,
        target.scene,
        `${target.manifestRelativePath} scene "${target.sceneKey}"`,
      );
      encoded.push({ bytes, target });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      errors.push(message);
    }
  }

  if (errors.length > 0) {
    return {
      ok: false,
      files: targets.length,
      changed: [],
      nonCanonical: encoded
        .filter(({ target, bytes }) => {
          if (!fs.existsSync(target.runtimeAbsolutePath)) {
            return true;
          }
          return !fs.readFileSync(target.runtimeAbsolutePath).equals(bytes);
        })
        .map(({ target }) => target.runtimeRelativePath),
      errors,
    };
  }

  const changedEncoded = encoded.filter(({ target, bytes }) => {
    if (!fs.existsSync(target.runtimeAbsolutePath)) {
      return true;
    }
    return !fs.readFileSync(target.runtimeAbsolutePath).equals(bytes);
  });

  if (options.check) {
    const nonCanonical = changedEncoded.map(({ target }) => target.runtimeRelativePath);
    return {
      ok: nonCanonical.length === 0,
      files: encoded.length,
      changed: [],
      nonCanonical,
      errors: [],
    };
  }

  for (const { target, bytes } of changedEncoded) {
    fs.mkdirSync(path.dirname(target.runtimeAbsolutePath), { recursive: true });
    fs.writeFileSync(target.runtimeAbsolutePath, bytes);
  }

  return {
    ok: true,
    files: encoded.length,
    changed: changedEncoded.map(({ target }) => target.runtimeRelativePath),
    nonCanonical: [],
    errors: [],
  };
}

const USAGE = 'Usage: node tools/assets/optimize-painted-art.ts [root] [--check]';

export async function main(
  argv: readonly string[] = process.argv,
  io: PaintedArtOptimizeCliIo = { error: console.error, log: console.log },
): Promise<number> {
  const args = argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) {
    io.log(USAGE);
    return 0;
  }
  const unknownFlags = args.filter((arg) => arg.startsWith('-') && arg !== '--check');
  const positionals = args.filter((arg) => !arg.startsWith('-'));
  if (unknownFlags.length > 0 || positionals.length > 1) {
    io.error(`Unknown or extra arguments. ${USAGE}`);
    return 1;
  }
  const check = args.includes('--check');
  const root = path.resolve(positionals[0] ?? process.cwd());
  const result = await runOptimizePaintedArt(root, { check });

  if (result.errors.length > 0) {
    io.error(
      `Painted art optimization failed for ${result.errors.length} issue(s); nothing was written:`,
    );
    for (const error of result.errors) {
      io.error(`  - ${error}`);
    }
    return 1;
  }

  if (check) {
    if (result.nonCanonical.length > 0) {
      io.error(`Stale or missing painted art WebPs (${result.nonCanonical.length}):`);
      for (const relativePath of result.nonCanonical) {
        io.error(`  - ${relativePath}`);
      }
      io.error('Run `pnpm optimize:art` to regenerate them from the PNG masters.');
      return 1;
    }
    io.log(`All ${result.files} painted art WebPs match their masters.`);
    return 0;
  }

  if (result.changed.length === 0) {
    io.log(`All ${result.files} painted art WebPs are up to date.`);
  } else {
    io.log(`Optimized ${result.changed.length} of ${result.files} painted art WebP(s).`);
  }
  return 0;
}

function isMainModule(): boolean {
  const entry = process.argv[1];
  return entry !== undefined && import.meta.url === pathToFileURL(entry).href;
}

if (isMainModule()) {
  void main().then((code) => {
    process.exitCode = code;
  });
}
