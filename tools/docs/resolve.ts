import { statSync } from 'node:fs';
import { isAbsolute, posix, relative, resolve, sep } from 'node:path';

export type ParsedLinkTarget =
  | { readonly kind: 'external' }
  | { readonly kind: 'error'; readonly message: string }
  | { readonly kind: 'internal'; readonly path: string; readonly fragment: string | undefined };

export interface LinkValidation {
  readonly checked: boolean;
  readonly message?: string;
}

export type AnchorLookup = (path: string) => Set<string> | undefined;

const EXTERNAL_SCHEME = /^[A-Za-z][A-Za-z0-9+.-]*:/;

function isExternalTarget(target: string): boolean {
  return target.startsWith('//') || EXTERNAL_SCHEME.test(target);
}

function decodeUrlComponent(value: string): string | undefined {
  try {
    return decodeURIComponent(value);
  } catch {
    return undefined;
  }
}

function escapesRoot(normalized: string): boolean {
  return (
    normalized === '..' ||
    normalized.startsWith('../') ||
    normalized.startsWith('/') ||
    /^[A-Za-z]:/.test(normalized)
  );
}

/** Splits and decodes a Markdown link target into a repository-relative path and anchor fragment. */
export function parseLinkTarget(sourceFile: string, rawTarget: string): ParsedLinkTarget {
  const target = rawTarget.trim();
  if (target.length === 0) {
    return { kind: 'error', message: 'empty link target' };
  }
  if (isExternalTarget(target)) {
    return { kind: 'external' };
  }

  const hashIndex = target.indexOf('#');
  const beforeHash = hashIndex === -1 ? target : target.slice(0, hashIndex);
  const rawFragment = hashIndex === -1 ? undefined : target.slice(hashIndex + 1);
  const queryIndex = beforeHash.indexOf('?');
  const rawPath = queryIndex === -1 ? beforeHash : beforeHash.slice(0, queryIndex);
  const rooted = rawPath.startsWith('/');
  const pathValue = rooted ? rawPath.replace(/^\/+/, '') : rawPath;

  const decodedPath = decodeUrlComponent(pathValue);
  if (decodedPath === undefined) {
    return { kind: 'error', message: `malformed URL encoding in link target "${target}"` };
  }
  if (decodedPath.includes('\\')) {
    return {
      kind: 'error',
      message: `link target "${target}" contains a backslash; use "/" path separators`,
    };
  }
  let fragment: string | undefined;
  if (rawFragment !== undefined) {
    const decodedFragment = decodeUrlComponent(rawFragment);
    if (decodedFragment === undefined) {
      return { kind: 'error', message: `malformed URL encoding in link target "${target}"` };
    }
    fragment = decodedFragment;
  }

  let normalized: string;
  if (rawPath.length === 0) {
    normalized = sourceFile;
  } else if (rooted) {
    normalized = posix.normalize(decodedPath);
  } else {
    normalized = posix.normalize(posix.join(posix.dirname(sourceFile), decodedPath));
  }
  if (escapesRoot(normalized)) {
    return {
      kind: 'error',
      message: `link target "${target}" resolves outside the repository root`,
    };
  }
  return { kind: 'internal', path: normalized, fragment };
}

function isMarkdownPath(filePath: string): boolean {
  return filePath.toLowerCase().endsWith('.md');
}

/** Resolves, existence-checks, and anchor-checks one internal Markdown link target. */
export function validateLink(
  root: string,
  sourceFile: string,
  rawTarget: string,
  anchorsFor: AnchorLookup,
): LinkValidation {
  const parsed = parseLinkTarget(sourceFile, rawTarget);
  if (parsed.kind === 'external') {
    return { checked: false };
  }
  if (parsed.kind === 'error') {
    return { checked: true, message: parsed.message };
  }

  const absoluteTarget = resolve(root, parsed.path);
  const relativeTarget = relative(root, absoluteTarget);
  if (
    relativeTarget === '..' ||
    relativeTarget.startsWith(`..${sep}`) ||
    isAbsolute(relativeTarget)
  ) {
    return {
      checked: true,
      message: `link target "${rawTarget}" resolves outside the repository root`,
    };
  }
  let isDirectory = false;
  try {
    isDirectory = statSync(absoluteTarget).isDirectory();
  } catch {
    return {
      checked: true,
      message: `missing file: link target "${rawTarget}" does not exist (resolved to "${parsed.path}")`,
    };
  }

  if (isDirectory) {
    return { checked: true };
  }
  const fragment = parsed.fragment;
  if (fragment === undefined || fragment.length === 0 || !isMarkdownPath(parsed.path)) {
    return { checked: true };
  }

  const anchors = anchorsFor(parsed.path);
  if (anchors === undefined) {
    return {
      checked: true,
      message: `unreadable anchor target: link target "${rawTarget}" points to "${parsed.path}", which could not be read as Markdown`,
    };
  }
  if (!anchors.has(fragment)) {
    return {
      checked: true,
      message: `missing anchor: link target "${rawTarget}" points to "#${fragment}", which has no matching heading in "${parsed.path}"`,
    };
  }
  return { checked: true };
}
