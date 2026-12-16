import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  KIT_SVG_ROOT,
  findKitSvgFiles,
  main,
  optimizeSvgSource,
  runOptimize,
} from '../../tools/assets/optimize-svg.ts';

const tempRoots: string[] = [];

afterEach(() => {
  for (const root of tempRoots.splice(0)) {
    rmSync(root, { force: true, recursive: true });
  }
});

function makeRoot(): string {
  const root = mkdtempSync(join(tmpdir(), 'little-library-svgo-'));
  tempRoots.push(root);
  return root;
}

function writeFile(root: string, relativePath: string, contents: string): void {
  const filePath = join(root, relativePath);
  mkdirSync(dirname(filePath), { recursive: true });
  writeFileSync(filePath, contents, 'utf8');
}

function makeIo() {
  const logs: string[] = [];
  const errors: string[] = [];
  return {
    io: {
      log: (message: string) => logs.push(message),
      error: (message: string) => errors.push(message),
    },
    logs,
    errors,
  };
}

const RAW_KIT_SVG = `<?xml version="1.0" encoding="UTF-8"?>
<!-- generated fixture -->
<svg xmlns="http://www.w3.org/2000/svg" id="char-fixture" viewBox="0 0 200 160" role="img" data-ground="100 150">
  <title>Fixture character</title>
  <desc>Preservation fixture for the optimizer.</desc>
  <defs>
    <linearGradient id="fixture-gradient">
      <stop offset="0" stop-color="var(--art-meadow-buttercup, #ffe27a)" />
      <stop offset="1" stop-color="var(--art-meadow-gold, #e0a12e)" />
    </linearGradient>
  </defs>
  <g data-part="body" data-pivot="100 90">
    <rect id="fixture-shape" x="20" y="20" width="160" height="120" rx="18" fill="url(#fixture-gradient)" />
    <g data-expression="calm-smile">
      <use href="#fixture-shape" opacity="0.25" />
    </g>
    <g data-expression="warm-nod" display="none">
      <path d="M 40 80 L 160 80" stroke="var(--art-meadow-ink-soft, #574535)" stroke-width="4" />
    </g>
  </g>
</svg>
`;

const MINIMAL_SVG = (extra: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" id="fixture" viewBox="0 0 10 10"><title>T</title><desc>D</desc><rect width="10" height="10" fill="var(--art-meadow-paper, #fbf3e4)"/>${extra}</svg>`;

describe('optimizeSvgSource', () => {
  it('produces deterministic LF-terminated canonical output and is idempotent', () => {
    const first = optimizeSvgSource(RAW_KIT_SVG, 'fixture.svg');
    const second = optimizeSvgSource(RAW_KIT_SVG, 'fixture.svg');

    expect(first).toBe(second);
    expect(first.startsWith('<svg ')).toBe(true);
    expect(first.endsWith('\n')).toBe(true);
    expect(first.includes('\r')).toBe(false);
    expect(first.trimEnd().includes('\n')).toBe(false);
    expect(first.includes('<!--')).toBe(false);
    expect(first.includes('<?xml')).toBe(false);
    expect(first.length).toBeLessThan(RAW_KIT_SVG.length);
    expect(optimizeSvgSource(first, 'fixture.svg')).toBe(first);
  });

  it('preserves ids, title/desc, data attributes, expressions, hrefs, and exact art tokens', () => {
    const output = optimizeSvgSource(RAW_KIT_SVG, 'fixture.svg');

    for (const preserved of [
      'id="char-fixture"',
      'id="fixture-gradient"',
      'id="fixture-shape"',
      '<title>Fixture character</title>',
      '<desc>Preservation fixture for the optimizer.</desc>',
      'data-ground="100 150"',
      'data-part="body"',
      'data-pivot="100 90"',
      'data-expression="calm-smile"',
      'data-expression="warm-nod"',
      'display="none"',
      'href="#fixture-shape"',
      '<use ',
      'viewBox="0 0 200 160"',
      'var(--art-meadow-buttercup, #ffe27a)',
      'var(--art-meadow-gold, #e0a12e)',
      'var(--art-meadow-ink-soft, #574535)',
    ]) {
      expect(output).toContain(preserved);
    }
  });

  it.each([
    ['script element', MINIMAL_SVG('<script>alert(1)</script>')],
    ['event handler', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10" onload="x()"/>'],
    [
      'javascript URI',
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><a href="javascript:x()"/></svg>',
    ],
    ['foreignObject', MINIMAL_SVG('<foreignObject/>')],
    ['image element', MINIMAL_SVG('<image href="https://example.com/a.png"/>')],
    ['data URI', MINIMAL_SVG('<rect fill="url(data:image/png;base64,AAA)"/>')],
    ['external href', MINIMAL_SVG('<use href="other.svg#shape"/>')],
    ['external url()', MINIMAL_SVG('<rect fill="url(https://example.com/a.svg#g)"/>')],
    ['@import', MINIMAL_SVG('<style>@import "other.css";</style>')],
    ['text element', MINIMAL_SVG('<text>hello</text>')],
    ['filter primitive', MINIMAL_SVG('<filter id="f"><feGaussianBlur stdDeviation="2"/></filter>')],
  ])('rejects unsafe input containing %s', (_name, source) => {
    expect(() => optimizeSvgSource(source, 'unsafe.svg')).toThrow(
      /unsafe SVG content|optimizer output is unsafe/,
    );
  });

  it('rejects missing viewBox and malformed XML with actionable errors', () => {
    expect(() =>
      optimizeSvgSource(
        '<svg xmlns="http://www.w3.org/2000/svg"><title>x</title></svg>',
        'no-viewbox.svg',
      ),
    ).toThrow(/no-viewbox\.svg: expected an <svg> root with a numeric viewBox/);
    expect(() =>
      optimizeSvgSource(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><title>x</title><g></svg>',
        'broken.svg',
      ),
    ).toThrow(/broken\.svg: invalid SVG/);
  });
});

describe('findKitSvgFiles and runOptimize', () => {
  it('lists only kit SVGs as sorted posix paths relative to the kit root', () => {
    const root = makeRoot();
    writeFile(root, `${KIT_SVG_ROOT}/b-kit/props/prop-b.svg`, MINIMAL_SVG(''));
    writeFile(root, `${KIT_SVG_ROOT}/a-kit/characters/char-a.svg`, MINIMAL_SVG(''));
    writeFile(root, `${KIT_SVG_ROOT}/a-kit/notes.txt`, 'ignored');
    writeFile(root, 'docs/art/reference/plate-01.svg', MINIMAL_SVG(''));

    expect(findKitSvgFiles(root)).toEqual([
      'a-kit/characters/char-a.svg',
      'b-kit/props/prop-b.svg',
    ]);
  });

  it('optimizes only kit SVGs in write mode, leaves docs untouched, and is idempotent', () => {
    const root = makeRoot();
    const fixture = `${KIT_SVG_ROOT}/fixture-kit/characters/char-fixture.svg`;
    const plate = 'docs/art/reference/plate-01.svg';
    writeFile(root, fixture, RAW_KIT_SVG);
    writeFile(root, plate, RAW_KIT_SVG);

    const first = runOptimize(root);
    expect(first.ok).toBe(true);
    expect(first.files).toBe(1);
    expect(first.changed).toEqual(['fixture-kit/characters/char-fixture.svg']);
    expect(first.errors).toEqual([]);
    expect(readFileSync(join(root, fixture), 'utf8')).toBe(optimizeSvgSource(RAW_KIT_SVG));
    expect(readFileSync(join(root, plate), 'utf8')).toBe(RAW_KIT_SVG);

    const second = runOptimize(root);
    expect(second.ok).toBe(true);
    expect(second.changed).toEqual([]);

    const check = runOptimize(root, { check: true });
    expect(check).toEqual({
      ok: true,
      files: 1,
      changed: [],
      nonCanonical: [],
      errors: [],
    });
  });

  it('reports non-canonical files in check mode without writing', () => {
    const root = makeRoot();
    const fixture = `${KIT_SVG_ROOT}/fixture-kit/characters/char-fixture.svg`;
    writeFile(root, fixture, RAW_KIT_SVG);

    const result = runOptimize(root, { check: true });
    expect(result.ok).toBe(false);
    expect(result.nonCanonical).toEqual(['fixture-kit/characters/char-fixture.svg']);
    expect(readFileSync(join(root, fixture), 'utf8')).toBe(RAW_KIT_SVG);
  });

  it('computes all results before writing and writes nothing when any file fails', () => {
    const root = makeRoot();
    const good = `${KIT_SVG_ROOT}/kit/characters/char-good.svg`;
    const bad = `${KIT_SVG_ROOT}/kit/props/prop-bad.svg`;
    writeFile(root, good, RAW_KIT_SVG);
    writeFile(root, bad, MINIMAL_SVG('<script>alert(1)</script>'));

    const result = runOptimize(root);
    expect(result.ok).toBe(false);
    expect(result.files).toBe(2);
    expect(result.changed).toEqual([]);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]).toContain('kit/props/prop-bad.svg');
    expect(result.errors[0]).toContain('unsafe SVG content');
    expect(readFileSync(join(root, good), 'utf8')).toBe(RAW_KIT_SVG);
    expect(readFileSync(join(root, bad), 'utf8')).toBe(MINIMAL_SVG('<script>alert(1)</script>'));
  });
});

describe('optimize CLI main', () => {
  it('names non-canonical files and exits 1 in --check mode, then exits 0 once canonical', () => {
    const root = makeRoot();
    const fixture = `${KIT_SVG_ROOT}/kit/characters/char-fixture.svg`;
    writeFile(root, fixture, RAW_KIT_SVG);

    const checkIo = makeIo();
    expect(main(['node', 'optimize-svg.ts', root, '--check'], checkIo.io)).toBe(1);
    expect(checkIo.errors.join('\n')).toContain('Non-canonical kit SVGs (1)');
    expect(checkIo.errors.join('\n')).toContain('src/lib/art/kits/kit/characters/char-fixture.svg');
    expect(readFileSync(join(root, fixture), 'utf8')).toBe(RAW_KIT_SVG);

    const writeIo = makeIo();
    expect(main(['node', 'optimize-svg.ts', root], writeIo.io)).toBe(0);
    expect(writeIo.logs).toEqual(['Optimized 1 of 1 kit SVG(s).']);

    const secondCheckIo = makeIo();
    expect(main(['node', 'optimize-svg.ts', '--check', root], secondCheckIo.io)).toBe(0);
    expect(secondCheckIo.logs).toEqual(['All 1 kit SVGs are canonical.']);
    expect(secondCheckIo.errors).toEqual([]);
  });

  it('reports already-canonical write runs and fails loudly without writing on errors', () => {
    const root = makeRoot();
    const canonical = `${KIT_SVG_ROOT}/kit/characters/char-fixture.svg`;
    writeFile(root, canonical, optimizeSvgSource(RAW_KIT_SVG));

    const upToDateIo = makeIo();
    expect(main(['node', 'optimize-svg.ts', root], upToDateIo.io)).toBe(0);
    expect(upToDateIo.logs).toEqual(['All 1 kit SVGs are already canonical.']);

    const bad = `${KIT_SVG_ROOT}/kit/props/prop-bad.svg`;
    writeFile(root, bad, MINIMAL_SVG('<script>alert(1)</script>'));
    const failureIo = makeIo();
    expect(main(['node', 'optimize-svg.ts', root, '--check'], failureIo.io)).toBe(1);
    expect(failureIo.errors.join('\n')).toContain('nothing was written');
    expect(failureIo.errors.join('\n')).toContain('kit/props/prop-bad.svg');
  });

  it('handles help and invalid arguments', () => {
    const helpIo = makeIo();
    expect(main(['node', 'optimize-svg.ts', '--help'], helpIo.io)).toBe(0);
    expect(helpIo.logs[0]).toContain('Usage: node tools/assets/optimize-svg.ts');

    const flagIo = makeIo();
    expect(main(['node', 'optimize-svg.ts', '--nope'], flagIo.io)).toBe(1);
    expect(flagIo.errors[0]).toContain('Unknown or extra arguments');

    const argIo = makeIo();
    expect(main(['node', 'optimize-svg.ts', 'one', 'two'], argIo.io)).toBe(1);
    expect(argIo.errors[0]).toContain('Unknown or extra arguments');
  });
});
