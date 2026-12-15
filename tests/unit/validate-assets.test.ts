import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  FONTS_CSS_PATH,
  FONTS_DIR,
  LICENSES_DIR,
  MANIFEST_BACKGROUND_TOKEN,
  MANIFEST_PATH,
  MANIFEST_THEME_TOKEN,
  PUBLIC_DIR,
  REQUIRED_FONTS,
  REQUIRED_ICONS,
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

function makePng(width: number, height: number): Buffer {
  const buffer = Buffer.alloc(33);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buffer, 0);
  buffer.writeUInt32BE(13, 8);
  buffer.write('IHDR', 12, 'ascii');
  buffer.writeUInt32BE(width, 16);
  buffer.writeUInt32BE(height, 20);
  return buffer;
}

const FIXTURE_MANIFEST = {
  name: 'Little Library',
  short_name: 'Little Library',
  start_url: '/',
  display: 'standalone',
  theme_color: '#a6432a',
  background_color: '#fbf3e4',
  icons: REQUIRED_ICONS.map((icon) => ({
    src: icon.file,
    sizes: icon.sizes,
    type: 'image/png',
    purpose: icon.purpose,
  })),
};

function createValidFixture(): string {
  const root = mkdtempSync(join(tmpdir(), 'little-library-assets-'));
  tempRoots.push(root);

  const tokenDeclarations = [
    `  ${MANIFEST_THEME_TOKEN}: #a6432a;`,
    `  ${MANIFEST_BACKGROUND_TOKEN}: #fbf3e4;`,
    ...TOKEN_GROUPS.map((group, index) => `  ${group.prefix}fixture-${index}: fixture-value;`),
  ].join('\n');
  writeFixtureFile(root, TOKENS_PATH, `:root {\n${tokenDeclarations}\n}\n`);

  writeFixtureFile(root, MANIFEST_PATH, JSON.stringify(FIXTURE_MANIFEST, null, 2));
  for (const icon of REQUIRED_ICONS) {
    writeFixtureFile(root, `${PUBLIC_DIR}/${icon.file}`, makePng(icon.width, icon.height));
  }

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
    expect(result.checks).toHaveLength(5);
    expect(result.summary).toContain('Asset validation passed: 5/5 checks OK');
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

  it('reports a missing manifest, invalid JSON and non-object manifest', () => {
    const missingRoot = createValidFixture();
    rmSync(join(missingRoot, MANIFEST_PATH));
    expect(runValidation(missingRoot).errors).toContain(
      `manifest: missing web app manifest ${MANIFEST_PATH}`,
    );

    const invalidJsonRoot = createValidFixture();
    writeFixtureFile(invalidJsonRoot, MANIFEST_PATH, '{ not-json');
    expect(runValidation(invalidJsonRoot).errors.some((e) => e.includes('is not valid JSON'))).toBe(
      true,
    );

    const arrayRoot = createValidFixture();
    writeFixtureFile(arrayRoot, MANIFEST_PATH, '[]');
    expect(runValidation(arrayRoot).errors).toContain(
      `manifest: ${MANIFEST_PATH} must contain a JSON object`,
    );
  });

  it('reports invalid manifest fields, wrong display and mismatched token colours', () => {
    const root = createValidFixture();
    writeFixtureFile(
      root,
      MANIFEST_PATH,
      JSON.stringify({
        name: '',
        short_name: '   ',
        start_url: 'https://example.com',
        display: 'fullscreen',
        theme_color: '#000000',
        background_color: 'paper',
        icons: FIXTURE_MANIFEST.icons,
      }),
    );

    const result = runValidation(root);
    expect(result.errors).toContain('manifest: manifest "name" must be a non-empty string');
    expect(result.errors).toContain('manifest: manifest "short_name" must be a non-empty string');
    expect(result.errors).toContain(
      'manifest: manifest "start_url" must be a root-relative path starting with "/"',
    );
    expect(result.errors).toContain('manifest: manifest "display" must be "standalone"');
    expect(result.errors).toContain(
      `manifest: manifest theme_color "#000000" must match token "${MANIFEST_THEME_TOKEN}" (#a6432a) from ${TOKENS_PATH}`,
    );
    expect(result.errors).toContain(
      `manifest: manifest "background_color" must be a 6-digit hex colour matching token "${MANIFEST_BACKGROUND_TOKEN}" (#fbf3e4)`,
    );
  });

  it('reports missing token values needed for manifest colour verification', () => {
    const root = createValidFixture();
    writeFixtureFile(root, TOKENS_PATH, ':root {\n  --space-sm: 1rem;\n}\n');
    const result = runValidation(root);
    expect(result.errors).toContain(
      `manifest: token "${MANIFEST_THEME_TOKEN}" is missing from ${TOKENS_PATH}, cannot verify manifest "theme_color"`,
    );
    expect(result.errors).toContain(
      `manifest: token "${MANIFEST_BACKGROUND_TOKEN}" is missing from ${TOKENS_PATH}, cannot verify manifest "background_color"`,
    );
  });

  it('reports missing token source for manifest colour verification', () => {
    const root = createValidFixture();
    rmSync(join(root, TOKENS_PATH));
    const result = runValidation(root);
    expect(result.errors).toContain(
      `manifest: cannot verify manifest colours: missing token source ${TOKENS_PATH}`,
    );
  });

  it('reports invalid manifest icons array and malformed icon entries', () => {
    const missingArrayRoot = createValidFixture();
    writeFixtureFile(
      missingArrayRoot,
      MANIFEST_PATH,
      JSON.stringify({ ...FIXTURE_MANIFEST, icons: 'nope' }),
    );
    expect(runValidation(missingArrayRoot).errors).toContain(
      'manifest: manifest "icons" must be an array',
    );

    const malformedRoot = createValidFixture();
    writeFixtureFile(
      malformedRoot,
      MANIFEST_PATH,
      JSON.stringify({
        ...FIXTURE_MANIFEST,
        icons: [
          'not-an-object',
          { src: 'https://cdn.example/icon.png', sizes: 'large', type: 'image/svg+xml' },
        ],
      }),
    );
    const result = runValidation(malformedRoot);
    expect(result.errors).toContain('manifest: manifest icon entries must be objects');
    expect(result.errors).toContain('manifest: manifest icon "src" must be a relative path');
    expect(result.errors).toContain(
      'manifest: manifest icon "sizes" must look like "WIDTHxHEIGHT"',
    );
    expect(result.errors).toContain('manifest: manifest icon "type" must be "image/png"');
    expect(result.errors).toContain(
      'manifest: manifest icons must include "icons/icon-192.png" (192x192, any, image/png)',
    );
  });

  it('reports a manifest missing one required icon entry', () => {
    const root = createValidFixture();
    writeFixtureFile(
      root,
      MANIFEST_PATH,
      JSON.stringify({ ...FIXTURE_MANIFEST, icons: FIXTURE_MANIFEST.icons.slice(0, 2) }),
    );
    const result = runValidation(root);
    expect(result.errors).toContain(
      'manifest: manifest icons must include "icons/icon-maskable-512.png" (512x512, maskable, image/png)',
    );
  });

  it('reports missing, wrong-dimension and non-PNG icons', () => {
    const root = createValidFixture();
    const [first, second, third] = REQUIRED_ICONS;
    if (first === undefined || second === undefined || third === undefined) {
      throw new Error('fixture requires three icons');
    }
    rmSync(join(root, PUBLIC_DIR, first.file));
    writeFixtureFile(root, `${PUBLIC_DIR}/${second.file}`, makePng(64, 64));
    writeFixtureFile(root, `${PUBLIC_DIR}/${third.file}`, 'not-a-png');

    const result = runValidation(root);
    expect(result.errors).toContain(
      `icons: missing ${first.purpose} icon ${PUBLIC_DIR}/${first.file}`,
    );
    expect(result.errors).toContain(
      `icons: icon ${PUBLIC_DIR}/${second.file} is 64x64, expected ${second.sizes}`,
    );
    expect(result.errors).toContain(
      `icons: icon ${PUBLIC_DIR}/${third.file} is not a valid PNG file`,
    );
  });

  it('rejects a PNG with a broken IHDR header', () => {
    const root = createValidFixture();
    const icon = REQUIRED_ICONS[0];
    if (icon === undefined) {
      throw new Error('fixture requires at least one icon');
    }
    const broken = makePng(icon.width, icon.height);
    broken.write('JUNK', 12, 'ascii');
    writeFixtureFile(root, `${PUBLIC_DIR}/${icon.file}`, broken);
    const result = runValidation(root);
    expect(result.errors).toContain(
      `icons: icon ${PUBLIC_DIR}/${icon.file} is not a valid PNG file`,
    );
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
    expect(logs[0]).toContain('Asset validation passed: 5/5 checks OK');

    rmSync(join(validRoot, TOKENS_PATH));
    expect(main(['node', 'validate-assets.ts', validRoot], io)).toBe(1);
    expect(errors[0]).toContain('Asset validation failed: 2 issue(s) in 2 of 5 checks.');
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
