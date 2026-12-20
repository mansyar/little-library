# Review: Audit and remediate accessibility to WCAG 2.2 AA across reader, calm mode, narration, and overlays

- **Track:** `20261221-wcag-22-aa-audit`
- **Type:** `feature`
- **Branch:** `feat/20261221-wcag-22-aa-audit`
- **Range:** `d81420fea6ffbc9fa0f616f1d0c5125ee581cbd5..891f149`
- **Date:** `2026-12-21T04:11:28+11:00`
- **Verdict:** `PASS`

## Summary

The track delivers a thorough, well-verified WCAG 2.2 A/AA audit, targeted remediations (`F1`–`F3` in the audit findings), explicitly documented accepted design decisions (`F4`–`F5` in the audit findings), expanded WCAG 2.0/2.1/2.2 A/AA axe checks across Chromium and WebKit, and an honest non-certification conformance record in `docs/accessibility.md` with a clear RM-19 manual handoff.

Round 1 (`d81420fea6ffbc9fa0f616f1d0c5125ee581cbd5..511a264`, verdict `PASS WITH FINDINGS`) verified all 24 planned tasks across Phases 1–3 and raised 2 Medium findings (`F1`, `F2`) and 3 Low polish findings (`F3`–`F5`). Round 2 reviewed the Phase R1 delta (`d189b1725b4335191075704a116c84ff35c130e2..2a77ff8`, state commit `891f149`) and confirmed all five findings (`F1`–`F5`) are cleanly resolved with zero new Critical, High, Medium, or Low issues, no scope or state violations, and a fresh passing `pnpm verify:full` gate at checkpoint `2a77ff8`. All functional requirements, non-functional requirements, and acceptance criteria are covered.

**Volume strategy:** Round 1 reviewed the large initial track diff excluding `conductor/` (`19 files changed, 1023 insertions(+), 78 deletions(-)`) per phase checkpoint (`9caae22..1ed54ac`, `779f637..1fad85a`, `9b1943d..8b7cb8a`) plus a cross-phase integration pass across `d81420fea6ffbc9fa0f616f1d0c5125ee581cbd5..511a264 -- . ':!conductor'`. Round 2 performed a complete line-by-line delta review of `d189b1725b4335191075704a116c84ff35c130e2..2a77ff8 -- . ':!conductor/'` (`3 files changed, 32 insertions(+), 21 deletions(-)`; total non-Conductor branch diff `19 files changed, 1037 insertions(+), 81 deletions(-)`), verified `git diff --name-status 2a77ff8..891f149be08bcbb8f0bac68085f31280780a6392 -- . ':!conductor/'` is empty (confirming freshness reuse of `2a77ff8` verification), and inspected `verification/phase-R1.md`. Generated, lock, binary, and Conductor prose files were excluded from code review.

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| format | `pnpm format:check` (via `pnpm verify:full`) | pass | 195 files passed at `2a77ff8` (`verification/phase-R1.md`; previously passed at `8b7cb8a`) |
| lint | `pnpm lint` (`oxlint .`, via `pnpm verify:full`) | pass | Exit 0 at `2a77ff8`; pre-existing warnings only, 0 errors (`verification/phase-R1.md`) |
| typecheck | `pnpm check` (`svelte-check`, via `pnpm verify:full`) | pass | 0 errors, 0 warnings at `2a77ff8` (`verification/phase-R1.md`) |
| test | `pnpm test:coverage` (via `pnpm verify:full`) | pass | Vitest 38 files, 576 tests passed at `2a77ff8` (`verification/phase-R1.md`) |
| coverage | `pnpm test:coverage` (via `pnpm verify:full`) | pass | 90.6% statements, 85.38% branches, 90.37% functions, 90.7% lines (gate >= 80%) at `2a77ff8` |
| asset | `pnpm validate:assets` & `pnpm optimize:art:check` (via `pnpm verify:full`) | pass | 8/8 asset checks, 11/11 painted WebP parity checks passed at `2a77ff8` |
| content | `pnpm validate:content` (via `pnpm verify:full`) | pass | 1 story manifest validated at `2a77ff8` |
| docs | `pnpm check:docs` (via `pnpm verify:full`) | pass | 35 files / 505 links / 0 issues at `2a77ff8` (four unarchived `conductor/tracks/` Markdown links converted to inline code spans; archive-safe) |
| build | `pnpm build` (via `pnpm verify:full`) | pass | Production build + PWA precache 25 entries at `2a77ff8`; JS 98.14 kB gzip (<= 100 KB), CSS 7.46 kB gzip (<= 30 KB) |
| e2e / a11y | `pnpm test:e2e` (via `pnpm verify:full`) | pass | Chromium + WebKit 346 tests at `2a77ff8`: 342 passed, 4 intentional Chromium-only service-worker skips; compact-hotspot WebKit focus-scroll race resolved with `expect.poll` (`F2`) |
| visual | `pnpm test:visual` (via `pnpm verify:full`) | pass | 28/28 Chromium visual baselines passed at `2a77ff8`; no baseline updates |

## Requirements

| ID | Implemented by | Verified by | Status |
| --- | --- | --- | --- |
| FR-1 | P1.T1, P1.T3, P3.T1, R1.T1 (`docs/accessibility.md`) | `tests/unit/accessibility-record.test.ts`, `verification/phase-1.md`, `verification/phase-3.md`, `verification/phase-R1.md` | covered |
| FR-2 | P2.T1, P2.T2 (`TapHotspot.svelte`, `reader.css`, `NarrationStatus.svelte`, `LibraryView.svelte`, `NotFoundView.svelte`, `docs/accessibility.md`) | `tests/e2e/reader-accessibility.spec.ts`, `tests/e2e/reader-hotspots.spec.ts`, `tests/unit/audio-ui.test.ts`, `tests/unit/painted-hotspot.test.ts`, `tests/unit/reader-library-render.test.ts`, `tests/unit/painted-views.test.ts`, `tests/unit/motion-ui.test.ts`, `tests/unit/grown-ups-view.test.ts` | covered |
| FR-3 | P1.T2, P2.T3, R1.T1 (`tests/e2e/reader-accessibility.spec.ts`, `tests/e2e/grown-ups.spec.ts`, `tests/e2e/painted-cover.spec.ts`) | `pnpm test:e2e` Chromium + WebKit at `2a77ff8` (zero WCAG 2.0/2.1/2.2 A/AA axe violations; Chromium-only SW offline documented) | covered |
| FR-4 | P1.T3, P2.T1, P2.T3, R1.T1 | `tests/e2e/reader-accessibility.spec.ts`, `tests/e2e/reader-shell.spec.ts`, `tests/e2e/grown-ups.spec.ts`, `tests/unit/reader-input.test.ts` | covered |
| FR-5 | P1.T3, P2.T2, P2.T3, R1.T1 (`TapHotspot.svelte`, `reader.css`, `docs/accessibility.md`) | `tests/e2e/reader-accessibility.spec.ts`, `tests/e2e/grown-ups.spec.ts`, `tests/e2e/reader-motion.spec.ts`, `tests/e2e/reader-narration.spec.ts`, `tests/unit/painted-hotspot.test.ts`, `pnpm validate:assets` | covered |
| FR-6 | P1.T3, P2.T1, P2.T3 (`NarrationStatus.svelte`, `LibraryView.svelte`, `NotFoundView.svelte`) | `tests/e2e/reader-accessibility.spec.ts`, `tests/e2e/reader-hotspots.spec.ts`, `tests/e2e/grown-ups.spec.ts`, `tests/unit/audio-ui.test.ts`, `tests/unit/reader-library-render.test.ts`, `tests/unit/painted-views.test.ts`, `tests/unit/motion-ui.test.ts` | covered |
| FR-7 | P1.T3, P2.T2, P2.T3 (`docs/accessibility.md`) | `tests/e2e/reader-accessibility.spec.ts`, `tests/e2e/reader-shell.spec.ts`, `tests/e2e/reader-hotspots.spec.ts`, `tests/e2e/grown-ups.spec.ts`, `tests/unit/grown-ups-view.test.ts` | covered |
| FR-8 | P1.T1, P2.T2, P3.T1, R1.T1 (`docs/accessibility.md`) | `tests/unit/accessibility-record.test.ts` (all 13 `Does Not Apply` rows validated with rationales) | covered |
| FR-9 | P3.T1, P3.T2, R1.T1 (`docs/accessibility.md`, `README.md`, `docs/reader-shell.md`, `docs/grown-ups.md`, plus `511a264` conductor docs) | `tests/unit/accessibility-record.test.ts`, `pnpm check:docs` (no in-app accessibility section added) | covered |
| FR-10 | P1.T2, P2.T3, P3.T3, R1.T1 (`tests/unit/*`, `tests/e2e/*`) | `pnpm verify:full` at `2a77ff8` (90.6% stmts, 28/28 visual baselines unchanged, `pnpm check:docs` pass) | covered |
| NFR-1 | P2.T1, P2.T2, P3.T3 | `pnpm test:visual` (28/28 unchanged at `2a77ff8`), `pnpm test:e2e` (`reader-painted-views`, `reader-motion`, `reader-narration`, `reader-hotspots`) | covered |
| NFR-2 | P1.T2, P3.T1, P3.T3 | `pnpm test:e2e` (Chromium + WebKit at `2a77ff8`) and RM-19 manual handoff in `docs/accessibility.md` (`tests/unit/accessibility-record.test.ts`) | covered |
| NFR-3 | Phases 1–3, R1 (`package.json` & lockfile untouched) | `tests/e2e/deploy-artifacts.spec.ts`, `tests/e2e/grown-ups.spec.ts`, `pnpm build` (JS 98.14 kB / CSS 7.46 kB gzip, 25 precache entries) | covered |
| NFR-4 | P2.T3, P3.T1, R1.T1 | `tests/unit/accessibility-record.test.ts`, `pnpm verify:full` at `2a77ff8`; WebKit compact-hotspot focus-scroll race resolved via `expect.poll` (`F2` resolved) | covered |
| NFR-5 | P3.T1, P3.T2, R1.T1 | `pnpm check:docs`, `tests/unit/accessibility-record.test.ts`; archive-breaking track links (`F1`), typo (`F3`), and route-count citations (`F4`) all resolved | covered |
| AC-1 | P1.T1, P1.T3, P3.T1, R1.T1 | `docs/accessibility.md`, `tests/unit/accessibility-record.test.ts`, `pnpm check:docs` | covered |
| AC-2 | P2.T1, P2.T2, P2.T4 | `docs/accessibility.md` findings resolutions + Phase 2 regression tests (`verification/phase-2.md`) | covered |
| AC-3 | P1.T2, P2.T3, P3.T3, R1.T1 | `pnpm test:e2e` Chromium + WebKit at `2a77ff8` across `reader-accessibility.spec.ts`, `grown-ups.spec.ts`, `painted-cover.spec.ts` | covered |
| AC-4 | P2.T1, P2.T3, R1.T1 | `tests/e2e/reader-accessibility.spec.ts`, `tests/e2e/reader-shell.spec.ts`, `tests/e2e/grown-ups.spec.ts`, `tests/unit/reader-input.test.ts` | covered |
| AC-5 | P2.T2, P2.T3, R1.T1 | `tests/e2e/reader-accessibility.spec.ts`, `tests/e2e/grown-ups.spec.ts`, `tests/unit/painted-hotspot.test.ts` | covered |
| AC-6 | P2.T1, P2.T3 | `tests/e2e/reader-accessibility.spec.ts`, `tests/e2e/reader-hotspots.spec.ts`, `tests/unit/audio-ui.test.ts`, `tests/unit/reader-library-render.test.ts`, `tests/unit/painted-views.test.ts`, `tests/unit/motion-ui.test.ts` | covered |
| AC-7 | P2.T2, P2.T3, P3.T1 | `tests/e2e/reader-accessibility.spec.ts`, `tests/unit/grown-ups-view.test.ts`, `tests/unit/accessibility-record.test.ts` | covered |
| AC-8 | P3.T1, P3.T2, R1.T1 | `tests/unit/accessibility-record.test.ts`, `pnpm check:docs` (archive-safe references), diff inspection (no in-app accessibility section) | covered |
| AC-9 | P3.T3, R1.T1 | `pnpm verify:full` at `2a77ff8` (`verification/phase-R1.md`, `verification/phase-3.md`, `verification/integrated.md`) | covered |

## Findings

### Critical

- none

### High

- none

### Medium

- none

### Low

- none

### Resolved

- **F1 (Medium — Resolved in Round 2, commit `2a77ff8`) — Relative Markdown links to `conductor/tracks/20261221-wcag-22-aa-audit/` will break `pnpm check:docs` on track archive**
  - **File:** `docs/accessibility.md:41-42` (also lines 453 and 461; previously lines 41–42, 450, 458)
  - **Resolution:** All four Markdown links to `../conductor/tracks/20261221-wcag-22-aa-audit/verification/phase-{1,2}.md` were converted to inline code spans (`conductor/tracks/20261221-wcag-22-aa-audit/verification/phase-1.md` and `phase-2.md`), matching the existing `phase-3.md` and `verification/` references. Confirmed via repo-wide check under `docs/` and `README.md` that no Markdown link points to an unarchived `conductor/tracks/` path; `pnpm check:docs` passes (35 files / 505 links / 0 issues).
  - **Requirement:** NFR-5, AC-8

- **F2 (Medium — Resolved in Round 2, commit `2a77ff8`) — Synchronous post-Tab viewport-bounds read races WebKit focus-scroll in the compact-hotspot E2E test**
  - **File:** `tests/e2e/reader-accessibility.spec.ts:1208-1246`
  - **Resolution:** Replaced the synchronous single `page.evaluate` viewport-bounds check with `await expect.poll(...)` waiting for the focused hotspot's `getBoundingClientRect()` to settle inside the viewport (`top >= -1`, `bottom <= window.innerHeight + 1`, `left >= -1`, `right <= window.innerWidth + 1`), while preserving `await expect(button, context).toBeFocused()`, the solid `>= 3px` non-transparent focus outline assertions, and keyboard Enter activation. Verified passing on Chromium and WebKit in targeted and full `pnpm verify:full` runs (`verification/phase-R1.md`).
  - **Requirement:** NFR-4, AC-4, AC-5

- **F3 (Low — Resolved in Round 2, commit `2a77ff8`) — Duplicate word in WCAG 3.2.6 rationale**
  - **File:** `docs/accessibility.md:435` (previously line 432)
  - **Resolution:** Replaced `consistently consistently placed` with `consistently placed` in the 3.2.6 Consistent Help row; verified no remaining duplicates under `docs/`.
  - **Requirement:** NFR-5

- **F4 (Low — Resolved in Round 2, commit `2a77ff8`) — Inaccurate route-count citation for the named-region E2E test**
  - **File:** `docs/accessibility.md:323-325` and `docs/accessibility.md:415` (previously lines 322 and 412)
  - **Resolution:** Updated both references to state that `tests/e2e/reader-accessibility.spec.ts` ("names every reader view as a labelled region landmark") asserts the 12 `.reader-view` routes (library, cover, pages 1–8, end, not-found), while `/grown-ups` (`.grown-ups-view`) is covered by `tests/e2e/grown-ups.spec.ts`.
  - **Requirement:** NFR-5, AC-1

- **F5 (Low — Resolved in Round 2, commit `2a77ff8`) — Outdated helper name `expectBlockingAxeViolations` after expanding axe checks to all impacts**
  - **File:** `tests/e2e/grown-ups.spec.ts:30` (call sites lines 255 and 273)
  - **Resolution:** Renamed helper to `expectNoWcagAxeViolations` and updated both call sites; confirmed no remaining code references to `expectBlockingAxeViolations`.
  - **Requirement:** FR-3

## Overrides

- none

## Plan compliance

- All 3 planned implementation phases (`Phase 1`–`Phase 3`) and review-fix phase (`Phase R1`) in `plan.md` are `verified` with recorded `Result`, `Checkpoint` (`1ed54ac`, `1fad85a`, `8b7cb8a`, `2a77ff8`), and `Evidence` (`phase-1.md`, `phase-2.md`, `phase-3.md`, `integrated.md`, `phase-R1.md`).
- All 24/24 planned tasks and subtasks across Phases 1–3 plus `R1.T1` in Phase R1 are marked `[x]` and backed by committed code, tests, docs, and verification artifacts; no task was silently dropped.
- Every changed non-Conductor file falls within the union of the phases' `Touches`:
  - `tests/e2e/painted-cover.spec.ts` was outside Phase 1's narrower `tests/e2e/reader-*.spec.ts` wildcard, was reported and accepted as the smallest necessary deviation in `phase-1.md`, and is also covered by Phase 2 (`tests/e2e/**`) and Phase 3 (`tests/**`).
  - During Phase 3 rework, `conductor/product.md`, `conductor/product-guidelines.md`, and `conductor/tech-stack.md` (listed in Phase 3 `Touches`) were restored to phase base by the subagent per conductor state-ownership rules and subsequently committed by the primary agent in `511a264` (`docs(conductor): Synchronize docs for track '20261221-wcag-22-aa-audit'`).
  - Phase R1 (`2a77ff8` + state commit `891f149`) touched only its declared `Touches` (`docs/accessibility.md`, `tests/e2e/reader-accessibility.spec.ts`, `tests/e2e/grown-ups.spec.ts`, `conductor/tracks/20261221-wcag-22-aa-audit/verification/phase-R1.md`) plus primary-owned Conductor state (`plan.md`, `metadata.json`). No runtime code, dependency, or visual baseline changed in Phase R1.

## Out of scope

- Real assistive-technology and hardware QA (VoiceOver macOS/iOS, NVDA/JAWS Windows, TalkBack Android, physical keyboard/switch/touch, real browser 200%/400% zoom and OS text size, hardware audio/pronunciation/reduced-motion, calibrated display contrast over painted art) — explicitly handed off to RM-19 in `docs/accessibility.md`.
- Future PWA install/update UI and offline narration precaching (RM-16).
- Whole-book final art approval (RM-13) and narration voice listening approval.
- Pre-existing `oxlint` warnings in untouched test files (`tests/e2e/reader-motion.spec.ts`, `tests/e2e/reader-shell.spec.ts`, `tests/unit/cue-audio.test.ts`, etc.).

## Debt

- None from this review (`F1`–`F5` all resolved in Phase R1).
- Product/design decisions accepted within the audit (compact phone calm metadata line hidden visually while retained in accessible name/pressed state; `For grown-ups` entry links restricted to Library/Cover/End) and RM-19 manual real-AT/hardware QA remain tracked in `docs/accessibility.md`.

## Doc sync

`none` — no additional post-review documentation changes were required. The review-fix docs edit (`docs/accessibility.md` archive-safe links) was committed in `2a77ff8`, and the pre-review Conductor doc sync (`conductor/product.md`, `conductor/product-guidelines.md`, `conductor/tech-stack.md`) was committed in `511a264`. `pnpm check:docs` and the accessibility record unit test were re-run after the review fixes and passed.

## History

| Round | Verdict | Critical | High | Medium | Low | Fixed |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | PASS WITH FINDINGS | 0 | 0 | 2 | 3 | 0 |
| 2 | PASS | 0 | 0 | 0 | 0 | 5 |
