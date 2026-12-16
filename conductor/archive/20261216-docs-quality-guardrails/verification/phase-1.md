# Phase 1 Verification — Offline Markdown Link and Anchor Checker

- Track: `20261216-docs-quality-guardrails`
- Phase: `1`
- Date: `2026-12-16`
- Branch: `t3/harden-docs-link-guardrails`
- Base: `main @ 88cd31d2d3dc2eafe20a45900fff609bcc47d9cb` (worktree start `15d4774fa90f2fc8593948264eff3c8ece9c073f`)
- Head: `f3af37d1da90144681d1eba90f6bc5dd48b616d8` (code commits; this evidence file is committed separately)
- Result: `verified`

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| Full verification | `pnpm verify` | 0 | Passed format check, lint, svelte-check (0 errors/warnings), coverage (8 files, 195 tests), asset validation (8/8), content validation (1 story manifest), docs check (25 files, 166 links, 0 issues), and Vite production build. `tools/docs` coverage: 95.03% statements, 86.44% branches, 100% functions, 94.97% lines. |
| Docs check (standalone) | `pnpm check:docs` | 0 | `Docs check passed: files checked 25, links checked 166, issues 0.` |

## Acceptance Criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| AC-1 | `pnpm check:docs` exists, runs offline against the repo, prints a summary with file/link counts, and exits 0 with zero issues. | `package.json` script `check:docs`; standalone and `pnpm verify` output: `Docs check passed: files checked 25, links checked 166, issues 0.`, exit 0. | passed |
| AC-2 | Fixture tests prove valid links/images/references/anchors pass and broken files, missing anchors, malformed references, and uncovered edge cases fail with `path:line` diagnostics and exit code 1. | `tests/unit/check-docs.test.ts` (19 tests) using temporary fixture directories; covers valid links/images/reference definitions/angle brackets/titles/`%20`/queries/root-relative/directory links, same-file and cross-file anchors, duplicate headings, punctuation/inline formatting/Unicode slugs, external-link and fenced/inline/indented code exclusions, sorted broken file and anchor diagnostics with 1-based line numbers, malformed/empty targets and references, missing/file/no-Markdown roots, invalid UTF-8, unreadable anchor targets, exclusion rules, summary counts, and CLI exit codes/output without stack traces. | passed |
| AC-3 | Repository scan covers the defined scope/exclusions and all in-scope internal links and anchors pass (fixing any existing broken links). | Deterministic sorted discovery excludes `node_modules/`, `coverage/`, `dist/`, `.conductor/`, `conductor/archive/`, and `conductor/tracks/`; repo scan checked 25 files and 166 internal links with 0 issues. No existing in-scope links or anchors were flagged, so no documentation remediation edits were required. | passed |

## Evidence Paths

- `tools/docs/check-docs.ts` — scope discovery, `runDocsCheck(root)`, deterministic sorted `path:line: message` diagnostics, summary counts, and `main(argv, io)` CLI.
- `tools/docs/markdown.ts` — Markdown scanner for headings, inline links/images, reference definitions, code-block/code-span exclusion, and malformed target diagnostics.
- `tools/docs/resolve.ts` — external-scheme skipping, URL decoding, repository-relative/root-relative path resolution, file/directory checks, and anchor validation.
- `tools/docs/slug.ts` — GitHub-compatible heading slugging with inline Markdown flattening, Unicode preservation, and duplicate `-1`/`-2` suffixes.
- `tests/unit/check-docs.test.ts` — 19 fixture-backed Vitest tests.
- `package.json` — added `check:docs` and inserted it into `verify` after `validate:content`, before `build`; `verify:full` unchanged.
- `vitest.config.ts` — added `tools/docs/**/*.ts` to coverage include so the 80% gate measures the new checker.
- `conductor/tracks/20261216-docs-quality-guardrails/verification/phase-1.md` — this evidence file.

## Deviations

| File | Reason |
| --- | --- |
| `vitest.config.ts` | Added `tools/docs/**/*.ts` to `test.coverage.include` so the existing 80% coverage gate measures the new checker modules. Required by the Phase 1 brief; no threshold changes. |

No new dependencies were added; plain Node.js/TypeScript implementation only. `pnpm-lock.yaml` and `docs/dependency-licenses.md` remain unchanged.

## Notes

- New code is under `tools/docs/**` (no runtime dependency) and runs directly with Node 24 erasable TypeScript syntax.
- Existing broken internal links/anchors fixed: none. The repository scan reported 0 issues on the initial run and after wiring; no Markdown files were modified.
- Verification was performed with Node `v24.22.2` and pnpm `12.21.0`, fully offline.
- One initial `pnpm verify` invocation hit a transient timeout in the unrelated existing test `tests/unit/validate-assets.test.ts > validate-assets > reports malformed XML shapes and non-svg roots in plates` (5000 ms timeout while that file ran slowly; 194 other tests passed). No files were changed afterward, and an immediate rerun of the exact `pnpm verify` command passed all 195 tests and the full chain.
- No CI workflow, app runtime code/styles/assets, archived docs, active track planning docs, or archive metadata were touched.

## Primary verification

- Independent primary rerun on `2026-12-16`: `pnpm verify` exited `0` on clean tree at `346c2985eebe30c6f20924ecf70ffaedee9364b5`. Format check, lint, svelte-check (0 errors/warnings), coverage (8 files, 195 tests), asset validation (8/8), content validation (1 story), docs check (`files checked 25, links checked 166, issues 0`), and production build all passed. New `tools/docs` coverage: 95.03% statements, 86.44% branches, 100% functions, 94.97% lines.
- Independent guard check: all reported commits accounted for, clean tree, no state/secret violations; `vitest.config.ts` is the sole reported deviation outside Touches and is the smallest necessary change to cover the new checker under the existing 80% gate. Accepted.
- Result: accepted.
