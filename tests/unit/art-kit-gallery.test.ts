import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  KIT_GALLERY_CSS_PATH,
  KIT_GALLERY_DIR,
  KIT_GALLERY_INDEX_PATH,
  KIT_MANIFEST_PATH,
  KIT_ROOT,
  buildKitGallery,
  escapeHtml,
  main,
  writeKitGallery,
} from '../../tools/assets/build-kit-gallery.ts';

const tempRoots: string[] = [];

afterEach(() => {
  for (const root of tempRoots.splice(0)) {
    rmSync(root, { force: true, recursive: true });
  }
});

function makeTempRoot(): string {
  const root = mkdtempSync(join(tmpdir(), 'little-library-gallery-'));
  tempRoots.push(root);
  return root;
}

function writeFile(root: string, relativePath: string, contents: string): void {
  const filePath = join(root, relativePath);
  mkdirSync(dirname(filePath), { recursive: true });
  writeFileSync(filePath, contents, 'utf8');
}

const REPO_TOKENS = readFileSync(join(process.cwd(), 'src/styles/art-tokens.css'), 'utf8');
const FIXTURE_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><title>Fixture</title><rect width="10" height="10" fill="var(--art-meadow-paper, #fbf3e4)"/></svg>';

function maliciousManifest() {
  return {
    schemaVersion: 1,
    id: 'fixture-kit',
    title: '<b>Title & "quoted"</b>',
    storyId: 'fixture-story',
    stage: {
      width: 1600,
      height: 1000,
      safeZone: { x: 133.33, y: 0, width: 1333.33, height: 1000 },
      bleed: { x: -160, y: -100, width: 1920, height: 1200 },
    },
    parts: [
      {
        id: 'char-fixture',
        title: '<img src=x onerror=alert(1)>',
        summary: '<script>alert("summary")</script> & friendly',
        file: 'characters/char-fixture.svg',
        kind: 'character',
        layer: 'cast',
        tags: ['fixture', 'lead'],
        pivots: [{ part: 'body', x: 5, y: 6 }],
        ground: { x: 5, y: 9 },
        expressions: [
          { id: 'calm', label: '<em>Calm</em> & "ready"', default: true },
          { id: 'wink', label: 'Wink <script>alert(1)</script>', default: false },
        ],
      },
    ],
  };
}

function createGalleryFixture(): string {
  const root = makeTempRoot();
  writeFile(root, 'src/styles/art-tokens.css', REPO_TOKENS);
  writeFile(root, KIT_MANIFEST_PATH, JSON.stringify(maliciousManifest(), null, 2));
  writeFile(root, `${KIT_ROOT}/characters/char-fixture.svg`, FIXTURE_SVG);
  return root;
}

function io() {
  const logs: string[] = [];
  const errors: string[] = [];
  return {
    errors,
    io: {
      error: (message: string) => errors.push(message),
      log: (message: string) => logs.push(message),
    },
    logs,
  };
}

describe('kit gallery generation', () => {
  it('escapes catalog strings and renders accessible controls with metadata', () => {
    const root = createGalleryFixture();
    const output = buildKitGallery(root);
    const html = output.indexHtml;
    const css = output.css;

    expect(html).toContain('&lt;b&gt;Title &amp; &quot;quoted&quot;&lt;/b&gt;');
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(html).toContain(
      '&lt;script&gt;alert(&quot;summary&quot;)&lt;/script&gt; &amp; friendly',
    );
    expect(html).toContain('&lt;em&gt;Calm&lt;/em&gt; &amp; &quot;ready&quot;');
    expect(html).toContain('Wink &lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).not.toContain('<img src=x');
    expect(html).not.toContain('alert("summary")');
    expect(html).not.toContain('<em>Calm</em>');
    expect(html).not.toContain('<b>Title');

    expect(html).toContain('data-part-id="char-fixture"');
    expect(html).toContain(
      'role="img" aria-label="&lt;script&gt;alert(&quot;summary&quot;)&lt;/script&gt; &amp; friendly"',
    );
    expect(html).toContain('type="radio" name="expression-char-fixture" value="calm" checked');
    expect(html).toContain('type="radio" name="expression-char-fixture" value="wink"');
    expect(html).toContain('<dt>Ground</dt><dd>5, 9</dd>');
    expect(html).toContain('<dt>Pivots</dt>');
    expect(html).toContain('<code>body</code> (5, 6)');
    expect(html).toContain('pnpm gallery:assets');
    expect(html).toContain('pnpm optimize:assets');
    expect(html).toContain('pnpm validate:assets');
    expect(html).toContain('Docs-only generated gallery');
    expect(html).toContain('<link rel="stylesheet" href="gallery.css">');
    expect(html).toContain('id="gallery-search"');
    expect(html).toContain('id="filter-kind"');
    expect(html).toContain('id="filter-layer"');
    expect(html).toContain('aria-live="polite"');
    expect(html.includes('\r')).toBe(false);

    expect(html).not.toMatch(/https?:\/\/(?!www\.w3\.org\/2000\/svg)/);
    expect(html).not.toMatch(/<script[^>]+\bsrc=/i);
    expect(html).not.toContain('@import');
    expect(css).toContain('--art-ui-ink: #2b2118;');
    expect(css).toContain('--art-ui-focus: #1f5fa8;');
    expect(css).toContain(':focus-visible');
    expect(css).not.toContain('@import');
    expect(css).not.toContain('http://');
    expect(css).not.toContain('https://');
    expect(css.includes('\r')).toBe(false);
  });

  it('escapes all HTML special characters', () => {
    expect(escapeHtml(`<>&"'`)).toBe('&lt;&gt;&amp;&quot;&#39;');
  });

  it('is deterministic on repeat builds and writes byte-identical files', () => {
    const first = buildKitGallery(process.cwd());
    const second = buildKitGallery(process.cwd());
    expect(first.files).toEqual(second.files);
    expect(first.indexHtml).toBe(second.indexHtml);
    expect(first.css).toBe(second.css);
    expect(first.files.map((file) => file.path)).toEqual([
      KIT_GALLERY_INDEX_PATH,
      KIT_GALLERY_CSS_PATH,
    ]);

    const root = makeTempRoot();
    writeFile(root, 'src/styles/art-tokens.css', REPO_TOKENS);
    cpSync(join(process.cwd(), KIT_ROOT), join(root, KIT_ROOT), { recursive: true });
    const written = writeKitGallery(root);
    expect(existsSync(join(root, KIT_GALLERY_INDEX_PATH))).toBe(true);
    expect(existsSync(join(root, KIT_GALLERY_CSS_PATH))).toBe(true);
    const indexFirst = readFileSync(join(root, KIT_GALLERY_INDEX_PATH), 'utf8');
    const cssFirst = readFileSync(join(root, KIT_GALLERY_CSS_PATH), 'utf8');
    expect(indexFirst).toBe(written.indexHtml);
    expect(cssFirst).toBe(written.css);

    writeKitGallery(root);
    expect(readFileSync(join(root, KIT_GALLERY_INDEX_PATH), 'utf8')).toBe(indexFirst);
    expect(readFileSync(join(root, KIT_GALLERY_CSS_PATH), 'utf8')).toBe(cssFirst);
  });

  it('creates the output directory when it does not exist yet', () => {
    const root = createGalleryFixture();
    expect(existsSync(join(root, KIT_GALLERY_DIR))).toBe(false);
    writeKitGallery(root);
    expect(existsSync(join(root, KIT_GALLERY_DIR))).toBe(true);
    expect(existsSync(join(root, KIT_GALLERY_INDEX_PATH))).toBe(true);
    expect(existsSync(join(root, KIT_GALLERY_CSS_PATH))).toBe(true);
  });

  it('fails with actionable errors for missing or invalid inputs', () => {
    const missingCatalogRoot = makeTempRoot();
    writeFile(missingCatalogRoot, 'src/styles/art-tokens.css', REPO_TOKENS);
    expect(() => buildKitGallery(missingCatalogRoot)).toThrow(/missing kit catalog/);

    const badJsonRoot = createGalleryFixture();
    writeFile(badJsonRoot, KIT_MANIFEST_PATH, '{');
    expect(() => buildKitGallery(badJsonRoot)).toThrow(/not valid JSON/);

    const invalidCatalogRoot = createGalleryFixture();
    writeFile(invalidCatalogRoot, KIT_MANIFEST_PATH, '{"schemaVersion":2}');
    expect(() => buildKitGallery(invalidCatalogRoot)).toThrow(/invalid kit catalog/);

    const missingSvgRoot = createGalleryFixture();
    rmSync(join(missingSvgRoot, `${KIT_ROOT}/characters/char-fixture.svg`));
    expect(() => buildKitGallery(missingSvgRoot)).toThrow(
      /missing SVG for kit part "char-fixture"/,
    );

    const missingTokensRoot = createGalleryFixture();
    rmSync(join(missingTokensRoot, 'src/styles/art-tokens.css'));
    expect(() => buildKitGallery(missingTokensRoot)).toThrow(/missing art token source/);

    const missingTokenRoot = makeTempRoot();
    writeFile(
      missingTokenRoot,
      'src/styles/art-tokens.css',
      REPO_TOKENS.replace(/^\s*--art-ui-focus:[^;]+;\s*$/m, ''),
    );
    writeFile(missingTokenRoot, KIT_MANIFEST_PATH, JSON.stringify(maliciousManifest(), null, 2));
    writeFile(missingTokenRoot, `${KIT_ROOT}/characters/char-fixture.svg`, FIXTURE_SVG);
    expect(() => buildKitGallery(missingTokenRoot)).toThrow(/missing art token --art-ui-focus/);
  });

  it('prints summaries and errors through the CLI entry point', () => {
    const helpIo = io();
    expect(main(['node', 'build-kit-gallery.ts', '--help'], helpIo.io)).toBe(0);
    expect(helpIo.logs[0]).toContain('Usage: node tools/assets/build-kit-gallery.ts');

    const badArgsIo = io();
    expect(main(['node', 'build-kit-gallery.ts', '--nope'], badArgsIo.io)).toBe(1);
    expect(badArgsIo.errors[0]).toContain('Unknown or extra arguments');

    const failureIo = io();
    const missingRoot = makeTempRoot();
    expect(main(['node', 'build-kit-gallery.ts', missingRoot], failureIo.io)).toBe(1);
    expect(failureIo.errors[0]).toContain('Gallery generation failed:');
    expect(failureIo.logs).toEqual([]);
    expect(existsSync(join(missingRoot, KIT_GALLERY_DIR))).toBe(false);

    const root = createGalleryFixture();
    const successIo = io();
    expect(main(['node', 'build-kit-gallery.ts', root], successIo.io)).toBe(0);
    expect(successIo.logs).toEqual([`Generated kit gallery (2 files) in ${KIT_GALLERY_DIR}.`]);
    expect(successIo.errors).toEqual([]);
  });
});
