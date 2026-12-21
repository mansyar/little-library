# Review: Harden reader edge cases and reconcile roadmap debt

- **Track:** `20261221-reader-edge-case-hardening`
- **Type:** `feature`
- **Branch:** `feat/20261221-reader-edge-case-hardening`
- **Range:** `fda1f4bb2dbb0bf252b204bb5cb864cc72ec4ee9..da03d09f7ae093f7a582e19b9b63694cb20758ca`
- **Date:** `2026-12-21T05:05:00Z`
- **Verdict:** `PASS WITH FINDINGS`

## Summary

Round 1 independent read-only review returned `BLOCK` (0 Critical, 2 High, 5 Medium, 4 Low). Phase R1 fixed F1–F7 and L1–L4 in commit `22313b66a0a944494628e566f6b738cd9a870372`; the plan Compliance fields (F6) were completed in `f67dc46`, and integrated verification was updated at `da03d09`.

A fresh read-only round 2 delta re-review confirmed every blocking Round 1 defect is fixed and the delta introduces no Critical or High defects. Verdict for round 2 is **PASS WITH FINDINGS**: 0 Critical, 0 High, 1 Medium (R2-F1: `.library-cards` stays absolute at `844×390` while the notice is shown and can clip above the viewport/overlap the wordmark), 3 Low (R2-L1 residual tech-stack parenthetical/spec attribution, R2-L2 residual AC-7/AC-8 evidence wording, R2-L3 checkbox count 54 vs 55). R2-L1-L3 are resolved in the post-review doc/state sync; R2-F1 was non-blocking and recorded as follow-up debt, then resolved after round 2 in the tower-directed rework commit `5f6eea22228cfabda0fcc662de7def3bc35179a3`, verified by a fresh `pnpm verify:full` exit 0 (see `verification/rework-R2F1.md`). A second tower-directed layout rework (`R2-F2`, commit `88b29ff500509e3bca120f1b79a4fca9ebc2c34d`) subsequently fixed default and painted-notice compact/short landscape library overlap/clipping, added cross-viewport layout/actionability E2E coverage, and refreshed PR media from the final build, verified by a fresh `pnpm verify:full` exit 0 (see `verification/rework-R2F2.md`). Freshness was confirmed: non-`conductor/` diff `22313b6..HEAD` is empty and `verification/phase-R1.md` records `pnpm verify:full` exit 0 on tree `22313b6`.

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| test | `pnpm test` (via `pnpm verify:full`) | pass | `verification/phase-R1.md`, `verification/integrated.md` |
| coverage | `pnpm test:coverage` (via `pnpm verify:full`) | pass | `verification/phase-R1.md` (50 files / 669 tests, 91.09% statements, 91.18% lines) |
| lint | `pnpm lint` (via `pnpm verify:full`) | pass | `verification/phase-R1.md` (zero warnings in touched files) |
| format | `pnpm format:check` (via `pnpm verify:full`) | pass | `verification/phase-R1.md` |
| typecheck | `pnpm check` (via `pnpm verify:full`) | pass | `verification/phase-R1.md` (0 errors, 0 warnings) |
| validate_assets | `pnpm validate:assets` (via `pnpm verify:full`) | pass | `verification/phase-R1.md` (8/8) |
| check_docs | `pnpm check:docs` (via `pnpm verify:full`) | pass | `verification/phase-R1.md` (37 files / 601 links / 0 issues); re-run after post-review doc sync |
| build | `pnpm build` (via `pnpm verify:full`) | pass | `verification/rework-R2F2.md` (70 precache entries / 5125.48 KiB; JS 102,400 / 102,400 bytes gzip budget; CSS 8.87 kB) |
| perf | `pnpm test:perf` (via `pnpm verify:full`) | pass | `verification/rework-R2F2.md` (5/5) |
| e2e | `pnpm test:e2e` (via `pnpm verify:full`) | pass | `verification/rework-R2F2.md` (656 passed / 16 documented skips) |
| visual | `pnpm test:visual` (via `pnpm verify:full`) | pass | `verification/rework-R2F2.md` (30/30, 44 snapshots; baselines unchanged) |

## Requirements

| ID | Implemented by | Verified by | Status |
| --- | --- | --- | --- |
| FR-1 | P2.T1–T2 (`prefetch.ts`, `App.svelte`); R1.T3 attempted-set fix | `tests/unit/reader-prefetch.test.ts`, `tests/e2e/reader-prefetch.spec.ts` | covered |
| FR-2 | P3.T1 (`PaintedStage.svelte`, `reader.css`); R1.T1 notice safe zone, R1.T4 cleanup | `painted-stage-states.test.ts`, `reader-edge-hardening.spec.ts`, visual baselines | covered (R2-F1 resolved in rework 5f6eea2) |
| FR-3 | P3.T2 (`ErrorBoundary.svelte`, `main.ts`) | `error-boundary.test.ts`, `reader-edge-hardening.spec.ts` | covered |
| FR-4 | P1.T1 (`manifest.json`, `orientation-lock.ts`, `main.ts`) | `pwa-orientation-*` unit tests, `pwa-install.spec.ts` | covered |
| FR-5 | P1.T2 (`OrientationGate.svelte`, `App.svelte`); R1.T2 portrait history/swipe guards | `reader-orientation.spec.ts`, `reader-accessibility.spec.ts` | covered |
| FR-6 | P1.T3 (compact landscape `reader.css`); R1.T1 safe zone; R2-F1 rework | `reader-orientation.spec.ts`, accessibility/responsive E2E, notice occlusion matrix | covered (R2-F1 resolved in rework 5f6eea2) |
| FR-7 | P3.T3.2 (preserved routes/not-found/precache/CSP); R1.T5 delayed/interrupted route E2E | `reader-shell.spec.ts`, `pwa.spec.ts`, `csp.spec.ts`, `deploy-artifacts.spec.ts`, `reader-edge-hardening.spec.ts` | covered |
| FR-8 | P3.T3.1 (`audio-mix.ts` guards) | `audio-mix.test.ts`, `reader-edge-hardening.spec.ts` | covered |
| FR-9 | P4.T1 (`roadmap.md`) | Roadmap diff, `verification/phase-4.md` | covered |
| FR-10 | P4.T2 (archived metadata) | JSON validation, doctor output in `verification/phase-4.md` | covered |
| FR-11 | P4.T3 (docs/README/product docs); R1.T5 + post-review doc sync | `pnpm check:docs`, doc inspection | covered |
| NFR-1 | P2 performance thresholds unchanged | `pnpm test:perf` (5/5) | covered |
| NFR-2 | P1/P3 accessibility (`OrientationGate`, `PaintedStage`, `ErrorBoundary`) | Axe, focus, target, overflow E2E | covered |
| NFR-3 | P1–P4 (no new keys/deps/origins/telemetry) | `deploy-artifacts.spec.ts`, `csp.spec.ts`, `pwa.spec.ts` | covered |
| NFR-4 | P1–P3 feature detection; R1.T4 `image.decode` guard | unit + three-engine E2E | covered |
| NFR-5 | P1–R1 full verification | `pnpm verify:full` | covered |
| NFR-6 | P4.T3 truth-sync, human gates pending | Stale-claim audit, doc inspection | covered |
| AC-1 | P2.T1–T3 next-page prefetch; R1.T3 | prefetch unit/E2E/perf | covered |
| AC-2 | P3.T1 art failure recovery; R1.T1 | PaintedStage unit/E2E/visual | covered |
| AC-3 | P3.T2 error boundary | boundary unit/E2E | covered |
| AC-4 | P1.T1 manifest/lock | orientation unit/E2E | covered |
| AC-5 | P1.T2 portrait gate; R1.T2 | orientation/accessibility E2E | covered |
| AC-6 | P1.T3 landscape layouts; R1.T1; R2-F1 rework | responsive/accessibility/occlusion E2E | covered (R2-F1 resolved in rework 5f6eea2) |
| AC-7 | P3.T3.2 route/offline/CSP regressions; R1.T5 | shell/pwa/csp/deploy/edge E2E | covered |
| AC-8 | P3.T3.1 audio degradation | audio-mix unit/E2E | covered |
| AC-9 | P4.T1 roadmap cleanup | roadmap diff, RM-20 link check | covered |
| AC-10 | P4.T2 archived metadata | JSON parse, doctor after | covered |
| AC-11 | P4.T3 docs sync; R1.T5 + post-review sync | `pnpm check:docs`, doc inspection | covered |
| AC-12 | P1–R1 integrated gate | `pnpm verify:full` | covered |

## Findings (Round 2 delta re-review)

### Critical

- none

### High

- none

### Medium

- **R2-F1 - `.library-cards` stays `position: absolute` at `844×390` when `.painted-stage__notice` is shown**
  - **File:** `src/styles/reader.css:2052-2067` (with `reader.css:614-626`, `1742-1751`)
  - **What:** At `844×390`, `@media (max-width: 767px)` does not match, so `.library-cards` keeps `position: absolute; bottom: 7rem`; the flex/scroll declarations have no effect. The ~400px card is placed around `y ≈ -122px..278px`, clipping above the viewport and painting over the `Little Library` heading (notice, Retry, and controls remain clickable and axe passes).
  - **Why:** Degrades the library loading/failure composition at required viewport `844×390`; non-blocking.
  - **Fix (follow-up):** Inside `@media (orientation: landscape) and (max-height: 480px)`, give `.reader-view:has(.painted-stage__notice) .library-cards` `bottom: auto; position: static; width: 100%` so it participates in the flex column and scrolls above the notice; extend `expectNoticeUnoccluded` to assert card/top clipping relative to wordmark.
  - **Requirement:** FR-2, FR-6, AC-2, AC-6
  - **Test gap:** `reader-edge-hardening.spec.ts:151-160` does not assert `.library-cards` vs `.library-wordmark` or `top >= 0` clipping.
  - **Resolution:** Fixed in post-archival rework commit `5f6eea22228cfabda0fcc662de7def3bc35179a3`: inside the compact-landscape media rule, `.reader-view:has(.painted-stage__notice) .library-cards` now uses `bottom: auto; position: static; width: 100%`, and `expectNoticeUnoccluded` asserts wordmark/cards/visible card stay inside the viewport without overlap or top clipping; fresh `pnpm verify:full` passed exit 0 (`verification/rework-R2F1.md`).

### Low

- **R2-L1 - Residual baseline-breakdown and spec-attribution inaccuracies in `conductor/tech-stack.md:20`**
  - **File:** `conductor/tech-stack.md:20`
  - **What:** Parenthetical lists `42` baselines while total is forty-four (omits two `tests/visual/reader-edge-states.spec.ts` baselines); loading/unavailable/retry E2E states still credited to `reader-painted-views.spec.ts`.
  - **Fix:** Add painted loading/unavailable/retry baselines to parenthetical and credit states to `tests/e2e/reader-edge-hardening.spec.ts` (resolved in post-review doc sync).
  - **Requirement:** FR-11, AC-11
- **R2-L2 - Minor AC-7/AC-8 wording mismatch in `verification/phase-3.md:47-48`**
  - **File:** `conductor/tracks/20261221-reader-edge-case-hardening/verification/phase-3.md:47-48`
  - **What:** `AC-8` still includes unknown-routes clause (AC-7) and `AC-7` omits unknown routes/delayed-interrupted route reference.
  - **Fix:** Move the unknown-route clause and `reader-edge-hardening.spec.ts` route-delay reference from AC-8 to AC-7 (resolved in post-review doc sync).
  - **Requirement:** FR-7, AC-7, AC-8
- **R2-L3 - Off-by-one task/checkbox count (`54` vs `55`)**
  - **File:** `metadata.json:22-23`, `plan.md:132`
  - **What:** Plan has 55 checked checkboxes (38 + 17 in R1), while metadata and summary report 54.
  - **Fix:** Update `54` to `55` in metadata and plan summary (resolved in post-review state sync).
  - **Requirement:** Plan compliance / workflow

## Round 1 findings disposition

| ID | Round 1 severity | Disposition | Evidence |
| --- | --- | --- | --- |
| F1 | High | Fixed | `.reader-stage` stacking trap removed; notice `position: fixed; z-index: 5` safe zone and `:has()` reservation (`reader.css:46-51`, `2008-2095`); 4×4 viewport/view non-overlap + `elementFromPoint` E2E; two baselines refreshed. Residual compact library card layout tracked as R2-F1. |
| F2 | High | Fixed | Portrait guards in `syncNarrationForRoute`, `completeNavigation`, `syncViewportOrientation`, `handlePointerUp` (`App.svelte:179-209`, `406-410`, `439-460`, `558-560`); portrait Back/Forward E2E in `reader-orientation.spec.ts:412-498`. |
| F3 | Medium | Fixed | Renamed `decodeFailureAttempts`; zero warnings in touched files. |
| F4 | Medium | Fixed | `attempted.add(resource.url)` moved immediately before `fetcher(...)` after abort guard; cancellation regression unit test `reader-prefetch.test.ts:433-476`. |
| F5 | Medium | Fixed (minor evidence wording residual R2-L2) | Delayed/interrupted route E2E `reader-edge-hardening.spec.ts:630-723`; FR/AC row swap corrected in `phase-3.md`; residual clause fixed in doc sync. |
| F6 | Medium | Fixed | `Result`/`Checkpoint`/`Evidence` added for Phases 1–4 and R1 (`plan.md`); `metadata.json.last_checkpoint` aligned to `22313b66a0a944494628e566f6b738cd9a870372`. |
| F7 | Medium | Fixed (minor tech-stack residual R2-L1) | Compact landscape/bottom scroll-padding wording, test name, spec attribution, and evidence links corrected in `docs/accessibility.md`, `docs/reader-shell.md`, `conductor/tech-stack.md`; residual fixed in doc sync. |
| L1 | Low | Fixed | Dead `createPaintedArtState`/`settlePaintedArtLoad` helpers removed; unit tests cover live component transitions. |
| L2 | Low | Fixed | `typeof image.decode !== 'function'` guard added before decode with unit coverage. |
| L3 | Low | Fixed | Duplicate assertion removed in `reader-shell-discipline.test.ts:192`. |
| L4 | Low | Fixed | `.error-boundary p` declarations alphabetized with blank line before `.error-boundary > div`. |

## Overrides

- none

## Plan compliance

Compliant. All 5 phases (Phases 1-4 and Phase R1) have `Result`, verified commit `Checkpoint`, and `Evidence`; all 55 plan checkboxes are checked and implemented; `metadata.json` progress/last_checkpoint updated. The post-review R2-F1 rework is recorded in a separate plan section and verification file without changing the tracked phase/task counts. Phase R1 guard note: `conductor/tech-stack.md` and `verification/phase-3.md` are explicitly listed in Phase R1 `Touches` and required by F5/F7, not lifecycle-state violations (primary owns plan/metadata). R2-L3 count corrected in post-review state sync; R2-F1 resolved in rework `5f6eea2`; R2-F2 recorded in its own post-review plan section and verification file (`verification/rework-R2F2.md`, checkpoint `88b29ff`) without changing the tracked phase/task counts.

## Out of scope

- None found. No changes to `package.json`, `pnpm-lock.yaml`, `vite.config.ts`, `public/_headers`, `tests/performance/budgets.ts`, audio debt N1 (`resetBusGains`), or the existing 42 visual baselines.

## Debt

- **No open review findings remain.** R2-F1 was resolved in post-archival rework commit `5f6eea22228cfabda0fcc662de7def3bc35179a3`, with fresh `pnpm verify:full` exit 0 (`verification/rework-R2F1.md`). R2-F2 (default compact/short landscape library overlap/clipping found during tower media review) was resolved in rework commit `88b29ff500509e3bca120f1b79a4fca9ebc2c34d` with cross-viewport E2E coverage and fresh `pnpm verify:full` exit 0 (`verification/rework-R2F2.md`).
- **Zero JS gzip headroom:** production JS test-encoded gzip is `102,400` / `102,400` bytes (0 bytes headroom); any JS addition will need trimming or documented budget review.
- Pending human gates remain truthfully unclaimed: real-device/AT manual QA, narration voice approval, SFX/music listening approval, and the single documented scaffold no-PR direct-merge doctor drift.

## Doc sync

`updated` - R2-L1/R2-L2/R2-L3 fixed and active docs/state refreshed in post-review sync; R2-F1 fixed and plan/verification/review/metadata evidence refreshed in post-archival rework (commit `5f6eea2`, full gate exit 0); R2-F2 fixed compact/short landscape default and notice library layout, refreshed E2E/doc truth/PR media and archive evidence (commit `88b29ff`, full gate exit 0), with manual QA and listening gates still explicitly pending.

## History

| Round | Verdict | Critical | High | Medium | Low | Fixed |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | BLOCK | 0 | 2 | 5 | 4 | 0 |
| 2 | PASS WITH FINDINGS | 0 | 0 | 1 | 3 | 11 |
