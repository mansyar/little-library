import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  FONTS_CSS_PATH,
  FONTS_DIR,
  LICENSES_DIR,
  REQUIRED_FONTS,
  REQUIRED_LICENSES,
  TOKENS_PATH,
  TOKEN_GROUPS,
  main,
  runValidation,
} from '../../tools/assets/validate-assets.ts';

const tempRoots: string[] = [];

afterEach(() => {
  for (const root of tempRoots.splice(0)) {
    rmSync(root, { force: true, recursive: true });
  }
});

function writeFixtureFile(root: string, relativePath: string, contents: string | Buffer): void {
  const filePath = join(root, relativePath);
  mkdirSync(dirname(filePath), { recursive: true });
  writeFileSync(filePath, contents);
}

function createValidFixture(): string {
  const root = mkdtempSync(join(tmpdir(), 'little-library-assets-'));
  tempRoots.push(root);

  const tokenDeclarations = TOKEN_GROUPS.map(
    (group, index) => `  ${group.prefix}fixture-${index}: fixture-value;`,
  ).join('\n');
  writeFixtureFile(root, TOKENS_PATH, `:root {\n${tokenDeclarations}\n}\n`);

  const fontCss = [
    '@font-face {',
    '  font-display: swap;',
    ...REQUIRED_FONTS.map((font) => `  src: url('../assets/fonts/${font}') format('woff2');`),
    '}',
  ].join('\n');
  writeFixtureFile(root, FONTS_CSS_PATH, fontCss);

  for (const font of REQUIRED_FONTS) {
    writeFixtureFile(
      root,
      `${FONTS_DIR}/${font}`,
      Buffer.concat([Buffer.from('wOF2'), Buffer.alloc(64)]),
    );
  }

  for (const license of REQUIRED_LICENSES) {
    writeFixtureFile(
      root,
      `${LICENSES_DIR}/${license.file}`,
      'SIL Open Font License, Version 1.1\nFixture licence text.\n',
    );
  }

  return root;
}

describe('validate-assets', () => {
  it('passes against the repository starter assets', () => {
    const result = runValidation(process.cwd());
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.checks).toHaveLength(3);
    expect(result.summary).toContain('Asset validation passed: 3/3 checks OK');
  });

  it('passes against a minimal valid fixture', () => {
    const root = createValidFixture();
    const result = runValidation(root);
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it('reports a missing token source', () => {
    const root = createValidFixture();
    rmSync(join(root, TOKENS_PATH));

    const result = runValidation(root);
    expect(result.ok).toBe(false);
    expect(result.errors).toContain(`tokens: missing token source ${TOKENS_PATH}`);
  });

  it('reports a missing token group and ignores commented declarations', () => {
    const root = createValidFixture();
    const incompleteTokens = [
      ':root {',
      '  /* --motion-duration: 1s; */',
      '  --color-paper: #fff;',
      '  --type-body-family: serif;',
      '  --space-sm: 1rem;',
      '  --radius-md: 1rem;',
      '  --shadow-soft: 0 1px 1px #000;',
      '  --layout-gutter: 1rem;',
      '}',
    ].join('\n');
    writeFixtureFile(root, TOKENS_PATH, incompleteTokens);

    const result = runValidation(root);
    expect(result.ok).toBe(false);
    expect(result.errors).toContain(
      `tokens: missing token group "motion" (expected a "--motion-*" custom property in ${TOKENS_PATH})`,
    );
  });

  it('reports a missing fonts stylesheet', () => {
    const root = createValidFixture();
    rmSync(join(root, FONTS_CSS_PATH));

    const result = runValidation(root);
    expect(result.errors).toContain(`fonts: missing font stylesheet ${FONTS_CSS_PATH}`);
  });

  it('reports missing font-display swap and unreferenced font files', () => {
    const root = createValidFixture();
    writeFixtureFile(
      root,
      FONTS_CSS_PATH,
      `@font-face { font-display: block; src: url('${REQUIRED_FONTS[0]}'); }`,
    );

    const result = runValidation(root);
    expect(result.errors).toContain(`fonts: ${FONTS_CSS_PATH} must declare "font-display: swap"`);
    expect(result.errors).toContain(
      `fonts: ${FONTS_CSS_PATH} does not reference bundled font ${REQUIRED_FONTS[1]}`,
    );
  });

  it('reports missing and invalid WOFF2 files', () => {
    const root = createValidFixture();
    const missingFont = REQUIRED_FONTS[0];
    const corruptFont = REQUIRED_FONTS[1];
    if (missingFont === undefined || corruptFont === undefined) {
      throw new Error('fixture requires at least two fonts');
    }
    rmSync(join(root, FONTS_DIR, missingFont));
    writeFixtureFile(root, `${FONTS_DIR}/${corruptFont}`, 'not-a-woff2-file');

    const result = runValidation(root);
    expect(result.errors).toContain(`fonts: missing font file ${FONTS_DIR}/${missingFont}`);
    expect(result.errors).toContain(
      `fonts: font file ${FONTS_DIR}/${corruptFont} is not a valid WOFF2 binary`,
    );
  });

  it('rejects a directory pretending to be a font or tokens file', () => {
    const root = createValidFixture();
    rmSync(join(root, FONTS_DIR, REQUIRED_FONTS[0] ?? ''), { force: true });
    mkdirSync(join(root, FONTS_DIR, REQUIRED_FONTS[0] ?? ''), { recursive: true });

    const result = runValidation(root);
    expect(result.ok).toBe(false);
    expect(result.errors).toContain(
      `fonts: missing font file ${FONTS_DIR}/${REQUIRED_FONTS[0] ?? ''}`,
    );
  });

  it('reports missing licence files and licence files without OFL text', () => {
    const root = createValidFixture();
    const [andika, fredoka] = REQUIRED_LICENSES;
    if (andika === undefined || fredoka === undefined) {
      throw new Error('fixture requires two licences');
    }
    rmSync(join(root, LICENSES_DIR, andika.file));
    writeFixtureFile(root, `${LICENSES_DIR}/${fredoka.file}`, 'All rights reserved.');

    const result = runValidation(root);
    expect(result.errors).toContain(
      `licenses: missing ${andika.name} OFL licence file ${LICENSES_DIR}/${andika.file}`,
    );
    expect(result.errors).toContain(
      `licenses: ${LICENSES_DIR}/${fredoka.file} does not contain the SIL Open Font License text`,
    );
  });

  it('supports custom checks for later phases', () => {
    const root = createValidFixture();
    const result = runValidation(root, [
      { name: 'manifest', run: () => ['missing manifest.webmanifest'] },
    ]);
    expect(result.ok).toBe(false);
    expect(result.errors).toEqual(['manifest: missing manifest.webmanifest']);
    expect(result.summary).toBe('Asset validation failed: 1 issue(s) in 1 of 1 checks.');
  });

  it('prints a concise summary and exit code through the CLI entry point', () => {
    const validRoot = createValidFixture();
    const logs: string[] = [];
    const errors: string[] = [];
    const io = {
      error: (message: string) => errors.push(message),
      log: (message: string) => logs.push(message),
    };

    expect(main(['node', 'validate-assets.ts', validRoot], io)).toBe(0);
    expect(errors).toEqual([]);
    expect(logs[0]).toContain('Asset validation passed: 3/3 checks OK');

    rmSync(join(validRoot, TOKENS_PATH));
    expect(main(['node', 'validate-assets.ts', validRoot], io)).toBe(1);
    expect(errors[0]).toContain('Asset validation failed: 1 issue(s) in 1 of 3 checks.');
    expect(errors[1]).toContain(`  - tokens: missing token source ${TOKENS_PATH}`);
  });

  it('falls back to the current working directory when no root argument is given', () => {
    const logs: string[] = [];
    const io = {
      error: (message: string) => logs.push(`error: ${message}`),
      log: (message: string) => logs.push(message),
    };

    expect(main(['node', 'validate-assets.ts'], io)).toBe(0);
    expect(logs[0]).toContain('Asset validation passed');
  });
});
