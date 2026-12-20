# Review: Audit and remediate accessibility to WCAG 2.2 AA across reader, calm mode, narration, and overlays

- **Track:** `20261221-wcag-22-aa-audit`
- **Type:** `feature`
- **Branch:** `feat/20261221-wcag-22-aa-audit`
- **Range:** `d81420fea6ffbc9fa0f616f1d0c5125ee581cbd5..511a264`
- **Date:** `2026-12-21T03:54:29+11:00`
- **Verdict:** `PASS WITH FINDINGS`

## Summary

The track delivers a thorough, well-verified WCAG 2.2 A/AA audit, targeted remediations (`F1`–`F3` in the audit findings), explicitly documented accepted design decisions (`F4`–`F5` in the audit findings), expanded WCAG 2.0/2.1/2.2 A/AA axe checks across Chromium and WebKit, and an honest non-certification conformance record in `docs/accessibility.md` with a clear RM-19 manual handoff. All 24 planned tasks across Phases 1–3 are implemented and verified by a fresh `pnpm verify:full` gate at checkpoint `8b7cb8a` with zero visual baseline regressions and 90.6% unit statement coverage. No Critical or High defects were found; two Medium findings (four relative links in `docs/accessibility.md` that will break `pnpm check:docs` once the track is archived, and a WebKit focus-scroll race in the compact-hotspot E2E test) and three Low polish items are recorded for the review-fix phase.

**Volume strategy:** Large diff excluding `conductor/` (`19 files changed, 1023 insertions(+), 78 deletions(-)`). Reviewed per-phase checkpoint diffs (`9caae22..1ed54ac` for Phase 1, `779f637..1fad85a` for Phase 2, `9b1943d..8b7cb8a` for Phase 3) plus a cross-phase integration pass across `d81420fea6ffbc9fa0f616f1d0c5125ee581cbd5..511a264 -- . ':!conductor'`. Verified `git diff --name-only 8b7cb8a..511a264 -- . ':!conductor'` is empty, confirming freshness reuse of integrated verification. Generated, lock, binary, and Conductor prose files were excluded from code review.

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| format | `pnpm format:check` (via `pnpm verify:full`) | pass | 195 files passed at `8b7cb8a` (`verification/phase-3.md`, `verification/integrated.md`) |
| lint | `pnpm lint` (`oxlint .`) | pass | Exit 0; 66 warnings, 0 errors (pre-existing plus two `page.evaluate`-scoped helpers in `tests/e2e/reader-accessibility.spec.ts`) |
| typecheck | `pnpm check` (`svelte-check`, via `pnpm verify:full`) | pass | 0 errors, 0 warnings at `8b7cb8a` |
| test | `pnpm test:coverage` (via `pnpm verify:full`) | pass | Vitest 38 files, 576 tests passed at `8b7cb8a` |
| coverage | `pnpm test:coverage` (via `pnpm verify:full`) | pass | 90.6% statements, 85.38% branches, 90.37% functions, 90.7% lines (gate >= 80%) |
| asset | `pnpm validate:assets` & `pnpm optimize:art:check` (via `pnpm verify:full`) | pass | 8/8 asset checks, 11/11 painted WebP parity checks passed |
| content | `pnpm validate:content` (via `pnpm verify:full`) | pass | 1 story manifest validated |
| docs | `pnpm check:docs` | pass | 35 files / 505 links / 0 issues at `8b7cb8a`; 508 links / 0 issues after primary doc sync `511a264` |
| build | `pnpm build` (via `pnpm verify:full`) | pass | Production build + PWA precache 25 entries; JS 98.14 kB gzip (<= 100 KB), CSS 7.46 kB gzip (<= 30 KB) |
| e2e / a11y | `pnpm test:e2e` (via `pnpm verify:full`) | pass | Chromium + WebKit 346 tests: 342 passed, 4 intentional Chromium-only service-worker skips (4.3m). One WebKit compact-hotspot focus-scroll assertion failed once during Phase 3 rework and passed unchanged on retry (Finding `F2`). |
| visual | `pnpm test:visual` (via `pnpm verify:full`) | pass | 28/28 Chromium visual baselines passed in 29.9s; no baseline updates |

## Requirements

| ID | Implemented by | Verified by | Status |
| --- | --- | --- | --- |
| FR-1 | P1.T1, P1.T3, P3.T1 (`docs/accessibility.md`) | `tests/unit/accessibility-record.test.ts`, `verification/phase-1.md`, `verification/phase-3.md` | covered |
| FR-2 | P2.T1, P2.T2 (`TapHotspot.svelte`, `reader.css`, `NarrationStatus.svelte`, `LibraryView.svelte`, `NotFoundView.svelte`, `docs/accessibility.md`) | `tests/e2e/reader-accessibility.spec.ts`, `tests/e2e/reader-hotspots.spec.ts`, `tests/unit/audio-ui.test.ts`, `tests/unit/painted-hotspot.test.ts`, `tests/unit/reader-library-render.test.ts`, `tests/unit/painted-views.test.ts`, `tests/unit/motion-ui.test.ts`, `tests/unit/grown-ups-view.test.ts` | covered |
| FR-3 | P1.T2, P2.T3 (`tests/e2e/reader-accessibility.spec.ts`, `tests/e2e/grown-ups.spec.ts`, `tests/e2e/painted-cover.spec.ts`) | `pnpm test:e2e` Chromium + WebKit (zero WCAG 2.0/2.1/2.2 A/AA axe violations; Chromium-only SW offline documented) | covered |
| FR-4 | P1.T3, P2.T1, P2.T3 | `tests/e2e/reader-accessibility.spec.ts`, `tests/e2e/reader-shell.spec.ts`, `tests/e2e/grown-ups.spec.ts`, `tests/unit/reader-input.test.ts` | covered |
| FR-5 | P1.T3, P2.T2, P2.T3 (`TapHotspot.svelte`, `reader.css`, `docs/accessibility.md`) | `tests/e2e/reader-accessibility.spec.ts`, `tests/e2e/grown-ups.spec.ts`, `tests/e2e/reader-motion.spec.ts`, `tests/e2e/reader-narration.spec.ts`, `tests/unit/painted-hotspot.test.ts`, `pnpm validate:assets` | covered |
| FR-6 | P1.T3, P2.T1, P2.T3 (`NarrationStatus.svelte`, `LibraryView.svelte`, `NotFoundView.svelte`) | `tests/e2e/reader-accessibility.spec.ts`, `tests/e2e/reader-hotspots.spec.ts`, `tests/e2e/grown-ups.spec.ts`, `tests/unit/audio-ui.test.ts`, `tests/unit/reader-library-render.test.ts`, `tests/unit/painted-views.test.ts`, `tests/unit/motion-ui.test.ts` | covered |
| FR-7 | P1.T3, P2.T2, P2.T3 (`docs/accessibility.md`) | `tests/e2e/reader-accessibility.spec.ts`, `tests/e2e/reader-shell.spec.ts`, `tests/e2e/reader-hotspots.spec.ts`, `tests/e2e/grown-ups.spec.ts`, `tests/unit/grown-ups-view.test.ts` | covered |
| FR-8 | P1.T1, P2.T2, P3.T1 (`docs/accessibility.md`) | `tests/unit/accessibility-record.test.ts` (all 13 `Does Not Apply` rows validated with rationales) | covered |
| FR-9 | P3.T1, P3.T2 (`docs/accessibility.md`, `README.md`, `docs/reader-shell.md`, `docs/grown-ups.md`, plus `511a264` conductor docs) | `tests/unit/accessibility-record.test.ts`, `pnpm check:docs` (no in-app accessibility section added) | covered |
| FR-10 | P1.T2, P2.T3, P3.T3 (`tests/unit/*`, `tests/e2e/*`) | `pnpm verify:full` at `8b7cb8a` (90.6% stmts, 28/28 visual baselines unchanged, `pnpm check:docs` pass) | covered |
| NFR-1 | P2.T1, P2.T2, P3.T3 | `pnpm test:visual` (28/28 unchanged), `pnpm test:e2e` (`reader-painted-views`, `reader-motion`, `reader-narration`, `reader-hotspots`) | covered |
| NFR-2 | P1.T2, P3.T1, P3.T3 | `pnpm test:e2e` (Chromium + WebKit) and RM-19 manual handoff in `docs/accessibility.md` (`tests/unit/accessibility-record.test.ts`) | covered |
| NFR-3 | Phases 1–3 (`package.json` & lockfile untouched) | `tests/e2e/deploy-artifacts.spec.ts`, `tests/e2e/grown-ups.spec.ts`, `pnpm build` (JS 98.14 kB / CSS 7.46 kB gzip, 25 precache entries) | covered |
| NFR-4 | P2.T3, P3.T1 | `tests/unit/accessibility-record.test.ts`, `pnpm verify:full`; WebKit focus-scroll race observed in new compact-hotspot test (Finding `F2`) | partial |
| NFR-5 | P3.T1, P3.T2 | `pnpm check:docs`, `tests/unit/accessibility-record.test.ts`; post-archive link risk flagged in Finding `F1`, docs polish in `F3`/`F4` | covered |
| AC-1 | P1.T1, P1.T3, P3.T1 | `docs/accessibility.md`, `tests/unit/accessibility-record.test.ts`, `pnpm check:docs` | covered |
| AC-2 | P2.T1, P2.T2, P2.T4 | `docs/accessibility.md` findings resolutions + Phase 2 regression tests (`verification/phase-2.md`) | covered |
| AC-3 | P1.T2, P2.T3, P3.T3 | `pnpm test:e2e` Chromium + WebKit across `reader-accessibility.spec.ts`, `grown-ups.spec.ts`, `painted-cover.spec.ts` | covered |
| AC-4 | P2.T1, P2.T3 | `tests/e2e/reader-accessibility.spec.ts`, `tests/e2e/reader-shell.spec.ts`, `tests/e2e/grown-ups.spec.ts`, `tests/unit/reader-input.test.ts` | covered |
| AC-5 | P2.T2, P2.T3 | `tests/e2e/reader-accessibility.spec.ts`, `tests/e2e/grown-ups.spec.ts`, `tests/unit/painted-hotspot.test.ts` | covered |
| AC-6 | P2.T1, P2.T3 | `tests/e2e/reader-accessibility.spec.ts`, `tests/e2e/reader-hotspots.spec.ts`, `tests/unit/audio-ui.test.ts`, `tests/unit/reader-library-render.test.ts`, `tests/unit/painted-views.test.ts`, `tests/unit/motion-ui.test.ts` | covered |
| AC-7 | P2.T2, P2.T3, P3.T1 | `tests/e2e/reader-accessibility.spec.ts`, `tests/unit/grown-ups-view.test.ts`, `tests/unit/accessibility-record.test.ts` | covered |
| AC-8 | P3.T1, P3.T2 | `tests/unit/accessibility-record.test.ts`, `pnpm check:docs`, diff inspection (no in-app accessibility section) | covered |
| AC-9 | P3.T3 | `pnpm verify:full` at `8b7cb8a` (`verification/phase-3.md`, `verification/integrated.md`) | covered |

## Findings

### Critical

- none

### High

- none

### Medium

- **F1 — Relative Markdown links to `conductor/tracks/20261221-wcag-22-aa-audit/` will break `pnpm check:docs` on track archive**
  - **File:** `docs/accessibility.md:41` (also lines 450 and 458)
  - **What:** Four Markdown links in `docs/accessibility.md` point to `../conductor/tracks/20261221-wcag-22-aa-audit/verification/phase-1.md` and `phase-2.md` (whereas lines 44, 212, and 467 reference `phase-3.md` and `verification/` as inline code spans).
  - **Why:** `tools/docs/check-docs.ts` validates every internal Markdown link in `docs/` with `statSync`. Once `conductor-implement` archives `conductor/tracks/20261221-wcag-22-aa-audit/` to `conductor/archive/20261221-wcag-22-aa-audit/` in the completion commit, all four links will become dangling paths and fail `pnpm check:docs`, `tests/unit/check-docs.test.ts`, and the CI `verify` job.
  - **Fix:** Replace the four Markdown links at lines 41–42, 450, and 458 with inline code spans (matching lines 44 and 467) so the record remains valid both before and after track archival, or update them to `../conductor/archive/20261221-wcag-22-aa-audit/verification/phase-{1,2}.md` atomically in the archival commit.
  - **Requirement:** NFR-5, AC-8
  - **Test gap:** Existing `pnpm check:docs` and `tests/unit/check-docs.test.ts` enforce link validity once archived.

- **F2 — Synchronous post-Tab viewport-bounds read races WebKit focus-scroll in the compact-hotspot E2E test**
  - **File:** `tests/e2e/reader-accessibility.spec.ts:1209`
  - **What:** In `stacks compact-viewport hotspots clear of the story panel and caption while keeping them keyboard reachable`, immediately after `page.keyboard.press('Tab')` focuses the off-screen stacked hotspot button (`await expect(button, context).toBeFocused()`), the test runs a single `page.evaluate(...)` reading `getBoundingClientRect()` and asserts `focusState.bottom <= focusState.height + 1`.
  - **Why:** When Tab moves focus to a hotspot stacked below the fold at `640×400`, WebKit's scroll-into-view can settle asynchronously after `document.activeElement` changes. This race already caused an intermittent failure during Phase 3 verification (`verification/phase-3.md`: WebKit `640x400 page-3`, bottom `629.77` vs viewport height `400`, passing unchanged on retry), undermining test determinism (NFR-4).
  - **Fix:** Poll the focused hotspot's viewport rect with `await expect.poll(...)` (waiting for `top >= -1`, `bottom <= window.innerHeight + 1`, `left >= -1`, `right <= window.innerWidth + 1`) before/alongside asserting the solid `>= 3px` non-transparent focus outline.
  - **Requirement:** NFR-4, AC-4, AC-5
  - **Test gap:** Stabilize the assertion in `tests/e2e/reader-accessibility.spec.ts:1208-1238` and re-run `tests/e2e/reader-accessibility.spec.ts` on WebKit.

### Low

- **F3 — Duplicate word in WCAG 3.2.6 rationale**
  - **File:** `docs/accessibility.md:432`
  - **What:** Line 432 reads `consistently consistently placed where offered`.
  - **Why:** Typographical error in the finalized conformance record.
  - **Fix:** Replace `consistently consistently placed` with `consistently placed`.
  - **Requirement:** NFR-5
  - **Test gap:** none

- **F4 — Inaccurate route-count citation for the named-region E2E test**
  - **File:** `docs/accessibility.md:322` (also line 412)
  - **What:** Lines 322 and 412 state that `"names every reader view as a labelled region landmark"` in `tests/e2e/reader-accessibility.spec.ts` asserts all 13 routes/views with `.reader-view`.
  - **Why:** That test covers the 12 `.reader-view` routes (library, cover, pages 1–8, end, not-found), while the 13th route (`/grown-ups`, `.grown-ups-view`) is asserted in `tests/e2e/grown-ups.spec.ts:74`.
  - **Fix:** Update lines 322 and 412 to cite the 12 `.reader-view` routes in `tests/e2e/reader-accessibility.spec.ts` plus `/grown-ups` in `tests/e2e/grown-ups.spec.ts`.
  - **Requirement:** NFR-5, AC-1
  - **Test gap:** none

- **F5 — Outdated helper name `expectBlockingAxeViolations` after expanding axe checks to all impacts**
  - **File:** `tests/e2e/grown-ups.spec.ts:30`
  - **What:** `expectBlockingAxeViolations` now asserts zero WCAG 2.0/2.1/2.2 A/AA violations at any impact level (`expect(results.violations).toEqual([])`), rather than filtering only serious/critical ("blocking") violations.
  - **Why:** The function name no longer matches its contract or the renamed test description.
  - **Fix:** Rename `expectBlockingAxeViolations` to `expectNoWcagAxeViolations` and update its two call sites (`tests/e2e/grown-ups.spec.ts:255,273`).
  - **Requirement:** FR-3
  - **Test gap:** none

## Overrides

- none

## Plan compliance

- All 3 phases in `plan.md` are `verified` with recorded `Result`, `Checkpoint` (`1ed54ac`, `1fad85a`, `8b7cb8a`), and `Evidence` (`phase-1.md`, `phase-2.md`, `phase-3.md`, plus `integrated.md`).
- All 24/24 tasks and subtasks are marked `[x]` and backed by committed code, tests, docs, and verification artifacts; no task was silently dropped.
- Every changed non-Conductor file falls within the union of the phases' `Touches`:
  - `tests/e2e/painted-cover.spec.ts` was outside Phase 1's narrower `tests/e2e/reader-*.spec.ts` wildcard, was reported and accepted as the smallest necessary deviation in `phase-1.md`, and is also covered by Phase 2 (`tests/e2e/**`) and Phase 3 (`tests/**`).
  - During Phase 3 rework, `conductor/product.md`, `conductor/product-guidelines.md`, and `conductor/tech-stack.md` (listed in Phase 3 `Touches`) were restored to phase base by the subagent per conductor state-ownership rules and subsequently committed by the primary agent in `511a264` (`docs(conductor): Synchronize docs for track '20261221-wcag-22-aa-audit'`).
- No review-fix phase exists yet (Round 1).

## Out of scope

- Real assistive-technology and hardware QA (VoiceOver macOS/iOS, NVDA/JAWS Windows, TalkBack Android, physical keyboard/switch/touch, real browser 200%/400% zoom and OS text size, hardware audio/pronunciation/reduced-motion, calibrated display contrast over painted art) — explicitly handed off to RM-19 in `docs/accessibility.md`.
- Future PWA install/update UI and offline narration precaching (RM-16).
- Whole-book final art approval (RM-13) and narration voice listening approval.
- Pre-existing `oxlint` warnings in untouched test files (`tests/e2e/reader-motion.spec.ts`, `tests/e2e/reader-shell.spec.ts`, `tests/unit/cue-audio.test.ts`, etc.).

## Debt

- None from this review yet (`F1`–`F5` are all mechanical, local, in-scope fixes suitable for resolution before archival).
- Product/design decisions accepted within the audit (compact phone calm metadata line hidden visually while retained in accessible name/pressed state; `For grown-ups` entry links restricted to Library/Cover/End) and RM-19 manual real-AT/hardware QA remain tracked in `docs/accessibility.md`.

## Doc sync

`pending` — post-review documentation sync happens after review findings are resolved (note: primary pre-review sync of `conductor/product.md`, `conductor/product-guidelines.md`, and `conductor/tech-stack.md` was already committed in `511a264`).

## History

| Round | Verdict | Critical | High | Medium | Low | Fixed |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | PASS WITH FINDINGS | 0 | 0 | 2 | 3 | 0 |
