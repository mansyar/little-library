## Summary

Define strict, runtime-safe Zod contracts for `book.json` and `narration.json`, author the real `stories/tortoise-and-hare/book.json` from the approved manuscript, and enforce manuscript/narration consistency through a deterministic `tools/content/validate-books.ts` CLI wired into `pnpm verify`. Adds a valid/invalid fixture corpus, unit tests, and synchronized contract/project documentation without changing the start screen, PWA behavior, or adding reader UI, audio generation, or narration runtime.

## Track

- **ID:** `20261216-book-schema-fixture-story`
- **Type:** `feature`
- **Spec:** [`conductor/archive/20261216-book-schema-fixture-story/spec.md`](conductor/archive/20261216-book-schema-fixture-story/spec.md)
- **Plan:** [`conductor/archive/20261216-book-schema-fixture-story/plan.md`](conductor/archive/20261216-book-schema-fixture-story/plan.md)
- **Review:** [`conductor/archive/20261216-book-schema-fixture-story/review.md`](conductor/archive/20261216-book-schema-fixture-story/review.md)

## What happened

| Phase | Goal | Result | Checkpoint | Notes |
| --- | --- | --- | --- | --- |
| 1: Typed Schema Contracts and Fixture Corpus | Strict Zod schemas/types for book and narration manifests, valid/invalid fixtures, schema tests | verified | `2a8a50c` | Added exact-pinned `zod@4.6.7` and licence note. |
| 2: Real Story Manifest and Content Validator CLI | Real `book.json` from manuscript, strict validator CLI, `validate:content` in `pnpm verify`, fixture-driven tests | verified | `ece9cf9` | Accepted deviation: `vitest.config.ts` includes `tools/content/**/*.ts` for NFR-6 coverage. |
| 3: Content Contract Documentation and Docs Sync | `docs/content-schema.md`, README/Conductor/tech-stack/product sync, link check, full gate | verified | `5d7a4c1` | Known docs debt: automatic link/spelling checks not wired into `pnpm verify`; manual link check 38/0. |
| R1: Review Fixes | Resolve review Low findings F1 (whitespace word tokens) and F2 (cover/end Tap moment fields) | verified | `5c23b4d` | Added schema/validator rules, tests, and `docs/content-schema.md` updates. |

## Requirements

- [x] `FR-1` — strict Zod schemas and exported TypeScript types (`src/lib/book/index.ts`; `tests/unit/book-schema.test.ts`)
- [x] `FR-2` — `BookManifest` schema for schemaVersion 1 pages, scene keys, tap moments, paths (`src/lib/book/book-schema.ts`; `tests/unit/book-schema.test.ts`)
- [x] `FR-3` — `NarrationManifest` schema with sentences, word tokens, timings, clips (`src/lib/book/narration-schema.ts`; `tests/unit/book-schema.test.ts`)
- [x] `FR-4` — real `stories/tortoise-and-hare/book.json` matching the manuscript (`tests/unit/validate-books.test.ts`; `pnpm validate:content`)
- [x] `FR-5` — reusable discovery/validation API and CLI with clear file/field errors and exit 1 (`tools/content/validate-books.ts`; CLI tests)
- [x] `FR-6` — manuscript cross-checks for structure, copy, word counts, and unsupported cover/end tap moments (`tools/content/validate-books.ts`; validator tests)
- [x] `FR-7` — narration schema/cross-checks for page order, sentence/word reconstruction, timings, clip paths/existence (`tools/content/validate-books.ts`; validator tests)
- [x] `FR-8` — `validate:content` wired after `validate:assets` in `pnpm verify` (`package.json`)
- [x] `FR-9` — valid/invalid fixture corpus and comprehensive schema/validator tests (`tests/fixtures/books/**`; `tests/unit/**`)
- [x] `FR-10` — contract documentation and synchronized project docs (`docs/content-schema.md`, `README.md`, `conductor/*.md`, `docs/dependency-licenses.md`)
- [x] `NFR-1` — schema modules are pure TypeScript with no Node/browser globals (`book-schema.test.ts` purity test)
- [x] `NFR-2` — deterministic offline validator (`tools/content/validate-books.ts`)
- [x] `NFR-3` — errors name source file and JSON path/field without stack traces (`formatSchemaIssues`; CLI test)
- [x] `NFR-4` — exact-pinned `zod@4.6.7`, MIT licence recorded (`package.json`, `pnpm-lock.yaml`, `docs/dependency-licenses.md`)
- [x] `NFR-5` — no app/start-screen import of schema modules; bundle output and budgets unchanged (build 118 modules; E2E/visual pass)
- [x] `NFR-6` — coverage >= 80% including new validator; overall 92.68% statements / 87.61% branches
- [x] `NFR-7` — explicit handling for missing/malformed manuscripts, missing story dirs, no manifests, invalid JSON, unsupported schemaVersion (`tools/content/validate-books.ts`; validator tests)
- [x] `AC-1` — schemas compile under strict TS and parse fixtures into manifest types (`book-schema.test.ts`)
- [x] `AC-2` — real story validates with 10 ordered pages, matching copy, tap moments, scene keys, word counts (`pnpm validate:content`)
- [x] `AC-3` — CLI exits 0 on repository and 1 on invalid inputs with located errors (`validate-books.test.ts` spawned CLI test)
- [x] `AC-4` — valid/invalid narration fixtures, missing declared manifest errors, absent optional narration allowed (`validate-books.test.ts`)
- [x] `AC-5` — `validate:content` enforced inside `pnpm verify` (`package.json`; integrated verification)
- [x] `AC-6` — docs/content-schema.md and all synced docs accurate; manual link check 38 links/anchors, 0 unresolved
- [x] `AC-7` — start-screen/PWA behavior, bundle budgets, unit/E2E/visual regression all unchanged and passing

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| full gate | `pnpm verify:full` at `5c23b4d` | pass | `conductor/archive/20261216-book-schema-fixture-story/verification/integrated.md`, `phase-R1.md` |
| unit + coverage | `pnpm test:coverage` | pass (133 tests; 92.68% stmts / 87.61% branches) | `conductor/archive/20261216-book-schema-fixture-story/verification/phase-R1.md` |
| lint / format / typecheck | `pnpm lint`, `pnpm format:check`, `pnpm check` | pass (0 errors, 0 warnings) | `conductor/archive/20261216-book-schema-fixture-story/verification/integrated.md` |
| content / asset validation | `pnpm validate:content`, `pnpm validate:assets` | pass (1 manifest; 7/7 checks) | `conductor/archive/20261216-book-schema-fixture-story/verification/integrated.md` |
| build | `pnpm build` | pass (118 modules; PWA 14 entries; JS 30.66 kB / gzip 12.29 kB) | `conductor/archive/20261216-book-schema-fixture-story/verification/integrated.md` |
| e2e / a11y / visual | `pnpm test:e2e`, `pnpm test:visual` | pass (32 passed + 2 existing WebKit service-worker skips; visual 1/1) | `conductor/archive/20261216-book-schema-fixture-story/verification/integrated.md` |

## Review

- **Verdict:** `PASS`
- **Rounds:** 2 (initial review + delta re-review)
- **Fixed:** 2 findings (F1, F2 — both Low, resolved in Phase R1 `5c23b4d`)
- **Accepted/deferred:** 0 (see `review.md`; known docs debt recorded)

## Deviations and risks

- Accepted deviation: `vitest.config.ts` adds `tools/content/**/*.ts` to coverage include so NFR-6 covers the new validator (outside Phase 2 listed Touches; recorded in `verification/phase-2.md` and `integrated.md`).
- Known docs debt: automatic Markdown link/spelling checks are not wired into `pnpm verify`; a manual link/anchor check passed (38 links/anchors, 0 unresolved) and is recorded in `conductor/workflow.md`.
- No reader UI, app runtime loading, audio generation, or narration runtime was added; start-screen and PWA behavior remain unchanged.

## Follow-ups

- None.

## Rollback

```bash
# Merge commit
git revert --no-edit -m 1 <merge-commit>

# Squash commit
git revert --no-edit <squash-commit>
```

No migrations, feature flags, or data changes; reverting removes the schemas, validator, story manifest, fixture corpus, tests, and docs sync.
