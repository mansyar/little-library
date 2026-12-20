import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  ART_PREVIEW_DIR,
  ART_REFERENCE_DIR,
  ART_TOKENS_PATH,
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
  REQUIRED_PLATES,
  KIT_GALLERY_CSS_PATH,
  KIT_GALLERY_DIR,
  KIT_GALLERY_INDEX_PATH,
  KIT_MANIFEST_PATH,
  KIT_ROOT,
  TOKENS_PATH,
  TOKEN_GROUPS,
  kitCheck,
  main,
  runValidation,
} from '../../tools/assets/validate-assets.ts';
import { listPlateFiles } from '../../tools/assets/render-art-plates.ts';
import { writeKitGallery } from '../../tools/assets/build-kit-gallery.ts';
import { optimizeSvgSource } from '../../tools/assets/optimize-svg.ts';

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

interface FixtureKitPart {
  readonly id: string;
  readonly title: string;
  readonly summary: string;
  readonly file: string;
  readonly kind: 'character' | 'prop' | 'layer';
  readonly layer: string;
  readonly tags: readonly string[];
  readonly pivots: ReadonlyArray<{ readonly part: string; readonly x: number; readonly y: number }>;
  readonly ground?: { readonly x: number; readonly y: number };
  readonly expressions?: ReadonlyArray<{
    readonly id: string;
    readonly label: string;
    readonly default: boolean;
  }>;
  readonly lighting?: string;
  readonly parallax?: number;
}

const REAL_KIT_MANIFEST = JSON.parse(
  readFileSync(join(process.cwd(), KIT_MANIFEST_PATH), 'utf8'),
) as { readonly parts: readonly FixtureKitPart[] } & Record<string, unknown>;

function escapeXml(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function minimalKitSvg(part: FixtureKitPart): string {
  const attributes = [
    'xmlns="http://www.w3.org/2000/svg"',
    `id="${part.id}"`,
    'role="img"',
    `viewBox="${part.kind === 'layer' ? '-160 -100 1920 1200' : '0 0 100 100'}"`,
  ];
  if (part.ground !== undefined) {
    attributes.push(`data-ground="${part.ground.x} ${part.ground.y}"`);
  }
  if (part.kind === 'layer') {
    attributes.push(`data-layer="${part.layer}"`, `data-parallax="${part.parallax ?? 0}"`);
  }
  if (part.lighting !== undefined) {
    attributes.push(`data-lighting="${part.lighting}"`);
  }
  const token = 'fill="var(--art-meadow-paper, #fbf3e4)"';
  const body = [`<rect x="0" y="0" width="100" height="100" ${token}/>`];
  for (const pivot of part.pivots) {
    body.push(
      `<g data-part="${pivot.part}" data-pivot="${pivot.x} ${pivot.y}"><circle cx="${pivot.x}" cy="${pivot.y}" r="1" ${token}/></g>`,
    );
  }
  for (const expression of part.expressions ?? []) {
    body.push(
      `<g data-expression="${expression.id}"${expression.default ? '' : ' display="none"'}><circle cx="50" cy="50" r="2" ${token}/></g>`,
    );
  }
  return `<svg ${attributes.join(' ')}><title>${escapeXml(part.title)}</title><desc>${escapeXml(part.summary)}</desc>${body.join('')}</svg>`;
}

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
  writeFixtureFile(
    root,
    TOKENS_PATH,
    `@import './art-tokens.css';\n:root {\n${tokenDeclarations}\n}\n`,
  );
  writeFixtureFile(root, ART_TOKENS_PATH, REPO_ART_TOKENS_CSS);
  writeFixtureFile(root, KIT_MANIFEST_PATH, `${JSON.stringify(REAL_KIT_MANIFEST, null, 2)}\n`);
  for (const part of REAL_KIT_MANIFEST.parts) {
    writeFixtureFile(
      root,
      `${KIT_ROOT}/${part.file}`,
      optimizeSvgSource(minimalKitSvg(part), part.file),
    );
  }
  writeKitGallery(root);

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
    expect(result.checks).toHaveLength(9);
    expect(result.summary).toContain('Asset validation passed: 9/9 checks OK');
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
      `manifest: manifest "background_color" must be a 6-digit hex color matching token "${MANIFEST_BACKGROUND_TOKEN}" (#fbf3e4)`,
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
    expect(logs[0]).toContain('Asset validation passed: 9/9 checks OK');

    rmSync(join(validRoot, TOKENS_PATH));
    expect(main(['node', 'validate-assets.ts', validRoot], io)).toBe(1);
    expect(errors[0]).toContain('Asset validation failed: 2 issue(s) in 2 of 9 checks.');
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

  it('lists reference plate files in deterministic order', () => {
    expect(listPlateFiles(join(process.cwd(), ART_REFERENCE_DIR))).toEqual(
      REQUIRED_PLATES.map((plate) => plate.file),
    );
  });
});

function createKitFixture(): string {
  const root = mkdtempSync(join(tmpdir(), 'little-library-kit-'));
  tempRoots.push(root);
  cpSync(join(process.cwd(), KIT_ROOT), join(root, KIT_ROOT), { recursive: true });
  cpSync(join(process.cwd(), KIT_GALLERY_DIR), join(root, KIT_GALLERY_DIR), { recursive: true });
  writeFixtureFile(root, ART_TOKENS_PATH, REPO_ART_TOKENS_CSS);
  return root;
}

function readFixture(root: string, relativePath: string): string {
  return readFileSync(join(root, relativePath), 'utf8');
}

function mutateFixture(root: string, relativePath: string, transform: (source: string) => string) {
  const before = readFixture(root, relativePath);
  const after = transform(before);
  if (after === before) {
    throw new Error(`kit test mutation did not change ${relativePath}`);
  }
  writeFixtureFile(root, relativePath, after);
}

function readKitCatalog(root: string): Record<string, unknown> & {
  parts: Array<Record<string, unknown>>;
} {
  return JSON.parse(readFixture(root, KIT_MANIFEST_PATH)) as Record<string, unknown> & {
    parts: Array<Record<string, unknown>>;
  };
}

function writeKitCatalog(root: string, catalog: unknown): void {
  writeFixtureFile(root, KIT_MANIFEST_PATH, `${JSON.stringify(catalog, null, 2)}\n`);
}

function kitSvg(partPath: string): string {
  return `${KIT_ROOT}/${partPath}`;
}

describe('art-kit validation', () => {
  it('passes against the real kit fixture', { timeout: 30_000 }, () => {
    const root = createKitFixture();
    expect(kitCheck.run(root)).toEqual([]);
  });

  it('reports missing, malformed and schema-invalid kit catalogs', { timeout: 30_000 }, () => {
    const missingRoot = createKitFixture();
    rmSync(join(missingRoot, KIT_MANIFEST_PATH));
    expect(kitCheck.run(missingRoot)).toContain(`missing kit catalog ${KIT_MANIFEST_PATH}`);

    const malformedRoot = createKitFixture();
    writeFixtureFile(malformedRoot, KIT_MANIFEST_PATH, '{');
    expect(kitCheck.run(malformedRoot).some((error) => error.includes('is not valid JSON'))).toBe(
      true,
    );

    const invalidRoot = createKitFixture();
    writeFixtureFile(invalidRoot, KIT_MANIFEST_PATH, '{"schemaVersion":2}');
    expect(
      kitCheck
        .run(invalidRoot)
        .some(
          (error) =>
            error.startsWith(`kit catalog ${KIT_MANIFEST_PATH}:`) &&
            error.includes('schemaVersion'),
        ),
    ).toBe(true);
  });

  it(
    'enforces the exact inventory, naming, missing files and orphan SVGs',
    { timeout: 30_000 },
    () => {
      const missingPartRoot = createKitFixture();
      const missingPartCatalog = readKitCatalog(missingPartRoot);
      missingPartCatalog.parts = missingPartCatalog.parts.filter(
        (part) => part.id !== 'prop-clover',
      );
      writeKitCatalog(missingPartRoot, missingPartCatalog);
      const missingPartErrors = kitCheck.run(missingPartRoot);
      expect(missingPartErrors).toContain(
        `kit catalog ${KIT_MANIFEST_PATH}: missing required kit part "prop-clover"`,
      );
      expect(missingPartErrors).toContain(
        `orphan kit SVG "${KIT_ROOT}/props/prop-clover.svg" is not referenced by ${KIT_MANIFEST_PATH}`,
      );

      const extraPartRoot = createKitFixture();
      const extraPartCatalog = readKitCatalog(extraPartRoot);
      const clover = extraPartCatalog.parts.find((part) => part.id === 'prop-clover');
      if (clover === undefined) {
        throw new Error('fixture missing prop-clover');
      }
      extraPartCatalog.parts.push({
        ...clover,
        id: 'prop-clover-two',
        file: 'props/prop-clover-two.svg',
      });
      writeKitCatalog(extraPartRoot, extraPartCatalog);
      writeFixtureFile(
        extraPartRoot,
        kitSvg('props/prop-clover-two.svg'),
        readFixture(extraPartRoot, kitSvg('props/prop-clover.svg')),
      );
      expect(kitCheck.run(extraPartRoot)).toContain(
        `kit catalog ${KIT_MANIFEST_PATH}: unexpected kit part "prop-clover-two" (not in required inventory)`,
      );

      const missingSvgRoot = createKitFixture();
      rmSync(join(missingSvgRoot, kitSvg('props/prop-clover.svg')));
      expect(kitCheck.run(missingSvgRoot)).toContain(
        'kit part "prop-clover" (props/prop-clover.svg): missing kit SVG file',
      );

      const wrongFileRoot = createKitFixture();
      const wrongFileCatalog = readKitCatalog(wrongFileRoot);
      const daisy = wrongFileCatalog.parts.find((part) => part.id === 'prop-daisy');
      if (daisy === undefined) {
        throw new Error('fixture missing prop-daisy');
      }
      daisy.file = 'props/prop-daisy-wrong.svg';
      writeKitCatalog(wrongFileRoot, wrongFileCatalog);
      rmSync(join(wrongFileRoot, kitSvg('props/prop-daisy.svg')));
      writeFixtureFile(
        wrongFileRoot,
        kitSvg('props/prop-daisy-wrong.svg'),
        readFixture(process.cwd(), kitSvg('props/prop-daisy.svg')),
      );
      expect(kitCheck.run(wrongFileRoot)).toContain(
        'kit part "prop-daisy" (props/prop-daisy-wrong.svg): catalog file must be "props/prop-daisy.svg" for kind "prop" and id "prop-daisy"',
      );
    },
  );

  it(
    'reports malformed XML, missing accessibility metadata and forbidden SVG content',
    { timeout: 30_000 },
    () => {
      const malformedRoot = createKitFixture();
      mutateFixture(malformedRoot, kitSvg('characters/char-snail.svg'), (source) =>
        source.replace('</svg>', '</g></svg>'),
      );
      expect(
        kitCheck
          .run(malformedRoot)
          .some(
            (error) =>
              error.includes('kit part "char-snail" (characters/char-snail.svg)') &&
              error.includes('is not valid XML'),
          ),
      ).toBe(true);

      const metadataRoot = createKitFixture();
      mutateFixture(metadataRoot, kitSvg('characters/char-snail.svg'), (source) =>
        source
          .replace(/\sxmlns="[^"]*"/, '')
          .replace(/<title\b[^>]*>[\s\S]*?<\/title>/, '')
          .replace(/<desc\b[^>]*>[\s\S]*?<\/desc>/, ''),
      );
      const metadataErrors = kitCheck.run(metadataRoot).join('\n');
      expect(metadataErrors).toContain('must declare xmlns="http://www.w3.org/2000/svg"');
      expect(metadataErrors).toContain('must include a non-empty <title>');
      expect(metadataErrors).toContain('must include a non-empty <desc>');

      const unsafeRoot = createKitFixture();
      mutateFixture(unsafeRoot, kitSvg('characters/char-snail.svg'), (source) =>
        source.replace(
          '</svg>',
          '<script>alert(1)</script><rect onclick="x" fill="#000000"/><image href="#a"/><text>hi</text><use href="https://example.com/x.svg#a"/><filter id="blur"><feGaussianBlur stdDeviation="2"/></filter><rect style="filter: blur(4px)"/></svg>',
        ),
      );
      const unsafeErrors = kitCheck.run(unsafeRoot).join('\n');
      for (const expected of [
        'must not contain <script>',
        'must not contain inline event handlers',
        'must not contain embedded raster images',
        'must not contain <text> production copy',
        'must not reference external URLs or resources',
        'must not use pure black',
        'must not use heavy filter primitive <feGaussianBlur>',
        'must not use heavy CSS filter functions',
      ]) {
        expect(unsafeErrors).toContain(expected);
      }

      const extraUnsafeRoot = createKitFixture();
      mutateFixture(extraUnsafeRoot, kitSvg('characters/char-snail.svg'), (source) =>
        source.replace(
          '</svg>',
          '<foreignObject/><a href="javascript:alert(1)">x</a><filter id="a"/><filter id="b"/><filter id="c"/></svg>',
        ),
      );
      const extraUnsafeErrors = kitCheck.run(extraUnsafeRoot).join('\n');
      expect(extraUnsafeErrors).toContain('must not contain <foreignObject>');
      expect(extraUnsafeErrors).toContain('must not contain javascript: URLs');
      expect(extraUnsafeErrors).toContain(
        'must use at most 2 lightweight static filters (found 3)',
      );
    },
  );

  it('reports token, raw-color, fallback and budget failures', { timeout: 30_000 }, () => {
    const rawColorRoot = createKitFixture();
    mutateFixture(rawColorRoot, kitSvg('props/prop-daisy.svg'), (source) =>
      source.replace(/fill="var\([^"]+\)"/, 'fill="#123456"'),
    );
    expect(kitCheck.run(rawColorRoot).join('\n')).toContain(
      'uses raw color literal "#123456" outside an art-token fallback',
    );

    const driftRoot = createKitFixture();
    mutateFixture(driftRoot, kitSvg('props/prop-daisy.svg'), (source) =>
      source.replace(/var\((--art-[a-z0-9-]+), #[0-9a-f]{6}\)/, 'var($1, #ffffff)'),
    );
    expect(kitCheck.run(driftRoot).join('\n')).toContain('token fallback mismatch for --art-');

    const unknownTokenRoot = createKitFixture();
    mutateFixture(unknownTokenRoot, kitSvg('props/prop-daisy.svg'), (source) =>
      source.replace(/--art-[a-z0-9-]+/, '--art-meadow-unknown'),
    );
    expect(kitCheck.run(unknownTokenRoot).join('\n')).toContain(
      'uses unknown art token "--art-meadow-unknown"',
    );

    const noTokenRoot = createKitFixture();
    mutateFixture(noTokenRoot, kitSvg('props/prop-daisy.svg'), (source) =>
      source.replace(/var\(--art-[a-z0-9-]+,\s*#[0-9a-f]{6}\)/gi, 'none'),
    );
    expect(kitCheck.run(noTokenRoot).join('\n')).toContain(
      'must use art tokens via var(--art-*, fallback)',
    );

    const missingTokensRoot = createKitFixture();
    rmSync(join(missingTokensRoot, ART_TOKENS_PATH));
    expect(kitCheck.run(missingTokensRoot).join('\n')).toContain(
      `cannot verify kit SVG token fallbacks: missing art token source ${ART_TOKENS_PATH}`,
    );

    const budgetRoot = createKitFixture();
    mutateFixture(budgetRoot, kitSvg('characters/char-snail.svg'), (source) =>
      source.replace('</svg>', `${'<rect/>'.repeat(801)}</svg>`),
    );
    expect(kitCheck.run(budgetRoot).join('\n')).toContain('exceeds the 800 element budget');

    const bytesRoot = createKitFixture();
    mutateFixture(bytesRoot, kitSvg('characters/char-snail.svg'), (source) =>
      source.replace(/<desc\b[^>]*>[\s\S]*?<\/desc>/, `<desc>${'a'.repeat(210 * 1024)}</desc>`),
    );
    expect(kitCheck.run(bytesRoot).join('\n')).toContain('exceeds the 200 KB SVG budget');
  });

  it('reports rig pivot, ground and expression mismatches', { timeout: 30_000 }, () => {
    const pivotRoot = createKitFixture();
    mutateFixture(pivotRoot, kitSvg('characters/char-tortoise.svg'), (source) =>
      source.replace(
        'data-part="tail" data-pivot="42 216"',
        'data-part="tail" data-pivot="43 216"',
      ),
    );
    expect(kitCheck.run(pivotRoot).join('\n')).toContain(
      'pivot "tail" mismatch: catalog (42, 216), SVG "43 216"',
    );

    const extraPivotRoot = createKitFixture();
    mutateFixture(extraPivotRoot, kitSvg('characters/char-tortoise.svg'), (source) =>
      source.replace('</svg>', '<g data-part="extra" data-pivot="1 1"/></svg>'),
    );
    expect(kitCheck.run(extraPivotRoot).join('\n')).toContain(
      'SVG data-part "extra" is not listed in catalog pivots',
    );

    const duplicatePivotRoot = createKitFixture();
    mutateFixture(duplicatePivotRoot, kitSvg('characters/char-tortoise.svg'), (source) =>
      source.replace('</svg>', '<g data-part="tail" data-pivot="42 216"/></svg>'),
    );
    expect(kitCheck.run(duplicatePivotRoot).join('\n')).toContain('duplicate data-part "tail"');

    const pairRoot = createKitFixture();
    mutateFixture(pairRoot, kitSvg('characters/char-tortoise.svg'), (source) =>
      source.replace('data-pivot="42 216"', ''),
    );
    expect(kitCheck.run(pairRoot).join('\n')).toContain(
      'every rig group must pair data-part and data-pivot',
    );

    const groundRoot = createKitFixture();
    mutateFixture(groundRoot, kitSvg('characters/char-tortoise.svg'), (source) =>
      source.replace('data-ground="190 286"', 'data-ground="190 287"'),
    );
    expect(kitCheck.run(groundRoot).join('\n')).toContain(
      'root data-ground="190 287" must match catalog ground (190, 286)',
    );

    const missingGroundRoot = createKitFixture();
    mutateFixture(missingGroundRoot, kitSvg('characters/char-tortoise.svg'), (source) =>
      source.replace(' data-ground="190 286"', ''),
    );
    expect(kitCheck.run(missingGroundRoot).join('\n')).toContain(
      'must declare data-ground="190 286"',
    );

    const catalogGroundRoot = createKitFixture();
    const catalogGround = readKitCatalog(catalogGroundRoot);
    const tortoise = catalogGround.parts.find((part) => part.id === 'char-tortoise');
    if (tortoise === undefined) {
      throw new Error('fixture missing char-tortoise');
    }
    delete tortoise.ground;
    writeKitCatalog(catalogGroundRoot, catalogGround);
    expect(kitCheck.run(catalogGroundRoot).join('\n')).toContain(
      'character catalog entry must declare a ground point',
    );

    const hiddenDefaultRoot = createKitFixture();
    mutateFixture(hiddenDefaultRoot, kitSvg('characters/char-tortoise.svg'), (source) =>
      source.replace(
        '<g data-expression="calm-smile">',
        '<g data-expression="calm-smile" display="none">',
      ),
    );
    const hiddenDefaultErrors = kitCheck.run(hiddenDefaultRoot).join('\n');
    expect(hiddenDefaultErrors).toContain(
      'default expression "calm-smile" must be visible in the SVG',
    );
    expect(hiddenDefaultErrors).toContain('expected exactly one visible default expression');

    const visibleNonDefaultRoot = createKitFixture();
    mutateFixture(visibleNonDefaultRoot, kitSvg('characters/char-tortoise.svg'), (source) =>
      source.replace(
        '<g data-expression="warm-nod" display="none">',
        '<g data-expression="warm-nod">',
      ),
    );
    expect(kitCheck.run(visibleNonDefaultRoot).join('\n')).toContain(
      'non-default expression "warm-nod" must be hidden with display="none"',
    );

    const missingExpressionRoot = createKitFixture();
    mutateFixture(missingExpressionRoot, kitSvg('characters/char-tortoise.svg'), (source) =>
      source.replace('data-expression="peaceful-hum"', 'data-expression="peaceful-hum-extra"'),
    );
    const missingExpressionErrors = kitCheck.run(missingExpressionRoot).join('\n');
    expect(missingExpressionErrors).toContain(
      'missing expression group data-expression="peaceful-hum"',
    );
    expect(missingExpressionErrors).toContain(
      'SVG data-expression "peaceful-hum-extra" is not declared in the kit catalog',
    );

    const friendExpressionRoot = createKitFixture();
    mutateFixture(friendExpressionRoot, kitSvg('characters/char-snail.svg'), (source) =>
      source.replace('</svg>', '<g data-expression="smile"/></svg>'),
    );
    expect(kitCheck.run(friendExpressionRoot).join('\n')).toContain(
      'SVG data-expression "smile" is not declared in the kit catalog',
    );
  });

  it(
    'reports layer viewBox, parallax, lighting and layer-attribute mismatches',
    { timeout: 30_000 },
    () => {
      const viewBoxRoot = createKitFixture();
      mutateFixture(viewBoxRoot, kitSvg('layers/layer-sky-morning.svg'), (source) =>
        source.replace('viewBox="-160 -100 1920 1200"', 'viewBox="-160 -100 1920 1199"'),
      );
      expect(kitCheck.run(viewBoxRoot).join('\n')).toContain(
        'layer viewBox must be "-160 -100 1920 1200" (found "-160 -100 1920 1199")',
      );

      const localViewBoxRoot = createKitFixture();
      mutateFixture(localViewBoxRoot, kitSvg('characters/char-tortoise.svg'), (source) =>
        source.replace('viewBox="0 0 380 300"', 'viewBox="10 10 380 300"'),
      );
      expect(kitCheck.run(localViewBoxRoot).join('\n')).toContain(
        'must use a tight local numeric viewBox "0 0 <width> <height>" (found "10 10 380 300")',
      );

      const parallaxRoot = createKitFixture();
      mutateFixture(parallaxRoot, kitSvg('layers/layer-sky-morning.svg'), (source) =>
        source.replace('data-parallax="0.06"', 'data-parallax="2"'),
      );
      const parallaxErrors = kitCheck.run(parallaxRoot).join('\n');
      expect(parallaxErrors).toContain(
        'root data-parallax="2" is outside the 0–0.15 range for layer "sky"',
      );
      expect(parallaxErrors).toContain('root data-parallax="2" must match catalog parallax 0.06');

      const missingParallaxRoot = createKitFixture();
      mutateFixture(missingParallaxRoot, kitSvg('layers/layer-sky-morning.svg'), (source) =>
        source.replace(' data-parallax="0.06"', ''),
      );
      expect(kitCheck.run(missingParallaxRoot).join('\n')).toContain(
        'layer SVG must declare a numeric root data-parallax',
      );

      const nonNumericParallaxRoot = createKitFixture();
      mutateFixture(nonNumericParallaxRoot, kitSvg('layers/layer-sky-morning.svg'), (source) =>
        source.replace('data-parallax="0.06"', 'data-parallax="fast"'),
      );
      expect(kitCheck.run(nonNumericParallaxRoot).join('\n')).toContain(
        'root data-parallax="fast" must be a numeric value',
      );

      const catalogParallaxRoot = createKitFixture();
      const catalogParallax = readKitCatalog(catalogParallaxRoot);
      const sky = catalogParallax.parts.find((part) => part.id === 'layer-sky-morning');
      if (sky === undefined) {
        throw new Error('fixture missing layer-sky-morning');
      }
      sky.parallax = 2;
      writeKitCatalog(catalogParallaxRoot, catalogParallax);
      expect(kitCheck.run(catalogParallaxRoot).join('\n')).toContain(
        'catalog parallax 2 is outside the 0–0.15 range for layer "sky"',
      );

      const layerMismatchRoot = createKitFixture();
      mutateFixture(layerMismatchRoot, kitSvg('layers/layer-sky-morning.svg'), (source) =>
        source.replace('data-layer="sky"', 'data-layer="far"'),
      );
      expect(kitCheck.run(layerMismatchRoot).join('\n')).toContain(
        'root data-layer="far" must match catalog layer "sky"',
      );

      const missingLayerRoot = createKitFixture();
      mutateFixture(missingLayerRoot, kitSvg('layers/layer-sky-morning.svg'), (source) =>
        source.replace(' data-layer="sky"', ''),
      );
      expect(kitCheck.run(missingLayerRoot).join('\n')).toContain(
        'layer SVG must declare root data-layer="sky"',
      );

      const lightingRoot = createKitFixture();
      mutateFixture(lightingRoot, kitSvg('layers/layer-sky-morning.svg'), (source) =>
        source.replace('data-lighting="morning"', 'data-lighting="midday"'),
      );
      expect(kitCheck.run(lightingRoot).join('\n')).toContain(
        'root data-lighting="midday" must match catalog lighting "morning"',
      );

      const missingLightingRoot = createKitFixture();
      mutateFixture(missingLightingRoot, kitSvg('layers/layer-sky-morning.svg'), (source) =>
        source.replace(' data-lighting="morning"', ''),
      );
      expect(kitCheck.run(missingLightingRoot).join('\n')).toContain(
        'must declare data-lighting="morning"',
      );

      const unexpectedLightingRoot = createKitFixture();
      mutateFixture(unexpectedLightingRoot, kitSvg('characters/char-snail.svg'), (source) =>
        source.replace('data-ground="100 132"', 'data-ground="100 132" data-lighting="morning"'),
      );
      expect(kitCheck.run(unexpectedLightingRoot).join('\n')).toContain(
        'root data-lighting="morning" is not declared in the kit catalog',
      );

      const nonLayerAttrsRoot = createKitFixture();
      mutateFixture(nonLayerAttrsRoot, kitSvg('characters/char-snail.svg'), (source) =>
        source.replace(
          'data-ground="100 132"',
          'data-ground="100 132" data-layer="cast" data-parallax="0.5"',
        ),
      );
      const nonLayerErrors = kitCheck.run(nonLayerAttrsRoot).join('\n');
      expect(nonLayerErrors).toContain('non-layer part must not declare root data-layer="cast"');
      expect(nonLayerErrors).toContain('non-layer part must not declare root data-parallax="0.5"');

      const catalogLightingRoot = createKitFixture();
      const catalogLighting = readKitCatalog(catalogLightingRoot);
      const skyLighting = catalogLighting.parts.find((part) => part.id === 'layer-sky-morning');
      if (skyLighting === undefined) {
        throw new Error('fixture missing layer-sky-morning');
      }
      delete skyLighting.lighting;
      writeKitCatalog(catalogLightingRoot, catalogLighting);
      const catalogLightingErrors = kitCheck.run(catalogLightingRoot).join('\n');
      expect(catalogLightingErrors).toContain('catalog lighting is required for layer "sky"');
      expect(catalogLightingErrors).toContain(
        'root data-lighting="morning" is not declared in the kit catalog',
      );
    },
  );

  it(
    'reports canonical drift and stale or missing generated gallery output',
    { timeout: 30_000 },
    () => {
      const canonicalRoot = createKitFixture();
      mutateFixture(canonicalRoot, kitSvg('characters/char-snail.svg'), (source) =>
        source.replace('</svg>', '<!-- drift --></svg>'),
      );
      expect(kitCheck.run(canonicalRoot).join('\n')).toContain(
        'kit SVG is not in canonical optimizer form (run pnpm optimize:assets)',
      );
      const drifted = readFixture(canonicalRoot, kitSvg('characters/char-snail.svg'));
      writeFixtureFile(
        canonicalRoot,
        kitSvg('characters/char-snail.svg'),
        optimizeSvgSource(drifted),
      );
      expect(kitCheck.run(canonicalRoot)).toEqual([]);

      const staleRoot = createKitFixture();
      mutateFixture(staleRoot, KIT_GALLERY_INDEX_PATH, (source) => `${source}<!-- stale -->`);
      expect(kitCheck.run(staleRoot)).toContain(
        `stale generated gallery file ${KIT_GALLERY_INDEX_PATH} (run pnpm gallery:assets)`,
      );
      writeKitGallery(staleRoot);
      expect(kitCheck.run(staleRoot)).toEqual([]);

      const missingGalleryRoot = createKitFixture();
      rmSync(join(missingGalleryRoot, KIT_GALLERY_INDEX_PATH));
      rmSync(join(missingGalleryRoot, KIT_GALLERY_CSS_PATH));
      const missingGalleryErrors = kitCheck.run(missingGalleryRoot);
      expect(missingGalleryErrors).toContain(
        `missing generated gallery file ${KIT_GALLERY_INDEX_PATH} (run pnpm gallery:assets)`,
      );
      expect(missingGalleryErrors).toContain(
        `missing generated gallery file ${KIT_GALLERY_CSS_PATH} (run pnpm gallery:assets)`,
      );
      writeKitGallery(missingGalleryRoot);
      expect(kitCheck.run(missingGalleryRoot)).toEqual([]);
    },
  );

  it('reports duplicate and unprefixed internal SVG ids', { timeout: 30_000 }, () => {
    const unprefixedRoot = createKitFixture();
    mutateFixture(unprefixedRoot, kitSvg('characters/char-snail.svg'), (source) =>
      source
        .replace('id="char-snail-grain"', 'id="shared-grain"')
        .replace('url(#char-snail-grain)', 'url(#shared-grain)'),
    );
    expect(kitCheck.run(unprefixedRoot).join('\n')).toContain(
      'kit part "char-snail" (characters/char-snail.svg): internal SVG id "shared-grain" must equal "char-snail" or start with "char-snail-"',
    );

    const duplicateInSvgRoot = createKitFixture();
    mutateFixture(duplicateInSvgRoot, kitSvg('characters/char-snail.svg'), (source) =>
      source.replace('</svg>', '<pattern id="char-snail-grain"/></svg>'),
    );
    expect(kitCheck.run(duplicateInSvgRoot).join('\n')).toContain(
      'kit part "char-snail" (characters/char-snail.svg): duplicate internal SVG id "char-snail-grain"',
    );

    const duplicateAcrossPartsRoot = createKitFixture();
    mutateFixture(duplicateAcrossPartsRoot, kitSvg('characters/char-rabbit-small.svg'), (source) =>
      source.replace('</svg>', '<pattern id="char-rabbit-tall-grain"/></svg>'),
    );
    expect(kitCheck.run(duplicateAcrossPartsRoot).join('\n')).toContain(
      'kit part "char-rabbit-small" (characters/char-rabbit-small.svg): duplicate internal SVG id "char-rabbit-tall-grain" already used by kit part "char-rabbit-tall"',
    );
  });

  it('rejects CSS named colors and additional pure-black literals', { timeout: 30_000 }, () => {
    const namedRoot = createKitFixture();
    mutateFixture(namedRoot, kitSvg('props/prop-daisy.svg'), (source) =>
      source.replace(/fill="var\([^"]+\)"/, 'fill="red"'),
    );
    expect(kitCheck.run(namedRoot).join('\n')).toContain(
      'kit part "prop-daisy" (props/prop-daisy.svg): uses raw color literal "red" outside an art-token fallback',
    );

    const styleNamedRoot = createKitFixture();
    mutateFixture(styleNamedRoot, kitSvg('props/prop-daisy.svg'), (source) =>
      source.replace(
        '</svg>',
        '<rect width="1" height="1" style="fill: teal; stroke: none"/><rect width="1" height="1" fill="currentColor"/></svg>',
      ),
    );
    const styleNamedErrors = kitCheck.run(styleNamedRoot).join('\n');
    expect(styleNamedErrors).toContain(
      'kit part "prop-daisy" (props/prop-daisy.svg): uses raw color literal "teal" outside an art-token fallback',
    );
    expect(styleNamedErrors).not.toContain('raw color literal "none"');
    expect(styleNamedErrors).not.toContain('raw color literal "currentcolor"');

    const blackLiterals = [
      '<rect width="1" height="1" fill="#000"/>',
      '<rect width="1" height="1" fill="#000000"/>',
      '<rect width="1" height="1" fill="#000000ff"/>',
      '<rect width="1" height="1" fill="#000f"/>',
      '<rect width="1" height="1" fill="rgba(0,0,0,0.5)"/>',
      '<rect width="1" height="1" fill="rgb(0 0 0 / 50%)"/>',
      '<rect width="1" height="1" fill="hsl(0 0% 0%)"/>',
      '<rect width="1" height="1" fill="hsla(0,0%,0%,0.5)"/>',
      '<rect width="1" height="1" fill="black"/>',
    ];
    for (const markup of blackLiterals) {
      const blackRoot = createKitFixture();
      mutateFixture(blackRoot, kitSvg('props/prop-daisy.svg'), (source) =>
        source.replace('</svg>', `${markup}</svg>`),
      );
      expect(kitCheck.run(blackRoot).join('\n')).toContain('must not use pure black');
    }

    const blackStyleRoot = createKitFixture();
    mutateFixture(blackStyleRoot, kitSvg('props/prop-daisy.svg'), (source) =>
      source.replace('</svg>', '<rect width="1" height="1" style="fill: black"/></svg>'),
    );
    const blackStyleErrors = kitCheck.run(blackStyleRoot).join('\n');
    expect(blackStyleErrors).toContain('uses raw color literal "black"');
    expect(blackStyleErrors).toContain('must not use pure black');
  });
});
