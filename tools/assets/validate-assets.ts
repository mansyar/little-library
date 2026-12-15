import { readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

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
  { name: 'colour', prefix: '--color-' },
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

/** Verifies the web app manifest fields, token-derived colours and icon references. */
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
      errors.push(`cannot verify manifest colours: missing token source ${TOKENS_PATH}`);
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
            `manifest "${field}" must be a 6-digit hex colour matching token "${token}" (${expected})`,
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

/** Verifies the bundled OFL licence texts for both font families. */
export const licensesCheck: AssetCheck = {
  name: 'licenses',
  run(root) {
    const errors: string[] = [];
    for (const license of REQUIRED_LICENSES) {
      const relativePath = `${LICENSES_DIR}/${license.file}`;
      const text = readText(join(root, relativePath));
      if (text === undefined) {
        errors.push(`missing ${license.name} OFL licence file ${relativePath}`);
      } else if (!/SIL Open Font License/i.test(text)) {
        errors.push(`${relativePath} does not contain the SIL Open Font License text`);
      }
    }
    return errors;
  },
};

/** Default starter contract: tokens, manifest, icons, fonts and OFL licences. */
export const DEFAULT_CHECKS: readonly AssetCheck[] = [
  tokensCheck,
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
