import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  KIT_BLEED_VIEW_BOX,
  KIT_PARALLAX_RANGES,
  KitManifestSchema,
  formatKitIssues,
} from '../../src/lib/art/kit-schema.ts';
import type { KitManifest, KitPart } from '../../src/lib/art/kit-schema.ts';
import {
  PAINTED_ART_MAX_SCENE_BYTES,
  PAINTED_ART_MAX_TOTAL_BYTES,
  validatePaintedArtManifestInput,
  type PaintedArtManifest,
} from '../../src/lib/art/painted-art-schema.ts';
import {
  KIT_GALLERY_CSS_PATH,
  KIT_GALLERY_INDEX_PATH,
  KIT_MANIFEST_PATH,
  KIT_ROOT,
  buildKitGallery,
} from './build-kit-gallery.ts';
import { optimizeSvgSource } from './optimize-svg.ts';

export {
  KIT_GALLERY_CSS_PATH,
  KIT_GALLERY_DIR,
  KIT_GALLERY_INDEX_PATH,
  KIT_MANIFEST_PATH,
  KIT_ROOT,
} from './build-kit-gallery.ts';

export interface TokenGroup {
  readonly name: string;
  readonly prefix: string;
}

export interface RequiredLicense {
  readonly name: string;
  readonly file: string;
}

export interface AssetCheck {
  readonly name: string;
  readonly run: (root: string) => string[];
}

export interface CheckResult {
  readonly name: string;
  readonly errors: string[];
}

export interface ValidationResult {
  readonly ok: boolean;
  readonly checks: CheckResult[];
  readonly errors: string[];
  readonly summary: string;
}

export interface CliIo {
  log: (message: string) => void;
  error: (message: string) => void;
}

export interface ArtTokenGroup {
  readonly name: string;
  readonly prefix: string;
  readonly tokens: readonly string[];
}

export interface ContrastPair {
  readonly name: string;
  readonly foreground: string;
  readonly background: string;
  readonly minimum: number;
}

export interface RequiredPlate {
  readonly file: string;
  readonly preview: string;
}

export const TOKENS_PATH = 'src/styles/tokens.css';
export const FONTS_CSS_PATH = 'src/styles/fonts.css';
export const FONTS_DIR = 'src/assets/fonts';
export const LICENSES_DIR = 'public/fonts/licenses';
export const MANIFEST_PATH = 'tools/assets/manifest.json';
export const PUBLIC_DIR = 'public';
export const MANIFEST_THEME_TOKEN = '--color-accent';
export const MANIFEST_BACKGROUND_TOKEN = '--color-paper';

export interface RequiredIcon {
  readonly file: string;
  readonly sizes: string;
  readonly width: number;
  readonly height: number;
  readonly purpose: 'any' | 'maskable';
}

export const REQUIRED_ICONS: readonly RequiredIcon[] = [
  { file: 'icons/icon-192.png', height: 192, purpose: 'any', sizes: '192x192', width: 192 },
  { file: 'icons/icon-512.png', height: 512, purpose: 'any', sizes: '512x512', width: 512 },
  {
    file: 'icons/icon-maskable-512.png',
    height: 512,
    purpose: 'maskable',
    sizes: '512x512',
    width: 512,
  },
];

export const TOKEN_GROUPS: readonly TokenGroup[] = [
  { name: 'color', prefix: '--color-' },
  { name: 'typography', prefix: '--type-' },
  { name: 'spacing', prefix: '--space-' },
  { name: 'radius', prefix: '--radius-' },
  { name: 'shadow', prefix: '--shadow-' },
  { name: 'motion', prefix: '--motion-' },
  { name: 'layout', prefix: '--layout-' },
];

export const REQUIRED_FONTS: readonly string[] = [
  'andika-latin-400-normal.woff2',
  'andika-latin-700-normal.woff2',
  'fredoka-latin-500-normal.woff2',
  'fredoka-latin-600-normal.woff2',
];

export const REQUIRED_LICENSES: readonly RequiredLicense[] = [
  { name: 'Andika', file: 'Andika-OFL.txt' },
  { name: 'Fredoka', file: 'Fredoka-OFL.txt' },
];

export const ART_TOKENS_PATH = 'src/styles/art-tokens.css';
export const ART_REFERENCE_DIR = 'docs/art/reference';
export const ART_PREVIEW_DIR = 'docs/art/reference/previews';
export const PLATE_WIDTH = 1600;
export const PLATE_HEIGHT = 1000;

export const ART_TOKEN_GROUPS: readonly ArtTokenGroup[] = [
  {
    name: 'meadow',
    prefix: '--art-meadow-',
    tokens: [
      '--art-meadow-paper',
      '--art-meadow-paper-deep',
      '--art-meadow-cream',
      '--art-meadow-buttercup',
      '--art-meadow-sunflower',
      '--art-meadow-gold',
      '--art-meadow-leaf',
      '--art-meadow-leaf-deep',
      '--art-meadow-olive',
      '--art-meadow-clover',
      '--art-meadow-sky',
      '--art-meadow-sky-deep',
      '--art-meadow-blue',
      '--art-meadow-terracotta',
      '--art-meadow-path',
      '--art-meadow-path-deep',
      '--art-meadow-shell',
      '--art-meadow-shell-deep',
      '--art-meadow-blossom',
      '--art-meadow-white',
    ],
  },
  {
    name: 'light',
    prefix: '--art-light-',
    tokens: [
      '--art-light-highlight',
      '--art-light-sunbeam',
      '--art-light-rim',
      '--art-light-dapple',
      '--art-light-shadow',
      '--art-light-shadow-soft',
    ],
  },
  {
    name: 'char',
    prefix: '--art-char-',
    tokens: [
      '--art-char-tortoise-skin',
      '--art-char-tortoise-skin-deep',
      '--art-char-tortoise-shell',
      '--art-char-tortoise-shell-deep',
      '--art-char-tortoise-belly',
      '--art-char-hare-fur',
      '--art-char-hare-fur-deep',
      '--art-char-hare-belly',
      '--art-char-hare-inner-ear',
      '--art-char-hare-nose',
      '--art-char-squirrel',
      '--art-char-squirrel-deep',
      '--art-char-rabbit',
      '--art-char-rabbit-deep',
      '--art-char-robin',
      '--art-char-robin-breast',
      '--art-char-bluebird',
      '--art-char-bluebird-deep',
      '--art-char-butterfly',
      '--art-char-butterfly-deep',
      '--art-char-snail-shell',
      '--art-char-snail-body',
      '--art-char-eye',
    ],
  },
  {
    name: 'depth',
    prefix: '--art-depth-',
    tokens: [
      '--art-depth-sky-top',
      '--art-depth-sky-low',
      '--art-depth-far',
      '--art-depth-mid',
      '--art-depth-foreground',
      '--art-depth-haze',
      '--art-depth-overlay',
      '--art-depth-evening',
    ],
  },
  {
    name: 'ui',
    prefix: '--art-ui-',
    tokens: [
      '--art-ui-ink',
      '--art-ui-ink-soft',
      '--art-ui-surface',
      '--art-ui-accent',
      '--art-ui-accent-strong',
      '--art-ui-on-accent',
      '--art-ui-focus',
      '--art-ui-cue',
    ],
  },
];

export const REQUIRED_ART_TOKENS: readonly string[] = ART_TOKEN_GROUPS.flatMap(
  (group) => group.tokens,
);

export const ART_CONTRAST_PAIRS: readonly ContrastPair[] = [
  {
    name: 'Primary text',
    foreground: '--art-ui-ink',
    background: '--art-meadow-paper',
    minimum: 4.5,
  },
  {
    name: 'Secondary text',
    foreground: '--art-ui-ink-soft',
    background: '--art-meadow-paper',
    minimum: 4.5,
  },
  {
    name: 'Accent label',
    foreground: '--art-ui-accent',
    background: '--art-meadow-paper',
    minimum: 4.5,
  },
  {
    name: 'Strong accent label',
    foreground: '--art-ui-accent-strong',
    background: '--art-meadow-paper',
    minimum: 4.5,
  },
  {
    name: 'On-accent text',
    foreground: '--art-ui-on-accent',
    background: '--art-ui-accent',
    minimum: 4.5,
  },
  {
    name: 'Primary text on surface',
    foreground: '--art-ui-ink',
    background: '--art-ui-surface',
    minimum: 4.5,
  },
  {
    name: 'Focus indicator',
    foreground: '--art-ui-focus',
    background: '--art-meadow-paper',
    minimum: 3,
  },
  {
    name: 'Tap cue',
    foreground: '--art-ui-cue',
    background: '--art-meadow-paper',
    minimum: 3,
  },
  {
    name: 'Shadow on paper',
    foreground: '--art-light-shadow',
    background: '--art-meadow-paper',
    minimum: 4.5,
  },
];

export const REQUIRED_PLATES: readonly RequiredPlate[] = [
  {
    file: 'plate-01-palette-light-type.svg',
    preview: 'plate-01-palette-light-type.png',
  },
  {
    file: 'plate-02-tortoise-hare-models.svg',
    preview: 'plate-02-tortoise-hare-models.png',
  },
  {
    file: 'plate-03-meadow-friends-props.svg',
    preview: 'plate-03-meadow-friends-props.png',
  },
  {
    file: 'plate-04-sunny-meadow-world.svg',
    preview: 'plate-04-sunny-meadow-world.png',
  },
  {
    file: 'plate-05-parallax-motion-study.svg',
    preview: 'plate-05-parallax-motion-study.png',
  },
];

export const REQUIRED_KIT_PART_IDS: readonly string[] = [
  'char-tortoise',
  'char-hare',
  'char-squirrel',
  'char-rabbit-tall',
  'char-rabbit-small',
  'char-robin',
  'char-bluebird',
  'char-butterfly',
  'char-snail',
  'prop-oak',
  'prop-winding-path',
  'prop-daisy',
  'prop-buttercup-cluster',
  'prop-bluebell',
  'prop-grass-tuft',
  'prop-signpost',
  'prop-start-line',
  'prop-finish-line',
  'prop-daisy-basket',
  'prop-clover',
  'prop-meadow-bell-flower',
  'prop-motion-trail',
  'prop-music-notes',
  'prop-petal-accent',
  'prop-daisy-patch',
  'prop-oak-leaf',
  'prop-library-shelf',
  'prop-library-bookend',
  'prop-library-plant',
  'layer-sky-morning',
  'layer-sky-midday',
  'layer-sky-golden-hour',
  'layer-light-morning',
  'layer-light-midday',
  'layer-light-golden-hour',
  'layer-far-hills',
  'layer-far-treeline',
  'layer-mid-meadow-ground',
  'layer-foreground-left',
  'layer-foreground-right',
  'layer-library-wall',
  'layer-library-panel',
  'layer-library-foreground',
];

export const KIT_SVG_MAX_BYTES = 200 * 1024;
export const KIT_SVG_MAX_ELEMENTS = 800;
export const KIT_SOURCE_MAX_BYTES = 2 * 1024 * 1024;
export const KIT_GALLERY_FILES: readonly string[] = [KIT_GALLERY_INDEX_PATH, KIT_GALLERY_CSS_PATH];

const KIT_KIND_DIRS: Readonly<Record<KitPart['kind'], string>> = {
  character: 'characters',
  layer: 'layers',
  prop: 'props',
};

const KIT_KIND_PREFIXES: Readonly<Record<KitPart['kind'], string>> = {
  character: 'char-',
  layer: 'layer-',
  prop: 'prop-',
};

function readText(path: string): string | undefined {
  try {
    if (!statSync(path).isFile()) {
      return undefined;
    }
    return readFileSync(path, 'utf8');
  } catch {
    return undefined;
  }
}

function readBinary(path: string): Buffer | undefined {
  try {
    if (!statSync(path).isFile()) {
      return undefined;
    }
    return readFileSync(path);
  } catch {
    return undefined;
  }
}

function isWoff2(file: Buffer): boolean {
  return file.length >= 4 && file.subarray(0, 4).toString('ascii') === 'wOF2';
}

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function parsePngDimensions(file: Buffer): { width: number; height: number } | undefined {
  if (file.length < 24 || !file.subarray(0, 8).equals(PNG_SIGNATURE)) {
    return undefined;
  }
  if (file.readUInt32BE(8) !== 13 || file.subarray(12, 16).toString('ascii') !== 'IHDR') {
    return undefined;
  }
  return { height: file.readUInt32BE(20), width: file.readUInt32BE(16) };
}

function parseWebpDimensions(file: Buffer): { width: number; height: number } | undefined {
  if (
    file.length < 20 ||
    file.subarray(0, 4).toString('ascii') !== 'RIFF' ||
    file.subarray(8, 12).toString('ascii') !== 'WEBP'
  ) {
    return undefined;
  }

  let offset = 12;
  while (offset + 8 <= file.length) {
    const fourcc = file.subarray(offset, offset + 4).toString('ascii');
    const chunkSize = file.readUInt32LE(offset + 4);
    const dataStart = offset + 8;
    const dataEnd = dataStart + chunkSize;
    if (dataEnd > file.length) {
      return undefined;
    }
    const data = file.subarray(dataStart, dataEnd);

    if (fourcc === 'VP8X' && data.length >= 10) {
      const width = 1 + (data[4] ?? 0) + ((data[5] ?? 0) << 8) + ((data[6] ?? 0) << 16);
      const height = 1 + (data[7] ?? 0) + ((data[8] ?? 0) << 8) + ((data[9] ?? 0) << 16);
      return width > 0 && height > 0 ? { height, width } : undefined;
    }

    if (
      fourcc === 'VP8 ' &&
      data.length >= 10 &&
      data[3] === 0x9d &&
      data[4] === 0x01 &&
      data[5] === 0x2a
    ) {
      const width = data.readUInt16LE(6) & 0x3fff;
      const height = data.readUInt16LE(8) & 0x3fff;
      return width > 0 && height > 0 ? { height, width } : undefined;
    }

    if (fourcc === 'VP8L' && data.length >= 5 && data[0] === 0x2f) {
      const bits = data.readUInt32LE(1);
      const width = (bits & 0x3fff) + 1;
      const height = ((bits >> 14) & 0x3fff) + 1;
      return { height, width };
    }

    const paddedSize = chunkSize + (chunkSize % 2);
    offset = dataStart + paddedSize;
  }
  return undefined;
}

function findPaintedArtManifestPaths(root: string): string[] {
  const storiesRoot = join(root, 'stories');
  let entries: import('node:fs').Dirent[];
  try {
    entries = readdirSync(storiesRoot, { withFileTypes: true });
  } catch {
    return [];
  }
  const manifestPaths: string[] = [];
  for (const entry of entries.toSorted((left, right) =>
    left.name.localeCompare(right.name, 'en'),
  )) {
    if (!entry.isDirectory()) {
      continue;
    }
    const relativePath = `stories/${entry.name}/art.json`;
    if (readText(join(root, ...relativePath.split('/'))) !== undefined) {
      manifestPaths.push(relativePath);
    }
  }
  return manifestPaths;
}

function parseTokenValues(css: string): Map<string, string> {
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const values = new Map<string, string>();
  const declarationPattern = /(--[a-z0-9-]+)\s*:\s*([^;]+);/gi;
  let match = declarationPattern.exec(withoutComments);
  while (match !== null) {
    const token = match[1];
    const value = match[2];
    if (token !== undefined && value !== undefined) {
      const name = token.toLowerCase();
      // Keep the first declaration so base :root tokens win over theme overrides.
      if (!values.has(name)) {
        values.set(name, value.trim().replace(/\s+/g, ' '));
      }
    }
    match = declarationPattern.exec(withoutComments);
  }
  return values;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function hasExternalLink(value: string): boolean {
  return /\b(?:https?:\/\/|www\.)/i.test(value);
}

function normalizeTokenValue(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

function parseHexColor(
  value: string,
): { readonly blue: number; readonly green: number; readonly red: number } | undefined {
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value.trim());
  const hex = match?.[1];
  if (hex === undefined) {
    return undefined;
  }
  const expanded =
    hex.length === 3 ? [...hex].map((character) => `${character}${character}`).join('') : hex;
  return {
    blue: Number.parseInt(expanded.slice(4, 6), 16),
    green: Number.parseInt(expanded.slice(2, 4), 16),
    red: Number.parseInt(expanded.slice(0, 2), 16),
  };
}

function linearChannel(value: number): number {
  const normalized = value / 255;
  return normalized <= 0.03928 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
}

function relativeLuminance(color: {
  readonly blue: number;
  readonly green: number;
  readonly red: number;
}): number {
  return (
    0.2126 * linearChannel(color.red) +
    0.7152 * linearChannel(color.green) +
    0.0722 * linearChannel(color.blue)
  );
}

function contrastRatio(
  foreground: { readonly blue: number; readonly green: number; readonly red: number },
  background: { readonly blue: number; readonly green: number; readonly red: number },
): number {
  const lighter = Math.max(relativeLuminance(foreground), relativeLuminance(background));
  const darker = Math.min(relativeLuminance(foreground), relativeLuminance(background));
  return (lighter + 0.05) / (darker + 0.05);
}

function findEntityError(value: string): string | undefined {
  let cursor = 0;
  while (cursor < value.length) {
    const amp = value.indexOf('&', cursor);
    if (amp === -1) {
      return undefined;
    }
    const semicolon = value.indexOf(';', amp + 1);
    if (semicolon === -1) {
      return 'unescaped ampersand or unterminated entity reference';
    }
    const entity = value.slice(amp + 1, semicolon);
    if (!/^(?:amp|lt|gt|quot|apos|#\d+|#x[\da-fA-F]+)$/.test(entity)) {
      return `invalid entity reference "&${entity};"`;
    }
    cursor = semicolon + 1;
  }
  return undefined;
}

/** Checks that a reference plate is well-formed XML with one root element. */
function findXmlError(source: string): string | undefined {
  let index = 0;
  const stack: string[] = [];
  let rootSeen = false;

  while (index < source.length) {
    const nextTag = source.indexOf('<', index);
    if (nextTag === -1) {
      const trailing = source.slice(index).trim();
      if (trailing.length > 0) {
        if (stack.length === 0) {
          return 'text content outside the root element';
        }
        const entityError = findEntityError(trailing);
        if (entityError !== undefined) {
          return `${entityError} in text content`;
        }
      }
      break;
    }

    const text = source.slice(index, nextTag).trim();
    if (text.length > 0) {
      if (stack.length === 0) {
        return 'text content outside the root element';
      }
      const entityError = findEntityError(text);
      if (entityError !== undefined) {
        return `${entityError} in text content`;
      }
    }

    if (source.startsWith('<!--', nextTag)) {
      const end = source.indexOf('-->', nextTag + 4);
      if (end === -1) {
        return 'unterminated comment';
      }
      index = end + 3;
      continue;
    }

    if (source.startsWith('<?', nextTag)) {
      const end = source.indexOf('?>', nextTag + 2);
      if (end === -1) {
        return 'unterminated processing instruction';
      }
      index = end + 2;
      continue;
    }

    if (source.startsWith('<![CDATA[', nextTag)) {
      if (stack.length === 0) {
        return 'CDATA section outside the root element';
      }
      const end = source.indexOf(']]>', nextTag + 9);
      if (end === -1) {
        return 'unterminated CDATA section';
      }
      index = end + 3;
      continue;
    }

    if (/^<!DOCTYPE\s/i.test(source.slice(nextTag, nextTag + 10))) {
      if (rootSeen) {
        return 'DOCTYPE declared after the root element';
      }
      const end = source.indexOf('>', nextTag);
      if (end === -1) {
        return 'unterminated DOCTYPE';
      }
      index = end + 1;
      continue;
    }

    if (source.startsWith('</', nextTag)) {
      const closeMatch = /^<\/([A-Za-z_][\w:.-]*)\s*>/.exec(source.slice(nextTag));
      if (closeMatch === null) {
        return `malformed closing tag near offset ${nextTag}`;
      }
      const name = closeMatch[1];
      const open = stack.pop();
      if (open === undefined) {
        return `unexpected closing tag </${name ?? ''}>`;
      }
      if (open !== name) {
        return `mismatched closing tag </${name ?? ''}> for <${open}>`;
      }
      index = nextTag + closeMatch[0].length;
      continue;
    }

    const openMatch =
      /^<([A-Za-z_][\w:.-]*)((?:\s+[A-Za-z_:][\w:.-]*\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/.exec(
        source.slice(nextTag),
      );
    if (openMatch === null) {
      return `malformed opening tag near offset ${nextTag}`;
    }
    const name = openMatch[1];
    if (name === undefined) {
      return `malformed opening tag near offset ${nextTag}`;
    }
    const attributesText = openMatch[2] ?? '';
    const seenAttributes = new Set<string>();
    for (const attributeMatch of attributesText.matchAll(
      /([A-Za-z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g,
    )) {
      const attributeName = attributeMatch[1] ?? '';
      if (seenAttributes.has(attributeName)) {
        return `duplicate attribute "${attributeName}" on <${name}>`;
      }
      seenAttributes.add(attributeName);
      const attributeValue = attributeMatch[2] ?? attributeMatch[3] ?? '';
      if (attributeValue.includes('<')) {
        return `invalid "<" in attribute "${attributeName}" on <${name}>`;
      }
      const entityError = findEntityError(attributeValue);
      if (entityError !== undefined) {
        return `${entityError} in attribute "${attributeName}" on <${name}>`;
      }
    }
    const selfClosing = openMatch[3] === '/';
    if (stack.length === 0) {
      if (rootSeen) {
        return 'multiple root elements';
      }
      rootSeen = true;
    }
    if (!selfClosing) {
      stack.push(name);
    }
    index = nextTag + openMatch[0].length;
  }

  if (!rootSeen) {
    return 'no root element';
  }
  if (stack.length > 0) {
    return `unclosed element <${stack[stack.length - 1] ?? ''}>`;
  }
  return undefined;
}

function findExternalResource(markup: string): string | undefined {
  const withoutXmlns = markup.replace(/\sxmlns(?::[a-z0-9-]+)?\s*=\s*(?:"[^"]*"|'[^']*')/gi, '');
  const styleBlocks = [...withoutXmlns.matchAll(/<style\b[^>]*>[\s\S]*?<\/style>/gi)].map(
    (match) => match[0],
  );
  const tagsWithoutText = withoutXmlns.replace(/>[^<]*</g, '><');
  const inspectable = `${tagsWithoutText}\n${styleBlocks.join('\n')}`;
  if (/https?:\/\//i.test(inspectable)) {
    return 'http(s) URL';
  }
  if (/@import\b/i.test(inspectable)) {
    return 'CSS @import';
  }
  for (const match of inspectable.matchAll(/\s(?:xlink:)?href\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) {
    const target = match[1] ?? match[2] ?? '';
    if (!target.startsWith('#')) {
      return `href="${target}"`;
    }
  }
  for (const match of inspectable.matchAll(/\ssrc\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) {
    const target = match[1] ?? match[2] ?? '';
    return `src="${target}"`;
  }
  for (const match of inspectable.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)\s]+))\s*\)/gi)) {
    const target = match[1] ?? match[2] ?? match[3] ?? '';
    if (!target.startsWith('#')) {
      return `url(${target})`;
    }
  }
  return undefined;
}

function checkReferencePlate(
  relativePath: string,
  source: string,
  tokens: ReadonlyMap<string, string> | undefined,
): string[] {
  const errors: string[] = [];
  const withoutComments = source.replace(/<!--[\s\S]*?-->/g, '');

  const xmlError = findXmlError(source);
  if (xmlError !== undefined) {
    errors.push(`art plate ${relativePath} is not valid XML (${xmlError})`);
  }

  const leading = withoutComments.replace(/^\s+/, '').replace(/^<\?[\s\S]*?\?>\s*/, '');
  if (!/^<svg\b/i.test(leading)) {
    errors.push(`art plate ${relativePath} root element must be <svg>`);
  }

  const svgTagMatch = /<svg\b[^>]*>/i.exec(withoutComments);
  const viewBoxMatch =
    svgTagMatch === null ? null : /viewBox\s*=\s*["']([^"']*)["']/i.exec(svgTagMatch[0]);
  const viewBox = viewBoxMatch?.[1]?.trim().replace(/\s+/g, ' ');
  if (viewBox === undefined) {
    errors.push(
      `art plate ${relativePath} must declare viewBox "0 0 ${PLATE_WIDTH} ${PLATE_HEIGHT}"`,
    );
  } else if (viewBox !== `0 0 ${PLATE_WIDTH} ${PLATE_HEIGHT}`) {
    errors.push(
      `art plate ${relativePath} must use viewBox "0 0 ${PLATE_WIDTH} ${PLATE_HEIGHT}" (found "${viewBox}")`,
    );
  }

  const title = /<title\b[^>]*>([\s\S]*?)<\/title>/i
    .exec(withoutComments)?.[1]
    ?.replace(/<[^>]*>/g, '')
    .trim();
  if (title === undefined || title.length === 0) {
    errors.push(`art plate ${relativePath} must include a non-empty <title>`);
  }
  const desc = /<desc\b[^>]*>([\s\S]*?)<\/desc>/i
    .exec(withoutComments)?.[1]
    ?.replace(/<[^>]*>/g, '')
    .trim();
  if (desc === undefined || desc.length === 0) {
    errors.push(`art plate ${relativePath} must include a non-empty <desc>`);
  }

  if (/<script\b/i.test(withoutComments)) {
    errors.push(`art plate ${relativePath} must not contain <script>`);
  }
  if (/<[^>]+\son[a-z]+\s*=/i.test(withoutComments)) {
    errors.push(`art plate ${relativePath} must not contain inline event handlers`);
  }
  if (/<foreignObject\b/i.test(withoutComments)) {
    errors.push(`art plate ${relativePath} must not contain <foreignObject>`);
  }
  if (/javascript\s*:/i.test(withoutComments)) {
    errors.push(`art plate ${relativePath} must not contain javascript: URLs`);
  }
  if (/<image\b/i.test(withoutComments) || /data\s*:\s*image\//i.test(withoutComments)) {
    errors.push(`art plate ${relativePath} must not contain embedded raster images`);
  }

  const externalResource = findExternalResource(withoutComments);
  if (externalResource !== undefined) {
    errors.push(
      `art plate ${relativePath} must not reference external URLs or resources (${externalResource})`,
    );
  }

  const nonArtToken = /var\(\s*(--(?!art-)[a-z0-9-]+)/i.exec(withoutComments);
  if (nonArtToken?.[1] !== undefined) {
    errors.push(
      `art plate ${relativePath} must use --art-* tokens via var(--art-*, fallback) (found ${nonArtToken[1]})`,
    );
  }

  if (tokens !== undefined) {
    let validTokenUses = 0;
    for (const match of withoutComments.matchAll(
      /var\(\s*(--art-[a-z0-9-]+)\s*(?:,\s*([^)]*))?\)/gi,
    )) {
      const token = match[1]?.toLowerCase();
      const fallback = match[2]?.trim();
      if (token === undefined) {
        continue;
      }
      const expected = tokens.get(token);
      if (expected === undefined) {
        errors.push(`art plate ${relativePath} uses unknown art token "${token}"`);
        continue;
      }
      validTokenUses += 1;
      if (fallback === undefined || fallback.length === 0) {
        errors.push(`art plate ${relativePath} uses ${token} without a fallback value`);
        continue;
      }
      if (normalizeTokenValue(fallback) !== normalizeTokenValue(expected)) {
        errors.push(
          `art plate ${relativePath} token fallback mismatch for ${token}: "${fallback}" does not match "${expected}" in ${ART_TOKENS_PATH}`,
        );
      }
    }

    if (validTokenUses === 0) {
      errors.push(`art plate ${relativePath} must use art tokens via var(--art-*, fallback)`);
    }

    const withoutTokenUses = withoutComments.replace(
      /var\(\s*--art-[a-z0-9-]+\s*(?:,[^)]*)?\)/gi,
      '',
    );
    const withoutLocalReferences = withoutTokenUses
      .replace(/\b(?:xlink:)?href\s*=\s*(?:"#[^"]*"|'#[^']*')/gi, '')
      .replace(/url\(\s*(?:"#[^"]*"|'#[^']*'|#[\w:.-]+)\s*\)/gi, '');
    const rawColor = /(#[0-9a-f]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\))/i.exec(
      withoutLocalReferences,
    );
    if (rawColor?.[0] !== undefined) {
      errors.push(
        `art plate ${relativePath} uses raw color literal "${rawColor[0]}" outside an art-token fallback`,
      );
    }
  }

  return errors;
}

/** Verifies that every required token group has at least one declaration. */
export const tokensCheck: AssetCheck = {
  name: 'tokens',
  run(root) {
    const css = readText(join(root, TOKENS_PATH));
    if (css === undefined) {
      return [`missing token source ${TOKENS_PATH}`];
    }

    const declared = new Set(parseTokenValues(css).keys());

    const errors: string[] = [];
    for (const group of TOKEN_GROUPS) {
      const present = [...declared].some((token) => token.startsWith(group.prefix));
      if (!present) {
        errors.push(
          `missing token group "${group.name}" (expected a "${group.prefix}*" custom property in ${TOKENS_PATH})`,
        );
      }
    }
    return errors;
  },
};

function parseTagAttributes(tag: string): Map<string, string> {
  const attributes = new Map<string, string>();
  for (const match of tag.matchAll(/([A-Za-z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
    const name = match[1]?.toLowerCase();
    const value = match[2] ?? match[3] ?? '';
    if (name !== undefined && !attributes.has(name)) {
      attributes.set(name, value);
    }
  }
  return attributes;
}

function parsePoint(value: string): { readonly x: number; readonly y: number } | undefined {
  const match = /^\s*(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s*$/.exec(value);
  if (match?.[1] === undefined || match[2] === undefined) {
    return undefined;
  }
  return { x: Number(match[1]), y: Number(match[2]) };
}

function pointsEqual(
  left: { readonly x: number; readonly y: number },
  right: { readonly x: number; readonly y: number },
): boolean {
  return Math.abs(left.x - right.x) < 1e-6 && Math.abs(left.y - right.y) < 1e-6;
}

function numbersEqual(left: number, right: number): boolean {
  return Math.abs(left - right) < 1e-9;
}

function extractRootSvgTag(withoutComments: string): string | undefined {
  const leading = withoutComments.replace(/^\s+/, '').replace(/^<\?[\s\S]*?\?>\s*/, '');
  return /^<svg\b[^>]*>/i.exec(leading)?.[0];
}

function collectSvgGroupTags(withoutComments: string): Array<Map<string, string>> {
  return [...withoutComments.matchAll(/<g\b[^>]*>/gi)].map((match) => parseTagAttributes(match[0]));
}

function isHiddenExpression(attributes: ReadonlyMap<string, string>): boolean {
  if (attributes.get('display')?.trim().toLowerCase() === 'none') {
    return true;
  }
  return /display\s*:\s*none/i.test(attributes.get('style') ?? '');
}

function walkKitSvgFiles(directory: string, prefix: string, results: string[]): void {
  let entries: import('node:fs').Dirent[];
  try {
    entries = readdirSync(directory, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    const relativePath = prefix.length > 0 ? `${prefix}/${entry.name}` : entry.name;
    const fullPath = join(directory, entry.name);
    if (entry.isDirectory()) {
      walkKitSvgFiles(fullPath, relativePath, results);
    } else if (entry.isFile() && entry.name.endsWith('.svg')) {
      results.push(relativePath);
    }
  }
}

const CSS_NAMED_COLORS = new Set(
  `aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen`.split(
    /\s+/,
  ),
);

const SAFE_COLOR_KEYWORDS = new Set([
  'none',
  'transparent',
  'currentcolor',
  'inherit',
  'contextfill',
  'contextstroke',
]);

const PURE_BLACK_PATTERN =
  /#000(?:000(?:[0-9a-f]{2})?|[0-9a-f])?(?![0-9a-f])|rgba?\(\s*0+(?:\.0+)?%?(?:\s*[, ]\s*)0+(?:\.0+)?%?(?:\s*[, ]\s*)0+(?:\.0+)?%?(?:\s*[,/]\s*[^)]+)?\s*\)|hsla?\(\s*[^,)\s]+(?:deg|rad|grad|turn)?\s*(?:\s*[, ]\s*)0+(?:\.0+)?%\s*(?:\s*[, ]\s*)0+(?:\.0+)?%(?:\s*[,/]\s*[^)]+)?\s*\)/i;

function collectStyleColorDeclarations(css: string): string[] {
  const values: string[] = [];
  for (const match of css.matchAll(
    /(?<![-\w])(?:fill|stroke|stop-color|flood-color|lighting-color|color|solid-color)\s*:\s*([^;}"']+)/gi,
  )) {
    const value = match[1]?.trim();
    if (value !== undefined && value.length > 0) {
      values.push(value);
    }
  }
  return values;
}

function collectColorDeclarationValues(withoutComments: string): string[] {
  const values: string[] = [];
  const colorAttributes = new Set([
    'fill',
    'stroke',
    'stop-color',
    'flood-color',
    'lighting-color',
    'color',
    'solid-color',
  ]);
  for (const tagMatch of withoutComments.matchAll(/<[A-Za-z][\w:-]*\b[^>]*>/g)) {
    const attributes = parseTagAttributes(tagMatch[0]);
    for (const [name, value] of attributes) {
      if (colorAttributes.has(name)) {
        values.push(value);
      }
      if (name === 'style') {
        values.push(...collectStyleColorDeclarations(value));
      }
    }
  }
  for (const styleBlock of withoutComments.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) {
    values.push(...collectStyleColorDeclarations(styleBlock[1] ?? ''));
  }
  return values;
}

function stripColorTokenAndLocalRefs(value: string): string {
  return value
    .replace(/var\(\s*--art-[a-z0-9-]+\s*(?:,[^)]*)?\)/gi, ' ')
    .replace(/url\(\s*(?:"#[^"]*"|'#[^']*'|#[\w:.-]+)\s*\)/gi, ' ')
    .replace(/!important/gi, ' ')
    .trim();
}

function validateKitPart(
  part: KitPart,
  relativePath: string,
  source: string,
  tokens: ReadonlyMap<string, string> | undefined,
  idOwners: Map<string, string>,
): string[] {
  const prefix = `kit part "${part.id}" (${relativePath})`;
  const errors: string[] = [];
  const withoutComments = source.replace(/<!--[\s\S]*?-->/g, '');

  const xmlError = findXmlError(source);
  if (xmlError !== undefined) {
    errors.push(`${prefix}: is not valid XML (${xmlError})`);
  }

  const rootTag = extractRootSvgTag(withoutComments);
  if (rootTag === undefined) {
    errors.push(`${prefix}: root element must be <svg>`);
  }
  const rootAttributes =
    rootTag === undefined ? new Map<string, string>() : parseTagAttributes(rootTag);

  if (rootTag !== undefined) {
    if (rootAttributes.get('xmlns') !== 'http://www.w3.org/2000/svg') {
      errors.push(`${prefix}: <svg> root must declare xmlns="http://www.w3.org/2000/svg"`);
    }
  }

  const seenIds = new Set<string>();
  for (const tagMatch of withoutComments.matchAll(/<[A-Za-z][\w:-]*\b[^>]*>/g)) {
    const id = parseTagAttributes(tagMatch[0]).get('id');
    if (id === undefined) {
      continue;
    }
    if (seenIds.has(id)) {
      errors.push(`${prefix}: duplicate internal SVG id "${id}"`);
    }
    seenIds.add(id);
    if (id !== part.id && !id.startsWith(`${part.id}-`)) {
      errors.push(
        `${prefix}: internal SVG id "${id}" must equal "${part.id}" or start with "${part.id}-"`,
      );
    }
    const owner = idOwners.get(id);
    if (owner !== undefined && owner !== part.id) {
      errors.push(
        `${prefix}: duplicate internal SVG id "${id}" already used by kit part "${owner}"`,
      );
    } else {
      idOwners.set(id, part.id);
    }
  }

  const title = /<title\b[^>]*>([\s\S]*?)<\/title>/i
    .exec(withoutComments)?.[1]
    ?.replace(/<[^>]*>/g, '')
    .trim();
  if (title === undefined || title.length === 0) {
    errors.push(`${prefix}: must include a non-empty <title>`);
  }
  const desc = /<desc\b[^>]*>([\s\S]*?)<\/desc>/i
    .exec(withoutComments)?.[1]
    ?.replace(/<[^>]*>/g, '')
    .trim();
  if (desc === undefined || desc.length === 0) {
    errors.push(`${prefix}: must include a non-empty <desc>`);
  }

  if (/<script\b/i.test(withoutComments)) {
    errors.push(`${prefix}: must not contain <script>`);
  }
  if (/<[^>]+\son[a-z]+\s*=/i.test(withoutComments)) {
    errors.push(`${prefix}: must not contain inline event handlers`);
  }
  if (/javascript\s*:/i.test(withoutComments)) {
    errors.push(`${prefix}: must not contain javascript: URLs`);
  }
  if (/<foreignObject\b/i.test(withoutComments)) {
    errors.push(`${prefix}: must not contain <foreignObject>`);
  }
  if (/<image\b/i.test(withoutComments) || /data\s*:\s*image\//i.test(withoutComments)) {
    errors.push(`${prefix}: must not contain embedded raster images`);
  }
  if (/<text\b/i.test(withoutComments)) {
    errors.push(`${prefix}: must not contain <text> production copy`);
  }
  const externalResource = findExternalResource(withoutComments);
  if (externalResource !== undefined) {
    errors.push(`${prefix}: must not reference external URLs or resources (${externalResource})`);
  }
  if (PURE_BLACK_PATTERN.test(withoutComments)) {
    errors.push(`${prefix}: must not use pure black`);
  }
  const heavyFilter = /<(feGaussianBlur|feTurbulence|feDropShadow)\b/i.exec(withoutComments);
  if (heavyFilter?.[1] !== undefined) {
    errors.push(`${prefix}: must not use heavy filter primitive <${heavyFilter[1]}>`);
  }
  const filterCount = (withoutComments.match(/<filter\b/gi) ?? []).length;
  if (filterCount > 2) {
    errors.push(`${prefix}: must use at most 2 lightweight static filters (found ${filterCount})`);
  }
  if (/filter\s*:[^;"']*(?:blur|drop-shadow)\s*\(/i.test(withoutComments)) {
    errors.push(`${prefix}: must not use heavy CSS filter functions`);
  }

  const nonArtToken = /var\(\s*(--(?!art-)[a-z0-9-]+)/i.exec(withoutComments);
  if (nonArtToken?.[1] !== undefined) {
    errors.push(
      `${prefix}: must use --art-* tokens via var(--art-*, fallback) (found ${nonArtToken[1]})`,
    );
  }

  if (tokens === undefined) {
    errors.push(
      `${prefix}: cannot verify token fallbacks: missing art token source ${ART_TOKENS_PATH}`,
    );
  } else {
    let validTokenUses = 0;
    for (const match of withoutComments.matchAll(
      /var\(\s*(--art-[a-z0-9-]+)\s*(?:,\s*([^)]*))?\)/gi,
    )) {
      const token = match[1]?.toLowerCase();
      const fallback = match[2]?.trim();
      if (token === undefined) {
        continue;
      }
      const expected = tokens.get(token);
      if (expected === undefined) {
        errors.push(`${prefix}: uses unknown art token "${token}"`);
        continue;
      }
      validTokenUses += 1;
      if (fallback === undefined || fallback.length === 0) {
        errors.push(`${prefix}: uses ${token} without a fallback value`);
        continue;
      }
      if (normalizeTokenValue(fallback) !== normalizeTokenValue(expected)) {
        errors.push(
          `${prefix}: token fallback mismatch for ${token}: "${fallback}" does not match "${expected}" in ${ART_TOKENS_PATH}`,
        );
      }
    }
    if (validTokenUses === 0) {
      errors.push(`${prefix}: must use art tokens via var(--art-*, fallback)`);
    }
  }

  const withoutTokenUses = withoutComments.replace(
    /var\(\s*--art-[a-z0-9-]+\s*(?:,[^)]*)?\)/gi,
    '',
  );
  const withoutLocalReferences = withoutTokenUses
    .replace(/\b(?:xlink:)?href\s*=\s*(?:"#[^"]*"|'#[^']*')/gi, '')
    .replace(/url\(\s*(?:"#[^"]*"|'#[^']*'|#[\w:.-]+)\s*\)/gi, '');
  const rawColor = /(#[0-9a-f]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\))/i.exec(withoutLocalReferences);
  if (rawColor?.[0] !== undefined) {
    errors.push(`${prefix}: uses raw color literal "${rawColor[0]}" outside an art-token fallback`);
  }
  const reportedNamedColors = new Set<string>();
  let reportedNamedBlack = false;
  for (const value of collectColorDeclarationValues(withoutComments)) {
    const stripped = stripColorTokenAndLocalRefs(value);
    for (const wordMatch of stripped.matchAll(/[a-z]+/gi)) {
      const word = (wordMatch[0] ?? '').toLowerCase();
      if (SAFE_COLOR_KEYWORDS.has(word) || !CSS_NAMED_COLORS.has(word)) {
        continue;
      }
      if (!reportedNamedColors.has(word)) {
        reportedNamedColors.add(word);
        errors.push(`${prefix}: uses raw color literal "${word}" outside an art-token fallback`);
      }
      if (word === 'black' && !reportedNamedBlack) {
        reportedNamedBlack = true;
        errors.push(`${prefix}: must not use pure black`);
      }
    }
  }

  const byteLength = Buffer.byteLength(source, 'utf8');
  if (byteLength > KIT_SVG_MAX_BYTES) {
    errors.push(
      `${prefix}: exceeds the 200 KB SVG budget (${byteLength} bytes > ${KIT_SVG_MAX_BYTES})`,
    );
  }
  const elementCount = (withoutComments.match(/<[A-Za-z][\w:-]*\b/g) ?? []).length;
  if (elementCount > KIT_SVG_MAX_ELEMENTS) {
    errors.push(
      `${prefix}: exceeds the 800 element budget (${elementCount} > ${KIT_SVG_MAX_ELEMENTS})`,
    );
  }

  const rawViewBox = rootAttributes.get('viewbox');
  const viewBox = rawViewBox?.trim().replace(/\s+/g, ' ');
  if (viewBox === undefined || viewBox.length === 0) {
    errors.push(`${prefix}: must declare a viewBox`);
  } else if (part.kind === 'layer') {
    if (viewBox !== KIT_BLEED_VIEW_BOX) {
      errors.push(`${prefix}: layer viewBox must be "${KIT_BLEED_VIEW_BOX}" (found "${viewBox}")`);
    }
  } else {
    const localMatch = /^0 0 (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)$/.exec(viewBox);
    if (localMatch === null || Number(localMatch[1]) <= 0 || Number(localMatch[2]) <= 0) {
      errors.push(
        `${prefix}: must use a tight local numeric viewBox "0 0 <width> <height>" (found "${viewBox}")`,
      );
    }
  }

  const svgGroundRaw = rootAttributes.get('data-ground');
  if (part.ground !== undefined) {
    if (svgGroundRaw === undefined) {
      errors.push(
        `${prefix}: <svg> root must declare data-ground="${part.ground.x} ${part.ground.y}"`,
      );
    } else {
      const svgGround = parsePoint(svgGroundRaw);
      if (svgGround === undefined || !pointsEqual(svgGround, part.ground)) {
        errors.push(
          `${prefix}: root data-ground="${svgGroundRaw}" must match catalog ground (${part.ground.x}, ${part.ground.y})`,
        );
      }
    }
  } else if (part.kind === 'character') {
    errors.push(`${prefix}: character catalog entry must declare a ground point`);
  } else if (svgGroundRaw !== undefined) {
    errors.push(`${prefix}: root data-ground="${svgGroundRaw}" is not declared in the kit catalog`);
  }

  const groupTags = collectSvgGroupTags(withoutComments);
  const svgPivots = new Map<string, { readonly x: number; readonly y: number }>();
  const svgPivotRaw = new Map<string, string>();
  for (const group of groupTags) {
    const partName = group.get('data-part');
    const pivotRaw = group.get('data-pivot');
    if (partName === undefined && pivotRaw === undefined) {
      continue;
    }
    if (partName === undefined || pivotRaw === undefined) {
      errors.push(
        `${prefix}: every rig group must pair data-part and data-pivot (found ${partName === undefined ? `data-pivot="${pivotRaw ?? ''}"` : `data-part="${partName}"`})`,
      );
      continue;
    }
    const point = parsePoint(pivotRaw);
    if (point === undefined) {
      errors.push(`${prefix}: invalid data-pivot="${pivotRaw}" on data-part "${partName}"`);
      continue;
    }
    if (svgPivots.has(partName)) {
      errors.push(`${prefix}: duplicate data-part "${partName}"`);
      continue;
    }
    svgPivots.set(partName, point);
    svgPivotRaw.set(partName, pivotRaw);
  }

  for (const pivot of part.pivots) {
    const svgPoint = svgPivots.get(pivot.part);
    if (svgPoint === undefined) {
      errors.push(
        `${prefix}: catalog pivot "${pivot.part}" (${pivot.x}, ${pivot.y}) is missing from SVG data-part groups`,
      );
      continue;
    }
    if (!pointsEqual(svgPoint, { x: pivot.x, y: pivot.y })) {
      errors.push(
        `${prefix}: pivot "${pivot.part}" mismatch: catalog (${pivot.x}, ${pivot.y}), SVG "${svgPivotRaw.get(pivot.part) ?? ''}"`,
      );
    }
  }
  for (const partName of svgPivots.keys()) {
    if (!part.pivots.some((pivot) => pivot.part === partName)) {
      errors.push(`${prefix}: SVG data-part "${partName}" is not listed in catalog pivots`);
    }
  }

  const expectedExpressions = part.expressions ?? [];
  const svgExpressions = new Map<string, { hidden: boolean; count: number }>();
  for (const group of groupTags) {
    const expressionId = group.get('data-expression');
    if (expressionId === undefined) {
      continue;
    }
    const existing = svgExpressions.get(expressionId);
    if (existing !== undefined) {
      existing.count += 1;
      errors.push(`${prefix}: duplicate data-expression "${expressionId}"`);
      continue;
    }
    svgExpressions.set(expressionId, {
      count: 1,
      hidden: isHiddenExpression(group),
    });
  }
  for (const expression of expectedExpressions) {
    const svgExpression = svgExpressions.get(expression.id);
    if (svgExpression === undefined) {
      errors.push(
        `${prefix}: missing expression group data-expression="${expression.id}" (${expression.label})`,
      );
      continue;
    }
    if (expression.default) {
      if (svgExpression.hidden) {
        errors.push(`${prefix}: default expression "${expression.id}" must be visible in the SVG`);
      }
    } else if (!svgExpression.hidden) {
      errors.push(
        `${prefix}: non-default expression "${expression.id}" must be hidden with display="none"`,
      );
    }
  }
  for (const expressionId of svgExpressions.keys()) {
    if (!expectedExpressions.some((expression) => expression.id === expressionId)) {
      errors.push(
        `${prefix}: SVG data-expression "${expressionId}" is not declared in the kit catalog`,
      );
    }
  }
  if (expectedExpressions.length > 0) {
    const visibleExpressions = [...svgExpressions.entries()]
      .filter(([, value]) => !value.hidden)
      .map(([id]) => id);
    if (visibleExpressions.length !== 1) {
      errors.push(
        `${prefix}: expected exactly one visible default expression, found ${visibleExpressions.length} (${visibleExpressions.join(', ') || 'none'})`,
      );
    }
  }

  const svgLayer = rootAttributes.get('data-layer');
  const svgParallaxRaw = rootAttributes.get('data-parallax');
  const svgLighting = rootAttributes.get('data-lighting');
  if (part.kind === 'layer') {
    if (svgLayer === undefined) {
      errors.push(`${prefix}: layer SVG must declare root data-layer="${part.layer}"`);
    } else if (svgLayer !== part.layer) {
      errors.push(
        `${prefix}: root data-layer="${svgLayer}" must match catalog layer "${part.layer}"`,
      );
    }
    const range = KIT_PARALLAX_RANGES[part.layer];
    if (part.parallax === undefined) {
      errors.push(`${prefix}: catalog layer part must declare parallax`);
    } else if (part.parallax < range.min || part.parallax > range.max) {
      errors.push(
        `${prefix}: catalog parallax ${part.parallax} is outside the ${range.min}–${range.max} range for layer "${part.layer}"`,
      );
    }
    if (svgParallaxRaw === undefined) {
      errors.push(`${prefix}: layer SVG must declare a numeric root data-parallax`);
    } else if (!/^-?\d+(?:\.\d+)?$/.test(svgParallaxRaw.trim())) {
      errors.push(`${prefix}: root data-parallax="${svgParallaxRaw}" must be a numeric value`);
    } else {
      const svgParallax = Number(svgParallaxRaw);
      if (svgParallax < range.min || svgParallax > range.max) {
        errors.push(
          `${prefix}: root data-parallax="${svgParallaxRaw}" is outside the ${range.min}–${range.max} range for layer "${part.layer}"`,
        );
      }
      if (part.parallax !== undefined && !numbersEqual(svgParallax, part.parallax)) {
        errors.push(
          `${prefix}: root data-parallax="${svgParallaxRaw}" must match catalog parallax ${part.parallax}`,
        );
      }
    }
    if (
      (part.layer === 'sky' || part.layer === 'light-atmosphere') &&
      part.lighting === undefined
    ) {
      errors.push(`${prefix}: catalog lighting is required for layer "${part.layer}"`);
    }
  } else {
    if (svgLayer !== undefined) {
      errors.push(`${prefix}: non-layer part must not declare root data-layer="${svgLayer}"`);
    }
    if (svgParallaxRaw !== undefined) {
      errors.push(
        `${prefix}: non-layer part must not declare root data-parallax="${svgParallaxRaw}"`,
      );
    }
  }
  if (part.lighting !== undefined) {
    if (svgLighting === undefined) {
      errors.push(`${prefix}: <svg> root must declare data-lighting="${part.lighting}"`);
    } else if (svgLighting !== part.lighting) {
      errors.push(
        `${prefix}: root data-lighting="${svgLighting}" must match catalog lighting "${part.lighting}"`,
      );
    }
  } else if (svgLighting !== undefined) {
    errors.push(
      `${prefix}: root data-lighting="${svgLighting}" is not declared in the kit catalog`,
    );
  }

  return errors;
}

/** Verifies the required --art-* token groups, registered properties and WCAG contrast pairs. */
export const artTokensCheck: AssetCheck = {
  name: 'art-tokens',
  run(root) {
    const css = readText(join(root, ART_TOKENS_PATH));
    if (css === undefined) {
      return [`missing art token source ${ART_TOKENS_PATH}`];
    }

    const tokens = parseTokenValues(css);
    const errors: string[] = [];
    const registered = new Set(REQUIRED_ART_TOKENS);

    for (const group of ART_TOKEN_GROUPS) {
      const present = [...tokens.keys()].some((token) => token.startsWith(group.prefix));
      if (!present) {
        errors.push(
          `missing art token group "${group.name}" (expected a "${group.prefix}*" custom property in ${ART_TOKENS_PATH})`,
        );
      }
      for (const token of group.tokens) {
        if (!tokens.has(token)) {
          errors.push(`missing art token "${token}" in ${ART_TOKENS_PATH}`);
        }
      }
    }

    for (const token of tokens.keys()) {
      if (token.startsWith('--art-') && !registered.has(token)) {
        errors.push(
          `unregistered art token "${token}" in ${ART_TOKENS_PATH} (register it in tools/assets/validate-assets.ts)`,
        );
      }
    }

    const tokensCss = readText(join(root, TOKENS_PATH));
    if (tokensCss !== undefined) {
      const withoutComments = tokensCss.replace(/\/\*[\s\S]*?\*\//g, '');
      if (!/@import\s+['"]\.\/art-tokens\.css['"]\s*;/i.test(withoutComments)) {
        errors.push(`${TOKENS_PATH} must import ./art-tokens.css`);
      }
    }

    for (const pair of ART_CONTRAST_PAIRS) {
      const foregroundValue = tokens.get(pair.foreground);
      const backgroundValue = tokens.get(pair.background);
      if (foregroundValue === undefined || backgroundValue === undefined) {
        continue;
      }
      const foreground = parseHexColor(foregroundValue);
      const background = parseHexColor(backgroundValue);
      if (foreground === undefined || background === undefined) {
        const invalidToken = foreground === undefined ? pair.foreground : pair.background;
        errors.push(
          `contrast pair "${pair.name}" requires a hex color for ${invalidToken} in ${ART_TOKENS_PATH}`,
        );
        continue;
      }
      const ratio = contrastRatio(foreground, background);
      if (ratio < pair.minimum) {
        errors.push(
          `contrast pair "${pair.name}" (${pair.foreground} on ${pair.background}) is ${ratio.toFixed(2)}:1, below ${pair.minimum}:1 minimum in ${ART_TOKENS_PATH}`,
        );
      }
    }

    return errors;
  },
};

/** Verifies the five reference SVG plates, their PNG previews and token fallbacks. */
export const artPlatesCheck: AssetCheck = {
  name: 'art-plates',
  run(root) {
    const errors: string[] = [];
    const artCss = readText(join(root, ART_TOKENS_PATH));
    const tokens = artCss === undefined ? undefined : parseTokenValues(artCss);
    if (tokens === undefined) {
      errors.push(
        `cannot verify plate token fallbacks: missing art token source ${ART_TOKENS_PATH}`,
      );
    }

    for (const plate of REQUIRED_PLATES) {
      const platePath = `${ART_REFERENCE_DIR}/${plate.file}`;
      const previewPath = `${ART_PREVIEW_DIR}/${plate.preview}`;
      const svg = readText(join(root, platePath));
      if (svg === undefined) {
        errors.push(`missing art plate ${platePath}`);
      } else {
        errors.push(...checkReferencePlate(platePath, svg, tokens));
      }

      const preview = readBinary(join(root, previewPath));
      if (preview === undefined) {
        errors.push(`missing PNG preview ${previewPath} for art plate ${platePath}`);
        continue;
      }
      const dimensions = parsePngDimensions(preview);
      if (dimensions === undefined) {
        errors.push(`preview ${previewPath} is not a valid PNG file`);
        continue;
      }
      if (dimensions.width !== PLATE_WIDTH || dimensions.height !== PLATE_HEIGHT) {
        errors.push(
          `preview ${previewPath} is ${dimensions.width}x${dimensions.height}, expected ${PLATE_WIDTH}x${PLATE_HEIGHT}`,
        );
      }
    }

    return errors;
  },
};

/** Verifies the web app manifest fields, token-derived colors and icon references. */
export const manifestCheck: AssetCheck = {
  name: 'manifest',
  run(root) {
    const text = readText(join(root, MANIFEST_PATH));
    if (text === undefined) {
      return [`missing web app manifest ${MANIFEST_PATH}`];
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      return [`${MANIFEST_PATH} is not valid JSON (${detail})`];
    }
    if (!isRecord(parsed)) {
      return [`${MANIFEST_PATH} must contain a JSON object`];
    }

    const errors: string[] = [];
    if (!isNonEmptyString(parsed.name)) {
      errors.push('manifest "name" must be a non-empty string');
    }
    if (!isNonEmptyString(parsed.short_name)) {
      errors.push('manifest "short_name" must be a non-empty string');
    }
    if (!isNonEmptyString(parsed.start_url) || !parsed.start_url.startsWith('/')) {
      errors.push('manifest "start_url" must be a root-relative path starting with "/"');
    }
    if (parsed.display !== 'standalone') {
      errors.push('manifest "display" must be "standalone"');
    }

    const tokensCss = readText(join(root, TOKENS_PATH));
    if (tokensCss === undefined) {
      errors.push(`cannot verify manifest colors: missing token source ${TOKENS_PATH}`);
    } else {
      const tokens = parseTokenValues(tokensCss);
      for (const [field, token] of [
        ['theme_color', MANIFEST_THEME_TOKEN],
        ['background_color', MANIFEST_BACKGROUND_TOKEN],
      ] as const) {
        const value = parsed[field];
        const expected = tokens.get(token);
        if (expected === undefined) {
          errors.push(
            `token "${token}" is missing from ${TOKENS_PATH}, cannot verify manifest "${field}"`,
          );
          continue;
        }
        if (typeof value !== 'string' || !/^#[0-9a-f]{6}$/i.test(value)) {
          errors.push(
            `manifest "${field}" must be a 6-digit hex color matching token "${token}" (${expected})`,
          );
        } else if (value.toLowerCase() !== expected.toLowerCase()) {
          errors.push(
            `manifest ${field} "${value}" must match token "${token}" (${expected}) from ${TOKENS_PATH}`,
          );
        }
      }
    }

    const icons = parsed.icons;
    if (!Array.isArray(icons)) {
      errors.push('manifest "icons" must be an array');
      return errors;
    }

    for (const icon of icons) {
      if (!isRecord(icon)) {
        errors.push('manifest icon entries must be objects');
        continue;
      }
      if (!isNonEmptyString(icon.src) || /^(?:[a-z]+:|\/)/i.test(icon.src)) {
        errors.push('manifest icon "src" must be a relative path');
      }
      if (!isNonEmptyString(icon.sizes) || !/^\d+x\d+$/.test(icon.sizes)) {
        errors.push('manifest icon "sizes" must look like "WIDTHxHEIGHT"');
      }
      if (icon.type !== 'image/png') {
        errors.push('manifest icon "type" must be "image/png"');
      }
    }

    for (const required of REQUIRED_ICONS) {
      const present = icons.some((icon) => {
        if (!isRecord(icon)) {
          return false;
        }
        const purposes = typeof icon.purpose === 'string' ? icon.purpose.split(/\s+/) : ['any'];
        return (
          icon.src === required.file &&
          icon.sizes === required.sizes &&
          icon.type === 'image/png' &&
          purposes.includes(required.purpose)
        );
      });
      if (!present) {
        errors.push(
          `manifest icons must include "${required.file}" (${required.sizes}, ${required.purpose}, image/png)`,
        );
      }
    }
    return errors;
  },
};

/** Verifies the placeholder PNG icons exist with the required dimensions. */
export const iconsCheck: AssetCheck = {
  name: 'icons',
  run(root) {
    const errors: string[] = [];
    for (const icon of REQUIRED_ICONS) {
      const relativePath = `${PUBLIC_DIR}/${icon.file}`;
      const file = readBinary(join(root, relativePath));
      if (file === undefined) {
        errors.push(`missing ${icon.purpose} icon ${relativePath}`);
        continue;
      }
      const dimensions = parsePngDimensions(file);
      if (dimensions === undefined) {
        errors.push(`icon ${relativePath} is not a valid PNG file`);
        continue;
      }
      if (dimensions.width !== icon.width || dimensions.height !== icon.height) {
        errors.push(
          `icon ${relativePath} is ${dimensions.width}x${dimensions.height}, expected ${icon.sizes}`,
        );
      }
    }
    return errors;
  },
};

/** Verifies the self-hosted WOFF2 files and their @font-face declarations. */
export const fontsCheck: AssetCheck = {
  name: 'fonts',
  run(root) {
    const errors: string[] = [];
    const fontsCss = readText(join(root, FONTS_CSS_PATH));

    if (fontsCss === undefined) {
      errors.push(`missing font stylesheet ${FONTS_CSS_PATH}`);
    } else {
      if (!/font-display\s*:\s*swap\s*;/i.test(fontsCss)) {
        errors.push(`${FONTS_CSS_PATH} must declare "font-display: swap"`);
      }
      for (const font of REQUIRED_FONTS) {
        if (!fontsCss.includes(font)) {
          errors.push(`${FONTS_CSS_PATH} does not reference bundled font ${font}`);
        }
      }
    }

    for (const font of REQUIRED_FONTS) {
      const file = readBinary(join(root, FONTS_DIR, font));
      if (file === undefined) {
        errors.push(`missing font file ${FONTS_DIR}/${font}`);
      } else if (!isWoff2(file)) {
        errors.push(`font file ${FONTS_DIR}/${font} is not a valid WOFF2 binary`);
      }
    }
    return errors;
  },
};

/** Verifies the bundled OFL license texts for both font families. */
export const licensesCheck: AssetCheck = {
  name: 'licenses',
  run(root) {
    const errors: string[] = [];
    for (const license of REQUIRED_LICENSES) {
      const relativePath = `${LICENSES_DIR}/${license.file}`;
      const text = readText(join(root, relativePath));
      if (text === undefined) {
        errors.push(`missing ${license.name} OFL license file ${relativePath}`);
      } else if (!/SIL Open Font License/i.test(text)) {
        errors.push(`${relativePath} does not contain the SIL Open Font License text`);
      }
    }
    return errors;
  },
};

/** Validates the modular kit catalog, SVG masters, rigs/layers, canonical form and gallery freshness. */
export const kitCheck: AssetCheck = {
  name: 'art-kit',
  run(root) {
    const errors: string[] = [];
    const manifestText = readText(join(root, KIT_MANIFEST_PATH));
    if (manifestText === undefined) {
      return [`missing kit catalog ${KIT_MANIFEST_PATH}`];
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(manifestText);
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      return [`kit catalog ${KIT_MANIFEST_PATH} is not valid JSON (${detail})`];
    }
    const validated = KitManifestSchema.safeParse(parsed);
    if (!validated.success) {
      return formatKitIssues(validated.error).map(
        (issue) => `kit catalog ${KIT_MANIFEST_PATH}: ${issue}`,
      );
    }
    const manifest: KitManifest = validated.data;

    for (const requiredId of REQUIRED_KIT_PART_IDS) {
      if (!manifest.parts.some((part) => part.id === requiredId)) {
        errors.push(`kit catalog ${KIT_MANIFEST_PATH}: missing required kit part "${requiredId}"`);
      }
    }
    for (const part of manifest.parts) {
      if (!REQUIRED_KIT_PART_IDS.includes(part.id)) {
        errors.push(
          `kit catalog ${KIT_MANIFEST_PATH}: unexpected kit part "${part.id}" (not in required inventory)`,
        );
      }
    }

    const artCss = readText(join(root, ART_TOKENS_PATH));
    const tokens = artCss === undefined ? undefined : parseTokenValues(artCss);
    if (artCss === undefined) {
      errors.push(
        `cannot verify kit SVG token fallbacks: missing art token source ${ART_TOKENS_PATH}`,
      );
    }

    const kitDir = join(root, KIT_ROOT);
    const catalogFiles = new Set<string>();
    const idOwners = new Map<string, string>();
    let totalBytes = 0;
    for (const part of manifest.parts) {
      const prefix = `kit part "${part.id}" (${part.file})`;
      catalogFiles.add(part.file);

      const expectedDirectory = KIT_KIND_DIRS[part.kind];
      const expectedPrefix = KIT_KIND_PREFIXES[part.kind];
      if (!part.id.startsWith(expectedPrefix)) {
        errors.push(`${prefix}: id must start with "${expectedPrefix}" for kind "${part.kind}"`);
      }
      const expectedFile = `${expectedDirectory}/${part.id}.svg`;
      if (part.file !== expectedFile) {
        errors.push(
          `${prefix}: catalog file must be "${expectedFile}" for kind "${part.kind}" and id "${part.id}"`,
        );
      }

      const source = readText(join(kitDir, ...part.file.split('/')));
      if (source === undefined) {
        errors.push(`${prefix}: missing kit SVG file`);
      } else {
        totalBytes += Buffer.byteLength(source, 'utf8');
        errors.push(...validateKitPart(part, part.file, source, tokens, idOwners));
        try {
          const canonical = optimizeSvgSource(source, part.file);
          if (canonical !== source) {
            errors.push(
              `${prefix}: kit SVG is not in canonical optimizer form (run pnpm optimize:assets)`,
            );
          }
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          errors.push(`${prefix}: cannot verify canonical optimizer form (${message})`);
        }
      }
    }

    if (totalBytes > KIT_SOURCE_MAX_BYTES) {
      errors.push(
        `kit SVG source total ${totalBytes} bytes exceeds the 2 MB budget (${KIT_SOURCE_MAX_BYTES})`,
      );
    }

    const diskFiles: string[] = [];
    walkKitSvgFiles(kitDir, '', diskFiles);
    for (const diskFile of diskFiles.toSorted((left, right) => left.localeCompare(right, 'en'))) {
      if (!catalogFiles.has(diskFile)) {
        errors.push(
          `orphan kit SVG "${KIT_ROOT}/${diskFile}" is not referenced by ${KIT_MANIFEST_PATH}`,
        );
      }
    }

    try {
      const expectedGallery = buildKitGallery(root);
      const expectedByPath = new Map(
        expectedGallery.files.map((file) => [file.path, file.contents]),
      );
      for (const galleryPath of KIT_GALLERY_FILES) {
        const actual = readText(join(root, galleryPath));
        if (actual === undefined) {
          errors.push(`missing generated gallery file ${galleryPath} (run pnpm gallery:assets)`);
          continue;
        }
        const expectedContent = expectedByPath.get(galleryPath);
        if (expectedContent !== undefined && actual !== expectedContent) {
          errors.push(`stale generated gallery file ${galleryPath} (run pnpm gallery:assets)`);
        }
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      errors.push(`cannot verify gallery freshness: ${message}`);
    }

    return errors;
  },
};

export interface PaintedArtValidationOptions {
  readonly requireComplete?: boolean;
}

/**
 * Validates painted art manifests, runtime WebP files, docs-only PNG masters,
 * dimensions, provenance and size budgets. `requireComplete` enables the
 * all-11-view completeness and Story Page 1-8 anchor checks used by Phase 2
 * and validator unit tests.
 */
export function validatePaintedArtManifestAssets(
  root: string,
  options: PaintedArtValidationOptions = {},
): string[] {
  const errors: string[] = [];
  const manifestPaths = findPaintedArtManifestPaths(root);
  if (manifestPaths.length === 0) {
    return ['missing painted art manifest (expected stories/<story-id>/art.json)'];
  }

  for (const relativePath of manifestPaths) {
    const manifestText = readText(join(root, ...relativePath.split('/')));
    if (manifestText === undefined) {
      errors.push(`missing painted art manifest ${relativePath}`);
      continue;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(manifestText);
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      errors.push(`painted art manifest ${relativePath} is not valid JSON (${detail})`);
      continue;
    }

    const issues = validatePaintedArtManifestInput(parsed, {
      requireComplete: options.requireComplete === true,
    });
    if (issues.length > 0) {
      for (const issue of issues) {
        errors.push(`painted art manifest ${relativePath}: ${issue}`);
      }
      continue;
    }

    const manifest = parsed as PaintedArtManifest;
    if (
      [manifest.provenance.generator, manifest.provenance.source].some((value) =>
        hasExternalLink(value),
      )
    ) {
      errors.push(
        `painted art manifest ${relativePath}: provenance must not contain external links`,
      );
    }

    let totalBytes = 0;
    for (const scene of manifest.scenes) {
      const prefix = `painted art scene "${scene.sceneKey}" (${relativePath})`;
      if (
        [scene.provenance.generator, scene.provenance.source].some((value) =>
          hasExternalLink(value),
        )
      ) {
        errors.push(`${prefix}: provenance must not contain external links`);
      }

      const master = readBinary(join(root, ...scene.master.split('/')));
      if (master === undefined) {
        errors.push(`${prefix}: missing PNG master ${scene.master}`);
      } else {
        const dimensions = parsePngDimensions(master);
        if (dimensions === undefined) {
          errors.push(`${prefix}: master ${scene.master} is not a valid PNG file`);
        } else if (dimensions.width !== scene.width || dimensions.height !== scene.height) {
          errors.push(
            `${prefix}: master ${scene.master} is ${dimensions.width}x${dimensions.height}, expected ${scene.width}x${scene.height}`,
          );
        }
      }

      const runtimeRelativePath = `${PUBLIC_DIR}${scene.image}`;
      const runtime = readBinary(join(root, ...runtimeRelativePath.split('/')));
      if (runtime === undefined) {
        errors.push(
          `${prefix}: missing runtime WebP ${runtimeRelativePath} (run pnpm optimize:art)`,
        );
        continue;
      }
      totalBytes += runtime.length;
      if (runtime.length > PAINTED_ART_MAX_SCENE_BYTES) {
        errors.push(
          `${prefix}: runtime WebP ${runtimeRelativePath} is ${runtime.length} bytes, exceeds the 450 KB budget (${PAINTED_ART_MAX_SCENE_BYTES})`,
        );
      }
      const dimensions = parseWebpDimensions(runtime);
      if (dimensions === undefined) {
        errors.push(`${prefix}: runtime WebP ${runtimeRelativePath} is not a valid WebP file`);
      } else if (dimensions.width !== scene.width || dimensions.height !== scene.height) {
        errors.push(
          `${prefix}: runtime WebP ${runtimeRelativePath} is ${dimensions.width}x${dimensions.height}, expected ${scene.width}x${scene.height}`,
        );
      }
    }

    if (totalBytes > PAINTED_ART_MAX_TOTAL_BYTES) {
      errors.push(
        `painted art manifest ${relativePath}: runtime WebP total ${totalBytes} bytes exceeds the 4.5 MB budget (${PAINTED_ART_MAX_TOTAL_BYTES})`,
      );
    }
  }

  return errors;
}

/** Validates painted art manifests, masters, runtime WebPs, provenance and budgets. */
export const paintedArtCheck: AssetCheck = {
  name: 'painted-art',
  run(root) {
    return validatePaintedArtManifestAssets(root, { requireComplete: true });
  },
};

/** Default contract: app/art tokens, reference plates, kit, painted art, manifest, icons, fonts and OFL licenses. */
export const DEFAULT_CHECKS: readonly AssetCheck[] = [
  tokensCheck,
  artTokensCheck,
  artPlatesCheck,
  kitCheck,
  paintedArtCheck,
  manifestCheck,
  iconsCheck,
  fontsCheck,
  licensesCheck,
];

export function runValidation(
  root: string = process.cwd(),
  checks: readonly AssetCheck[] = DEFAULT_CHECKS,
): ValidationResult {
  const results: CheckResult[] = checks.map((check) => ({
    name: check.name,
    errors: check.run(root),
  }));
  const errors = results.flatMap((result) =>
    result.errors.map((error) => `${result.name}: ${error}`),
  );
  const ok = errors.length === 0;
  const passed = results.filter((result) => result.errors.length === 0).length;
  const summary = ok
    ? `Asset validation passed: ${checks.length}/${checks.length} checks OK (${checks.map((check) => check.name).join(', ') || 'none'}).`
    : `Asset validation failed: ${errors.length} issue(s) in ${checks.length - passed} of ${checks.length} checks.`;
  return { ok, checks: results, errors, summary };
}

export function main(argv: readonly string[] = process.argv, io: CliIo = console): number {
  const rootArg = argv[2];
  const root = rootArg !== undefined && rootArg.length > 0 ? resolve(rootArg) : process.cwd();
  const result = runValidation(root);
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
