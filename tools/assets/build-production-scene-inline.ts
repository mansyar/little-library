import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createServer } from 'vite';
import type { ProductionScene } from '../../src/lib/art/scene-runtime.ts';
import type { ProductionStageScene } from '../../src/lib/reader/production-scene.ts';

export const PRODUCTION_SCENE_KEY = 'tortoise-and-hare-page-3';
export const INDEX_HTML_PATH = 'index.html';
export const REGENERATE_COMMAND = 'pnpm build:production-scene';
export const CHECK_COMMAND = 'pnpm check:production-scene';

const USAGE = `Usage: node tools/assets/build-production-scene-inline.ts [--check] [root]`;

// Matches the whole generated run of marker-led template/script chunks so a
// stale multi-scene block is removed in one pass before regeneration.
const INLINE_BLOCK_PATTERN =
  /(?:\n    <!-- oxfmt-ignore -->\n    <template id="production-scene-[\s\S]*?<\/template>|\n    <!-- oxfmt-ignore -->\n    <script id="production-scene-[^"]+-meta"[^>]*>[\s\S]*?<\/script>)+/;

const APP_START_MARKER = '    <div id="app"></div>\n';
const APP_END_MARKER = '    <script type="module" src="/src/main.ts"></script>';

export interface ProductionSceneCliIo {
  log: (message: string) => void;
  error: (message: string) => void;
}

export interface ProductionSceneBuildResult {
  readonly adapted: readonly ProductionStageScene[];
  readonly changed: boolean;
  readonly html: string;
  readonly indexPath: string;
  readonly inlineSvg: string;
  readonly metaJson: string;
  readonly sceneKeys: readonly string[];
}

interface ArtModule {
  getProductionScene: (sceneKey: string) => ProductionScene | undefined;
  listProductionSceneKeys: () => readonly string[];
}

interface ReaderSceneModule {
  adaptProductionSceneForReader: (scene: ProductionScene) => ProductionStageScene;
}

/**
 * Rewrites self-closing SVG tags to explicit end tags so the inline template is
 * valid HTML and parses identically through the DOM.
 */
export function expandSelfClosingTags(markup: string): string {
  return markup.replace(
    /<([A-Za-z][\w:-]*)\b((?:[^>"']|"[^"]*"|'[^']*')*?)\s*\/>/g,
    (_match, tagName: string, attributes: string) => `<${tagName}${attributes}></${tagName}>`,
  );
}

/**
 * Renders the inline `<template>` and JSON metadata block for one adapted scene.
 */
export function createInlineProductionSceneBlock(adapted: ProductionStageScene): string {
  const { svg, ...meta } = adapted;
  const inlineSvg = expandSelfClosingTags(svg).replace(
    ' data-ambient-drift ',
    ' data-ambient-drift="" ',
  );
  const metaJson = JSON.stringify(meta).replaceAll('<', '\\u003c');
  const sceneId = `production-scene-${adapted.sceneKey}`;
  return [
    '    <!-- oxfmt-ignore -->',
    `    <template id="${sceneId}" data-production-scene-template data-story-id="${adapted.storyId}" data-page-id="${adapted.pageId}">${inlineSvg}</template>`,
    '    <!-- oxfmt-ignore -->',
    `    <script id="${sceneId}-meta" data-production-scene-meta type="application/json">${metaJson}</script>`,
  ].join('\n');
}

/**
 * Joins the per-scene inline blocks into one deterministic generated run, in
 * registry scene-key order. Identical inputs always produce identical bytes.
 */
export function createInlineProductionScenesBlock(
  adaptedScenes: readonly ProductionStageScene[],
): string {
  return adaptedScenes.map((adapted) => createInlineProductionSceneBlock(adapted)).join('\n');
}

/**
 * One-line deterministic summary of every composed scene for CLI output.
 */
export function summarizeProductionScenes(adaptedScenes: readonly ProductionStageScene[]): string {
  const parts = adaptedScenes.map((adapted) => {
    const metrics = adapted.metrics;
    return `${adapted.sceneKey}: ${metrics.rawSvgBytes} raw SVG bytes, ${metrics.elementCount} elements, ${metrics.placementCount} placements, ${metrics.animatedPlacementCount} animated placements, ${metrics.animatedRigGroupCount} animated rig groups, ${metrics.rigGroupCount} total rig groups`;
  });
  return parts.join('; ');
}

/**
 * Replaces the generated inline scene block between the app root and entry script.
 */
export function replaceProductionSceneBlock(html: string, block: string): string {
  if (!block.startsWith('    <!-- oxfmt-ignore -->')) {
    throw new Error('Inline production scene block must start with the oxfmt-ignore marker');
  }
  const withoutBlock = html.replace(INLINE_BLOCK_PATTERN, '');
  const anchor = `${APP_START_MARKER}${APP_END_MARKER}`;
  if (!withoutBlock.includes(anchor)) {
    throw new Error('index.html app root and module entry anchors not found');
  }
  return withoutBlock.replace(anchor, `${APP_START_MARKER}${block}\n${APP_END_MARKER}`);
}

/**
 * Composes every production scene through Vite SSR and writes (or checks) the
 * deterministic inline template/metadata run in `index.html`.
 */
export async function buildProductionSceneInline(
  root = process.cwd(),
  options: { readonly check?: boolean } = {},
): Promise<ProductionSceneBuildResult> {
  const resolvedRoot = path.resolve(root);
  const indexPath = path.join(resolvedRoot, INDEX_HTML_PATH);
  const server = await createServer({
    appType: 'custom',
    configFile: false,
    logLevel: 'silent',
    root: resolvedRoot,
    server: { middlewareMode: true },
  });
  try {
    const art = (await server.ssrLoadModule('/src/lib/art/index.ts')) as ArtModule;
    const reader = (await server.ssrLoadModule(
      '/src/lib/reader/production-scene.ts',
    )) as ReaderSceneModule;
    const sceneKeys = art.listProductionSceneKeys();
    if (sceneKeys.length === 0) {
      throw new Error('Production scene registry returned no scene keys');
    }
    const adapted: ProductionStageScene[] = [];
    for (const sceneKey of sceneKeys) {
      const scene = art.getProductionScene(sceneKey);
      if (scene === undefined) {
        throw new Error(`Production scene "${sceneKey}" was not composed`);
      }
      adapted.push(reader.adaptProductionSceneForReader(scene));
    }
    const block = createInlineProductionScenesBlock(adapted);
    const current = readFileSync(indexPath, 'utf8');
    const html = replaceProductionSceneBlock(current, block);
    const changed = html !== current;
    if (changed && options.check !== true) {
      writeFileSync(indexPath, html);
    }
    const first = adapted[0];
    if (first === undefined) {
      throw new Error('Production scene registry returned no scenes');
    }
    const { svg, ...meta } = first;
    const inlineSvg = expandSelfClosingTags(svg).replace(
      ' data-ambient-drift ',
      ' data-ambient-drift="" ',
    );
    const metaJson = JSON.stringify(meta).replaceAll('<', '\\u003c');
    return { adapted, changed, html, indexPath, inlineSvg, metaJson, sceneKeys };
  } finally {
    await server.close();
  }
}

export async function main(
  argv: readonly string[] = process.argv,
  io: ProductionSceneCliIo = { error: console.error, log: console.log },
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
  try {
    const result = await buildProductionSceneInline(root, { check });
    const summary = summarizeProductionScenes(result.adapted);
    if (check) {
      if (result.changed) {
        io.error(`index.html inline production scene is stale (${summary}).`);
        io.error(`Run \`${REGENERATE_COMMAND}\` to regenerate it.`);
        return 1;
      }
      io.log(`index.html inline production scene is fresh (${summary}).`);
      return 0;
    }
    if (result.changed) {
      io.log(`Regenerated ${INDEX_HTML_PATH} inline production scene (${summary}).`);
    } else {
      io.log(`${INDEX_HTML_PATH} inline production scene is already fresh (${summary}).`);
    }
    return 0;
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    io.error(`Failed to build inline production scene: ${message}`);
    return 1;
  }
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
