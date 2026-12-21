# Runtime performance budgets and measurement

**Status:** committed and enforced in CI since the `20261221-launch-readiness-hardening`
track (Phase 2), and extended in `20261221-reader-edge-case-hardening` (Phase 2) with
post-gesture next-page prefetch assertions without changing any threshold or budget.
The thresholds below are the single source of truth in
[`tests/performance/budgets.ts`](../tests/performance/budgets.ts); this page records the
methodology, the committed local baseline and the governance rule for changes.

_Related docs: [Deployment and Operations Runbook](./deployment.md) ·
[Reader shell reference](./reader-shell.md) · [Accessibility conformance record](./accessibility.md) ·
[Project workflow](../conductor/workflow.md)_

## Committed budgets

Every threshold below is asserted by `pnpm test:perf` (`tests/performance/performance.spec.ts`)
against the built production preview.

| Metric / constant                                                         | Committed threshold                 | Scope                                                      |
| ------------------------------------------------------------------------- | ----------------------------------- | ---------------------------------------------------------- |
| Viewport (`PERFORMANCE_VIEWPORT`)                                         | `1280×800`                          | Every measurement                                          |
| Largest Contentful Paint (`LCP_BUDGET_MS`)                                | ≤ `2500` ms                         | Cold library load and first library → story route paint    |
| Cumulative Layout Shift (`CLS_BUDGET`)                                    | ≤ `0.05`                            | Cold library load and library → story navigation           |
| Longest main-thread task (`LONG_TASK_BUDGET_MS`)                          | ≤ `200` ms                          | Load and navigation                                        |
| Painted-motion frame pacing p95 (`PAINTED_MOTION_P95_BUDGET_MS`)          | ≤ `34` ms                           | Gentle painted motion (requestAnimationFrame interval p95) |
| Initial library-view encoded response bytes (`INITIAL_VIEW_BYTES_BUDGET`) | ≤ `800 * 1024` bytes (`819,200` B)  | Cold `/` document + subresources, excluding audio          |
| Frame-pacing warm-up (`FRAME_PACING_WARMUP_MS`)                           | `500` ms                            | Before sampling painted-motion frames                      |
| Frame-pacing sampling window (`FRAME_PACING_WINDOW_MS`)                   | `2000` ms                           | Fixed window for painted-motion frames                     |
| Metrics settle window (`METRICS_SETTLE_MS`)                               | `250` ms                            | Quiet settle after load/route paint before reading metrics |
| Library route (`LIBRARY_ROUTE`)                                           | `/`                                 | Cold load and initial-view byte measurements               |
| Cover route (`COVER_ROUTE`)                                               | `/stories/tortoise-and-hare`        | Route-transition target                                    |
| Story page motion route (`STORY_PAGE_MOTION_ROUTE`)                       | `/stories/tortoise-and-hare/page-3` | Painted-motion frame-pacing measurement                    |

### Harness assertions (not thresholds)

The same suite also enforces invariants that never relax into thresholds:

- **No audio before a user gesture:** zero audio requests before the first user gesture
  (the audio stub records an empty `srcHistory` and zero `play()` calls).
- **No prefetch before a user gesture:** zero next-page prefetch requests before the first
  audio-unlocking gesture. After a story page has painted and a gesture has unlocked audio,
  the reader warms at most two same-origin resources — the next page's painted WebP and its
  first narration clip — one fetch per resource, skipped on the final page, Save-Data,
  cached/in-flight resources or missing/unknown pages, cancelled on route change/unmount,
  and failures are swallowed silently. `tests/e2e/reader-prefetch.spec.ts` covers the full
  gating matrix; the performance suite asserts the cold-library zero-request state and the
  two-request post-gesture warm-up.
- **Self-only network:** zero external-origin requests during any measurement.
- **No retries:** Playwright `retries: 0` for deterministic budget failures.
- **Owned server:** the harness starts its own production preview build on port `4175`
  (`reuseExistingServer: false`) so a stale preview cannot affect results.

## Measurement methodology

- **Runtime:** Chromium (`@playwright/test` 1.66.0, headless) on a Windows workstation
  (`Node v24.22.2`) for the recorded local baseline; CI runs the same test on
  `ubuntu-latest` in the `performance` job with Playwright Chromium installed.
- **Build under test:** `pnpm test:perf` runs `tests/performance/run.ts`, which rebuilds
  the production app (`pnpm build`) and serves it through the owned preview webServer on
  port `4175`. It never measures the dev server.
- **Viewport:** `1280×800` (`PERFORMANCE_VIEWPORT`), the tablet-landscape reference.
- **Fresh context per measurement:** each metric opens a new browser context so cache,
  service worker, layout state and timers do not leak between measurements.
- **Fonts loaded:** each measurement waits for `document.fonts.ready` before sampling.
- **Audio stubbed:** playback is stubbed in the page so autoplay policy and audio decode
  noise cannot affect runtime metrics; requests are still observed to assert no audio
  loads before a user gesture.
- **Fixed settle/sampling windows:** metrics settle for `250` ms
  (`METRICS_SETTLE_MS`) after load or route paint; frame pacing warms up for `500` ms
  (`FRAME_PACING_WARMUP_MS`) and samples for a fixed `2000` ms
  (`FRAME_PACING_WINDOW_MS`).
- **Retries disabled:** `retries: 0`; a budget breach fails the run so regressions cannot
  pass on a retry.
- **Route paint includes mount and decode:** the first library → story navigation measure
  waits until the route has committed and `.cover-view .painted-stage__image` is mounted,
  awaits `image.decode()`, verifies `complete && naturalWidth > 0`, then waits two
  animation frames before ending the measurement.
- **Server port:** `4175`, owned and reused only by the harness.

## Recorded baseline

Re-recorded on 2026-12-21 in review-fix round R1 after correcting the route-paint wait to
await mount, image decode and two animation frames, with `pnpm test:perf` on Windows
(Node v24.22.2, Playwright 1.66.0, Chromium headless) across **three consecutive runs**.
Phase 2 historical evidence remains in
`conductor/archive/20261221-launch-readiness-hardening/verification/phase-2.md`; the R1
evidence is in `conductor/archive/20261221-launch-readiness-hardening/verification/phase-R1.md`.
These numbers are a recorded local baseline, not a new budget or a reason to loosen one.

| Measurement                            | Run 1     | Run 2     | Run 3     | Budget                 |
| -------------------------------------- | --------- | --------- | --------- | ---------------------- |
| Cold library LCP (ms)                  | 128       | 120       | 112       | ≤ 2500                 |
| Cold library CLS                       | 0.0008    | 0.0008    | 0         | ≤ 0.05                 |
| Cold library longest long task (ms)    | 0         | 0         | 0         | ≤ 200                  |
| First library → story route paint (ms) | 45.7      | 41.3      | 44.0      | ≤ 2500                 |
| Navigation CLS delta                   | 0         | 0         | 0         | ≤ 0.05                 |
| Navigation longest long task (ms)      | 0         | 0         | 0         | ≤ 200                  |
| Painted-motion frame interval p95 (ms) | 16.8      | 16.7      | 16.7      | ≤ 34                   |
| Initial library-view bytes             | 467,676 B | 467,676 B | 467,676 B | ≤ 819,200 B (800 KiB)  |
| Initial library-view resources         | 7         | 7         | 7         | — (recorded breakdown) |
| Audio requests before user gesture     | 0         | 0         | 0         | must be 0              |
| External-origin requests               | 0         | 0         | 0         | must be 0              |

Painted-motion sampling across the three runs: median `16.7` ms, maximum `16.8` ms,
`121`–`122` frames in the fixed sampling window.

`20261221-reader-edge-case-hardening` Phase 2 re-ran the unchanged thresholds across
three consecutive passes (5/5 tests each): zero audio requests and zero prefetch requests
before a gesture on the cold library, two warm requests (next page painted WebP + first
narration clip) after a painted story page and audio-unlocking gesture, and initial
library-view bytes of `470,828 B` (~459.79 KiB, within the 800 KiB budget). The earlier
R1 table above remains as the recorded historical baseline; no threshold was loosened.

### Initial-view resource breakdown (467,676 bytes, 7 resources)

| Resource            | Encoded bytes |
| ------------------- | ------------- |
| Document `/`        | 749           |
| `cover.webp`        | 142,384       |
| `library.webp`      | 182,280       |
| Andika 400 `woff2`  | 19,208        |
| Fredoka 600 `woff2` | 16,468        |
| JS bundle           | 98,985        |
| CSS bundle          | 7,602         |

The initial-view budget excludes audio: no narration or ambience/music audio is fetched
before a user gesture, and the audio-stub assertions prove it.

## Exclusions

- **Deferred audio and post-gesture prefetch:** narration clips and ambience/music beds are
  intentionally deferred until the first user gesture (`Start story` or Listen), and the
  next page's painted WebP plus first narration clip are prefetched only after a story page
  has painted and audio has been unlocked by a gesture. Neither pre-gesture audio nor
  post-gesture prefetch is part of the initial-view byte budget; precache and per-asset
  audio budgets are enforced separately in E2E/deploy-artifacts.
- **Headless CI variance:** local baseline numbers (Windows workstation, Chromium
  headless) are informational. CI runs the same conservative thresholds on
  `ubuntu-latest`; small run-to-run variation is expected and never a reason to widen a
  threshold silently.
- **Physical-device 60 fps target:** the 60 fps tablet target in
  [the product goals](../conductor/product.md) is a **manual** target verified during
  real-device QA in [docs/manual-qa.md](./manual-qa.md) (currently pending). The frame
  pacing budget here measures painted-motion p95 frame interval in headless Chromium at
  `1280×800`.
- **Static build budgets:** JS/CSS gzip caps (`≤100 KB` / `≤30 KB`), painted WebP budgets
  (`≤450 KB` each / `≤4.5 MB` total), the `index.html` shell cap and the 70-entry /
  5.5 MiB precache budget remain enforced separately by `tests/e2e/deploy-artifacts.spec.ts`
  and the build-time precache guard in `vite.config.ts`.

## Commands

| Command                          | What it runs                                                                                                                                             |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm test:perf`                 | Rebuilds the production app in its own preview webServer (`tests/performance/run.ts`) and runs the runtime budget suite on Chromium.                     |
| `pnpm verify:full`               | `pnpm verify && pnpm test:perf && pnpm test:e2e && pnpm test:visual` — the complete local gate including runtime budgets, E2E and visual.                |
| `pnpm verify`                    | Static/unit/coverage/asset/content/docs/build gate; does **not** run performance, E2E or visual tests.                                                   |
| GitHub Actions `performance` job | `.github/workflows/ci.yml` `performance` job: installs Chromium only, runs `pnpm test:perf` (timeout 20 minutes) and uploads `test-results/` on failure. |

The CI `performance` job runs in parallel with `verify`, `e2e` (Chromium, WebKit and
Firefox) and `visual` (Chromium). Locally, install browsers with
`pnpm exec playwright install chromium webkit firefox`; the performance suite needs only
Chromium.

## Governance rule

**Thresholds and waivers are never loosened silently.** Any intentional change to a
budget constant in `tests/performance/budgets.ts`, or a waiver for a failing measurement,
requires:

1. A documented objective reason (for example a measured platform change), the old and
   new values, and before/after evidence from repeated runs.
2. A recorded decision in the producing track's verification notes (and PR description)
   linked to a human review; do not widen a threshold or add a retry in the same change
   that fixes a red run.
3. Prefer fixing the regression (resource size, long task, layout shift or frame pacing)
   over changing a budget. Static E2E/deploy-artifacts budgets follow the same rule.
