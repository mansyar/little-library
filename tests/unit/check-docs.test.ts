import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { discoverMarkdownFiles, main, runDocsCheck } from '../../tools/docs/check-docs.ts';
import { maskInlineCode } from '../../tools/docs/markdown.ts';
import { parseLinkTarget } from '../../tools/docs/resolve.ts';
import {
  collectHeadingAnchors,
  flattenInlineMarkdown,
  slugifyHeading,
} from '../../tools/docs/slug.ts';

const CHECKER_CLI = join(process.cwd(), 'tools', 'docs', 'check-docs.ts');

const tempRoots: string[] = [];

afterEach(() => {
  for (const root of tempRoots.splice(0)) {
    rmSync(root, { force: true, recursive: true });
  }
});

function createRoot(): string {
  const root = mkdtempSync(join(tmpdir(), 'little-library-docs-'));
  tempRoots.push(root);
  return root;
}

function writeFile(root: string, relativePath: string, contents: string | Uint8Array): void {
  const filePath = join(root, relativePath);
  mkdirSync(dirname(filePath), { recursive: true });
  writeFileSync(filePath, contents);
}

function captureIo(): {
  io: { log: (message: string) => void; error: (message: string) => void };
  logged: string[];
  errored: string[];
} {
  const logged: string[] = [];
  const errored: string[] = [];
  return {
    errored,
    io: {
      error: (message: string) => {
        errored.push(message);
      },
      log: (message: string) => {
        logged.push(message);
      },
    },
    logged,
  };
}

describe('docs checker repository validation', () => {
  it('passes on the repository with file, link, and zero-issue counts', () => {
    const result = runDocsCheck(process.cwd());
    expect(result.ok).toBe(true);
    expect(result.issues).toEqual([]);
    expect(result.errors).toEqual([]);
    expect(result.filesChecked).toBeGreaterThan(0);
    expect(result.linksChecked).toBeGreaterThan(0);
    expect(result.summary).toMatch(
      /^Docs check passed: files checked \d+, links checked \d+, issues 0\.$/,
    );
  });

  it('completes in under two seconds on the current repository', () => {
    const started = performance.now();
    const result = runDocsCheck(process.cwd());
    const elapsed = performance.now() - started;
    expect(result.ok).toBe(true);
    expect(elapsed).toBeLessThan(2000);
  });
});

describe('docs checker valid links and anchors', () => {
  it('accepts valid files, images, references, titles, encodings, directories, and anchors', () => {
    const root = createRoot();
    writeFile(
      root,
      'docs/index.md',
      [
        '# Index',
        '',
        '## Intro Section',
        '## Café & 日本語',
        '## Duplicate',
        '## Duplicate',
        '## Duplicate',
        '## `code` and *emphasis* with [link](./target.md)',
        '## 4.4 Annotation text exception',
        '## Closing Hashes ##',
        '',
        '- [target](target.md)',
        '- [anchor](target.md#target-heading)',
        '- [same](#intro-section)',
        '- [duplicate one](#duplicate-1)',
        '- [duplicate two](#duplicate-2)',
        '- [unicode](#café--日本語)',
        '- [formatted](#code-and-emphasis-with-link)',
        '- [numbered](#44-annotation-text-exception)',
        '- [closing](#closing-hashes)',
        '- [angle](<target.md>)',
        '- [titled](target.md "A \\"quoted\\" title")',
        "- [single-title](target.md 'A title')",
        '- [paren-title](target.md (A title))',
        '- [angle-titled](<target.md> "A title")',
        '- [encoded](space%20name.txt)',
        '- [parens](paren(1).txt)',
        '- [query](target.md?raw=1#target-heading)',
        '- [root-relative](/docs/target.md)',
        '- [root-anchor](/docs/target.md#target-heading)',
        '- [directory](./subdir/)',
        '- [directory-anchor](./subdir/#ignored-anchor)',
        '- [non-markdown-anchor](../src/code.ts#ignored-anchor)',
        '- [empty-fragment](target.md#)',
        '- ![image](./image.png)',
        '- [reference][target-ref]',
        '- [angle reference][angle-ref]',
        '',
        '[target-ref]: target.md "Title"',
        '[angle-ref]: <target.md>',
        '',
      ].join('\n'),
    );
    writeFile(root, 'docs/target.md', '# Target Heading\n\nBody.\n');
    writeFile(root, 'docs/space name.txt', 'plain text\n');
    writeFile(root, 'docs/paren(1).txt', 'plain text\n');
    writeFile(root, 'docs/image.png', Uint8Array.from([0x89, 0x50, 0x4e, 0x47]));
    mkdirSync(join(root, 'docs', 'subdir'), { recursive: true });
    writeFile(root, 'src/code.ts', 'export {};\n');

    const result = runDocsCheck(root);
    expect(result.issues).toEqual([]);
    expect(result.ok).toBe(true);
    expect(result.filesChecked).toBe(2);
    expect(result.linksChecked).toBe(27);
    expect(result.summary).toBe('Docs check passed: files checked 2, links checked 27, issues 0.');

    const forwardSlashRoot = runDocsCheck(root.replace(/\\/g, '/'));
    expect(forwardSlashRoot.ok).toBe(true);
  });

  it('checks anchors in Markdown targets outside the scanned scope', () => {
    const root = createRoot();
    writeFile(
      root,
      'README.md',
      '# Root\n\n[archived](./conductor/archive/old/index.md#archived-heading)\n',
    );
    writeFile(root, 'conductor/archive/old/index.md', '# Archived Heading\n');

    const result = runDocsCheck(root);
    expect(result.ok).toBe(true);
    expect(result.filesChecked).toBe(1);
    expect(result.linksChecked).toBe(1);
  });

  it('counts internal links and ignores external links in summary totals', () => {
    const root = createRoot();
    writeFile(
      root,
      'README.md',
      [
        '# Summary',
        '',
        '[one](a.txt)',
        '[two](a.txt?raw=1)',
        '[three](#summary)',
        '![image](a.txt)',
        '[external](https://example.com)',
        '[mail](mailto:user@example.com)',
        '',
      ].join('\n'),
    );
    writeFile(root, 'a.txt', 'asset\n');

    const result = runDocsCheck(root);
    expect(result.ok).toBe(true);
    expect(result.filesChecked).toBe(1);
    expect(result.linksChecked).toBe(4);
    expect(result.summary).toBe('Docs check passed: files checked 1, links checked 4, issues 0.');
  });

  it('ignores external schemes, protocol-relative URLs, code blocks, code spans, and escapes', () => {
    const root = createRoot();
    writeFile(
      root,
      'index.md',
      [
        '# Code Ignored',
        '',
        'External: [http](http://example.com/a.md), [https](https://example.com), [mail](mailto:user@example.com), [tel](tel:+15551234), [protocol-relative](//example.com/doc.md), [ftp](ftp://example.com/file)',
        '',
        'Inline `[broken](missing-inline.md)` and ``[still](missing-double.md)`` and escaped \\[not](missing-escaped.md). Mismatched `a``b` [ok](target.md).',
        '',
        'An unmatched ` backtick [real2](target.md).',
        'A [stray bracket without close.',
        '',
        '```md',
        '[fenced](missing-fenced.md)',
        '# Fake Heading',
        '```',
        '',
        '~~~~',
        '[tilde](missing-tilde.md)',
        '~~~',
        '[still fenced](missing-tilde-2.md)',
        '~~~~',
        '',
        '    [indented](missing-indented.md)',
        '    # Fake Indented Heading',
        '',
        '[real](target.md)',
        '',
      ].join('\n'),
    );
    writeFile(root, 'target.md', '# Target\n');

    const result = runDocsCheck(root);
    expect(result.ok).toBe(true);
    expect(result.issues).toEqual([]);
    expect(result.filesChecked).toBe(2);
    expect(result.linksChecked).toBe(3);
  });

  it('ignores links inside an unclosed fence through end of file', () => {
    const root = createRoot();
    writeFile(root, 'unclosed.md', '# Unclosed\n\n~~~\n\n[inside](missing.md)\n');

    const result = runDocsCheck(root);
    expect(result.ok).toBe(true);
    expect(result.linksChecked).toBe(0);
  });
});

describe('docs checker heading slugs', () => {
  it('generates GitHub-compatible slugs for punctuation, formatting, and Unicode', () => {
    expect(slugifyHeading('4.4 Annotation text exception')).toBe('44-annotation-text-exception');
    expect(slugifyHeading('`code` and *emphasis* with [link](./x.md)')).toBe(
      'code-and-emphasis-with-link',
    );
    expect(slugifyHeading('Café & 日本語')).toBe('café--日本語');
    expect(slugifyHeading("It's a — Test!")).toBe('its-a--test');
    expect(slugifyHeading('bake-vs-live_budget')).toBe('bake-vs-live_budget');
    expect(slugifyHeading('snake_case_name')).toBe('snake_case_name');
    expect(flattenInlineMarkdown('<span>Hi</span> **there**')).toBe('Hi there');
    expect(flattenInlineMarkdown('![alt](image.png) _italic_ `code`')).toBe('alt italic code');
    expect(flattenInlineMarkdown('__bold__ snake_case_name')).toBe('bold snake_case_name');
  });

  it('resolves intraword underscores in headings and links', () => {
    const root = createRoot();
    writeFile(
      root,
      'index.md',
      ['# Underscores', '', '## `snake_case_name`', '', '[anchor](#snake_case_name)', ''].join(
        '\n',
      ),
    );

    const result = runDocsCheck(root);
    expect(result.ok).toBe(true);
    expect(result.issues).toEqual([]);
    expect(result.linksChecked).toBe(1);
  });

  it('adds duplicate suffixes and skips empty slugs', () => {
    expect([...collectHeadingAnchors(['', '...', 'Duplicate', 'Duplicate', 'Duplicate'])]).toEqual([
      'duplicate',
      'duplicate-1',
      'duplicate-2',
    ]);
    expect([...collectHeadingAnchors(['Foo', 'Foo 1', 'Foo', 'Foo-1'])]).toEqual([
      'foo',
      'foo-1',
      'foo-2',
      'foo-1-1',
    ]);
  });

  it('exposes deterministic inline code masking and target parsing helpers', () => {
    expect(maskInlineCode('before `[x](y)` after')).toBe(`before ${' '.repeat(8)} after`);
    expect(maskInlineCode('unclosed ` tick [x](y)')).toBe('unclosed ` tick [x](y)');
    expect(parseLinkTarget('index.md', '   ')).toEqual({
      kind: 'error',
      message: 'empty link target',
    });
    expect(parseLinkTarget('index.md', '/C:/outside.md')).toEqual({
      kind: 'error',
      message: 'link target "/C:/outside.md" resolves outside the repository root',
    });
  });
});

describe('docs checker failures', () => {
  it('reports missing files and missing anchors with sorted path, line, target, and reason', () => {
    const root = createRoot();
    writeFile(
      root,
      'a.md',
      [
        '# A',
        '',
        '[ok](b.md)',
        '',
        '[missing file](missing.md)',
        '[missing root target](/nope/x.md)',
        '[missing anchor](b.md#does-not-exist)',
        '[missing same anchor](#nope)',
        '[outside](../outside.md)',
        '',
      ].join('\n'),
    );
    writeFile(root, 'b.md', '# B\n\n## Real Heading\n\n[missing nested](nested/c.md)\n');

    const result = runDocsCheck(root);
    expect(result.ok).toBe(false);
    expect(result.filesChecked).toBe(2);
    expect(result.linksChecked).toBe(7);
    expect(result.issues).toEqual([
      {
        file: 'a.md',
        line: 5,
        message: 'missing file: link target "missing.md" does not exist (resolved to "missing.md")',
      },
      {
        file: 'a.md',
        line: 6,
        message: 'missing file: link target "/nope/x.md" does not exist (resolved to "nope/x.md")',
      },
      {
        file: 'a.md',
        line: 7,
        message:
          'missing anchor: link target "b.md#does-not-exist" points to "#does-not-exist", which has no matching heading in "b.md"',
      },
      {
        file: 'a.md',
        line: 8,
        message:
          'missing anchor: link target "#nope" points to "#nope", which has no matching heading in "a.md"',
      },
      {
        file: 'a.md',
        line: 9,
        message: 'link target "../outside.md" resolves outside the repository root',
      },
      {
        file: 'b.md',
        line: 5,
        message:
          'missing file: link target "nested/c.md" does not exist (resolved to "nested/c.md")',
      },
    ]);
    expect(result.errors).toEqual(
      result.issues.map((issue) => `${issue.file}:${issue.line}: ${issue.message}`),
    );
    expect(result.summary).toBe('Docs check failed: files checked 2, links checked 7, issues 6.');
  });

  it('reports Windows backslash and mixed-separator escapes even when the outside file exists', () => {
    const outer = createRoot();
    const repo = join(outer, 'repo');
    writeFile(outer, 'outside.md', '# Outside\n');
    writeFile(
      repo,
      'index.md',
      [
        '# Escapes',
        '',
        '[backslash parent](..\\outside.md)',
        '[backslash root](\\outside.md)',
        '[mixed separator](..\\/outside.md)',
        '[nested mixed](sub/..\\outside.md)',
        '[encoded backslash](..%5Coutside.md)',
        '[valid](target.md)',
        '',
      ].join('\n'),
    );
    writeFile(repo, 'target.md', '# Target\n');

    const result = runDocsCheck(repo);
    expect(result.ok).toBe(false);
    expect(result.filesChecked).toBe(2);
    expect(result.linksChecked).toBe(6);
    expect(result.issues).toEqual([
      {
        file: 'index.md',
        line: 3,
        message: 'link target "..\\outside.md" contains a backslash; use "/" path separators',
      },
      {
        file: 'index.md',
        line: 4,
        message: 'link target "\\outside.md" contains a backslash; use "/" path separators',
      },
      {
        file: 'index.md',
        line: 5,
        message: 'link target "..\\/outside.md" contains a backslash; use "/" path separators',
      },
      {
        file: 'index.md',
        line: 6,
        message: 'link target "sub/..\\outside.md" contains a backslash; use "/" path separators',
      },
      {
        file: 'index.md',
        line: 7,
        message: 'link target "..%5Coutside.md" contains a backslash; use "/" path separators',
      },
    ]);
  });

  it('allows in-root filenames whose first segment starts with two dots', () => {
    const root = createRoot();
    writeFile(root, 'index.md', '# Links\n\n[odd name](..notes.md)\n');
    writeFile(root, '..notes.md', '# Notes\n');

    const result = runDocsCheck(root);
    expect(result.ok).toBe(true);
    expect(result.linksChecked).toBe(1);
    expect(result.issues).toEqual([]);
  });

  it('reports malformed links, empty targets, bad encodings, escapes, and malformed references', () => {
    const root = createRoot();
    writeFile(
      root,
      'index.md',
      [
        '# Malformed',
        '',
        '[empty]()',
        '[spaces](   )',
        '[angle empty](<>)',
        '[unterminated angle](<missing.md)',
        '[missing close](target.md',
        '[unterminated title](target.md "title)',
        '[unterminated paren title](target.md (title',
        '[unexpected](target.md extra)',
        '[bad title tail](target.md "title" extra)',
        '[bad encoding](bad%ZZ.md)',
        '[bad fragment encoding](target.md#bad%ZZ)',
        '[escape](../outside.md)',
        '[root escape](/%2e%2e/outside.md)',
        '',
        '[missing-target]:',
        '[unterminated-ref]: <target.md',
        '[empty-ref]: <>',
        '[^note]: Footnote text.',
        '',
      ].join('\n'),
    );
    writeFile(root, 'target.md', '# Target\n');

    const result = runDocsCheck(root);
    expect(result.ok).toBe(false);
    expect(result.issues.map((issue) => issue.line)).toEqual([
      3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 17, 18, 19,
    ]);
    expect(result.issues[0]?.message).toBe('empty link target');
    expect(result.issues[3]?.message).toBe(
      'malformed link: unterminated angle-bracket destination',
    );
    expect(result.issues[4]?.message).toBe('malformed link: missing closing ")"');
    expect(result.issues[5]?.message).toBe('malformed link: unterminated title');
    expect(result.issues[6]?.message).toBe('malformed link: unterminated title');
    expect(result.issues[7]?.message).toBe('malformed link: unexpected text after destination');
    expect(result.issues[8]?.message).toBe('malformed link: expected ")" after title');
    expect(result.issues[9]?.message).toBe('malformed URL encoding in link target "bad%ZZ.md"');
    expect(result.issues[10]?.message).toBe(
      'malformed URL encoding in link target "target.md#bad%ZZ"',
    );
    expect(result.issues[11]?.message).toBe(
      'link target "../outside.md" resolves outside the repository root',
    );
    expect(result.issues[12]?.message).toBe(
      'link target "/%2e%2e/outside.md" resolves outside the repository root',
    );
    expect(result.issues[13]?.message).toBe(
      'malformed reference definition "missing-target": missing link target',
    );
    expect(result.issues[14]?.message).toBe(
      'malformed reference definition "unterminated-ref": unterminated angle-bracket destination',
    );
    expect(result.issues[15]?.message).toBe(
      'empty link target in reference definition "empty-ref"',
    );
    expect(result.linksChecked).toBe(4);
    expect(result.summary).toBe('Docs check failed: files checked 2, links checked 4, issues 16.');
  });

  it('reports broken UTF-8 files and unreadable Markdown anchor targets without crashing', () => {
    const root = createRoot();
    writeFile(root, 'binary.md', Uint8Array.from([0xff, 0xfe, 0x80, 0x00]));
    writeFile(root, 'index.md', '# Index\n\n[broken target](binary.md#target)\n');

    const result = runDocsCheck(root);
    expect(result.ok).toBe(false);
    expect(result.filesChecked).toBe(2);
    expect(result.linksChecked).toBe(1);
    expect(result.issues).toEqual([
      { file: 'binary.md', line: 1, message: 'invalid UTF-8 encoding' },
      {
        file: 'index.md',
        line: 3,
        message:
          'unreadable anchor target: link target "binary.md#target" points to "binary.md", which could not be read as Markdown',
      },
    ]);
  });
});

describe('docs checker scope and discovery', () => {
  it('discovers Markdown in deterministic sorted order and excludes ignored directories', () => {
    const root = createRoot();
    writeFile(root, 'README.md', '# Root\n\n[guide](docs/guide.md)\n');
    writeFile(root, 'docs/guide.md', '# Guide\n');
    writeFile(root, 'conductor/workflow.md', '# Workflow\n\n[readme](../README.md)\n');
    writeFile(root, 'node_modules/pkg/readme.md', '[ignored](missing.md)\n');
    writeFile(root, 'docs/node_modules/pkg/readme.md', '[ignored](missing.md)\n');
    writeFile(root, 'coverage/report.md', '[ignored](missing.md)\n');
    writeFile(root, 'dist/bundle.md', '[ignored](missing.md)\n');
    writeFile(root, '.conductor/state.md', '[ignored](missing.md)\n');
    writeFile(root, 'conductor/archive/old/index.md', '[ignored](missing.md)\n');
    writeFile(root, 'conductor/tracks/current/spec.md', '[ignored](missing.md)\n');
    writeFile(root, 'notes.txt', '[ignored](missing.md)\n');

    const discovery = discoverMarkdownFiles(root);
    expect(discovery).toEqual({
      files: ['README.md', 'conductor/workflow.md', 'docs/guide.md'],
    });

    const result = runDocsCheck(root);
    expect(result.ok).toBe(true);
    expect(result.filesChecked).toBe(3);
    expect(result.linksChecked).toBe(2);
    expect(result.summary).toBe('Docs check passed: files checked 3, links checked 2, issues 0.');
  });

  it('passes empty files and files with no links', () => {
    const root = createRoot();
    writeFile(root, 'empty.md', '');
    writeFile(root, 'plain.md', '# Plain\n\nJust text without links.\n');

    const result = runDocsCheck(root);
    expect(result.ok).toBe(true);
    expect(result.filesChecked).toBe(2);
    expect(result.linksChecked).toBe(0);
    expect(result.issues).toEqual([]);
  });

  it('reports a missing root, a file root, and a root with no Markdown explicitly', () => {
    const root = createRoot();
    const missingRoot = join(root, 'does-not-exist');
    const missing = runDocsCheck(missingRoot);
    expect(missing.ok).toBe(false);
    expect(missing.filesChecked).toBe(0);
    expect(missing.linksChecked).toBe(0);
    expect(missing.issues).toHaveLength(1);
    expect(missing.issues[0]?.file).toBe('<root>');
    expect(missing.issues[0]?.line).toBe(1);
    expect(missing.issues[0]?.message).toContain('does not exist');
    expect(missing.errors[0]).toBe(`<root>:1: ${missing.issues[0]?.message ?? ''}`);

    const fileRoot = join(root, 'not-a-directory.md');
    writeFile(root, 'not-a-directory.md', '# Not a directory\n');
    const notDirectory = runDocsCheck(fileRoot);
    expect(notDirectory.ok).toBe(false);
    expect(notDirectory.errors[0]).toMatch(/^<root>:1: .* is not a directory$/);

    const emptyRoot = createRoot();
    writeFile(emptyRoot, 'notes.txt', 'no markdown here\n');
    writeFile(emptyRoot, 'node_modules/pkg/readme.md', '# Excluded\n');
    const noMarkdown = runDocsCheck(emptyRoot);
    expect(noMarkdown.ok).toBe(false);
    expect(noMarkdown.filesChecked).toBe(0);
    expect(noMarkdown.errors[0]).toMatch(/^<root>:1: no Markdown files found under .*$/);
  });
});

describe('docs checker CLI behavior', () => {
  it('returns 0 and logs the summary for a valid root or default cwd', () => {
    const root = createRoot();
    writeFile(root, 'README.md', '# Docs\n');
    const capture = captureIo();
    const exitCode = main(['node', CHECKER_CLI, root], capture.io);
    expect(exitCode).toBe(0);
    expect(capture.logged).toEqual([
      'Docs check passed: files checked 1, links checked 0, issues 0.',
    ]);
    expect(capture.errored).toEqual([]);

    const defaultCapture = captureIo();
    const defaultExit = main(['node', CHECKER_CLI], defaultCapture.io);
    expect(defaultExit).toBe(0);
    expect(defaultCapture.logged.join('\n')).toContain('Docs check passed');
    expect(defaultCapture.errored).toEqual([]);
  });

  it('returns 1 and prints diagnostics for a broken root', () => {
    const root = createRoot();
    writeFile(root, 'index.md', '# Broken\n\n[missing](missing.md)\n');
    const capture = captureIo();
    const exitCode = main(['node', CHECKER_CLI, root], capture.io);
    expect(exitCode).toBe(1);
    expect(capture.logged).toEqual([]);
    expect(capture.errored[0]).toBe(
      'Docs check failed: files checked 1, links checked 1, issues 1.',
    );
    expect(capture.errored[1]).toBe(
      '  - index.md:3: missing file: link target "missing.md" does not exist (resolved to "missing.md")',
    );
  });

  it('exits non-zero from the executable CLI without stack traces on expected errors', () => {
    const validRoot = createRoot();
    writeFile(validRoot, 'README.md', '# Docs\n');
    const passed = spawnSync(process.execPath, [CHECKER_CLI, validRoot], { encoding: 'utf8' });
    expect(passed.status).toBe(0);
    expect(passed.stdout).toContain(
      'Docs check passed: files checked 1, links checked 0, issues 0.',
    );
    expect(passed.stderr).toBe('');

    const brokenRoot = createRoot();
    writeFile(brokenRoot, 'index.md', '# Broken\n\n[missing](missing.md)\n');
    const failed = spawnSync(process.execPath, [CHECKER_CLI, brokenRoot], { encoding: 'utf8' });
    expect(failed.status).toBe(1);
    expect(failed.stderr).toContain('index.md:3: missing file:');
    expect(failed.stderr).not.toMatch(/\n\s+at /);

    const missing = spawnSync(process.execPath, [CHECKER_CLI, join(validRoot, 'missing')], {
      encoding: 'utf8',
    });
    expect(missing.status).toBe(1);
    expect(missing.stderr).toContain('does not exist');
    expect(missing.stderr).not.toMatch(/\n\s+at /);

    const emptyRoot = createRoot();
    const noMarkdown = spawnSync(process.execPath, [CHECKER_CLI, emptyRoot], {
      encoding: 'utf8',
    });
    expect(noMarkdown.status).toBe(1);
    expect(noMarkdown.stderr).toContain('no Markdown files found');
    expect(noMarkdown.stderr).not.toMatch(/\n\s+at /);

    const binaryRoot = createRoot();
    writeFile(binaryRoot, 'binary.md', Uint8Array.from([0xff, 0xfe, 0x80]));
    const invalidUtf8 = spawnSync(process.execPath, [CHECKER_CLI, binaryRoot], {
      encoding: 'utf8',
    });
    expect(invalidUtf8.status).toBe(1);
    expect(invalidUtf8.stderr).toContain('binary.md:1: invalid UTF-8 encoding');
    expect(invalidUtf8.stderr).not.toMatch(/\n\s+at /);
  });
});

describe('painted art pipeline and review documentation', () => {
  const REVIEW_COMMAND = 'pnpm build && pnpm review:art';
  const REVIEW_DIR =
    'conductor/archive/20261220-painted-book-art-rework/verification/review-renders/';
  const APPROVAL_PHRASE = 'pending human approval at the merge gate';

  function readRepoFile(relativePath: string): string {
    return readFileSync(join(process.cwd(), relativePath), 'utf8');
  }

  it('documents the exact regeneration commands and committed painted review artifacts', () => {
    for (const relativePath of [
      'README.md',
      'docs/reader-shell.md',
      'docs/art/style-bible.md',
      'docs/art/fidelity-checklist.md',
      'docs/art/asset-conventions.md',
      'docs/art/painted-art.md',
      'conductor/product.md',
    ]) {
      expect(readRepoFile(relativePath)).toContain(REVIEW_COMMAND);
    }
    expect(readRepoFile('README.md')).toContain(REVIEW_DIR);
    expect(readRepoFile('docs/reader-shell.md')).toContain('contact-sheet.html');
    expect(readRepoFile('docs/art/fidelity-checklist.md')).toContain(
      'conductor/archive/20261218-production-book-art/verification/fidelity-review.md',
    );
    expect(readRepoFile('docs/art/fidelity-checklist.md')).toContain(REVIEW_DIR);
    for (const relativePath of [
      'README.md',
      'docs/reader-shell.md',
      'docs/art/style-bible.md',
      'docs/art/fidelity-checklist.md',
      'docs/art/painted-art.md',
      'conductor/tech-stack.md',
    ]) {
      const content = readRepoFile(relativePath);
      expect(content).toContain(REVIEW_DIR);
      expect(content).not.toContain(
        'conductor/tracks/20261220-painted-book-art-rework/verification/review-renders',
      );
    }

    for (const file of [
      'contact-sheet.html',
      'contact-sheet.png',
      'manifest.json',
      'tortoise-and-hare-library-1280x800.webp',
      'tortoise-and-hare-cover-1024x768-calm.webp',
      'tortoise-and-hare-page-3-1280x800.webp',
      'tortoise-and-hare-page-3-1280x800-hotspot-activated.webp',
      'tortoise-and-hare-page-3-1024x768-hotspot-calm-activated.webp',
      'tortoise-and-hare-page-8-1024x768-calm.webp',
      'tortoise-and-hare-end-1280x800.webp',
    ]) {
      const artifactPath = join(process.cwd(), REVIEW_DIR, file);
      expect(existsSync(artifactPath)).toBe(true);
      expect(statSync(artifactPath).size).toBeGreaterThan(0);
    }
  });

  it('documents painted coverage, budgets, fallback rules and commands without stale claims', () => {
    const readerShell = readRepoFile('docs/reader-shell.md');
    for (const sceneKey of [
      'tortoise-and-hare-library',
      'tortoise-and-hare-cover',
      'tortoise-and-hare-page-1',
      'tortoise-and-hare-page-8',
      'tortoise-and-hare-end',
    ]) {
      expect(readerShell).toContain(sceneKey);
    }
    expect(readerShell).toContain('70 precache entries total');
    expect(readerShell).toContain('5,250,006');
    expect(readerShell).toContain('45 audio MP3s');
    expect(readerShell).toContain('1,819,264');
    expect(readerShell).toContain('99.34 kB gzip JS');
    expect(readerShell).toContain('Content-Security-Policy');
    expect(readerShell).toContain('_headers');
    expect(readerShell).toContain('painted-stage');
    expect(readerShell).toContain('ReaderStage');
    expect(readerShell).toContain('stories/tortoise-and-hare/art.json');
    expect(readerShell).toContain('pnpm optimize:art');
    expect(readerShell).toContain('pnpm optimize:art:check');

    const readme = readRepoFile('README.md');
    expect(readme).toContain('1,819,264');
    expect(readme).toContain('99.34 kB gzip JS');
    expect(readme).toContain('70-entry');
    expect(readme).toContain('5,250,006');
    expect(readme).toContain('45 audio MP3s');
    expect(readme).toContain('docs/art/painted-art.md');
    expect(readme).toContain('Content-Security-Policy');
    expect(readme).toContain('_headers');

    const paintedArt = readRepoFile('docs/art/painted-art.md');
    expect(paintedArt).toContain('pnpm optimize:art');
    expect(paintedArt).toContain('pnpm validate:assets');
    expect(paintedArt).toContain('Antigravity image-generator');
    expect(paintedArt).toContain('Qwen-Image 2.1');

    const techStack = readRepoFile('conductor/tech-stack.md');
    expect(techStack).toContain('70 precache entries');
    expect(techStack).toContain('5,250,006');
    expect(techStack).toContain('Content-Security-Policy');
    expect(techStack).toContain('_headers');
    expect(techStack).toContain('sharp');
    expect(techStack).toContain('0.35.6');
    expect(techStack).toContain('Qwen-Image 2.1');
    expect(techStack).toContain('Antigravity image-generator');

    const deployment = readRepoFile('docs/deployment.md');
    expect(deployment).toContain('Content-Security-Policy');
    expect(deployment).toContain('style-src');
    expect(deployment).toContain('_headers');
    expect(deployment).toContain('5,250,006');
    expect(deployment).not.toContain('/registerSW.js');

    const liveDocs = [
      'README.md',
      'docs/reader-shell.md',
      'docs/art/style-bible.md',
      'docs/art/fidelity-checklist.md',
      'docs/art/asset-conventions.md',
      'docs/art/painted-art.md',
      'docs/grown-ups.md',
      'docs/dependency-licenses.md',
      'conductor/product.md',
      'conductor/product-guidelines.md',
      'conductor/tech-stack.md',
      'conductor/workflow.md',
    ];
    for (const relativePath of liveDocs) {
      const contents = readRepoFile(relativePath);
      for (const stale of [
        'optimize:assets',
        'gallery:assets',
        'build:production-scene',
        'check:production-scene',
        'render-art-plates.ts',
        'art-kit.md',
        'docs/art/gallery',
        'ProductionStoryStage',
        'ProductionCoverArt',
        'data-production-scene-template',
        '25 precache entries',
        'RM-16 deferral',
      ]) {
        if (contents.includes(stale)) {
          throw new Error(`${relativePath} mentions stale ${stale}`);
        }
      }
    }

    expect(readerShell).not.toContain('607.21 KiB');
    expect(readme).not.toContain('Only Story Page 3 renders production');
    expect(readRepoFile('conductor/tech-stack.md')).not.toContain(
      'remaining spreads and other pages stay placeholder',
    );
    expect(readRepoFile('conductor/product.md')).not.toContain('remain placeholder token-SVG');
  });

  it('documents approval status, painted provenance and residual scope consistently', () => {
    for (const relativePath of [
      'README.md',
      'docs/reader-shell.md',
      'docs/art/style-bible.md',
      'docs/art/painted-art.md',
      'conductor/product.md',
      'conductor/product-guidelines.md',
      'conductor/tech-stack.md',
    ]) {
      const content = readRepoFile(relativePath);
      expect(content).toContain('2026-12-21');
      expect(content).toContain(
        '20261220-painted-book-art-rework/verification/final-art-approval.md',
      );
      expect(content).not.toContain(APPROVAL_PHRASE);
    }

    const fidelityReview = readRepoFile(
      'conductor/archive/20261218-production-book-art/verification/fidelity-review.md',
    );
    for (const deviation of ['Deviation D1', 'Deviation D2', 'Deviation D3', 'Deviation D4']) {
      expect(fidelityReview).toContain(deviation);
    }
    expect(fidelityReview).toContain(APPROVAL_PHRASE);
    expect(fidelityReview).toContain('contact-sheet.png');

    expect(readRepoFile('docs/reader-shell.md')).toContain('RM-16');
    expect(readRepoFile('README.md')).toContain('RM-16');
    expect(readRepoFile('README.md')).toContain('pending human listening');
    expect(readRepoFile('conductor/product.md')).toContain('RM-16');
  });
});

describe('grown-ups panel documentation', () => {
  function readGrownUpsDocFile(relativePath: string): string {
    return readFileSync(join(process.cwd(), relativePath), 'utf8');
  }

  it('documents the route, title, entry-link rule and section anchors', () => {
    const doc = readGrownUpsDocFile('docs/grown-ups.md');

    expect(doc).toContain('# For grown-ups');
    expect(doc).toContain('/grown-ups');
    expect(doc).toContain('For grown-ups · Little Library');
    expect(doc).toContain('## Route, history and title');
    expect(doc).toContain('## Entry links');
    expect(doc).toContain('Library/Cover/End (never Story Pages or not-found)');
    expect(doc).toContain('### Privacy');
    expect(doc).toContain('### Licences and credits');
    expect(doc).toContain('## Updating this page and its docs');
  });

  it('cross-links the ledger, reader shell and README to the grown-ups guide', () => {
    expect(readGrownUpsDocFile('docs/dependency-licenses.md')).toContain(
      './grown-ups.md#licences-and-credits',
    );
    expect(readGrownUpsDocFile('docs/dependency-licenses.md')).toContain(
      './grown-ups.md#updating-this-page-and-its-docs',
    );

    const readerShell = readGrownUpsDocFile('docs/reader-shell.md');
    expect(readerShell).toContain('./grown-ups.md');
    expect(readerShell).toContain('For grown-ups · Little Library');

    const readme = readGrownUpsDocFile('README.md');
    expect(readme).toContain('docs/grown-ups.md');
    expect(readme).toContain('For grown-ups');
  });
});
