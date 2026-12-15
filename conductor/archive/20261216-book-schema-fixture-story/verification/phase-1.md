# Phase 1 Verification — Typed Schema Contracts and Fixture Corpus

- **Track:** `20261216-book-schema-fixture-story` — Define the typed book.json story schema, content validation, and fixture story
- **Phase:** 1 — Typed Schema Contracts and Fixture Corpus
- **Date:** 2026-12-16
- **Branch:** `feat/20261216-book-schema-fixture-story`
- **Base commit:** `7bea80e57cd1d0a8d180beebbd52c8fb6f25816b`
- **Head commit:** `d2757b0` (squashed checkpoint `2a8a50c`)
- **Verification command:** `pnpm verify`
- **Result:** verified

## Task commits

| Task | Status | Commit | Summary |
| --- | --- | --- | --- |
| P1.T1: Add pinned Zod dependency and licence note | done | `6f53e72` | Added exact-pinned `zod@4.6.7` (`package.json`, `pnpm-lock.yaml`) and recorded MIT licence with `Last verified: 2026-12-16` in `docs/dependency-licenses.md`. |
| P1.T2: Implement strict book and narration schemas with exported types | done | `dbbc4fe` | Added pure TypeScript schema modules under `src/lib/book/` (`helpers.ts`, `primitives.ts`, `book-schema.ts`, `narration-schema.ts`, `index.ts`) using only `zod` and local relative imports. |
| P1.T3: Add valid/invalid fixture books and schema unit tests | done | `d2757b0` | Added self-contained `fixture-pond` book, narration and manuscript fixtures, 25 invalid book/narration fixtures, and 32 schema unit tests. |

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| Verify gate (exact) | `pnpm verify` | 0 | `format:check` → `lint` → `check` → `test:coverage` → `validate:assets` → `build` all passed. |
| Static — format | `pnpm format:check` | 0 | All matched files use the correct format (76 files). |
| Static — lint | `pnpm lint` | 0 | oxlint clean, no warnings or errors. |
| Static — typecheck | `pnpm check` | 0 | svelte-check found 0 errors and 0 warnings. |
| Unit | `pnpm test:coverage` | 0 | 3 test files, 68 tests passed. Coverage overall: statements 91.62%, branches 89.46%, functions 95.23%, lines 91.66%; `src/lib/book` 100% statements/lines/functions, 96.92% branches. |
| Asset | `pnpm validate:assets` | 0 | Asset validation passed: 7/7 checks OK (tokens, art-tokens, art-plates, manifest, icons, fonts, licenses). |
| Static — build | `pnpm build` | 0 | Vite production build succeeded; 118 modules transformed; production JS 30.66 kB / 12.29 kB gzip, CSS 7.06 kB / 2.26 kB gzip; PWA precache 14 entries. Start-screen entry imports no schema code. |

Targeted pre-verify checks also passed: `pnpm exec vitest run tests/unit/book-schema.test.ts` (32/32), `pnpm format`, and `pnpm lint` after resolving test lint findings.

## Acceptance criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| AC-1 | Importing `src/lib/book/` in TypeScript compiles under strict settings and accepts a valid book and narration fixture. | `src/lib/book/index.ts` exports strict schemas and inferred types; `pnpm check` passed with 0 errors under strict TypeScript; `tests/unit/book-schema.test.ts` parses `tests/fixtures/books/fixture-pond/book.json` and `narration.json` as typed `BookManifest` / `NarrationManifest` (`valid book and narration fixtures`, 2 tests) and asserts coherence between them. | met |

Supporting Phase 1 requirements, all exercised by `tests/unit/book-schema.test.ts`:

- **FR-1:** `BookManifestSchema` and `NarrationManifestSchema` (`schemaVersion: 1`) exported with inferred types from `src/lib/book/`; purity test confirms schema modules import only `zod` and local relative modules with no Node built-ins or browser globals.
- **FR-2:** Strict book schema covers metadata, optional `subtitle`/`source`/`narration.manifest`, ordered 10-page `cover` / `page-1`..`page-8` / `end` structure, unique page IDs/scene keys/tap IDs, one tap moment per story page, cover/end-specific fields, and 12–24 word story read-alouds.
- **FR-3:** Strict narration schema covers `storyId`, `language`, `voice`, `model` metadata, non-empty `sentences` with unique IDs, exact clip path pattern, positive integer `durationMs`, `timingSource` (`model` | `estimated`), and non-empty contiguous word timings.
- **FR-9:** Valid book/narration fixtures plus invalid fixtures for unknown keys, page count/order, missing/duplicate tap moments, duplicate scene keys/page IDs/IDs, word count out of range, unsafe/absolute/backslash manifest and clip paths, unsupported versions, duplicate/empty sentences, empty words, invalid timing source, zero/reversed/fractional/out-of-range/overlapping timings, and invalid language/slug values.
- **NFR-1:** Purity scan test over `src/lib/book/*.ts`.
- **NFR-4:** `zod` exact-pinned at `4.6.7`; `docs/dependency-licenses.md` records MIT and `Last verified: 2026-12-16`; no runtime network requests introduced.
- **NFR-6:** Coverage gate met (overall and `src/lib/book` well above 80%); format, lint, typecheck, asset validation, coverage and build all pass.

AC-2 through AC-7 are outside Phase 1 scope and remain for Phases 2 and 3.

## Evidence paths

- Schema modules: `src/lib/book/helpers.ts`, `src/lib/book/primitives.ts`, `src/lib/book/book-schema.ts`, `src/lib/book/narration-schema.ts`, `src/lib/book/index.ts`
- Valid fixtures: `tests/fixtures/books/fixture-pond/book.json`, `tests/fixtures/books/fixture-pond/narration.json`, `tests/fixtures/books/fixture-pond/manuscript.md`
- Invalid fixtures: `tests/fixtures/books/invalid/` (25 JSON fixtures)
- Unit tests: `tests/unit/book-schema.test.ts`
- Dependency updates: `package.json`, `pnpm-lock.yaml`, `docs/dependency-licenses.md`
- Generated coverage report (ignored by git): `coverage/`

## Deviations

None. All changes are within the phase `Touches` list.

## Notes

- `pnpm install` was run first because `node_modules` was not installed, then `pnpm add --save-exact zod` added `zod@4.6.7`. The lockfile also contains a transitive `zod@4.6.6` entry used elsewhere in the dependency graph; the direct dependency and importer specifier are exact `4.6.7`.
- Fixture JSON files were formatted by the repository's `oxfmt` configuration, so they are committed in the project's canonical formatting.
- Schema validation is pure TypeScript and is not imported by the app entry; bundle behavior and start-screen behavior are unchanged.
- The verification command was run in the foreground and exited 0 on the final tree.

## Primary verification

- **Date:** 2026-12-16
- **Head:** `d2757b0`
- **Command:** `pnpm verify`
- **Exit code:** 0
- **Result:** pass — `format:check`, `lint`, `check`, `test:coverage` (68 tests, 91.62% statements), `validate:assets` (7/7), and `build` all passed.
- **Touches review:** all changed files are within Phase 1 Touches; working tree clean apart from the untracked evidence file before this state commit.
