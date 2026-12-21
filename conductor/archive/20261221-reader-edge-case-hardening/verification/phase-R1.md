# Phase R1 Verification - Reader edge-case hardening

- Track: 20261221-reader-edge-case-hardening - Harden reader edge cases and reconcile roadmap debt
- Phase: R1 - Review-fix hardening from the phase-4 review
- Date: 2026-12-21
- Branch: feat/20261221-reader-edge-case-hardening
- Base commit: e78397fa1de2afd8ef96310a5ab393ecadb376db
- Task head commit: 387bc30 (`fix(reader): resolve phase R1 review findings`); evidence committed separately.
- Result: verified

## Primary verification

- Command: `pnpm verify:full`
- Exit code: 0
- Result: passed (format, lint, check, unit/coverage, asset/content/docs validators, build, performance, E2E across Chromium/WebKit/Firefox, and Chromium visual baselines all completed cleanly; full log captured at `.conductor/evidence/phase-R1-verify-full.log`)

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| Format | `pnpm format:check` | 0 | All matched files use the correct format. |
| Lint | `pnpm lint` | 0 | oxlint completed with no errors and zero warnings in touched files; remaining warnings are pre-existing in unrelated test files. |
| Type/Svelte check | `pnpm check` | 0 | svelte-check found 0 errors and 0 warnings. |
| Unit + coverage | `pnpm test:coverage` | 0 | 50 files / 669 tests passed; coverage 91.09% statements, 85.73% branches, 91.16% functions, 91.18% lines. |
| Asset validation | `pnpm validate:assets` | 0 | 8/8 asset checks OK (tokens, art-tokens, art-plates, painted-art, manifest, icons, fonts, licenses). |
| Painted art optimization check | `pnpm optimize:art:check` | 0 | Passed; all painted art WebPs match their masters. |
| Content validation | `pnpm validate:content` | 0 | 1 story manifest validated (stories/tortoise-and-hare/book.json). |
| Docs check | `pnpm check:docs` | 0 | 37 files checked, 601 links checked, 0 issues. |
| Build | `pnpm build` | 0 | Vite build succeeded; JS 373.57 kB / Vite gzip 103.04 kB (test-encoded 102,400 bytes, at the 102,400-byte budget); CSS 49.42 kB / gzip 8.62 kB; PWA precache 70 entries. |
| Performance | `pnpm test:perf` | 0 | 5/5 suites passed (cold library, first navigation, painted motion pacing, initial resources, story prefetch warm-up) with zero external requests and zero pre-gesture prefetch. |
| E2E | `pnpm test:e2e` | 0 | 653 passed, 16 skipped (documented Chromium-only service-worker/offline/update skips on WebKit/Firefox) across Chromium, WebKit and Firefox; includes the expanded notice-occlusion matrix, portrait history-navigation audio/focus guard, and delayed/interrupted route-transition test. |
| Visual | `pnpm test:visual` | 0 | 30/30 Chromium visual tests passed (44 committed snapshots); only the two painted-edge-state baselines were refreshed. |
| Primary | `pnpm verify:full` | 0 | Full chain passed: verify + perf + e2e + visual. |

## Findings

| ID | Severity | Resolution | Evidence |
| --- | --- | --- | --- |
| F1 | High | Removed the `.reader-stage` `z-index: 0` stacking trap; moved the painted-stage notice to a fixed, above-overlay safe zone; reserved bottom layout space via `.reader-view:has(.painted-stage__notice)` with compact-landscape adjustments so topbar, panel, caption, library cards and hotspots do not occlude the notice or Retry; added bounding-box non-overlap and `elementFromPoint` hit tests across four viewports and four painted views in loading, failure and retry states. | `src/styles/reader.css`; `tests/e2e/reader-edge-hardening.spec.ts`; refreshed `tests/visual/__screenshots__/reader-edge-states.spec.ts/painted-loading.png` and `painted-unavailable-retry.png`. |
| F2 | High | `syncNarrationForRoute` now stops beds/narration and returns before `playView`/`playPage` while portrait; `completeNavigation` skips scroll/focus and route-enter animation while portrait while still updating route, committed href, progress, narration sync and navigation-version guards; entering portrait clears `swipeStart` and `handlePointerUp` returns while portrait. Added E2E unlocking audio/Listen in landscape, navigating Back/Forward behind the portrait gate, asserting no new narration/bed starts, gate visible and gate heading focused, and landscape restoration. | `src/App.svelte`; `tests/e2e/reader-orientation.spec.ts` (`stops narration and bed playback when history navigates in portrait`). |
| F3 | Medium | Renamed `host.__decodeFailureAttempts` to `decodeFailureAttempts` in all occurrences in the edge-hardening E2E spec; zero lint warnings in touched files. | `tests/e2e/reader-edge-hardening.spec.ts`; final `pnpm lint` log. |
| F4 | Medium | Moved `attempted.add(resource.url)` to immediately before `fetcher(...)` after cache checks and the abort guard (keeping `inFlight` tracking and cached cleanup); added unit regression proving cancellation during cache checks does not poison `attempted` and a subsequent prefetch fetches the un-fetched URLs. | `src/lib/reader/prefetch.ts`; `tests/unit/reader-prefetch.test.ts` (`prefetches un-fetched URLs after cancel during cache checks`). |
| F5 | Medium | Added deterministic E2E for delayed and interrupted route loading: shell/main/heading stay visible with no error boundary, Back remains usable, interrupted page-4 load recovers, history Back/Forward restore loaded pages, axe clean and console clean across engines; corrected swapped FR-7/FR-8 and AC-7/AC-8 rows in phase-3 evidence and added the delayed/interrupted route case to FR-7. | `tests/e2e/reader-edge-hardening.spec.ts` (`delayed and interrupted route transitions never blank and keep controls usable`); `conductor/tracks/20261221-reader-edge-case-hardening/verification/phase-3.md`. |
| F7 | Medium | Synced active docs to delivered behavior: baseline count corrected to forty-four in tech-stack; accessibility/reader-shell description now states compact landscape (`@media (orientation: landscape) and (max-height: 480px)`) narrows the story panel to leave room beside the hotspot cue/target while bottom scroll-padding applies at `@media (max-width: 360px)`; corrected compact calm-toggle test name; credited loading/unavailable/retry states to `reader-edge-hardening.spec.ts`; accessibility evidence links updated through `phase-4.md` and `phase-R1.md`. | `conductor/tech-stack.md`; `docs/accessibility.md`; `docs/reader-shell.md`; `pnpm check:docs` 0 issues. |
| L1 | Low | Removed the dead exported `createPaintedArtState`/`settlePaintedArtLoad` module helpers and kept the component's live loading/loaded/failed/retry transitions in place; updated painted-stage unit coverage to assert the live transition and retry contracts instead of dead helpers. Bundle remains at the 102,400-byte JS gzip budget. | `src/components/reader/PaintedStage.svelte`; `tests/unit/painted-stage-states.test.ts`; build budget check. |
| L2 | Low | Added `image.decode` feature detection in `PaintedStage.svelte` with `if (typeof image.decode !== 'function') return settle(sceneKey, 'loaded');` before calling decode, plus unit coverage asserting the guard sits before `image.decode().then(` and preserves calm fallback behavior. | `src/components/reader/PaintedStage.svelte`; `tests/unit/painted-stage-states.test.ts`. |
| L3 | Low | Removed the duplicated `expect(paintedStage.content).toContain('type="button"');` assertion. | `tests/unit/reader-shell-discipline.test.ts`. |
| L4 | Low | Alphabetized `.error-boundary p` declarations and added the blank line before `.error-boundary > div`. | `src/styles/reader.css`. |

## Evidence paths

- `conductor/tracks/20261221-reader-edge-case-hardening/verification/phase-R1.md` - this evidence file.
- `.conductor/evidence/phase-R1-verify-full.log` - captured final `pnpm verify:full` output (gitignored local artifact; exit 0).
- `src/App.svelte` - F2 portrait narration/route/schema guards.
- `src/components/reader/PaintedStage.svelte` - L1 dead-helper removal and L2 decode feature detection.
- `src/lib/reader/prefetch.ts` - F4 attempted-set timing fix.
- `src/styles/reader.css` - F1 notice layering/layout reservation and L4 formatting.
- `tests/e2e/reader-edge-hardening.spec.ts` - F1 occlusion matrix, F3 rename, F5 delayed/interrupted route test.
- `tests/e2e/reader-orientation.spec.ts` - F2 portrait history navigation E2E.
- `tests/unit/painted-stage-states.test.ts` - L1/L2 live component transition and decode feature-detection coverage.
- `tests/unit/reader-prefetch.test.ts` - F4 cancellation regression.
- `tests/unit/reader-shell-discipline.test.ts` - L3 duplicate removal.
- `tests/visual/__screenshots__/reader-edge-states.spec.ts/painted-loading.png` - refreshed F1 loading baseline (83,686 bytes).
- `tests/visual/__screenshots__/reader-edge-states.spec.ts/painted-unavailable-retry.png` - refreshed F1 unavailable/retry baseline (425,718 bytes).
- `conductor/tracks/20261221-reader-edge-case-hardening/verification/phase-3.md` - F5 corrected FR/AC rows.
- `conductor/tech-stack.md`, `docs/accessibility.md`, `docs/reader-shell.md` - F7 documentation truth fixes.
- Task commit: `387bc30` (`fix(reader): resolve phase R1 review findings`); evidence committed separately.

## Deviations

- None. All edits stayed within the Phase R1 Touches list; no Conductor state files (`plan.md`, `spec.md`, metadata, tracks registry, index, review, pr) or unrelated product docs were modified. F6 remains primary-owned.

## Notes

- Baseline update: `painted-loading.png` was refreshed because the previous baseline had no visible notice and only passed within the 0.2% pixel tolerance, so the old visual lock did not prove the notice was unoccluded; `painted-unavailable-retry.png` was refreshed for the new notice layering/geometry. Both were regenerated with `node tests/visual/run.ts tests/visual/reader-edge-states.spec.ts --update-snapshots`; no other visual baseline changed.
- Bundle size: final built JavaScript is 102,400 gzip bytes (exactly within the `100 * 1024` budget in `tests/e2e/deploy-artifacts.spec.ts`; Phase 4 recorded 102,375 bytes). This was achieved by removing the dead state helpers (L1) and keeping the decode guard inline; Vite reports JS 373.57 kB / 103.04 kB display gzip and CSS 49.42 kB / 8.62 kB, precache 70 entries.
- Verification iterations: the first full run failed only the bundle budget at 102,462 bytes; after removing dead helpers and tightening the portrait narration branch it reached 102,400. The second full run passed all unit/perf/visual checks and exposed one Firefox-only console `Image corrupt or truncated` message from intentionally aborting a held in-flight image in the F1 matrix; the loading matrix now releases via `route.continue()` and waits for loaded recovery, and the F5 abort case filters that browser-generated abort noise alongside existing network-abort filters. The final `pnpm verify:full` exited 0.
- Chrome/WebKit/Firefox E2E total includes 16 documented skips for Chromium-only service-worker/offline/update automation; all reader edge-hardening, orientation, accessibility, motion, prefetch and painted-view tests ran on all three engines.
- Lint output contains pre-existing warnings in unrelated files (`audio-fixtures.ts`, `csp.spec.ts`, `reader-hotspots.spec.ts`, `pwa.spec.ts`, `check-docs.test.ts`, `cue-audio.test.ts`); touched files produce zero warnings.
