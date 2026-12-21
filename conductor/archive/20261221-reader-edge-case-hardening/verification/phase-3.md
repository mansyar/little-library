# Phase 3 Verification - Reader edge-case hardening

- Track: 20261221-reader-edge-case-hardening - Harden reader edge cases and reconcile roadmap debt
- Phase: 3 - Reader edge-case hardening (painted loading/retry, top-level error boundary, audio failure audit, regression coverage)
- Date: 2026-12-21
- Branch: feat/20261221-reader-edge-case-hardening
- Base commit: 3a413dd
- Task head commits: 88eb3aa (P3.T1/P3.T2/P3.T3 UI + coverage), 095e98e (P3.T3 audio mix guards)
- Result: verified

## Primary verification

- Command: `pnpm verify:full`
- Exit code: 0
- Result: passed (all verification layers completed cleanly; full log captured in `.conductor/evidence/phase-3-verify-full.log`)

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| Format | `pnpm format:check` | 0 | All matched files use the correct format (235 files). |
| Lint | `pnpm lint` | 0 | oxlint completed with no errors and warnings only (pre-existing warnings plus non-fatal init-script naming warnings in the new E2E spec). |
| Type/Svelte check | `pnpm check` | 0 | svelte-check found 0 errors and 0 warnings. |
| Unit + coverage | `pnpm test:coverage` | 0 | 50 files / 668 tests passed; coverage 91.09% statements, 85.73% branches, 91.16% functions, 91.18% lines. |
| Asset validation | `pnpm validate:assets` | 0 | 8/8 asset checks OK (tokens, art-tokens, art-plates, painted-art, manifest, icons, fonts, licenses). |
| Painted art optimization check | `pnpm optimize:art:check` | 0 | All 11 painted art WebPs match their masters. |
| Content validation | `pnpm validate:content` | 0 | 1 story manifest validated. |
| Docs check | `pnpm check:docs` | 0 | 37 files checked, 599 links checked, 0 issues. |
| Build | `pnpm build` | 0 | Vite build succeeded; JS 373.49 kB / gzip 103.01 kB (test gzip 102375 bytes, within 102400 byte budget); PWA precache 70 entries (5123.13 KiB), within 5.5 MiB budget. |
| Performance | `pnpm test:perf` | 0 | 5/5 performance suites passed (cold library load, first navigation, painted motion pacing, initial library resources, story-page prefetch warm-up). |
| E2E | `pnpm test:e2e` | 0 | 644 passed, 16 skipped. Skips are the documented Chromium-only service-worker/offline/update cases explicitly skipped on WebKit/Firefox; Chromium offline deep links and offline narration/bed replay passed. New `reader-edge-hardening.spec.ts` passed all 9 tests on Chromium, WebKit and Firefox (27/27). |
| Visual | `pnpm test:visual` | 0 | 30/30 Chromium visual baselines passed; only two intentional new loading/unavailable-retry baselines added. Existing baselines unchanged. |
| Primary | `pnpm verify:full` | 0 | Full chain passed: verify + perf + e2e + visual. |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| FR-2 | Painted art shows calm accessible loading and friendly unavailable states, with Retry recovery on load/abort/decode failure and the calm token/paper fallback preserved; no blank stage or focus trap. | `src/components/reader/PaintedStage.svelte`; `src/styles/reader.css`; `tests/unit/painted-stage-states.test.ts`; `tests/e2e/reader-edge-hardening.spec.ts` (slow, aborted, missing, decode-failing, retry success, persistent failure); `tests/visual/reader-edge-states.spec.ts`. | passed |
| FR-3 | Top-level error boundary catches unexpected render failures with calm heading/message, Reload, Back to library, heading focus, loop-safe local-only logging, and no network/telemetry. | `src/components/reader/ErrorBoundary.svelte`; `src/main.ts` wrapping the mounted app; `tests/unit/error-boundary.test.ts`; `tests/e2e/reader-edge-hardening.spec.ts` (deep-route deterministic trigger, Reload, Back to library, focus, local console only, zero external requests). | passed |
| FR-7 | Unknown stories/pages/paths keep not-found with Back to library; delayed/aborted routes remain usable; offline deep links/audio replay work; CSP stays self-only with zero external origins; service-worker skips are explicit. | Existing `reader-shell.spec.ts`, `reader-prefetch.spec.ts`, `pwa.spec.ts`, `csp.spec.ts` passed in full E2E; new `reader-edge-hardening.spec.ts` unknown-route and delayed/interrupted route-transition cases; 16 explicit skips recorded for WebKit/Firefox SW/offline/update tests. | passed |
| FR-8 | Narration failures remain retryable; ambience/music/hotspot cue load/play/decode failures stay silent with no console errors, unhandled rejections, stuck controls or blocked navigation. | `src/lib/reader/audio-mix.ts` promise guards; existing `audio.ts`/`cue-audio.ts` failure handling audited; `tests/unit/audio-mix.test.ts` (throwing/resuming state getter and load rejection guards); `tests/e2e/reader-edge-hardening.spec.ts` (bed decode failure, cue create failure); existing `reader-audio-mix.spec.ts`, `reader-narration.spec.ts`, `reader-hotspots.spec.ts` passed in full E2E. | passed |
| NFR-2 | Zero serious/critical axe violations, visible focus, 64px targets and calm-mode equivalence across new states. | `tests/e2e/reader-edge-hardening.spec.ts` runs AxeBuilder (WCAG 2.2 AA) on slow loading, unavailable/retry, decode failure, error boundary; `expectMinimumTargetSizes`; focus checks; full `reader-accessibility.spec.ts` passed in full E2E. | passed |
| NFR-3 | Self-only CSP, no new dependencies/origins/storage keys/telemetry, precache remains 70 entries within 5.5 MiB. | `pnpm verify:full`: build precache 70 entries / 5123.13 KiB; `deploy-artifacts.spec.ts` gzip and precache budgets passed; `csp.spec.ts`, `pwa.spec.ts` passed; no dependency, header, manifest, CSP, precache config or storage-key changes. | passed |
| AC-2 | Slow/aborted/missing/decode-failing painted art states, Retry recovery, persistent-failure calm messaging, clean consoles/focus/axe, and intentional visual baselines only for new states. | `tests/e2e/reader-edge-hardening.spec.ts`; `tests/unit/painted-stage-states.test.ts`; `tests/visual/reader-edge-states.spec.ts` with `painted-loading.png` and `painted-unavailable-retry.png`; all 30 visual tests pass. | passed |
| AC-3 | Safe deterministic error-boundary trigger from a deep route; Reload and Back to library recover; fallback heading focused; local-only logging; zero telemetry/external requests; zero serious/critical axe. | `tests/e2e/reader-edge-hardening.spec.ts` error-boundary tests; `tests/unit/error-boundary.test.ts` (SSR throwing child, logger dedupe/cap/throw-safety, local-only source checks). | passed |
| AC-7 | Unknown stories/pages/paths keep not-found with Back to library; delayed/interrupted routes remain usable; Chromium offline deep-link and audio replay stay within the 70-entry / 5.5 MiB precache; CSP is self-only with zero external-origin requests; intentional service-worker skips are explicit. | Full E2E: `reader-shell.spec.ts` unknown/deep-link and `reader-edge-hardening.spec.ts` unknown-route and delayed/interrupted route-transition cases passed; `pwa.spec.ts` precache policy and Chromium offline deep-link/audio replay tests passed; `csp.spec.ts` self-only CSP and zero violations passed; 16 skipped entries are the documented WebKit/Firefox SW/offline/update skips. | passed |
| AC-8 | Bed/cue failure regressions stay silent; blocked/missing narration retries via Listen. | `tests/e2e/reader-edge-hardening.spec.ts` bed/cue failure tests; existing `reader-narration.spec.ts` blocked/missing retry and `reader-hotspots.spec.ts` missing/throwing audio passed in full E2E. | passed |

## Evidence paths

- `.conductor/evidence/phase-3-verify-full.log` - captured full `pnpm verify:full` output (gitignored evidence artifact).
- `src/components/reader/PaintedStage.svelte` - calm loading/unavailable/Retry state machine and token fallback rendering.
- `src/components/reader/ErrorBoundary.svelte` - top-level recoverable boundary with local-only bounded logger.
- `src/main.ts` - mounts the app inside `ErrorBoundary`.
- `src/components/reader/LibraryView.svelte` - marks embedded cover art decorative so notices do not pollute the enclosing link.
- `src/lib/ui-strings.ts` - central painted loading/unavailable/retry and error-boundary copy.
- `src/styles/reader.css` - token-only notice, retry visibility and error-boundary styles.
- `src/lib/reader/audio-mix.ts` - guards rejected resume/load promises.
- `tests/unit/painted-stage-states.test.ts` - pending/loaded/failed/retry state and source contracts.
- `tests/unit/error-boundary.test.ts` and `tests/unit/fixtures/` - boundary SSR fallback, safe-child passthrough, logger and local-only contracts.
- `tests/unit/audio-mix.test.ts` - audio mix resume/load rejection guards.
- `tests/e2e/reader-edge-hardening.spec.ts` - 9 cross-engine E2E/axe/failure regressions.
- `tests/visual/reader-edge-states.spec.ts` and `tests/visual/__screenshots__/reader-edge-states.spec.ts/` - two intentional new visual baselines (loading, unavailable/retry).

## Deviations

- `src/components/reader/LibraryView.svelte` - one-line change outside the original Touches list: passes `decorative` to the embedded library-card `PaintedStage` so the loading status/Retry control is not rendered inside the enclosing library-card link. Without this, the link's accessible name and text changed during loading and a failed cover could nest an interactive button inside a link.

## Notes

- PaintedStage keeps the fallback token/paper stage and calm/reduced-motion freezing; loading shows a status notice and the Retry button is hidden by CSS until the failed state, so no interactive control is exposed during loading.
- ErrorBoundary uses Svelte 5's `<svelte:boundary>` with a calm heading/message, Reload, and plain Back to library link. Its logger deduplicates error objects with a WeakSet, caps entries, catches logger failures, and calls only `console.error` locally; no network, telemetry, or external origin is added.
- Audio audit confirmed existing guards in `audio.ts`, `audio-mix.ts` bed fetch/decode/start paths and `cue-audio.ts`; only `audio-mix.ts` needed extra promise rejection guards for `resumeContext()` / `loadAndStart()` and a throwing `context.state` getter. Beds and cues emit no user-facing failure notice, while narration keeps its existing retryable status/Listen behavior.
- `pnpm verify:full` passed with exit code 0 after two failed intermediate attempts that were fixed before the final verified run (the final run is the primary evidence). Existing visual baselines were not modified; only the two new edge-state baselines were added.
- No conductor state files, product docs, thresholds, CSP headers, precache policy, dependencies or storage keys were changed.
