import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  APPLE_TOUCH_ICON,
  ART_PREVIEW_DIR,
  ART_REFERENCE_DIR,
  ART_TOKENS_PATH,
  FONTS_CSS_PATH,
  FONTS_DIR,
  INDEX_HTML_PATH,
  LICENSES_DIR,
  MANIFEST_BACKGROUND_TOKEN,
  MANIFEST_PATH,
  MANIFEST_THEME_TOKEN,
  PUBLIC_DIR,
  REQUIRED_FONTS,
  REQUIRED_ICONS,
  REQUIRED_LICENSES,
  REQUIRED_PLATES,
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

function makeWebp(width: number, height: number): Buffer {
  const buffer = Buffer.alloc(30);
  buffer.write('RIFF', 0, 'ascii');
  buffer.writeUInt32LE(22, 4);
  buffer.write('WEBP', 8, 'ascii');
  buffer.write('VP8X', 12, 'ascii');
  buffer.writeUInt32LE(10, 16);
  buffer.writeUIntLE(width - 1, 24, 3);
  buffer.writeUIntLE(height - 1, 27, 3);
  return buffer;
}

const FIXTURE_SCENE_SUFFIXES = [
  'library',
  'cover',
  'page-1',
  'page-2',
  'page-3',
  'page-4',
  'page-5',
  'page-6',
  'page-7',
  'page-8',
  'end',
] as const;
const FIXTURE_SCENE_PROVENANCE = {
  generator: 'Qwen-Image 2.1 (GGUF, local ComfyUI build-time)',
  generatedAt: '2026-12-20',
  source: 'AI-generated for Little Library; no external links',
};
const FIXTURE_PAINTED_MANIFEST = {
  schemaVersion: 1,
  storyId: 'tortoise-and-hare',
  provenance: {
    generator: 'AI build-time pipeline: Antigravity image-generator and Qwen-Image 2.1',
    generatedAt: '2026-12-20',
    source: 'AI-generated for Little Library; no external links',
  },
  scenes: FIXTURE_SCENE_SUFFIXES.map((suffix, index) => ({
    sceneKey: `tortoise-and-hare-${suffix}`,
    image: `/art/tortoise-and-hare/${suffix}.webp`,
    width: 1600,
    height: 1000,
    master: `docs/art/masters/tortoise-and-hare-${suffix}.png`,
    ...(suffix.startsWith('page-')
      ? {
          hotspot: {
            placementId: `hotspot-${suffix}`,
            label: `Hotspot for ${suffix}`,
            x: 400 + index * 40,
            y: 300 + index * 20,
          },
        }
      : {}),
    overlay: 'sunbeams',
    provenance: { ...FIXTURE_SCENE_PROVENANCE },
  })),
};

const FIXTURE_PAINTED_MANIFEST_PATH = 'stories/tortoise-and-hare/art.json';

const REPO_ART_TOKENS_CSS = readFileSync(join(process.cwd(), ART_TOKENS_PATH), 'utf8');

const FIXTURE_PLATE_SVG = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000" viewBox="0 0 1600 1000" role="img">
  <title>Fixture plate</title>
  <desc>Fixture reference plate for validator tests.</desc>
  <rect width="1600" height="1000" fill="var(--art-meadow-paper, #fbf3e4)" />
</svg>
`;

const FIXTURE_MANIFEST = {
  name: 'Little Library',
  short_name: 'Little Library',
  description: 'Fixture manifest description.',
  lang: 'en',
  start_url: '/',
  scope: '/',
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

const FIXTURE_INDEX_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <link rel="icon" type="image/png" href="/icons/icon-192.png" />
    <link rel="apple-touch-icon" sizes="${APPLE_TOUCH_ICON.sizes}" href="/${APPLE_TOUCH_ICON.file}" />
  </head>
  <body>
    <div id="app"></div>
  </body>
</html>
`;

function createValidFixture(): string {
  const root = mkdtempSync(join(tmpdir(), 'little-library-assets-'));
  tempRoots.push(root);

  const tokenDeclarations = [
    `  ${MANIFEST_THEME_TOKEN}: #a6432a;`,
    `  ${MANIFEST_BACKGROUND_TOKEN}: #fbf3e4;`,
    ...TOKEN_GROUPS.map((group, index) => `  ${group.prefix}fixture-${index}: fixture-value;`),
  ].join('\n');
  writeFixtureFile(
    root,
    TOKENS_PATH,
    `@import './art-tokens.css';\n:root {\n${tokenDeclarations}\n}\n`,
  );
  writeFixtureFile(root, ART_TOKENS_PATH, REPO_ART_TOKENS_CSS);
  writeFixtureFile(
    root,
    FIXTURE_PAINTED_MANIFEST_PATH,
    `${JSON.stringify(FIXTURE_PAINTED_MANIFEST, null, 2)}\n`,
  );
  for (const scene of FIXTURE_PAINTED_MANIFEST.scenes) {
    writeFixtureFile(root, scene.master, makePng(1600, 1000));
    writeFixtureFile(root, `public${scene.image}`, makeWebp(1600, 1000));
  }

  for (const plate of REQUIRED_PLATES) {
    writeFixtureFile(root, `${ART_REFERENCE_DIR}/${plate.file}`, FIXTURE_PLATE_SVG);
    writeFixtureFile(root, `${ART_PREVIEW_DIR}/${plate.preview}`, makePng(1600, 1000));
  }

  writeFixtureFile(root, MANIFEST_PATH, JSON.stringify(FIXTURE_MANIFEST, null, 2));
  writeFixtureFile(root, INDEX_HTML_PATH, FIXTURE_INDEX_HTML);
  for (const icon of REQUIRED_ICONS) {
    writeFixtureFile(root, `${PUBLIC_DIR}/${icon.file}`, makePng(icon.width, icon.height));
  }
  writeFixtureFile(
    root,
    `${PUBLIC_DIR}/${APPLE_TOUCH_ICON.file}`,
    makePng(APPLE_TOUCH_ICON.width, APPLE_TOUCH_ICON.height),
  );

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
      'SIL Open Font License, Version 1.1\nFixture license text.\n',
    );
  }

  return root;
}

describe('validate-assets', () => {
  it('passes against the repository starter assets', () => {
    const result = runValidation(process.cwd());
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.checks).toHaveLength(8);
    expect(result.summary).toContain('Asset validation passed: 8/8 checks OK');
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

  it('reports invalid manifest fields, wrong display and mismatched token colors', () => {
    const root = createValidFixture();
    writeFixtureFile(
      root,
      MANIFEST_PATH,
      JSON.stringify({
        name: '',
        short_name: '   ',
        description: '',
        lang: '',
        start_url: 'https://example.com',
        scope: 'relative',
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
    expect(result.errors).toContain(
      'manifest: manifest "scope" must be a root-relative path starting with "/"',
    );
    expect(result.errors).toContain('manifest: manifest "description" must be a non-empty string');
    expect(result.errors).toContain('manifest: manifest "lang" must be a non-empty string');
    expect(result.errors).toContain('manifest: manifest "display" must be "standalone"');
    expect(result.errors).toContain(
      `manifest: manifest theme_color "#000000" must match token "${MANIFEST_THEME_TOKEN}" (#a6432a) from ${TOKENS_PATH}`,
    );
    expect(result.errors).toContain(
      `manifest: manifest "background_color" must be a 6-digit hex color matching token "${MANIFEST_BACKGROUND_TOKEN}" (#fbf3e4)`,
    );
  });

  it('reports a missing or malformed apple-touch-icon link in index.html', () => {
    const missingRoot = createValidFixture();
    rmSync(join(missingRoot, INDEX_HTML_PATH));
    expect(runValidation(missingRoot).errors).toContain(
      `manifest: missing ${INDEX_HTML_PATH} for apple-touch-icon link`,
    );

    const wrongRoot = createValidFixture();
    writeFixtureFile(
      wrongRoot,
      INDEX_HTML_PATH,
      FIXTURE_INDEX_HTML.replace(`${APPLE_TOUCH_ICON.sizes}`, '152x152'),
    );
    expect(runValidation(wrongRoot).errors).toContain(
      `manifest: ${INDEX_HTML_PATH} must link rel="apple-touch-icon" sizes="${APPLE_TOUCH_ICON.sizes}" href="/${APPLE_TOUCH_ICON.file}"`,
    );
  });

  it('reports missing token values needed for manifest color verification', () => {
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

  it('reports missing token source for manifest color verification', () => {
    const root = createValidFixture();
    rmSync(join(root, TOKENS_PATH));
    const result = runValidation(root);
    expect(result.errors).toContain(
      `manifest: cannot verify manifest colors: missing token source ${TOKENS_PATH}`,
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

  it('reports missing, wrong-dimension and non-PNG apple-touch-icon files', () => {
    const touchPath = `${PUBLIC_DIR}/${APPLE_TOUCH_ICON.file}`;

    const missingRoot = createValidFixture();
    rmSync(join(missingRoot, touchPath));
    expect(runValidation(missingRoot).errors).toContain(
      `icons: missing apple-touch-icon ${touchPath}`,
    );

    const wrongRoot = createValidFixture();
    writeFixtureFile(wrongRoot, touchPath, makePng(180, 152));
    expect(runValidation(wrongRoot).errors).toContain(
      `icons: apple-touch-icon ${touchPath} is 180x152, expected ${APPLE_TOUCH_ICON.sizes}`,
    );

    const invalidRoot = createValidFixture();
    writeFixtureFile(invalidRoot, touchPath, 'not-a-png');
    expect(runValidation(invalidRoot).errors).toContain(
      `icons: apple-touch-icon ${touchPath} is not a valid PNG file`,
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

  it('reports missing license files and license files without OFL text', () => {
    const root = createValidFixture();
    const [andika, fredoka] = REQUIRED_LICENSES;
    if (andika === undefined || fredoka === undefined) {
      throw new Error('fixture requires two licenses');
    }
    rmSync(join(root, LICENSES_DIR, andika.file));
    writeFixtureFile(root, `${LICENSES_DIR}/${fredoka.file}`, 'All rights reserved.');

    const result = runValidation(root);
    expect(result.errors).toContain(
      `licenses: missing ${andika.name} OFL license file ${LICENSES_DIR}/${andika.file}`,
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
    expect(logs[0]).toContain('Asset validation passed: 8/8 checks OK');

    rmSync(join(validRoot, TOKENS_PATH));
    expect(main(['node', 'validate-assets.ts', validRoot], io)).toBe(1);
    expect(errors[0]).toContain('Asset validation failed: 2 issue(s) in 2 of 8 checks.');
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

  it('reports missing art token sources, properties, groups and unregistered tokens', () => {
    const missingSourceRoot = createValidFixture();
    rmSync(join(missingSourceRoot, ART_TOKENS_PATH));
    const missingSource = runValidation(missingSourceRoot);
    expect(missingSource.errors).toContain(
      `art-tokens: missing art token source ${ART_TOKENS_PATH}`,
    );
    expect(missingSource.errors).toContain(
      `art-plates: cannot verify plate token fallbacks: missing art token source ${ART_TOKENS_PATH}`,
    );

    const missingTokenRoot = createValidFixture();
    const withoutShadow = REPO_ART_TOKENS_CSS.replace(/^\s*--art-light-shadow:[^;]+;\s*$/m, '');
    writeFixtureFile(missingTokenRoot, ART_TOKENS_PATH, withoutShadow);
    const missingToken = runValidation(missingTokenRoot);
    expect(missingToken.errors).toContain(
      `art-tokens: missing art token "--art-light-shadow" in ${ART_TOKENS_PATH}`,
    );

    const missingGroupRoot = createValidFixture();
    const withoutDepth = REPO_ART_TOKENS_CSS.replace(/^\s*--art-depth-[^;]+;\s*$/gm, '');
    writeFixtureFile(missingGroupRoot, ART_TOKENS_PATH, withoutDepth);
    const missingGroup = runValidation(missingGroupRoot);
    expect(missingGroup.errors).toContain(
      `art-tokens: missing art token group "depth" (expected a "--art-depth-*" custom property in ${ART_TOKENS_PATH})`,
    );
    expect(missingGroup.errors).toContain(
      `art-tokens: missing art token "--art-depth-sky-top" in ${ART_TOKENS_PATH}`,
    );

    const unregisteredRoot = createValidFixture();
    writeFixtureFile(
      unregisteredRoot,
      ART_TOKENS_PATH,
      REPO_ART_TOKENS_CSS.replace(':root {', ':root {\n  --art-meadow-extra: #123456;'),
    );
    const unregistered = runValidation(unregisteredRoot);
    expect(unregistered.errors).toContain(
      `art-tokens: unregistered art token "--art-meadow-extra" in ${ART_TOKENS_PATH} (register it in tools/assets/validate-assets.ts)`,
    );
  });

  it('requires tokens.css to import the art token layer', () => {
    const root = createValidFixture();
    const tokensCss = readFileSync(join(root, TOKENS_PATH), 'utf8');
    writeFixtureFile(root, TOKENS_PATH, tokensCss.replace("@import './art-tokens.css';\n", ''));

    const result = runValidation(root);
    expect(result.errors).toContain(`art-tokens: ${TOKENS_PATH} must import ./art-tokens.css`);
  });

  it('reports contrast pairs below their WCAG thresholds', () => {
    const root = createValidFixture();
    const css = REPO_ART_TOKENS_CSS.replace(
      '--art-ui-ink-soft: #574535;',
      '--art-ui-ink-soft: #e6e6e6;',
    ).replace('--art-ui-focus: #1f5fa8;', '--art-ui-focus: #f0d8c0;');
    writeFixtureFile(root, ART_TOKENS_PATH, css);

    const result = runValidation(root);
    expect(
      result.errors.some(
        (error) =>
          error.startsWith('art-tokens: contrast pair "Secondary text"') &&
          error.includes('--art-ui-ink-soft on --art-meadow-paper') &&
          error.includes('below 4.5:1 minimum'),
      ),
    ).toBe(true);
    expect(
      result.errors.some(
        (error) =>
          error.startsWith('art-tokens: contrast pair "Focus indicator"') &&
          error.includes('--art-ui-focus on --art-meadow-paper') &&
          error.includes('below 3:1 minimum'),
      ),
    ).toBe(true);
  });

  it('reports non-hex tokens used by contrast pairs', () => {
    const root = createValidFixture();
    writeFixtureFile(
      root,
      ART_TOKENS_PATH,
      REPO_ART_TOKENS_CSS.replace('--art-ui-cue: #7a315f;', '--art-ui-cue: magenta;'),
    );

    const result = runValidation(root);
    expect(result.errors).toContain(
      `art-tokens: contrast pair "Tap cue" requires a hex color for --art-ui-cue in ${ART_TOKENS_PATH}`,
    );
  });

  it('reports missing plates and previews', () => {
    const root = createValidFixture();
    const [missingPlate, missingPreview] = REQUIRED_PLATES;
    if (missingPlate === undefined || missingPreview === undefined) {
      throw new Error('fixture requires at least two plates');
    }
    rmSync(join(root, ART_REFERENCE_DIR, missingPlate.file));
    rmSync(join(root, ART_PREVIEW_DIR, missingPreview.preview));

    const result = runValidation(root);
    expect(result.errors).toContain(
      `art-plates: missing art plate ${ART_REFERENCE_DIR}/${missingPlate.file}`,
    );
    expect(result.errors).toContain(
      `art-plates: missing PNG preview ${ART_PREVIEW_DIR}/${missingPreview.preview} for art plate ${ART_REFERENCE_DIR}/${missingPreview.file}`,
    );
  });

  it('reports invalid preview PNGs and wrong preview dimensions', () => {
    const root = createValidFixture();
    const [first, second] = REQUIRED_PLATES;
    if (first === undefined || second === undefined) {
      throw new Error('fixture requires at least two plates');
    }
    writeFixtureFile(root, `${ART_PREVIEW_DIR}/${first.preview}`, makePng(800, 500));
    writeFixtureFile(root, `${ART_PREVIEW_DIR}/${second.preview}`, 'not-a-png');

    const result = runValidation(root);
    expect(result.errors).toContain(
      `art-plates: preview ${ART_PREVIEW_DIR}/${first.preview} is 800x500, expected 1600x1000`,
    );
    expect(result.errors).toContain(
      `art-plates: preview ${ART_PREVIEW_DIR}/${second.preview} is not a valid PNG file`,
    );
  });

  it('reports invalid plate XML, wrong viewBox and missing title or desc', () => {
    const root = createValidFixture();
    const plate = REQUIRED_PLATES[0];
    if (plate === undefined) {
      throw new Error('fixture requires a plate');
    }
    writeFixtureFile(
      root,
      `${ART_REFERENCE_DIR}/${plate.file}`,
      FIXTURE_PLATE_SVG.replace('viewBox="0 0 1600 1000"', 'viewBox="0 0 800 600"')
        .replace(/^\s*<title>.*<\/title>\s*$/m, '')
        .replace(/^\s*<desc>.*<\/desc>\s*$/m, '')
        .replace('</svg>', ''),
    );

    const result = runValidation(root);
    expect(result.errors).toContain(
      `art-plates: art plate ${ART_REFERENCE_DIR}/${plate.file} is not valid XML (unclosed element <svg>)`,
    );
    expect(result.errors).toContain(
      `art-plates: art plate ${ART_REFERENCE_DIR}/${plate.file} must use viewBox "0 0 1600 1000" (found "0 0 800 600")`,
    );
    expect(result.errors).toContain(
      `art-plates: art plate ${ART_REFERENCE_DIR}/${plate.file} must include a non-empty <title>`,
    );
    expect(result.errors).toContain(
      `art-plates: art plate ${ART_REFERENCE_DIR}/${plate.file} must include a non-empty <desc>`,
    );

    const badXmlRoot = createValidFixture();
    writeFixtureFile(
      badXmlRoot,
      `${ART_REFERENCE_DIR}/${plate.file}`,
      FIXTURE_PLATE_SVG.replace('</title>', '</desc>'),
    );
    expect(runValidation(badXmlRoot).errors).toContain(
      `art-plates: art plate ${ART_REFERENCE_DIR}/${plate.file} is not valid XML (mismatched closing tag </desc> for <title>)`,
    );
  });

  it('rejects scripts, external resources and embedded raster images in plates', () => {
    const root = createValidFixture();
    const plate = REQUIRED_PLATES[0];
    if (plate === undefined) {
      throw new Error('fixture requires a plate');
    }
    const badPlate = FIXTURE_PLATE_SVG.replace(
      '</svg>',
      [
        '  <script>alert(1)</script>',
        '  <image href="data:image/png;base64,AAAA" width="10" height="10" />',
        '  <use href="https://example.com/symbols.svg#daisy" />',
        '</svg>',
      ].join('\n'),
    );
    writeFixtureFile(root, `${ART_REFERENCE_DIR}/${plate.file}`, badPlate);

    const result = runValidation(root);
    const platePath = `${ART_REFERENCE_DIR}/${plate.file}`;
    expect(result.errors).toContain(`art-plates: art plate ${platePath} must not contain <script>`);
    expect(result.errors).toContain(
      `art-plates: art plate ${platePath} must not contain embedded raster images`,
    );
    expect(
      result.errors.some((error) =>
        error.startsWith(
          `art-plates: art plate ${platePath} must not reference external URLs or resources`,
        ),
      ),
    ).toBe(true);
  });

  it('reports missing token usage, unknown tokens and fallback mismatches in plates', () => {
    const root = createValidFixture();
    const plate = REQUIRED_PLATES[0];
    if (plate === undefined) {
      throw new Error('fixture requires a plate');
    }
    const platePath = `${ART_REFERENCE_DIR}/${plate.file}`;

    writeFixtureFile(
      root,
      platePath,
      FIXTURE_PLATE_SVG.replace(
        'var(--art-meadow-paper, #fbf3e4)',
        'var(--art-meadow-paper, #ffffff)',
      ),
    );
    const mismatch = runValidation(root);
    expect(mismatch.errors).toContain(
      `art-plates: art plate ${platePath} token fallback mismatch for --art-meadow-paper: "#ffffff" does not match "#fbf3e4" in ${ART_TOKENS_PATH}`,
    );

    writeFixtureFile(
      root,
      platePath,
      FIXTURE_PLATE_SVG.replace(
        'var(--art-meadow-paper, #fbf3e4)',
        'var(--art-meadow-unknown, #fbf3e4)',
      ),
    );
    const unknown = runValidation(root);
    expect(unknown.errors).toContain(
      `art-plates: art plate ${platePath} uses unknown art token "--art-meadow-unknown"`,
    );
    expect(unknown.errors).toContain(
      `art-plates: art plate ${platePath} must use art tokens via var(--art-*, fallback)`,
    );

    writeFixtureFile(
      root,
      platePath,
      FIXTURE_PLATE_SVG.replace('var(--art-meadow-paper, #fbf3e4)', 'var(--art-meadow-paper)'),
    );
    const missingFallback = runValidation(root);
    expect(missingFallback.errors).toContain(
      `art-plates: art plate ${platePath} uses --art-meadow-paper without a fallback value`,
    );

    writeFixtureFile(
      root,
      platePath,
      FIXTURE_PLATE_SVG.replace(
        '</svg>',
        '  <rect width="10" height="10" fill="#123456" />\n</svg>',
      ),
    );
    const rawColor = runValidation(root);
    expect(rawColor.errors).toContain(
      `art-plates: art plate ${platePath} uses raw color literal "#123456" outside an art-token fallback`,
    );

    writeFixtureFile(
      root,
      platePath,
      FIXTURE_PLATE_SVG.replace(
        '</svg>',
        '  <rect width="10" height="10" fill="var(--color-paper)" />\n</svg>',
      ),
    );
    const nonArtToken = runValidation(root);
    expect(nonArtToken.errors).toContain(
      `art-plates: art plate ${platePath} must use --art-* tokens via var(--art-*, fallback) (found --color-paper)`,
    );
  });

  it('reports malformed XML shapes and non-svg roots in plates', () => {
    const plate = REQUIRED_PLATES[0];
    if (plate === undefined) {
      throw new Error('fixture requires a plate');
    }
    const platePath = `${ART_REFERENCE_DIR}/${plate.file}`;
    const cases: Array<{ readonly expected: string; readonly svg: string }> = [
      {
        expected: 'unterminated comment',
        svg: FIXTURE_PLATE_SVG.replace('</svg>', '<!-- oops'),
      },
      {
        expected: 'unterminated processing instruction',
        svg: FIXTURE_PLATE_SVG.replace('?>', ''),
      },
      {
        expected: 'CDATA section outside the root element',
        svg: `<![CDATA[oops]]>${FIXTURE_PLATE_SVG}`,
      },
      {
        expected: 'unterminated CDATA section',
        svg: FIXTURE_PLATE_SVG.replace('<desc>', '<desc><![CDATA[oops'),
      },
      {
        expected: 'DOCTYPE declared after the root element',
        svg: `${FIXTURE_PLATE_SVG}<!DOCTYPE svg>`,
      },
      {
        expected: 'unexpected closing tag </extra>',
        svg: `${FIXTURE_PLATE_SVG}</extra>`,
      },
      {
        expected: 'malformed closing tag',
        svg: FIXTURE_PLATE_SVG.replace('</svg>', '</svg x>'),
      },
      {
        expected: 'malformed opening tag',
        svg: FIXTURE_PLATE_SVG.replace('<rect', '<rect fill=oops'),
      },
      {
        expected: 'text content outside the root element',
        svg: `oops${FIXTURE_PLATE_SVG}`,
      },
      {
        expected: 'multiple root elements',
        svg: `${FIXTURE_PLATE_SVG}<svg />`,
      },
      {
        expected: 'no root element',
        svg: '<?xml version="1.0"?>',
      },
      {
        expected: 'duplicate attribute "fill" on <rect>',
        svg: FIXTURE_PLATE_SVG.replace(
          'fill="var(--art-meadow-paper, #fbf3e4)"',
          'fill="var(--art-meadow-paper, #fbf3e4)" fill="var(--art-meadow-paper, #fbf3e4)"',
        ),
      },
      {
        expected: 'unescaped ampersand or unterminated entity reference in text content',
        svg: FIXTURE_PLATE_SVG.replace(
          '<desc>Fixture reference plate for validator tests.</desc>',
          '<desc>Tortoise & Hare</desc>',
        ),
      },
      {
        expected: 'invalid entity reference "&bogus;" in text content',
        svg: FIXTURE_PLATE_SVG.replace('Fixture reference plate', 'Fixture &bogus; plate'),
      },
      {
        expected:
          'unescaped ampersand or unterminated entity reference in attribute "data-note" on <rect>',
        svg: FIXTURE_PLATE_SVG.replace('<rect ', '<rect data-note="Tom & Jerry" '),
      },
      {
        expected: 'invalid "<" in attribute "data-note" on <rect>',
        svg: FIXTURE_PLATE_SVG.replace('<rect ', '<rect data-note="a < b" '),
      },
    ];

    for (const testCase of cases) {
      const root = createValidFixture();
      writeFixtureFile(root, platePath, testCase.svg);
      const errors = runValidation(root).errors;
      expect(
        errors.some(
          (error) =>
            error.startsWith(`art-plates: art plate ${platePath} is not valid XML`) &&
            error.includes(testCase.expected),
        ),
      ).toBe(true);
    }

    const nonSvgRoot = createValidFixture();
    writeFixtureFile(
      nonSvgRoot,
      platePath,
      '<html><title>Not a plate</title><desc>Nope.</desc></html>',
    );
    const errors = runValidation(nonSvgRoot).errors;
    expect(errors).toContain(`art-plates: art plate ${platePath} root element must be <svg>`);
    expect(errors).toContain(
      `art-plates: art plate ${platePath} must declare viewBox "0 0 1600 1000"`,
    );
    // Runs ~15 full-fixture validations; exceeds the 5s default on slower hosts.
  }, 30000);

  it('rejects unsafe attributes, external resources and raw RGB literals in plates', () => {
    const plate = REQUIRED_PLATES[0];
    if (plate === undefined) {
      throw new Error('fixture requires a plate');
    }
    const platePath = `${ART_REFERENCE_DIR}/${plate.file}`;
    const cases: Array<{ readonly expected: string; readonly svg: string }> = [
      {
        expected: 'must not contain inline event handlers',
        svg: FIXTURE_PLATE_SVG.replace(
          '</svg>',
          '  <rect width="10" height="10" onclick="alert(1)" />\n</svg>',
        ),
      },
      {
        expected: 'must not contain <foreignObject>',
        svg: FIXTURE_PLATE_SVG.replace('</svg>', '  <foreignObject />\n</svg>'),
      },
      {
        expected: 'must not contain javascript: URLs',
        svg: FIXTURE_PLATE_SVG.replace('</svg>', '  <a href="javascript:alert(1)">x</a>\n</svg>'),
      },
      {
        expected: 'CSS @import',
        svg: FIXTURE_PLATE_SVG.replace('</svg>', "  <style>@import url('x.css');</style>\n</svg>"),
      },
      {
        expected: 'http(s) URL',
        svg: FIXTURE_PLATE_SVG.replace(
          '</svg>',
          '  <rect width="10" height="10" fill="url(https://example.com/x.svg#g)" />\n</svg>',
        ),
      },
      {
        expected: 'url(other.svg#g)',
        svg: FIXTURE_PLATE_SVG.replace(
          '</svg>',
          '  <rect width="10" height="10" fill="url(other.svg#g)" />\n</svg>',
        ),
      },
      {
        expected: 'src="x"',
        svg: FIXTURE_PLATE_SVG.replace('</svg>', '  <use src="x" />\n</svg>'),
      },
      {
        expected: 'uses raw color literal "rgb(0 0 0)"',
        svg: FIXTURE_PLATE_SVG.replace(
          '</svg>',
          '  <rect width="10" height="10" fill="rgb(0 0 0)" />\n</svg>',
        ),
      },
    ];

    for (const testCase of cases) {
      const root = createValidFixture();
      writeFixtureFile(root, platePath, testCase.svg);
      const errors = runValidation(root).errors;
      expect(errors.some((error) => error.includes(testCase.expected))).toBe(true);
    }
  });

  it('accepts local fragment references with hex-like ids', () => {
    const plate = REQUIRED_PLATES[0];
    if (plate === undefined) {
      throw new Error('fixture requires a plate');
    }
    const root = createValidFixture();
    writeFixtureFile(
      root,
      `${ART_REFERENCE_DIR}/${plate.file}`,
      FIXTURE_PLATE_SVG.replace(
        '</svg>',
        '  <defs><linearGradient id="cafe" /></defs>\n  <rect width="10" height="10" fill="url(#cafe)" />\n  <use href="#face" />\n</svg>',
      ),
    );

    expect(runValidation(root)).toMatchObject({ ok: true });
  });

  it('allows http(s) text in descriptions without treating it as an external resource', () => {
    const plate = REQUIRED_PLATES[0];
    if (plate === undefined) {
      throw new Error('fixture requires a plate');
    }
    const root = createValidFixture();
    writeFixtureFile(
      root,
      `${ART_REFERENCE_DIR}/${plate.file}`,
      FIXTURE_PLATE_SVG.replace(
        'Fixture reference plate for validator tests.',
        'See https://example.com/docs for notes.',
      ),
    );

    expect(runValidation(root)).toMatchObject({ ok: true });
  });
});
