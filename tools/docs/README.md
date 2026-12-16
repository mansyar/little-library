# Docs Checker

`pnpm check:docs` is an offline, deterministic internal Markdown link and heading-anchor checker under `tools/docs/`. It uses only Node built-ins and existing tooling (no network, no new dependencies).

## Usage

```bash
pnpm check:docs
node tools/docs/check-docs.ts [root]
```

`root` is optional and defaults to the current working directory. The root must exist and contain at least one in-scope Markdown file, or the checker reports an error.

- Exit code `0`: all in-scope files parsed and every checked internal link and anchor resolved. Prints a summary such as `Docs check passed: files checked 26, links checked 170, issues 0.`
- Exit code `1`: any broken link/anchor, malformed link syntax, unreadable or non-UTF-8 file, or root/discovery error. Prints a failed summary followed by `  - path:line: message` diagnostics, where `path:line` is the repo-relative POSIX path and 1-based line number.

## Scope

The checker scans repository Markdown (`.md`, case-insensitive) in deterministic sorted order, excluding:

- `node_modules/`, `coverage/`, `dist/`, `.conductor/` (any directory with those names)
- `conductor/archive/` and `conductor/tracks/` (path prefixes relative to the root)

Core `conductor/*.md`, `docs/**/*.md`, `README.md`, `AGENTS.md`, `stories/**/*.md`, and tool READMEs are in scope.

## Supported syntax

- Inline links and images: `[text](target)` and `![alt](target)`
- Reference-style link definitions: `[label]: target` (footnote labels starting with `^` are ignored)
- Angle-bracket destinations (`<path with spaces.md>`), optional titles (`"..."`, `'...'`, `(...)`), URL-encoded characters such as `%20`, and query strings
- Relative paths (resolved from the source file) and repo-root-relative paths beginning with `/`; targets may be files or directories
- Same-file anchors (`#heading`) and cross-file anchors (`other.md#heading`) checked against headings in Markdown targets; anchors on non-Markdown or directory links are skipped
- GitHub-compatible heading slugs: lowercase, punctuation stripped (Unicode letters, numbers, marks, `_` and `-` kept), whitespace replaced by `-`, inline Markdown formatting (links, images, emphasis, code, HTML, escapes) flattened, and duplicate headings suffixed `-1`, `-2`, ... in document order
- Malformed syntax, invalid URL encoding, and targets that resolve outside the root are reported as issues

## Ignored / out of scope

- External schemes (`http:`, `https:`, `mailto:`, `tel:`, or any other `scheme:`) and protocol-relative `//host` targets are skipped and never fetched
- Fenced code blocks (backtick or tilde), indented code lines, and inline code spans are ignored
- Empty Markdown files or files with no links pass cleanly
- No spelling, prose-style, or external-link checking is performed

## Tests

Fixture-based Vitest unit tests live in `tests/unit/check-docs.test.ts` and use temporary directories (no repository doc mutation, no network). Coverage is enforced by `pnpm test:coverage` inside `pnpm verify`.
