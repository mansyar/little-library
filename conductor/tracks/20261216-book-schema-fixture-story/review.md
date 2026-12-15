# Review: Define the typed book.json story schema, content validation, and fixture story

- **Track:** `20261216-book-schema-fixture-story`
- **Type:** `feature`
- **Branch:** `feat/20261216-book-schema-fixture-story`
- **Range:** `eac6740b4c7b46939d4b6ae6b3e72ab628381948..810496b`
- **Date:** 2026-12-16
- **Verdict:** `PASS`

## Summary

No Critical, High, or Medium findings. The track implements the strict book/narration schema contract, the real tortoise-and-hare manifest, the deterministic content validator wired into `pnpm verify`, the valid/invalid fixture corpus, and synchronized docs/tests. All FR/NFR/AC items are covered, and the accepted Phase 2 `vitest.config.ts` coverage-include deviation is recorded. The two Low-severity Round 1 edge-case gaps (F1 whitespace in word tokens; F2 cover/end manuscript `Tap moment` fields) were resolved in Phase R1 (`5c23b4d`), including tests and `docs/content-schema.md` updates. Round 2 delta re-review returned `PASS` with no new findings, and `pnpm verify:full` passed at `5c23b4d` (133 tests).

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| test | `pnpm verify:full` | pass | Reused from `verification/integrated.md` and `phase-3.md`: 130/130 Vitest tests across 4 files at `9c1dcad`; non-`conductor/` diff from `9c1dcad..HEAD` empty. |
| coverage | `pnpm test:coverage` | pass | 92.63% statements / 87.53% branches / 97.11% functions / 92.58% lines; `src/lib/book` 100% lines; `tools/content/validate-books.ts` 94.29% statements / 84.75% branches / 100% functions. |
| lint | `pnpm lint` | pass | `oxlint .` clean. |
| format | `pnpm format:check` | pass | `oxfmt --check .` 80 files. |
| typecheck | `pnpm check` | pass | `svelte-check` 0 errors, 0 warnings. |
| content/asset validation | `pnpm validate:assets && pnpm validate:content` | pass | 7/7 asset checks; 1 story manifest validated. |
| build | `pnpm build` | pass | Vite build 118 modules, PWA 14 precache entries; JS 30.66 kB gzip 12.29 kB, CSS 7.06 kB gzip 2.26 kB. |
| e2e / a11y | `pnpm test:e2e` | pass | 32 passed, 2 existing suite-level WebKit service-worker skips, 0 failed. |
| visual | `pnpm test:visual` | pass | 1 Chromium baseline test passed. |
| docs links | one-off link/anchor check | pass | 38 links across 5 touched docs, 0 unresolved; automatic link/spelling checks remain known docs debt. |

## Requirements

| ID | Implemented by | Verified by | Status |
| --- | --- | --- | --- |
| FR-1 | P1.T1, P1.T2 | `src/lib/book/index.ts`; `tests/unit/book-schema.test.ts` purity/version tests | covered |
| FR-2 | P1.T2 | `src/lib/book/book-schema.ts`; `book-schema.test.ts`; `book-*.json` fixtures | covered |
| FR-3 | P1.T2 | `src/lib/book/narration-schema.ts`; `book-schema.test.ts`; `narration-*.json` fixtures (token-shape gap F1) | covered |
| FR-4 | P2.T1 | `stories/tortoise-and-hare/book.json`; `validate-books.test.ts` real-story test; `pnpm validate:content` | covered |
| FR-5 | P2.T2 | `tools/content/validate-books.ts` discovery/output/exit handling; `validate-books.test.ts` CLI tests | covered |
| FR-6 | P2.T2 | `tools/content/validate-books.ts` manuscript cross-checks; `validate-books.test.ts`; optional cover/end tap handling gap F2 | covered |
| FR-7 | P2.T2 | `tools/content/validate-books.ts` narration cross-checks; `validate-books.test.ts` narration tests (token-shape gap F1) | covered |
| FR-8 | P2.T3 | `package.json` `validate:content` chained after `validate:assets` in `verify`; integrated verification | covered |
| FR-9 | P1.T3, P2.T3 | `tests/fixtures/books/fixture-pond/**`, 26 invalid fixtures, 32 schema + 62 validator tests | covered |
| FR-10 | P3.T1, P3.T2 | `docs/content-schema.md`, `README.md`, `conductor/workflow.md`, `conductor/tech-stack.md`, `conductor/product.md`, `docs/dependency-licenses.md` | covered |
| NFR-1 | P1.T2 | Pure-TS import/runtime check in `book-schema.test.ts`; no app import of schema modules | covered |
| NFR-2 | P2.T2 | Synchronous local fs/JSON deterministic validator, sorted discovery; suite timing evidence | covered |
| NFR-3 | P2.T2 | `formatSchemaIssues` and file+field error prefixes; CLI test exit 1 without stack trace | covered |
| NFR-4 | P1.T1 | Exact-pinned `zod@4.6.7` MIT in `package.json`, `pnpm-lock.yaml`, `docs/dependency-licenses.md` | covered |
| NFR-5 | P1–P3 | No app entry imports schema code; unchanged build budgets; e2e/visual pass | covered |
| NFR-6 | All phases | Coverage include for `src/lib/book/**` and `tools/content/**`; all coverage gates >=80% | covered |
| NFR-7 | P2.T2 | Explicit missing/malformed discovery, invalid JSON, manuscript, narration, and unsupported schemaVersion error paths with tests | covered |
| AC-1 | P1.T2 | Strict TypeScript build and fixture parse tests into `BookManifest`/`NarrationManifest` | covered |
| AC-2 | P2.T1 | `pnpm validate:content` and real-story test confirm 10 ordered pages, matching copy, tap moments, scene keys, word counts | covered |
| AC-3 | P2.T2 | CLI exits 0 on repository and 1 on invalid fixtures with file+field errors; spawned CLI test | covered |
| AC-4 | P2.T2, P2.T3 | Valid/invalid narration fixtures and mutations; missing declared manifest error; absent optional narration allowed | covered |
| AC-5 | P2.T3 | `validate:content` ordered after `validate:assets` in `verify`; `pnpm verify`/`verify:full` pass | covered |
| AC-6 | P3.T1, P3.T2 | Contract docs plus synchronized README/workflow/tech-stack/licence/product docs; one-off link check 38/0 | covered |
| AC-7 | P1–P3 | No start-screen/runtime source changes; unchanged bundle output and budgets; unit/e2e/visual pass | covered |

## Findings

### Critical

- None.

### High

- None.

### Medium

- None.

### Low

- **F1 — Word tokens may contain internal whitespace** — **Resolved in Phase R1 (`5c23b4d`)**: `NarrationWordSchema.text` rejects `/\s/`, schema/validator tests added, docs updated.
  - **File:** `src/lib/book/narration-schema.ts:15`
  - **What:** `NarrationWordSchema.text` accepts any non-empty string, so a single word token may contain internal whitespace (e.g. `"The Fixture"` as one token). The validator's join-with-space reconstruction accepts it because it normalizes whitespace and only checks the joined result against `sentence.text`.
  - **Why:** FR-3/FR-7 treat entries in `words` as word tokens used for read-along timing/highlighting; a multi-word token would be timed and highlighted as one unit while technically reconstructing the sentence.
  - **Fix:** Refine `NarrationWordSchema.text` to reject whitespace (e.g. `.refine((v) => !/\s/.test(v), 'must be a single word token')`) or split-and-verify token counts in `validateNarration`; add a unit test asserting a whitespace-containing word token is rejected.
  - **Requirement:** FR-3, FR-7
  - **Test gap:** No test covers a word token containing internal whitespace; only empty token text is tested.

- **F2 — Cover/end manuscript `Tap moment` fields are ignored** — **Resolved in Phase R1 (`5c23b4d`)**: `rejectUnsupportedTapMoment` errors for Cover and End Page sections, tests added, docs note v1 exclusion.
  - **File:** `tools/content/validate-books.ts:542`
  - **What:** `validateManuscript` never inspects a `Tap moment` field on the Cover or End Page sections, even though `parseFields` captures it and the manuscript story-brief convention allows an optional tap moment on cover/end. Meanwhile `BookManifestSchema` forbids `tapMoment` on cover/end pages and `docs/content-schema.md` does not state optional cover/end tap moments are unsupported.
  - **Why:** If a future manuscript adds an optional cover/end Tap moment (or a malformed/duplicate one), validation silently passes while the strict book manifest cannot represent it, creating manuscript/manifest drift that is not reported.
  - **Fix:** Explicitly reject a non-empty `Tap moment` field on Cover/End Page with a file+section error and note in `docs/content-schema.md` that cover/end tap moments are not part of schemaVersion 1, or extend the contract if support is intended. Add a unit test adding a Tap moment to the cover/end section.
  - **Requirement:** FR-6, FR-10
  - **Test gap:** No test covers a `Tap moment` field on the Cover or End Page manuscript sections.

## Overrides

- None.

## Plan compliance

Compliant. All 3 phases and 8 tasks in `plan.md` are checked complete with verified results, checkpoints `2a8a50c`, `ece9cf9`, `5d7a4c1`, and evidence files `phase-1.md`, `phase-2.md`, `phase-3.md`, `integrated.md`. Phase 1 and Phase 3 changes stay within Touches. Phase 2 includes one accepted deviation: `vitest.config.ts` adds `tools/content/**/*.ts` to `coverage.include` so NFR-6 covers the new validator; recorded in `phase-2.md` and `integrated.md`. Phase 3's conductor docs (`workflow.md`, `tech-stack.md`, `product.md`) are explicitly in Phase 3 Touches and required by FR-10/AC-6; no Conductor state files were edited by the phase (primary state commits only). No out-of-scope reader UI, runtime loading, audio generation, or narration runtime was added.

## Out of scope

- None discovered.

## Debt

- Known docs debt: automatic Markdown link/spelling checks are not wired into `pnpm verify`; manual link check is required and recorded in `conductor/workflow.md` and verification evidence.
- Deferred findings: none (F1 and F2 were resolved in Phase R1 `5c23b4d`).

## Doc sync

`updated` — `docs/content-schema.md` was updated in Phase R1 (`5c23b4d`) for F1 (word tokens reject whitespace) and F2 (cover/end `Tap moment` fields unsupported in schemaVersion 1). README, `conductor/workflow.md`, `conductor/tech-stack.md`, `conductor/product.md`, and `docs/dependency-licenses.md` were already synchronized and require no further post-review changes. Automatic link/spelling checks remain known docs debt (manual link check passed: 38 links/anchors, 0 unresolved).

## History

| Round | Verdict | Critical | High | Medium | Low | Fixed |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | PASS WITH FINDINGS | 0 | 0 | 0 | 2 | 0 |
| 2 (delta) | PASS | 0 | 0 | 0 | 0 | 2 |

Round 2 delta re-review verified `a23dc83..5c23b4d` resolves both F1 and F2 without new findings; non-`conductor/` diff after `5c23b4d` is empty.
