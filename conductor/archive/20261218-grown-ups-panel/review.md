# Review: Add the "For grown-ups" panel with credits, synthetic-narration disclosure, privacy note, and licence ledger

- **Track:** `20261218-grown-ups-panel`
- **Type:** `feature`
- **Branch:** `feat/20261218-grown-ups-panel`
- **Range:** `c820a855d71911ddf14e2572ad54fd3fbad39def..229e44f7f75d4acc187ec4781e27ca06a1562114`
- **Date:** `2026-12-18T03:34:41Z`
- **Verdict:** `PASS`

## Summary

The track is cleanly implemented and passes every configured verification gate (integrated verification reused per freshness rules: zero non-`conductor/` changes since tree `4600499`). The read-only reviewer (Antigravity `gemini-4-hydrogen`, per workflow `agents.reviewer`) validated all FR/NFR/AC rows against code and tests and found no Critical or High issues. Four fixable findings remain: one Medium responsive wrapping gap on the Library topbar at sub-350px widths after adding the entry link (F1), and three Low cleanups (F2–F4). All four are objective, local, and in scope; they are scheduled in Phase R1. The primary independently confirmed each finding at the cited file:line before accepting it.

## Verification

Freshness reuse: `verification/integrated.md` passed all required layers and `git diff --name-only 229e44f..HEAD -- . ':!conductor'` is empty at review start (HEAD == integrated commit), so the configured checks were not re-run.

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| format/lint/typecheck/unit+coverage/assets/scene/content/docs/build | `pnpm verify` | pass | `verification/integrated.md` (631 unit tests, docs 30 files/226 links/0 issues, JS 91.93 KB gzip, CSS 6.81 KB gzip, precache 14 entries) |
| E2E Chromium+WebKit (incl. axe, offline, narration stop) | `pnpm test:e2e` (via `pnpm verify:full`) | pass | `verification/integrated.md` (390 passed, 4 skipped) |
| Visual | `pnpm test:visual` | pass | `verification/integrated.md` (28 passed, incl. new grown-ups baselines) |

## Requirements

| ID | Implemented by | Verified by | Status |
| --- | --- | --- | --- |
| FR-1 | P2.T1, P2.T3 | `tests/unit/reader-routes.test.ts`, `tests/e2e/grown-ups.spec.ts` | covered |
| FR-2 | P2.T3 | `tests/e2e/grown-ups.spec.ts` (entry links, targets, focus) | covered (F1/F2 fix in R1) |
| FR-3 | P1.T2 | `tests/unit/grown-ups-data.test.ts`, `tests/unit/grown-ups-view.test.ts`, `tests/unit/reader-shell-discipline.test.ts` | covered |
| FR-4 | P1.T2 | `tests/unit/grown-ups-data.test.ts` (narration.json/docs sync) | covered |
| FR-5 | P1.T2 | `tests/unit/grown-ups-data.test.ts` (storage keys vs source) | covered |
| FR-6 | P1.T1, P1.T2, P2.T2 | `tests/unit/grown-ups-data.test.ts`, `tests/unit/grown-ups-view.test.ts` | covered |
| FR-7 | P1.T3, P4.T1, P4.T2 | `tests/unit/grown-ups-data.test.ts`, `tests/unit/check-docs.test.ts` | covered (F4 fix in R1) |
| FR-8 | P2.T2 | `tests/e2e/grown-ups.spec.ts` (axe Chromium+WebKit, keyboard, contrast, targets, viewports) | covered (F1 fix in R1) |
| FR-9 | P3.T1–P3.T3, P4.T2 | E2E/visual/unit + `verification/integrated.md` budgets | covered |
| NFR-1 | P2.T2, P3.T2 | axe + keyboard/target/zoom E2E | covered |
| NFR-2 | P3.T3 | deploy-artifacts budget/precache guards | covered |
| NFR-3 | P1.T1, P3.T1 | validators (no external URL), E2E network assertions, no `{@html}` | covered |
| NFR-4 | P1.T3, P4.T1 | sync/drift tests, docs pins | covered (F3 cleanup in R1) |
| NFR-5 | P2.T2, P3.T2, P3.T3 | viewport/reflow E2E + visual baselines | covered (F1 fix in R1) |
| NFR-6 | P3, P4 | `pnpm verify:full` layers in integrated.md | covered |
| AC-1 | P2.T1/P2.T3, P3.T1 | route/history/offline E2E | covered |
| AC-2 | P2.T3, P3.T1 | entry-link E2E | covered (F1/F2 fix in R1) |
| AC-3 | P1.T2, P1.T3 | grown-ups-data sync tests | covered |
| AC-4 | P1.T2, P1.T3 | narration disclosure sync tests | covered |
| AC-5 | P1.T2, P1.T3 | privacy sync tests | covered |
| AC-6 | P1.T2, P2.T2 | ledger unit/view tests | covered |
| AC-7 | P4.T1, P4.T2 | check-docs + grown-ups-data tests | covered (F4 fix in R1) |
| AC-8 | P3.T2 | axe/keyboard/contrast/target/reflow E2E | covered (F1 fix in R1) |
| AC-9 | P3.T3, P4.T2 | integrated budgets/precache/E2E/visual | covered |

## Findings

### Critical

- <none>

### High

- <none>

### Medium

- **F1 — Library topbar lacks flex-wrap after adding For grown-ups entry link**
  - **File:** `src/styles/grown-ups.css:202-204`
  - **What:** `.library-topbar` override sets only `gap`; base `.library-topbar` (`src/styles/reader.css:375-380`) is a non-wrapping flex row, unlike `.reader-topbar__controls` which wraps (`reader.css:369`). With two ≥64px controls now inside, narrow widths (320px, 200% zoom) can clip inside `.reader-view { overflow-x: clip; }`.
  - **Why:** FR-2/FR-8 responsive guarantee at phone/zoom widths for the Library entry point.
  - **Fix:** Add `flex-wrap: wrap;` to `.library-topbar` in `src/styles/grown-ups.css`; extend the narrow/zoom overflow check in `tests/e2e/grown-ups.spec.ts` to cover `/` (Library) at 320x568 alongside `/grown-ups`.
  - **Requirement:** FR-2/FR-8/AC-2
  - **Test gap:** `tests/e2e/grown-ups.spec.ts` viewport overflow checks cover `/grown-ups` only; add Library `/` at 320x568.

### Low

- **F2 — Library topbar header retains Motion preferences aria-label while now holding For grown-ups link**
  - **File:** `src/components/reader/LibraryView.svelte:54`
  - **What:** `<header class="library-topbar" aria-label={UI_STRINGS.calmMode.regionLabel}>` labels the container "Motion preferences" even though it now also holds the navigation link; Cover/End headers carry no such label.
  - **Why:** Mislabelled landmark for assistive technology (FR-8).
  - **Fix:** Remove `aria-label={UI_STRINGS.calmMode.regionLabel}` from the Library topbar header. Verify no test pins the old label; update any that do.
  - **Requirement:** FR-2/FR-8
  - **Test gap:** none identified by reviewer; fixer to confirm existing suites stay green.

- **F3 — Unused UI_STRINGS.grownUps.storageKeyLabel property**
  - **File:** `src/lib/ui-strings.ts:75`
  - **What:** `storageKeyLabel: 'Setting'` is defined and asserted (`tests/unit/reader-ui-strings.test.ts:59`) but never rendered; `GrownUpsView.svelte` renders `entry.storageKey` directly.
  - **Why:** Dead copy/config surface invites drift (NFR-4).
  - **Fix:** Remove `storageKeyLabel` from `src/lib/ui-strings.ts` and its assertion in `tests/unit/reader-ui-strings.test.ts` (smallest fix; do not redesign the definition list).
  - **Requirement:** NFR-4
  - **Test gap:** none.

- **F4 — Minor phrasing typo and baseline-count wording in README**
  - **File:** `README.md:79-102`
  - **What:** Line 102 duplicates "and" (`and [Dependency licences](...) and [For grown-ups](...)`); lines 79/81 say "forty Chromium visual baselines" without noting the two additional static `/grown-ups` baselines (unlike `docs/reader-shell.md` which clarifies).
  - **Why:** Doc accuracy/polish (FR-7).
  - **Fix:** Fix the duplicate "and" at line 102; note the two additional static `/grown-ups` baselines alongside the forty scene baselines. Keep any check-docs pins consistent.
  - **Requirement:** FR-7/AC-7
  - **Test gap:** none.

## Overrides

- <none>

## Plan compliance

All four phases have `Result: verified`, checkpoints (657b1e0, 26b9349, 54e0085, 4600499) and evidence files; all 11 tasks are implemented. Deviations beyond phase `Touches` were reported and accepted with reasons: primary test-timeout fix (657b1e0, Phase 1), zero-story coverage approach (Phase 3), historic budget reframing (Phase 4), and primary Conductor doc-sync applied from Phase 4 evidence proposals (4600499, within Phase 4 `Touches`). No task was silently dropped.

## Out of scope

- <none from this review>

## Debt

- <none deferred; F1–F4 are scheduled for Phase R1 in this track>

## Doc sync

`updated` — Phase 4 synced pre-review docs (commit `4600499`); post-review, Phase R1's README wording fix (F4) is itself the only doc change required by the review fixes, and no behavior/contract changes in R1 affect `spec.md`, `tech-stack.md`, `product.md`, or `product-guidelines.md` beyond what Phase 4 already recorded. No product/guideline change was introduced by the fixes.

## History

| Round | Verdict | Critical | High | Medium | Low | Fixed |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | PASS WITH FINDINGS | 0 | 0 | 1 | 3 | 0 (scheduled R1) |
| 2 | PASS | 0 | 0 | 0 | 0 | F1, F2, F3, F4 (Phase R1, checkpoint `e2f0fe0`) |
