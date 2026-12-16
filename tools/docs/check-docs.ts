import { readdirSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { scanMarkdown } from './markdown.ts';
import { validateLink } from './resolve.ts';
import { collectHeadingAnchors } from './slug.ts';

export interface DocsIssue {
  readonly file: string;
  readonly line: number;
  readonly message: string;
}

export interface DocsCheckResult {
  readonly ok: boolean;
  readonly filesChecked: number;
  readonly linksChecked: number;
  readonly issues: DocsIssue[];
  readonly errors: string[];
  readonly summary: string;
}

export interface CliIo {
  log: (message: string) => void;
  error: (message: string) => void;
}

const EXCLUDED_DIRECTORY_NAMES = new Set(['node_modules', 'coverage', 'dist', '.conductor']);
const EXCLUDED_RELATIVE_PREFIXES = ['conductor/archive', 'conductor/tracks'];

function isExcludedDirectory(relativePath: string): boolean {
  const name = relativePath.slice(relativePath.lastIndexOf('/') + 1);
  if (EXCLUDED_DIRECTORY_NAMES.has(name)) {
    return true;
  }
  return EXCLUDED_RELATIVE_PREFIXES.some(
    (prefix) => relativePath === prefix || relativePath.startsWith(`${prefix}/`),
  );
}

function compareNames(left: { readonly name: string }, right: { readonly name: string }): number {
  if (left.name < right.name) {
    return -1;
  }
  if (left.name > right.name) {
    return 1;
  }
  return 0;
}

type Discovery =
  | { readonly files: string[]; readonly error?: undefined }
  | { readonly error: string };

/** Discovers in-scope Markdown files relative to the repository root using normalized POSIX paths. */
export function discoverMarkdownFiles(root: string): Discovery {
  let isDirectory = false;
  try {
    isDirectory = statSync(root).isDirectory();
  } catch {
    return { error: `root directory "${root}" does not exist or is not accessible` };
  }
  if (!isDirectory) {
    return { error: `root path "${root}" is not a directory` };
  }

  const files: string[] = [];
  const walk = (absoluteDirectory: string, relativeDirectory: string): void => {
    const entries = readdirSync(absoluteDirectory, { withFileTypes: true }).toSorted(compareNames);
    for (const entry of entries) {
      const relativePath =
        relativeDirectory.length === 0 ? entry.name : `${relativeDirectory}/${entry.name}`;
      if (entry.isDirectory()) {
        if (!isExcludedDirectory(relativePath)) {
          walk(resolve(absoluteDirectory, entry.name), relativePath);
        }
      } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.md')) {
        files.push(relativePath);
      }
    }
  };

  try {
    walk(root, '');
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    return { error: `cannot read Markdown scope under "${root}" (${detail})` };
  }
  files.sort();
  if (files.length === 0) {
    return { error: `no Markdown files found under "${root}" in the checked scope` };
  }
  return { files };
}

type ReadResult = { readonly text: string } | { readonly error: string };

function readMarkdownFile(filePath: string): ReadResult {
  let bytes: Buffer;
  try {
    bytes = readFileSync(filePath);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    return { error: `cannot read file: ${detail}` };
  }
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return { text: text.replace(/^\uFEFF/, '') };
  } catch {
    return { error: 'invalid UTF-8 encoding' };
  }
}

function formatIssue(issue: DocsIssue): string {
  return `${issue.file}:${issue.line}: ${issue.message}`;
}

function formatSummary(
  ok: boolean,
  filesChecked: number,
  linksChecked: number,
  issueCount: number,
): string {
  const verdict = ok ? 'passed' : 'failed';
  return `Docs check ${verdict}: files checked ${filesChecked}, links checked ${linksChecked}, issues ${issueCount}.`;
}

function sortIssues(issues: DocsIssue[]): void {
  issues.sort((left, right) => {
    if (left.file !== right.file) {
      return left.file < right.file ? -1 : 1;
    }
    if (left.line !== right.line) {
      return left.line - right.line;
    }
    if (left.message === right.message) {
      return 0;
    }
    return left.message < right.message ? -1 : 1;
  });
}

/** Checks all in-scope Markdown files for broken internal file links and heading anchors. */
export function runDocsCheck(root: string = process.cwd()): DocsCheckResult {
  const resolvedRoot = resolve(root);
  const discovery = discoverMarkdownFiles(resolvedRoot);
  if (discovery.error !== undefined) {
    const issues: DocsIssue[] = [{ file: '<root>', line: 1, message: discovery.error }];
    return {
      ok: false,
      filesChecked: 0,
      linksChecked: 0,
      issues,
      errors: issues.map(formatIssue),
      summary: formatSummary(false, 0, 0, issues.length),
    };
  }

  const files = discovery.files;
  const issues: DocsIssue[] = [];
  const parsed = new Map<string, ReturnType<typeof scanMarkdown>>();
  const anchorCache = new Map<string, Set<string> | undefined>();

  for (const file of files) {
    const loaded = readMarkdownFile(resolve(resolvedRoot, file));
    if ('error' in loaded) {
      issues.push({ file, line: 1, message: loaded.error });
      continue;
    }
    const scan = scanMarkdown(loaded.text);
    parsed.set(file, scan);
    anchorCache.set(file, collectHeadingAnchors(scan.headings.map((heading) => heading.text)));
    for (const scanIssue of scan.issues) {
      issues.push({ file, line: scanIssue.line, message: scanIssue.message });
    }
  }

  const anchorsFor = (targetPath: string): Set<string> | undefined => {
    if (anchorCache.has(targetPath)) {
      return anchorCache.get(targetPath);
    }
    const loaded = readMarkdownFile(resolve(resolvedRoot, targetPath));
    if ('error' in loaded) {
      anchorCache.set(targetPath, undefined);
      return undefined;
    }
    const scan = scanMarkdown(loaded.text);
    const anchors = collectHeadingAnchors(scan.headings.map((heading) => heading.text));
    anchorCache.set(targetPath, anchors);
    return anchors;
  };

  let linksChecked = 0;
  for (const file of files) {
    const scan = parsed.get(file);
    if (scan === undefined) {
      continue;
    }
    for (const link of scan.links) {
      const validation = validateLink(resolvedRoot, file, link.target, anchorsFor);
      if (validation.checked) {
        linksChecked += 1;
      }
      if (validation.message !== undefined) {
        issues.push({ file, line: link.line, message: validation.message });
      }
    }
  }

  sortIssues(issues);
  const ok = issues.length === 0;
  return {
    ok,
    filesChecked: files.length,
    linksChecked,
    issues,
    errors: issues.map(formatIssue),
    summary: formatSummary(ok, files.length, linksChecked, issues.length),
  };
}

export function main(argv: readonly string[] = process.argv, io: CliIo = console): number {
  const rootArg = argv[2];
  const root = rootArg !== undefined && rootArg.length > 0 ? resolve(rootArg) : process.cwd();
  let result: DocsCheckResult;
  try {
    result = runDocsCheck(root);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    io.error(`Docs check failed: ${detail}`);
    return 1;
  }
  if (result.ok) {
    io.log(result.summary);
    return 0;
  }
  io.error(result.summary);
  for (const error of result.errors) {
    io.error(`  - ${error}`);
  }
  return 1;
}

function isMainModule(): boolean {
  const entry = process.argv[1];
  if (entry === undefined) {
    return false;
  }
  return import.meta.url === pathToFileURL(entry).href;
}

if (isMainModule()) {
  process.exitCode = main();
}
