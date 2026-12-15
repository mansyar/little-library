# Phase 2 Verification — Real Story Manifest and Content Validator CLI

- **Track:** `20261216-book-schema-fixture-story` — Define the typed book.json story schema, content validation, and fixture story
- **Phase:** 2 — Real Story Manifest and Content Validator CLI
- **Date:** 2026-12-16
- **Branch:** `feat/20261216-book-schema-fixture-story`
- **Task commits:** `26cc609`, `650ac29`, `0fc2247`
- **Verification command:** `pnpm verify:full`
- **Result:** verified

## Task commits

| Task | Status | Commit | Summary |
| --- | --- | --- | --- |
| P2.T1: Author the real tortoise-and-hare book manifest | done | `26cc609` | Added `stories/tortoise-and-hare/book.json` with 10 ordered pages, manuscript-exact read-alouds, parsed tap moments, composed cover read-aloud, moral end page, `en-US`, optional provenance source, no optional narration reference, and no authoring notes. |
| P2.T2: Implement strict content validator CLI | done | `650ac29` | Added `tools/content/validate-books.ts` with `runValidation` / `main`, story discovery, strict Phase 1 book and narration schemas, semantic checks, manuscript cross-checks, narration cross-checks, clip existence and safe-path checks, file+field errors, exit 0/1. |
| P2.T3: Wire validate:content into verify and add fixture-driven validator tests | done | `0fc2247` | Added `validate:content` script after `validate:assets` in `verify`, 62 validator tests in `tests/unit/validate-books.test.ts`, synthetic fixture clip files, and `tools/content/**/*.ts` coverage inclusion. |

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| Full gate (exact) | `pnpm verify:full` | 0 | `pnpm verify && pnpm test:e2e && pnpm test:visual` completed without skipping any verification layer. |
| Verify gate | `pnpm verify` | 0 | `format:check` → `lint` → `check` → `test:coverage` → `validate:assets` → `validate:content` → `build` all passed. |
| Static — format | `pnpm format:check` | 0 | All matched files use the correct format (79 files). |
| Static — lint | `pnpm lint` | 0 | oxlint clean. |
| Static — typecheck | `pnpm check` | 0 | svelte-check found 0 errors and 0 warnings. |
| Unit + coverage | `pnpm test:coverage` | 0 | 4 test files, 130 tests passed. Overall: statements 92.63%, branches 87.53%, functions 97.11%, lines 92.58%. `tools/content/validate-books.ts`: statements 94.29%, branches 84.75%, functions 100%, lines 94.13% (>=80%). |
| Asset validation | `pnpm validate:assets` | 0 | Asset validation passed: 7/7 checks OK (tokens, art-tokens, art-plates, manifest, icons, fonts, licenses). |
| Content validation | `pnpm validate:content` | 0 | `Content validation passed: 1 story manifest validated (stories/tortoise-and-hare/book.json).` |
| Build | `pnpm build` | 0 | Vite production build succeeded; 118 modules transformed; PWA precache 14 entries. |
| Browser e2e | `pnpm test:e2e` | 0 | 34 tests: 32 passed, 2 skipped by the existing suite definition (WebKit service-worker cases), 0 failed. Chromium and WebKit layers ran. |
| Visual regression | `pnpm test:visual` | 0 | 1 Chromium visual baseline test passed. |

Relevant targeted commands also passed during development: `pnpm validate:content`, `pnpm test -- validate-books` (all 130 tests), and `pnpm test:coverage`.

## Acceptance criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| AC-2 | The real `stories/tortoise-and-hare/book.json` manifest validates against the strict schema and content rules. | `pnpm validate:content` validates 1 manifest; `tests/unit/validate-books.test.ts` asserts the real story passes with all 10 ordered pages, scene keys, exact read-alouds, tap moments, cover credit/read-aloud, and end moral. | met |
| AC-3 | `validate-books` CLI exits 0 on the valid repository and 1 on invalid content, naming the file and JSON path/field without a bare stack trace. | `pnpm validate:content` exit 0; spawned CLI tests assert exit 1 and `stories/fixture-pond/book.json: <field>` / manuscript / narration error formats with no stack trace. | met |
| AC-4 | Narration cross-checks accept valid narration, reject invalid narration, reject a missing declared narration manifest, and allow absent optional narration. | Fixture and tests cover auto-detected sibling narration, explicit `narration.manifest`, absent optional narration, missing declared narration, invalid narration fixtures, story/page/order/text/word-token/timing/clip mismatches, and unsafe/missing clip paths. | met |
| AC-5 | `pnpm verify` and `pnpm verify:full` pass with content validation in the verify chain. | `pnpm verify:full` exited 0 and its nested `pnpm verify` ran `validate:content` after `validate:assets` and before `build`; e2e and visual layers passed. | met |

Supporting requirements exercised by the implementation and tests:

- **FR-4:** Real story manifest matches the manuscript: cover title "The Sunny Meadow Race", tagline "A Tortoise and Hare Story", plain credit "An original retelling of Aesop's fable The Tortoise and the Hare.", composed cover read-aloud; story pages exact read-alouds and parsed tap moments with unique trap IDs; end closing read-aloud plus moral; 12–24 words per story page; `en-US`; no narration reference; no authoring notes.
- **FR-5:** Discovery scans `stories/*/book.json` under an injectable root; tests use temporary roots only. Strict Phase 1 schemas reject unknown keys and unsupported versions. Errors are `<relative-file>: <json-path-or-field>: <message>` with exit 1 and handled CLI I/O.
- **FR-6:** Sibling `manuscript.md` cross-checks enforce exactly 10 section headings in prescribed order, cover title/tagline/credit with Markdown emphasis stripped, story page and end read-aloud equality after whitespace normalization (case, punctuation, spelling preserved), 12–24 story-page word count, non-empty required fields, and tap moment copy. Missing/malformed manuscript errors are file-specific.
- **FR-7:** Sibling `narration.json` is auto-detected when present, or a booked `narration.manifest` is used; strict `NarrationManifestSchema` validation; story ID and page ID checks; ordered sentence reconstruction of normalized page read-aloud; word tokens reconstruct sentence text; timing invariants enforced by schema; clips must stay under `public/audio/<story-id>/` and exist on disk; declared missing manifests fail while absent optional narration is allowed.
- **FR-8:** `package.json` adds `"validate:content": "node tools/content/validate-books.ts"` and the exact verify chain `format:check && lint && check && test:coverage && validate:assets && validate:content && build`.
- **NFR-2:** Validator is deterministic, offline, and has no network calls or new dependencies.
- **NFR-3:** Every validation error includes the offending relative file plus JSON path or field/heading context.
- **NFR-6:** Coverage gate met overall and for `tools/content/validate-books.ts` above 80% on all measures.
- **NFR-7:** Explicit error handling for missing directories/manifests, invalid JSON, schema failures, I/O failures, and CLI errors without bare stack traces.

## Evidence paths

- Real story manifest: `stories/tortoise-and-hare/book.json`
- Validator CLI/API: `tools/content/validate-books.ts`
- Validator unit/CLI tests: `tests/unit/validate-books.test.ts`
- Fixture narration clips: `tests/fixtures/books/fixture-pond/public/audio/fixture-pond/*.mp3`
- Invalid fixtures: `tests/fixtures/books/invalid/`
- Verify wiring: `package.json`
- Coverage inclusion deviation: `vitest.config.ts`
- Generated coverage report (ignored by git): `coverage/`

## Deviations

- **`vitest.config.ts` coverage include:** added `'tools/content/**/*.ts'` to `coverage.include` so the new validator module is included in the NFR-6 coverage gate and meets >=80% coverage. This file was not listed in the Phase 2 `Touches` list; the change is the smallest necessary to enforce coverage on new TypeScript modules and does not alter runtime code or thresholds.

## Notes

- Fixture audio consists of 13 tiny synthetic silent MP3 placeholders generated locally for the valid fixture story, so narration clip-existence checks run without touching network or repo audio outside test fixtures. Tests still construct temporary repository roots and never mutate committed fixtures.
- The validator marker order was normalized to logical manuscript order (cue, response, caption, accessible) in commit `0fc2247` for deterministic missing-field error order.
- `pnpm verify:full` ran synchronously in the foreground. Both e2e browsers (Chromium and WebKit) and the visual baseline layer ran; the 2 skipped e2e entries are existing suite-level conditional skips for WebKit service-worker cases, not skipped layers.
- Working tree was clean before adding this evidence file; evidence may be committed separately or left per track workflow.

## Primary verification

- **Date:** 2026-12-16
- **Head before squash:** `e45c2a1` (squashed checkpoint `ece9cf9`)
- **Command:** `pnpm verify:full`
- **Exit code:** 0
- **Result:** pass — `pnpm verify` passed (`format:check`, `lint`, `check`, `test:coverage` 130 tests / 92.63% statements, `validate:assets` 7/7, `validate:content` 1 manifest, `build`), `test:e2e` passed 32 tests across Chromium and WebKit with 2 existing suite-level skips, and `test:visual` passed 1 Chromium baseline.
- **Accepted deviation:** `vitest.config.ts` adds `tools/content/**/*.ts` to `coverage.include` so NFR-6 coverage applies to the new validator module. Primary accepts this minimal config-only change as necessary for the coverage requirement.
- **Touches review:** all other changed files are within Phase 2 Touches; working tree clean apart from this evidence file before the primary state update.
