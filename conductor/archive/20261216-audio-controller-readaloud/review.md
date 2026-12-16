# Review: Reader Audio Controller & Read-Along

- **Track:** `20261216-audio-controller-readaloud`
- **Type:** feature
- **Branch:** `feat/20261216-audio-controller-readaloud`
- **Range:** `311a9bbeb86e20bad39c03740c31a3d2deab022a..d259eec`
- **Date:** `2026-12-16T14:10:03Z`
- **Verdict:** `PASS`

## Summary

Read-only review passed the track with no Critical, High, or Medium findings. RM-9 narration playback, read-along highlighting, Sound persistence, and reader lifecycle handling are implemented cohesively through typed `src/lib/reader/` modules, a single injectable native audio element, runes-based reader UI integration, centralized UI strings, token-only styling, and deterministic unit, E2E/axe, and visual tests. All FR-1..FR-10, NFR-1..NFR-6, and AC-1..AC-9 are covered by implementation and verification evidence.

Two Low documentation-only findings were raised at the initial verdict and resolved in review-fix round 1: a stale `+Infinity` comment in the highlight resolver and a deployment baseline-policy list that still named four baselines instead of the six now shipped. Neither affected functionality or review; final verdict is `PASS`. Final diff fits the union of plan `Touches` plus the reported and accepted deviations: Phase 2 `narration-ui.ts` helper/export and Phase 3 Sound accessible-name alignment in `NarrationControls.svelte`, `ui-strings.ts`, and `audio-ui.test.ts`. The worktree was clean and read-only compliance was confirmed after the reviewer returned.

## Verification

Freshness reuse applied: `verification/integrated.md` records `pnpm verify:full` passing at final Phase 3 checkpoint `e54c973` (integrated report committed at `b38f433`). `git diff --name-only b38f433..HEAD -- . ':!conductor'` is empty, so no application or test code changed after integrated verification; the reviewer did not rerun the fresh full suite.

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| verify (format, lint, typecheck, coverage, assets, content, docs, build) | `pnpm verify` | pass | `verification/phase-3.md`, included in `pnpm verify:full` at `e54c973` |
| coverage (unit) | `pnpm test:coverage` | pass; 20 files / 342 tests; 95.04% statements, 89.11% branches, 99.21% functions, 95.07% lines | `verification/phase-3.md`, `verification/integrated.md` |
| assets / content | `pnpm validate:assets`, `pnpm validate:content` | pass; 8/8 assets, 1 story | `verification/phase-3.md`, `verification/integrated.md` |
| docs | `pnpm check:docs` | pass; 39 files, 188 links, 0 issues at integrated verification; post-doc-sync check 27 files, 188 links, 0 issues | `verification/integrated.md`; doc-sync commit `d259eec` |
| build / PWA budgets | `pnpm build` (inside `pnpm verify:full`) | pass; 14 precache entries / 327.08 KiB, no narration MP3s; JS 65,630 B gzip, CSS 4,122 B gzip | `verification/phase-3.md`, `verification/integrated.md` |
| E2E | `pnpm test:e2e` | pass; 158 total, 155 passed, 3 Chromium-only skipped (WebKit) | `verification/phase-3.md`, `verification/integrated.md` |
| visual | `pnpm test:visual` | pass; 6/6 baselines | `verification/phase-3.md`, `verification/integrated.md` |

Review volume strategy: large diff (31 non-Conductor files, +4268/-52) reviewed by each phase checkpoint (`200732c`, `a925faa`, `e54c973`) plus cross-phase integration range `311a9bbe..d259eec`.

## Requirements

| ID | Implemented by | Verified by | Status |
| --- | --- | --- | --- |
| FR-1 | P1.T1 | `tests/unit/narration.test.ts`, `tests/unit/audio-ui.test.ts` | covered |
| FR-2 | P1.T2, P1.T3 | `tests/unit/audio.test.ts` | covered |
| FR-3 | P2.T1 | `tests/unit/audio-ui.test.ts`, `tests/e2e/reader-narration.spec.ts` | covered |
| FR-4 | P2.T1 | `tests/unit/audio-ui.test.ts`, `tests/e2e/reader-narration.spec.ts` | covered |
| FR-5 | P1.T2, P2.T2 | `tests/unit/audio.test.ts`, `tests/unit/audio-ui.test.ts`, `tests/e2e/reader-narration.spec.ts` | covered |
| FR-6 | P1.T4, P2.T2 | `tests/unit/sound-preference.test.ts`, `tests/unit/audio.test.ts`, `tests/e2e/reader-narration.spec.ts` | covered |
| FR-7 | P1.T3, P2.T3 | `tests/unit/audio.test.ts`, `tests/unit/audio-ui.test.ts`, `tests/e2e/reader-narration.spec.ts`, `tests/visual/reader-shell.spec.ts` | covered |
| FR-8 | P2.T1 | `tests/unit/audio.test.ts`, `tests/unit/audio-ui.test.ts`, `tests/e2e/reader-narration.spec.ts` | covered |
| FR-9 | P1.T2, P2.T2 | `tests/unit/audio.test.ts`, `tests/unit/audio-ui.test.ts`, `tests/e2e/reader-narration.spec.ts` | covered |
| FR-10 | P2.T2, P2.T4, P3.T2 | `tests/unit/audio-ui.test.ts`, `tests/e2e/reader-accessibility.spec.ts`, `tests/e2e/reader-shell.spec.ts` | covered |
| NFR-1 | P2.T1, P3.T4 | `verification/phase-3.md`, `verification/integrated.md`, `tests/e2e/reader-narration.spec.ts` | covered |
| NFR-2 | P3.T2 | `tests/e2e/reader-accessibility.spec.ts` | covered |
| NFR-3 | P3.T1, P3.T2 | `tests/e2e/reader-narration.spec.ts`, `tests/e2e/reader-accessibility.spec.ts` | covered |
| NFR-4 | P1.T1, P1.T4 | `tests/unit/narration.test.ts`, `tests/unit/sound-preference.test.ts`, `tests/unit/audio.test.ts` | covered |
| NFR-5 | P3.T5 | `docs/reader-shell.md`, `docs/audio/narration.md`, `pnpm check:docs` | covered |
| NFR-6 | P1.T1, P1.T2, P2.T5 | `tests/unit/narration.test.ts`, `tests/unit/audio.test.ts`, `tests/unit/audio-ui.test.ts`, coverage report | covered |
| AC-1 | P1.T1 | `tests/unit/narration.test.ts`, `tests/unit/audio-ui.test.ts` | covered |
| AC-2 | P1.T2, P1.T3 | `tests/unit/audio.test.ts` | covered |
| AC-3 | P2.T1, P3.T1 | `tests/e2e/reader-narration.spec.ts` | covered |
| AC-4 | P1.T4, P2.T2, P3.T1, P3.T3 | `tests/unit/audio.test.ts`, `tests/e2e/reader-narration.spec.ts`, `tests/visual/reader-shell.spec.ts` | covered |
| AC-5 | P2.T1, P3.T1 | `tests/unit/audio.test.ts`, `tests/e2e/reader-narration.spec.ts` | covered |
| AC-6 | P1.T2, P2.T2, P3.T1 | `tests/unit/audio.test.ts`, `tests/e2e/reader-narration.spec.ts` | covered |
| AC-7 | P2.T4, P3.T2 | `tests/e2e/reader-accessibility.spec.ts` | covered |
| AC-8 | P3.T4 | `verification/phase-3.md`, `verification/integrated.md` | covered |
| AC-9 | P3.T5 | `docs/reader-shell.md`, `docs/audio/narration.md`, `conductor/product.md`, `conductor/tech-stack.md`, `README.md`, `pnpm check:docs` | covered |

## Findings

### Critical

- none

### High

- none

### Medium

- none

### Low

- **F1 (reviewer R1) — Highlight resolver comment contradicts `+Infinity` clamping behavior**
  - **File:** `src/lib/reader/audio.ts:81`
  - **What:** The JSDoc says invalid or non-finite times clamp to the first word, but only `NaN` and values `<= firstWord.startMs` return 0; `Number.POSITIVE_INFINITY` returns the last word (asserted in `tests/unit/audio.test.ts`), while `NEGATIVE_INFINITY` returns the first.
  - **Why:** The comment misstates tested behavior; the behavior itself satisfies FR-7/NFR-4 boundary clamping.
  - **Fix:** Update the comment to state that `NaN` clamps to the first word and infinities clamp to their boundary words.
  - **Requirement:** FR-7, NFR-4
  - **Test gap:** none; `NaN`, `-Infinity`, and `+Infinity` are already covered.
  - **Status:** fixed in review-fix round 1 (`verification/phase-R1.md`).

- **F2 (reviewer R2) — Deployment visual-baseline policy still lists four baselines instead of six**
  - **File:** `docs/deployment.md:120`
  - **What:** The baseline list names only `library.png`, `cover.png`, `story-page.png`, and `end-page.png`, and line 138 says "The four reader-shell baselines", omitting the two new narration baselines `story-page-highlighted.png` and `story-page-sound-off.png`.
  - **Why:** `docs/reader-shell.md` and `conductor/tech-stack.md` now reference six baselines; a maintainer following the deployment policy could omit the two new snapshots when regenerating Linux-canonical baselines.
  - **Fix:** Update the baseline list/count and provenance note in `docs/deployment.md` to include the two new narration snapshots and this track's verification provenance.
  - **Requirement:** NFR-5 (documentation accuracy)
  - **Test gap:** none; documentation-only.
  - **Status:** fixed in review-fix round 1 (`verification/phase-R1.md`).

## Overrides

- none

## Plan compliance

- All three phases are verified with Result, Checkpoint, and Evidence recorded in `plan.md`: Phase 1 `200732c`, Phase 2 `a925faa`, Phase 3 `e54c973`.
- All 15 tasks are marked `[x]` and map to present implementation, tests, visual baselines, or docs.
- Diff stays inside the union of phase `Touches` plus reported/accepted deviations: Phase 2 new `src/lib/reader/narration-ui.ts` helper and barrel export; Phase 3 Sound accessible-name alignment in `src/components/reader/NarrationControls.svelte`, `src/lib/ui-strings.ts`, and `tests/unit/audio-ui.test.ts`.
- Conductor documentation updates (`product.md`, `tech-stack.md`, `product-guidelines.md`) are synchronized docs, not unreported application changes.

## Out of scope

- RM-16 production narration audio precaching/offline delivery scope remains deferred by product decision and is documented.
- Final narration voice/audition approval and real iPad Safari QA remain manual human gates.
- Post-narration auto-advance (RM-25), tap-any-word pronunciation/glossary (RM-26), motion/RM-10, hotspots/RM-11, and production art remain future roadmap work.

## Debt

- none

## Doc sync

`none` — post-review sync found no changes needed to `spec.md`, `tech-stack.md`, `product.md`, or `product-guidelines.md`; the documentation-only fix already updated `docs/deployment.md`, and Phase 3 sync documented the shipped narration contract.

## History

| Round | Verdict | Critical | High | Medium | Low | Fixed |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | PASS WITH FINDINGS -> PASS | 0 | 0 | 0 | 2 | 2 (F1, F2) |
