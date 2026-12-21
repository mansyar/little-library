# Review: Harden reader edge cases and reconcile roadmap debt

- **Track:** `20261221-reader-edge-case-hardening`
- **Type:** `feature`
- **Branch:** `feat/20261221-reader-edge-case-hardening`
- **Range:** `fda1f4bb2dbb0bf252b204bb5cb864cc72ec4ee9..dcd12561ad748f5702e80ed295186f4eac60967e`
- **Date:** `2026-12-21T04:11:45Z`
- **Verdict:** `BLOCK`

## Summary

Independent read-only review found two High blocking defects, five Medium findings, and four Low findings. Freshness was confirmed (`dcd1256..HEAD` non-conductor diff empty), so automated evidence reuses `verification/integrated.md` and `verification/phase-4.md` (`pnpm verify:full` exit 0). The blocking defects are (F1) the painted-stage loading/unavailable notice is trapped in `.reader-stage`'s `z-index: 0` stacking context and visually occluded behind foreground panels, and (F2) browser `popstate` navigation while the portrait rotate gate is active starts narration and focuses hidden `#reader-main`. The Medium findings cover four new lint warnings, a prefetch cancellation state bug, a missing direct E2E test for delayed/aborted route loading plus swapped evidence rows, missing plan Result/Checkpoint/Evidence fields, and doc-truth inaccuracies. All findings are assigned to Phase R1 review fixes.

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| test | `pnpm test` (via `pnpm verify:full`) | pass | `verification/phase-4.md`, `verification/integrated.md` |
| coverage | `pnpm test:coverage` (via `pnpm verify:full`) | pass | `verification/phase-4.md` (50 files / 668 tests, 91.09% statements) |
| lint | `pnpm lint` (via `pnpm verify:full`) | pass with 4 new warnings | `verification/phase-4.md`; F3 below |
| format | `pnpm format:check` (via `pnpm verify:full`) | pass | `verification/phase-4.md` |
| typecheck | `pnpm check` (via `pnpm verify:full`) | pass | `verification/phase-4.md` |
| validate_assets | `pnpm validate:assets` (via `pnpm verify:full`) | pass | `verification/phase-4.md` (8/8) |
| check_docs | `pnpm check:docs` (via `pnpm verify:full`) | pass | `verification/phase-4.md` (37 files / 601 links / 0 issues) |
| build | `pnpm build` (via `pnpm verify:full`) | pass | `verification/phase-4.md` (70 entries / 5,250,006 bytes) |
| perf | `pnpm test:perf` (via `pnpm verify:full`) | pass | `verification/phase-4.md` (5/5) |
| e2e | `pnpm test:e2e` (via `pnpm verify:full`) | pass | `verification/phase-4.md` (644 passed / 16 documented skips) |
| visual | `pnpm test:visual` (via `pnpm verify:full`) | pass | `verification/phase-4.md` (30/30, 44 snapshots) |

## Requirements

| ID | Implemented by | Verified by | Status |
| --- | --- | --- | --- |
| FR-1 | P2.T1–T2 (`prefetch.ts`, `App.svelte`) | `tests/unit/reader-prefetch.test.ts`, `tests/e2e/reader-prefetch.spec.ts` | partial (F4) |
| FR-2 | P3.T1 (`PaintedStage.svelte`, `reader.css`) | `painted-stage-states.test.ts`, `reader-edge-hardening.spec.ts`, visual baselines | partial (F1, L1, L2) |
| FR-3 | P3.T2 (`ErrorBoundary.svelte`, `main.ts`) | `error-boundary.test.ts`, `reader-edge-hardening.spec.ts` | covered |
| FR-4 | P1.T1 (`manifest.json`, `orientation-lock.ts`, `main.ts`) | `pwa-orientation-*` unit tests, `pwa-install.spec.ts` | covered |
| FR-5 | P1.T2 (`OrientationGate.svelte`, `App.svelte`) | `reader-orientation.spec.ts`, `reader-accessibility.spec.ts` | partial (F2) |
| FR-6 | P1.T3 (compact landscape `reader.css`) | `reader-orientation.spec.ts`, accessibility/responsive E2E | partial (F1 art-failure states) |
| FR-7 | P3.T3.2 (preserved routes/not-found/precache/CSP) | `reader-shell.spec.ts`, `pwa.spec.ts`, `csp.spec.ts`, `deploy-artifacts.spec.ts` | partial (F5) |
| FR-8 | P3.T3.1 (`audio-mix.ts` guards) | `audio-mix.test.ts`, `reader-edge-hardening.spec.ts` | covered |
| FR-9 | P4.T1 (`roadmap.md`) | Roadmap diff, `verification/phase-4.md` | covered |
| FR-10 | P4.T2 (archived metadata) | JSON validation, doctor output in `verification/phase-4.md` | covered |
| FR-11 | P4.T3 (docs/README/product docs) | `pnpm check:docs`, doc inspection | partial (F7) |
| NFR-1 | P2 performance thresholds unchanged | `pnpm test:perf` (5/5) | covered |
| NFR-2 | P1/P3 accessibility (`OrientationGate`, `PaintedStage`, `ErrorBoundary`) | Axe, focus, target, overflow E2E | partial (F1) |
| NFR-3 | P1–P4 (no new keys/deps/origins/telemetry) | `deploy-artifacts.spec.ts`, `csp.spec.ts`, `pwa.spec.ts` | covered |
| NFR-4 | P1–P3 feature detection | unit + three-engine E2E | partial (L2) |
| NFR-5 | P1–P4 full verification | `pnpm verify:full` | partial (F3) |
| NFR-6 | P4.T3 truth-sync, human gates pending | Stale-claim audit, doc inspection | covered |
| AC-1 | P2.T1–T3 next-page prefetch | prefetch unit/E2E/perf | partial (F4) |
| AC-2 | P3.T1 art failure recovery | PaintedStage unit/E2E/visual | partial (F1) |
| AC-3 | P3.T2 error boundary | boundary unit/E2E | covered |
| AC-4 | P1.T1 manifest/lock | orientation unit/E2E | covered |
| AC-5 | P1.T2 portrait gate | orientation/accessibility E2E | partial (F2) |
| AC-6 | P1.T3 landscape layouts | responsive/accessibility E2E | covered (normal/calm/narration/hotspot; F1 affects art-failure) |
| AC-7 | P3.T3.2 route/offline/CSP regressions | shell/pwa/csp/deploy/edge E2E | partial (F5) |
| AC-8 | P3.T3.1 audio degradation | audio-mix unit/E2E | covered |
| AC-9 | P4.T1 roadmap cleanup | roadmap diff, RM-20 link check | covered |
| AC-10 | P4.T2 archived metadata | JSON parse, doctor after | covered |
| AC-11 | P4.T3 docs sync | `pnpm check:docs`, doc inspection | partial (F7) |
| AC-12 | P1–P4 integrated gate | `pnpm verify:full` | partial (F1, F2, F3) |

## Findings

### Critical

- none

### High

- **F1 - Painted-stage loading/unavailable notice is trapped in `.reader-stage`'s `z-index: 0` stacking context and occluded behind foreground panels**
  - **File:** `src/components/reader/PaintedStage.svelte:102-118`, `src/styles/reader.css:46-52`, `src/styles/reader.css:2009-2031`, visual baselines `tests/visual/__screenshots__/reader-edge-states.spec.ts/painted-loading.png` and `painted-unavailable-retry.png`
  - **What:** `.painted-stage__notice` sits inside `.reader-stage` (`z-index: 0`), so its `z-index: 4` only orders it inside that stacking context and always paints behind `.reader-overlay`. In both committed baselines `.story-panel` occludes the centered notice and message; compact and centered-panel views have the same risk, including the Retry control.
  - **Why:** Violates FR-2, FR-6, NFR-2 (WCAG 2.4.11 Focus Not Obscured), AC-2; visual baselines lock in the occluded layout.
  - **Fix:** Layer the notice above `.reader-overlay` in an unoccluded safe zone clear of `.reader-topbar`, `.reader-panel`, and hotspots across `667×375`, `844×390`, `1024×768`, and `1280×800` on all painted views; conditionally reserve layout space if needed; regenerate the two baselines; add bounding-box non-overlap and `elementFromPoint` hit-test E2E coverage across sizes/views.
  - **Requirement:** FR-2, FR-6, NFR-2, AC-2
  - **Test gap:** `reader-edge-hardening.spec.ts:46-235` checks visibility only at 1280×800 page-3; no non-overlap, hit-test, compact, or cover/end/library coverage.
- **F2 - Browser history navigation (`popstate`) while portrait gate is shown starts narration playback and focuses hidden `#reader-main`**
  - **File:** `src/App.svelte:179-210`, `400-418`, `433-457`, `554-572`, `584-591`
  - **What:** `handlePopState` calls `completeNavigation(parsed, true)` without a portrait guard. If audio was unlocked in landscape and the reader rotates to portrait then triggers Back/Forward, `syncNarrationForRoute` calls `playView`/`playPage` behind the gate and `focusMainContent` targets hidden `#reader-main`. `swipeStart` is also not reset entering portrait and `handlePointerUp` lacks a portrait guard.
  - **Why:** Violates FR-5/AC-5 (narration pauses and underlying controls inert/unfocusable while gate shown).
  - **Fix:** In `syncNarrationForRoute` stop active beds/narration and return early while `portrait`; in `completeNavigation` skip focus-main and route enter animation while `portrait`; reset `swipeStart = null` on entering portrait and guard `handlePointerUp` on `portrait`; add E2E for Back/Forward in portrait after audio unlock.
  - **Requirement:** FR-5, AC-5
  - **Test gap:** `reader-orientation.spec.ts:298-319` covers ArrowRight in portrait but not `page.goBack()`/`popstate` after audio unlock.

### Medium

- **F3 - Four new `oxlint` warnings introduced in `tests/e2e/reader-edge-hardening.spec.ts`**
  - **File:** `tests/e2e/reader-edge-hardening.spec.ts:321-324`, `343`
  - **What:** `host.__decodeFailureAttempts` triggers four `eslint(no-underscore-dangle)` warnings.
  - **Why:** Violates NFR-5 (no new lint errors or warnings) and `code_styleguides/typescript.md:47`.
  - **Fix:** Rename to `decodeFailureAttempts` on lines 321, 322, 324, 343.
  - **Requirement:** NFR-5
  - **Test gap:** `pnpm lint` exits 0 on warnings; confirm zero warnings in touched files.
- **F4 - Prefetch cancellation during cache check permanently poisons the `attempted` set**
  - **File:** `src/lib/reader/prefetch.ts:319-344`
  - **What:** All candidate URLs are added to `attempted` before `checkCached()`/`fetcher()`. If `cancel()` occurs during the async cache check, cleanup removes `inFlight` but leaves `attempted`, so later visits skip the un-fetched URLs as `already-attempted`.
  - **Why:** Breaks rapid-navigation/abort prefetch contract in FR-1/AC-1 and spec edge cases.
  - **Fix:** Add URLs to `attempted` only immediately before invoking `fetcher(resource.url, ...)` after the aborted guard, or remove un-fetched candidate URLs from `attempted` in the abort path; add unit test that a later call after cancel-during-cache-check still prefetches.
  - **Requirement:** FR-1, AC-1
  - **Test gap:** `reader-prefetch.test.ts:407-431` cancels during `isCached` but never verifies a subsequent call can still prefetch.
- **F5 - Missing direct E2E verification for delayed/aborted route loading and swapped FR-7/FR-8 rows in `phase-3.md`**
  - **File:** `tests/e2e/reader-edge-hardening.spec.ts:407-422`, `conductor/tracks/20261221-reader-edge-case-hardening/verification/phase-3.md:41-42,47-48`
  - **What:** FR-7/AC-7/P3.T3.2 explicitly require delayed/aborted route handling coverage; current tests cover delayed/aborted painted art and prefetch but not delayed/aborted app route transitions. `phase-3.md` also swaps FR-7/FR-8 and AC-7/AC-8 descriptions.
  - **Why:** Leaves explicit coverage clause unverified and evidence table inaccurate.
  - **Fix:** Add E2E regression for delayed/aborted route loading/interrupted navigation proving the app never blanks and remains usable; correct swapped rows in `phase-3.md`.
  - **Requirement:** FR-7, AC-7
  - **Test gap:** No dedicated delayed/aborted route-loading E2E test.
- **F6 - `plan.md` omits `Result`, `Checkpoint`, and `Evidence` fields for all four verified phases**
  - **File:** `conductor/tracks/20261221-reader-edge-case-hardening/plan.md:10-86`, `metadata.json:25`
  - **What:** All phases show `Status: verified` and `[x]` tasks but no `Result`/`Checkpoint`/`Evidence` lines; `metadata.json.last_checkpoint` is prose `phase-4 verified` rather than a commit SHA.
  - **Why:** Fails plan-compliance contract in `conductor/workflow.md`.
  - **Fix:** Add `- **Result:** verified`, `- **Checkpoint:** <sha>`, `- **Evidence:** conductor/tracks/.../verification/phase-<n>.md` to Phases 1–4 (and Phase R1 when verified); align `metadata.json.last_checkpoint` to the verified checkpoint SHA.
  - **Requirement:** Plan compliance / workflow
  - **Test gap:** N/A (Conductor state metadata).
- **F7 - Documentation truth inaccuracies in Phase 4 synced docs**
  - **File:** `conductor/tech-stack.md:20` vs `:22`; `docs/accessibility.md:321-323`, `:487`, `:56`; `docs/reader-shell.md:92`
  - **What:** (1) tech-stack line 20 still says forty-two baselines while line 22/README say forty-four; (2) accessibility/reader-shell say `(orientation: landscape) and (max-height: 480px)` stacks the hotspot below with bottom scroll padding, but CSS narrows the panel to leave room beside it and bottom scroll-padding applies at `max-width: 360px`; (3) accessibility.md cites old renamed test name; (4) reader-shell credits loading/retry states to `reader-painted-views.spec.ts` instead of `reader-edge-hardening.spec.ts`, and accessibility.md evidence stops at `phase-3.md`.
  - **Why:** Violates FR-11/AC-11 truth-sync.
  - **Fix:** Correct all four inaccuracies so active docs match delivered CSS, baseline count, test names, spec files, and evidence through Phase R1.
  - **Requirement:** FR-11, AC-11
  - **Test gap:** `pnpm check:docs` checks links/anchors only.

### Low

- **L1 - Dead module-script state helpers in `PaintedStage.svelte`**
  - **File:** `src/components/reader/PaintedStage.svelte:1-20,35-45`, `tests/unit/painted-stage-states.test.ts:76-105`
  - **What:** `createPaintedArtState` and `settlePaintedArtLoad` are exported and tested but never called by the component, which duplicates transition logic inline; dead code consumes JS bytes against a 25-byte gzip headroom.
  - **Why:** Tests exercise unused code rather than live component transitions; adds bundle pressure.
  - **Fix:** Drive the component's state through the helpers or remove unused helpers and test the live component; verify bundle budget.
  - **Requirement:** FR-2, NFR-5
  - **Test gap:** Component live settle path is not directly tested.
- **L2 - `image.decode()` called without feature detection in `PaintedStage.svelte`**
  - **File:** `src/components/reader/PaintedStage.svelte:51-58`
  - **What:** Unconditional `image.decode()` in try/catch turns missing method into `failed` even when `naturalWidth > 0`.
  - **Why:** Conflicts with NFR-4 defensive browser-API feature detection.
  - **Fix:** Add `if (typeof image.decode !== 'function') return settle(sceneKey, 'loaded');` before calling decode; add unit coverage for missing decode.
  - **Requirement:** FR-2, NFR-4
  - **Test gap:** No unit test for missing `image.decode`.
- **L3 - Duplicate assertion in `tests/unit/reader-shell-discipline.test.ts`**
  - **File:** `tests/unit/reader-shell-discipline.test.ts:192-193`
  - **What:** `expect(paintedStage.content).toContain('type="button"');` duplicated on consecutive lines.
  - **Why:** Copy-paste test noise.
  - **Fix:** Remove duplicate line.
  - **Requirement:** NFR-5
  - **Test gap:** None.
- **L4 - CSS property ordering and rule spacing in `.error-boundary`**
  - **File:** `src/styles/reader.css:2079-2087`
  - **What:** Declarations in `.error-boundary p` are not alphabetical and no blank line before `.error-boundary > div`.
  - **Why:** Deviates from `code_styleguides/html-css.md:55,62` and surrounding style.
  - **Fix:** Alphabetize declarations and insert blank line before `.error-boundary > div`.
  - **Requirement:** Style guide compliance
  - **Test gap:** None.

## Overrides

- none

## Plan compliance

All 38 tasks across Phases 1–4 are checked and implemented; Phase 4 `conductor/**` edits are authorized by Touches and FR-9/FR-10/FR-11, not lifecycle-state violations. Findings F6 (missing Result/Checkpoint/Evidence fields), F5 (P3.T3.2 route-delay coverage gap plus swapped evidence rows), and F7 (doc truth) reduce compliance pending Phase R1.

## Out of scope

- None found. No changes to `package.json`, lockfile, `vite.config.ts`, `public/_headers`, performance thresholds, audio debt N1 (`resetBusGains`), or existing 42 visual baselines.

## Debt

- Tight production JS gzip headroom (`102,375` / `102,400` bytes, 25 bytes) — removing L1 dead helpers should restore margin without loosening budget; keep Phase R1 changes concise.
- Documented human gates remain pending and truthfully unclaimed: real-device/AT manual QA, narration voice approval, SFX/music listening approval, and single documented scaffold no-PR direct-merge doctor drift.

## Doc sync

`pending` - Phase R1 will update stale docs/evidence and then post-review sync will record final state.

## History

| Round | Verdict | Critical | High | Medium | Low | Fixed |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | BLOCK | 0 | 2 | 5 | 4 | 0 |
