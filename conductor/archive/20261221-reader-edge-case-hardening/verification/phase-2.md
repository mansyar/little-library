# Phase 2 Verification — Next-page warm-up and performance discipline

- Track: 20261221-reader-edge-case-hardening — Harden reader edge cases and reconcile roadmap debt
- Phase: 2 — Next-page warm-up and performance discipline
- Date: 2026-12-21
- Branch: feat/20261221-reader-edge-case-hardening
- Base commit: dd2b41cecc6034286e80950d2f6b613859f887c7
- Task head commits: 5fea858 (P2.T1), c64528c (P2.T2)
- Result: verified

## Primary verification

- Command: `pnpm verify:full`
- Exit code: 0
- Result: passed (all verification layers completed cleanly)

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| Format | `pnpm format:check` | 0 | All matched files use the correct format (228 files). |
| Lint | `pnpm lint` | 0 | oxlint completed with pre-existing warnings only; no errors. |
| Type/Svelte check | `pnpm check` | 0 | svelte-check found 0 errors and 0 warnings. |
| Unit + coverage | `pnpm test:coverage` | 0 | 48 files / 659 tests passed; coverage 91.11% statements, 85.77% branches, 91.41% functions, 91.2% lines; `src/lib/reader/prefetch.ts` 95.14% statements / 84.03% branches / 100% functions / 95.04% lines. |
| Asset validation | `pnpm validate:assets` | 0 | 8/8 asset checks OK. |
| Painted art optimization check | `pnpm optimize:art:check` | 0 | All 11 painted art WebPs match their masters. |
| Content validation | `pnpm validate:content` | 0 | 1 story manifest validated. |
| Docs check | `pnpm check:docs` | 0 | 37 files checked, 599 links checked, 0 issues. |
| Build | `pnpm build` | 0 | Vite build succeeded; PWA precache 70 entries (5118.24 KiB), unchanged membership/budget. |
| Performance | `pnpm test:perf` (part of `verify:full` + 2 extra passes) | 0 | 5/5 passed on each of 3 passes; thresholds unchanged; zero pre-gesture prefetch/audio requests; warm-up 2 requests after gesture. |
| E2E | `pnpm test:e2e` | 0 | 617 passed, 16 skipped (documented WebKit/Firefox SW/offline/update skips), including 24 new prefetch tests across Chromium/WebKit/Firefox. |
| Visual | `pnpm test:visual` | 0 | 28/28 Chromium visual baselines passed with no baseline updates. |
| Primary | `pnpm verify:full` | 0 | Full chain passed: verify + perf + e2e + visual. |

## Performance measurements

Three synchronous `pnpm test:perf` runs (Chromium, 1280x800, Windows host; includes the `verify:full` run and two repeat passes):

| Suite | Pass 1 (`verify:full`) | Pass 2 | Pass 3 | Budget |
| --- | --- | --- | --- | --- |
| cold-library-load | LCP 136 ms, CLS 0.0008, longest long task 0 ms, pre-gesture prefetch 0 | LCP 144 ms, CLS 0.0008, longest long task 0 ms, pre-gesture prefetch 0 | LCP 212 ms, CLS 0.0008, longest long task 0 ms, pre-gesture prefetch 0 | LCP ≤ 2500 ms, CLS ≤ 0.05, long task ≤ 200 ms |
| first-library-to-story-navigation | paint LCP 43.4 ms, CLS delta 0, longest long task 0 ms | paint LCP 35.7 ms, CLS delta 0, longest long task 0 ms | paint LCP 36.2 ms, CLS delta 0, longest long task 0 ms | LCP ≤ 2500 ms, CLS ≤ 0.05, long task ≤ 200 ms |
| painted-motion-frame-pacing | p95 16.7 ms (121 frames, median 16.7 ms, max 16.8 ms), pre-gesture prefetch 0 | p95 16.7 ms (121 frames, median 16.7 ms, max 16.8 ms), pre-gesture prefetch 0 | p95 16.7 ms (121 frames, median 16.7 ms, max 16.8 ms), pre-gesture prefetch 0 | p95 ≤ 34 ms |
| initial-library-view-resources | 470,828 bytes (459.79 KiB), 7 requests, 0 audio requests, 0 pre-gesture prefetch, 0 external | 470,828 bytes (459.79 KiB), 7 requests, 0 audio requests, 0 pre-gesture prefetch, 0 external | 470,828 bytes (459.79 KiB), 7 requests, 0 audio requests, 0 pre-gesture prefetch, 0 external | ≤ 800 KiB (819,200 bytes), zero audio before gesture |
| story-page-prefetch-warm-up | LCP 88 ms, CLS 0.0028, longest long task 50 ms (1), 0 pre-gesture prefetch, 2 prefetch requests | LCP 100 ms, CLS 0.0038, longest long task 0 ms, 0 pre-gesture prefetch, 2 prefetch requests | LCP 104 ms, CLS 0.0028, longest long task 54 ms (1), 0 pre-gesture prefetch, 2 prefetch requests | LCP ≤ 2500 ms, CLS ≤ 0.05, long task ≤ 200 ms |

Environment notes: local Windows worktree; Playwright Chromium desktop profile at 1280x800; performance budget constants in `tests/performance/budgets.ts` were not changed. Frame pacing timer resolution yields 16.7 ms p95 on this host. Browser-generated "Failed to load resource" network console entries for deliberately failed/aborted warm-up requests are network-layer messages; application console errors and page errors remain empty.

## Acceptance criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| FR-1 | After story page paint + audio-unlocking gesture, warm only the next story page's painted WebP and first narration clip; skip cold library, pre-gesture/pre-paint, final story page, Save-Data, cached, and in-flight resources. | `src/lib/reader/prefetch.ts` (`planNextPagePrefetch`, `createNextPagePrefetcher`, `isSaveDataEnabled`, `waitForStoryPagePainted`), `src/App.svelte` lifecycle wiring, `tests/unit/reader-prefetch.test.ts` (32 tests), `tests/e2e/reader-prefetch.spec.ts` (8 tests x 3 engines). | passed |
| NFR-1 | Preserve initial performance budgets and keep initial library view free of audio/next-page prefetch before gesture. | `tests/performance/performance.spec.ts` passes all 5 tests over 3 passes; thresholds unchanged; initial bytes 459.79 KiB, zero pre-gesture prefetch/audio. | passed |
| NFR-3 | Preserve self-only CSP, no inline scripts, no new runtime deps/services/external origins/storage keys, precache unchanged. | `pnpm verify:full`: build precache 70 entries / 5118.24 KiB; `csp.spec.ts` and `pwa.spec.ts` passed across engines; no manifest/dependency/header/storage changes. | passed |
| AC-1 | Fresh browser context checks: at most one warm request per next-page resource, no cold `/` or pre-gesture prefetch, final-page guard, Save-Data suppression, cache/in-flight dedup, abort silence, usable navigation/playback after failure. | `tests/e2e/reader-prefetch.spec.ts` all 8 tests passed on Chromium/WebKit/Firefox (part of 617 passed E2E); `tests/unit/reader-prefetch.test.ts` passed. | passed |

## Evidence paths

- `.conductor/evidence/phase-2-verify-full.txt` — captured full `pnpm verify:full` output.
- `src/lib/reader/prefetch.ts` — pure planner/helper, prefetcher controller, paint waiter.
- `src/App.svelte` — post-gesture/post-paint wiring with route/unmount cancellation and failure swallowing.
- `src/lib/reader/index.ts` — barrel export for prefetch module.
- `tests/unit/reader-prefetch.test.ts` — unit coverage for guards, deduplication, cancellation, Save-Data, paint waiting.
- `tests/e2e/reader-prefetch.spec.ts` — fresh-context E2E coverage across all engines.
- `tests/performance/performance.spec.ts` — zero pre-gesture prefetch assertions and warm-up budget test.

## Deviations

None. All changes are within Phase 2 Touches.

## Notes

- Prefetch is gated on both a recorded user gesture and `audioSnapshot.unlocked` (derived boolean) so non-audio gestures such as Sound toggles or hotspot taps do not trigger warm-up and existing silent-audio-path tests remain untouched.
- Prefetcher keeps `attempted`/`in-flight` sets and aborts/cancels active work on route changes/unmount; failures are caught and never block navigation or playback.
- No product docs, conductor state files, thresholds, CSP, service-worker precache, or storage keys were changed.
