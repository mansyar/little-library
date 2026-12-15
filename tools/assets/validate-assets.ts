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

/** Verifies that every required token group has at least one declaration. */
export const tokensCheck: AssetCheck = {
  name: 'tokens',
  run(root) {
    const css = readText(join(root, TOKENS_PATH));
    if (css === undefined) {
      return [`missing token source ${TOKENS_PATH}`];
    }

    const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, '');
    const declared = new Set<string>();
    const declarationPattern = /(--[a-z0-9-]+)\s*:\s*[^;]+;/gi;
    let match = declarationPattern.exec(withoutComments);
    while (match !== null) {
      const token = match[1];
      if (token !== undefined) {
        declared.add(token.toLowerCase());
      }
      match = declarationPattern.exec(withoutComments);
    }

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

/** Default starter contract; later phases append manifest/icon checks here. */
export const DEFAULT_CHECKS: readonly AssetCheck[] = [tokensCheck, fontsCheck, licensesCheck];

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
