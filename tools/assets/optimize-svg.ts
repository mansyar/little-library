import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { optimize } from 'svgo';

export const KIT_SVG_ROOT = 'src/lib/art/kits';

const SVGO_PLUGINS = [
  'removeDoctype',
  'removeXMLProcInst',
  'removeComments',
  'removeMetadata',
  'removeEditorsNSData',
  'removeEmptyAttrs',
  'removeEmptyContainers',
  'removeEmptyText',
  'removeUnusedNS',
  { name: 'sortAttrs', params: { xmlnsOrder: 'front' } },
  'sortDefsChildren',
];

export interface OptimizeCliIo {
  log: (message: string) => void;
  error: (message: string) => void;
}

export interface OptimizeRunResult {
  ok: boolean;
  files: number;
  changed: string[];
  nonCanonical: string[];
  errors: string[];
}

interface FileResult {
  relativePath: string;
  absolutePath: string;
  before: string;
  after: string;
}

function toPosixPath(value: string): string {
  return value.split(path.sep).join('/');
}

function normalizeNewlines(value: string): string {
  return value.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
}

function collectMatches(source: string, pattern: RegExp): string[] {
  return [...source.matchAll(pattern)].map((match) => match.slice(1).join('\u0001')).toSorted();
}

function countMatches(source: string, pattern: RegExp): number {
  return (source.match(pattern) ?? []).length;
}

function sameStrings(left: string[], right: string[]): boolean {
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

function findForbidden(source: string): string[] {
  const hits: string[] = [];
  const checks: Array<[string, RegExp]> = [
    ['script element', /<script\b/i],
    ['foreignObject element', /<foreignObject\b/i],
    ['image element', /<image\b/i],
    ['text element', /<text\b/i],
    ['event handler attribute', /\son[a-z]+\s*=/i],
    ['javascript URI', /javascript:/i],
    ['data URI', /\bdata:/i],
    ['@import rule', /@import\b/i],
    ['external url() reference', /url\(\s*['"]?\s*(?!#)/i],
    ['external href reference', /\s(?:xlink:)?href\s*=\s*["']\s*(?!#)/i],
    ['heavy filter primitive', /<(?:feGaussianBlur|feTurbulence|feDropShadow)\b/i],
    ['external http(s) URL', /\bhttps?:\/\//i],
  ];
  const withoutNamespaces = source.replace(/\sxmlns(?::[a-z0-9-]+)?="[^"]*"/gi, '');
  for (const [name, pattern] of checks) {
    const target = name === 'external http(s) URL' ? withoutNamespaces : source;
    if (pattern.test(target)) hits.push(name);
  }
  return hits;
}

function preservedFeatureDiff(before: string, after: string): string[] {
  const features: Array<[string, RegExp]> = [
    ['id', /\sid="([^"]*)"/g],
    ['data attribute', /\s(data-[a-z0-9-]+)="([^"]*)"/g],
    ['display/transform', /\s(display|transform)="([^"]*)"/g],
    ['title text', /<title\b[^>]*>([\s\S]*?)<\/title>/g],
    ['desc text', /<desc\b[^>]*>([\s\S]*?)<\/desc>/g],
    ['art token', /var\(--art-[a-z0-9-]+,\s*#[0-9a-fA-F]{6}\)/g],
    ['href', /\s(?:xlink:)?href="([^"]*)"/g],
    ['core attribute', /\s(viewBox|role|aria-labelledby|xmlns)="([^"]*)"/g],
  ];
  const diff: string[] = [];
  for (const [name, pattern] of features) {
    if (!sameStrings(collectMatches(before, pattern), collectMatches(after, pattern))) {
      diff.push(name);
    }
  }
  if (countMatches(before, /<g\b/g) !== countMatches(after, /<g\b/g)) diff.push('group count');
  if (countMatches(before, /<title\b/g) !== countMatches(after, /<title\b/g))
    diff.push('title count');
  if (countMatches(before, /<desc\b/g) !== countMatches(after, /<desc\b/g)) diff.push('desc count');
  if (countMatches(before, /<use\b/g) !== countMatches(after, /<use\b/g)) diff.push('use count');
  return diff;
}

/**
 * Returns the deterministic, LF-terminated canonical form of one kit SVG.
 * Throws an actionable error if the SVG is unsafe or preserved content changes.
 */
export function optimizeSvgSource(source: string, label = 'kit.svg'): string {
  const input = normalizeNewlines(source);
  if (!/<svg\b[^>]*\bviewBox="[^"]+"/.test(input)) {
    throw new Error(`${label}: expected an <svg> root with a numeric viewBox`);
  }
  const inputUnsafe = findForbidden(input);
  if (inputUnsafe.length > 0) {
    throw new Error(`${label}: unsafe SVG content (${inputUnsafe.join(', ')})`);
  }

  let output: string;
  try {
    const result = optimize(input, {
      path: label,
      multipass: false,
      plugins: SVGO_PLUGINS,
      js2svg: { pretty: false, eol: 'lf' },
    });
    output = result.data;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`${label}: invalid SVG (${message})`, { cause: error });
  }

  output = `${normalizeNewlines(output).trim()}\n`;
  if (!/^<svg\b/.test(output)) {
    throw new Error(`${label}: optimizer did not produce an <svg> root`);
  }
  const outputUnsafe = findForbidden(output);
  if (outputUnsafe.length > 0) {
    throw new Error(`${label}: optimizer output is unsafe (${outputUnsafe.join(', ')})`);
  }
  const diff = preservedFeatureDiff(input, output);
  if (diff.length > 0) {
    throw new Error(`${label}: optimizer output changed preserved content (${diff.join(', ')})`);
  }
  return output;
}

function walkSvgFiles(directory: string, prefix: string, results: string[]): void {
  if (!fs.existsSync(directory)) return;
  const entries = fs
    .readdirSync(directory, { withFileTypes: true })
    .toSorted((left, right) => left.name.localeCompare(right.name, 'en'));
  for (const entry of entries) {
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      walkSvgFiles(absolute, relative, results);
    } else if (entry.isFile() && entry.name.endsWith('.svg')) {
      results.push(relative);
    }
  }
}

/** Lists kit SVGs under `src/lib/art/kits/**` as sorted posix paths relative to the root. */
export function findKitSvgFiles(root = process.cwd()): string[] {
  const results: string[] = [];
  walkSvgFiles(path.join(root, KIT_SVG_ROOT), '', results);
  return results.toSorted((left, right) => left.localeCompare(right, 'en'));
}

/**
 * Computes every canonical result before writing anything. In check mode,
 * non-canonical files are reported and nothing is written.
 */
export function runOptimize(
  root = process.cwd(),
  options: { check?: boolean } = {},
): OptimizeRunResult {
  const relativePaths = findKitSvgFiles(root);
  const results: FileResult[] = [];
  const errors: string[] = [];

  for (const relativePath of relativePaths) {
    const absolutePath = path.join(root, KIT_SVG_ROOT, ...relativePath.split('/'));
    try {
      const before = fs.readFileSync(absolutePath, 'utf8');
      const after = optimizeSvgSource(before, toPosixPath(path.join(KIT_SVG_ROOT, relativePath)));
      results.push({ relativePath, absolutePath, before, after });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      errors.push(message);
    }
  }

  if (errors.length > 0) {
    return {
      ok: false,
      files: relativePaths.length,
      changed: [],
      nonCanonical: results
        .filter((result) => result.before !== result.after)
        .map((result) => result.relativePath),
      errors,
    };
  }

  if (options.check) {
    const nonCanonical = results
      .filter((result) => result.before !== result.after)
      .map((result) => result.relativePath);
    return {
      ok: nonCanonical.length === 0,
      files: results.length,
      changed: [],
      nonCanonical,
      errors: [],
    };
  }

  const changed = results.filter((result) => result.before !== result.after);
  for (const result of changed) {
    fs.writeFileSync(result.absolutePath, result.after, 'utf8');
  }
  return {
    ok: true,
    files: results.length,
    changed: changed.map((result) => result.relativePath),
    nonCanonical: [],
    errors: [],
  };
}

const USAGE = 'Usage: node tools/assets/optimize-svg.ts [root] [--check]';

export function main(
  argv: string[] = process.argv,
  io: OptimizeCliIo = { log: console.log, error: console.error },
): number {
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
  const result = runOptimize(root, { check });

  if (result.errors.length > 0) {
    io.error(`SVG optimization failed for ${result.errors.length} issue(s); nothing was written:`);
    for (const error of result.errors) io.error(`  - ${error}`);
    return 1;
  }

  if (check) {
    if (result.nonCanonical.length > 0) {
      io.error(`Non-canonical kit SVGs (${result.nonCanonical.length}):`);
      for (const relativePath of result.nonCanonical) {
        io.error(`  - ${toPosixPath(path.join(KIT_SVG_ROOT, relativePath))}`);
      }
      io.error('Run `pnpm optimize:assets` to rewrite them canonically.');
      return 1;
    }
    io.log(`All ${result.files} kit SVGs are canonical.`);
    return 0;
  }

  if (result.changed.length === 0) {
    io.log(`All ${result.files} kit SVGs are already canonical.`);
  } else {
    io.log(`Optimized ${result.changed.length} of ${result.files} kit SVG(s).`);
  }
  return 0;
}

function isMainModule(): boolean {
  const entry = process.argv[1];
  return entry !== undefined && import.meta.url === pathToFileURL(entry).href;
}

if (isMainModule()) {
  process.exitCode = main();
}
