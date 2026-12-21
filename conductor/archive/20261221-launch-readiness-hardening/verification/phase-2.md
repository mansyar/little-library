# Phase 2 Verification — Runtime Performance Budgets and CI Wiring

- **Track:** 20261221-launch-readiness-hardening — Enforce performance budgets, cross-browser checks, and real iPad/Android QA
- **Phase:** 2 — Runtime performance budgets and CI wiring
- **Date:** 2026-12-21
- **Branch:** `chore/20261221-launch-readiness-hardening`
- **Phase base:** `17c5119e630c58b045aa852fb22fe9b3f16763b7`
- **Implementation head:** `7432a2b` (`feat: add runtime performance budgets and CI wiring`; evidence commit follows separately)
- **Result:** verified

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| Static gate | `pnpm verify` (via `pnpm verify:full`) | 0 | `format:check` clean; `oxlint` 0 errors (warnings only); `svelte-check` 0 errors / 0 warnings; Vitest 617 passed (45 files); asset/content/docs validation passed; `vite build` passed. |
| Performance (run 1) | `pnpm test:perf` | 0 | 4 passed (20.4s); all budgets within thresholds. |
| Performance (run 2) | `pnpm test:perf` | 0 | 4 passed (20.3s); all budgets within thresholds. |
| Performance (run 3) | `pnpm test:perf` | 0 | 4 passed (20.1s); all budgets within thresholds. |
| E2E (via full gate) | `pnpm test:e2e` | 0 | 564 tests across chromium, webkit and firefox: 548 passed, 16 existing skipped, 15.1m. |
| Visual (via full gate) | `pnpm test:visual` | 0 | 28 passed (56.5s); visual runner/config untouched. |
| Full gate | `pnpm verify:full` | 0 | `pnpm verify && pnpm test:perf && pnpm test:e2e && pnpm test:visual` all passed; `test:perf` ran after the production build; preview servers on ports 4173–4175 released cleanly after exit. |

## Committed Budget Constants

Defined in `tests/performance/budgets.ts`:

| Constant | Threshold | What is measured |
| --- | --- | --- |
| `LCP_BUDGET_MS` | 2500 ms | Largest Contentful Paint for cold library load; for the SPA library→story route transition, route paint latency from link activation to the new route's painted image decoded and two animation frames presented. |
| `CLS_BUDGET` | 0.05 | Cumulative Layout Shift (`layout-shift` entries without `hadRecentInput`) during cold library load and during the first library→story navigation. |
| `LONG_TASK_BUDGET_MS` | 200 ms | Longest main-thread `longtask` entry during initial load and during the first library→story navigation. |
| `PAINTED_MOTION_P95_BUDGET_MS` | 34 ms | p95 `requestAnimationFrame` interval during normal-motion painted-stage drift on `/stories/tortoise-and-hare/page-3` (calm mode not targeted; existing calm-mode E2E checks untouched). |
| `INITIAL_VIEW_BYTES_BUDGET` | 800 KB = 819,200 B | Sum of encoded response bytes (`encodedBodySize`) for the navigation document plus all initial library-view resources, excluding audio (shell, fonts, styles, scripts, library and cover-card WebPs). |
| `FRAME_PACING_WARMUP_MS` | 500 ms | Documented warm-up before the fixed frame-pacing sampling window. |
| `FRAME_PACING_WINDOW_MS` | 2000 ms | Fixed sampling window for normal-motion frame pacing intervals. |
| `METRICS_SETTLE_MS` | 250 ms | Quiet settle after load/fonts/route paint before reading metrics. |
| `PERFORMANCE_VIEWPORT` | 1280×800 | Tablet-landscape viewport; Chromium with fresh context per test, `retries: 0`. |

Additional harness assertions (not thresholds): zero audio network requests before any user gesture (plus empty audio-stub `srcHistory` and zero `play()` calls), zero external-origin HTTP(S) requests, and no flaky retry masking (`retries: 0`, owned webServer on port 4175 with `reuseExistingServer: false`).

## Baseline Measurements (3 Consecutive `pnpm test:perf` Runs)

All measured on the local Windows machine (Node v24.22.2, Playwright 1.66.0, Chromium headless, fresh browser context per test) against the built `vite preview` output. Each metric below passed its committed budget in every run.

| Metric | Budget | Run 1 | Run 2 | Run 3 |
| --- | --- | --- | --- | --- |
| Cold library LCP | ≤ 2500 ms | 268 ms (PASS) | 284 ms (PASS) | 272 ms (PASS) |
| Cold library CLS | ≤ 0.05 | 0.0008 (PASS) | 0.0008 (PASS) | 0.0008 (PASS) |
| Cold library longest long task | ≤ 200 ms | 78 ms (PASS) | 77 ms (PASS) | 77 ms (PASS) |
| First library→story navigation paint (route LCP) | ≤ 2500 ms | 33.6 ms (PASS) | 44.2 ms (PASS) | 43.4 ms (PASS) |
| First library→story navigation CLS delta | ≤ 0.05 | 0 (PASS) | 0 (PASS) | 0 (PASS) |
| First library→story navigation longest long task | ≤ 200 ms | 0 ms (PASS) | 0 ms (PASS) | 0 ms (PASS) |
| Painted-motion frame interval p95 | ≤ 34 ms | 16.7 ms (PASS) | 16.8 ms (PASS) | 16.7 ms (PASS) |
| Painted-motion frame interval median / max | — | 16.7 / 16.8 ms | 16.7 / 16.8 ms | 16.7 / 16.8 ms |
| Painted-motion sampled frames | — | 121 | 121 | 121 |
| Initial library-view encoded bytes | ≤ 819,200 B | 467,664 B / 456.7 KB (PASS) | 467,664 B / 456.7 KB (PASS) | 467,664 B / 456.7 KB (PASS) |
| Initial library view resource count | — | 7 | 7 | 7 |
| Audio requests before user gesture | 0 | 0 (PASS) | 0 (PASS) | 0 (PASS) |
| External-origin requests | 0 | 0 (PASS) | 0 (PASS) | 0 (PASS) |

Initial-view resource breakdown (identical each run): document `/` 749 B; `cover.webp` 142,384 B; `library.webp` 182,280 B; Andika 400 woff2 19,208 B; Fredoka 600 woff2 16,468 B; JS bundle 98,973 B; CSS bundle 7,602 B (total 467,664 B encoded; Vite preview gzip enabled for JS/CSS).

The `pnpm verify:full` performance segment also passed with consistent values: cold LCP 264 ms, CLS 0.0008, longest long task 81 ms; navigation paint 30.4 ms, CLS delta 0, longest long task 0 ms; frame p95 16.8 ms (121 frames); initial view 467,664 B, 0 audio requests, 0 external requests.

## CI Wiring Notes

- `.github/workflows/ci.yml` preserves `pull_request` (main), `push` (main), `workflow_dispatch`, `permissions: contents: read`, workflow-level concurrency, Node from `.nvmrc`, `pnpm/action-setup@v6`, frozen-lockfile install, and existing artifact patterns.
- E2E job `e2e`: step **Install Playwright browsers** now runs `pnpm exec playwright install --with-deps chromium webkit firefox`; `pnpm test:e2e` therefore executes Chromium, WebKit and Firefox.
- New job `performance` (`name: performance`, `runs-on: ubuntu-latest`, `timeout-minutes: 20`):
  - step **Install Playwright Chromium**: `pnpm exec playwright install --with-deps chromium`
  - step **Run performance tests**: `pnpm test:perf`
  - failure diagnostics step **Upload failure diagnostics** (`actions/upload-artifact@v7`, name `playwright-performance-${{ github.run_id }}-${{ github.run_attempt }}`, path `test-results/`, retention-days 7, if-no-files-found ignore).
- `package.json` adds `"test:perf": "node tests/performance/run.ts"` and updates `"verify:full"` to `"pnpm verify && pnpm test:perf && pnpm test:e2e && pnpm test:visual"`. Static JS/CSS/WebP/precache budgets in `tests/e2e/deploy-artifacts.spec.ts` are unchanged.

## Acceptance Criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| AC-3 | `pnpm test:perf` passes against the production build and enforces all FR-3 thresholds with failures naming the breached budget; baseline measurements recorded. | Committed constants in `tests/performance/budgets.ts`; failing assertions use `expectWithinBudget` messages naming budget, label, measured value and limit; three consecutive passing runs with baselines above; logs `.conductor/evidence/phase-2-perf-run{1,2,3}.log`. | verified |
| AC-4 | CI installs Firefox in the E2E job and runs the performance gate; `pnpm verify:full` includes the performance gate and the full local gate passes. | `ci.yml` E2E install line includes `firefox`; new `performance` job runs `pnpm test:perf`; `verify:full` includes `pnpm test:perf`; final `pnpm verify:full` exit 0 in `.conductor/evidence/phase-2-verify-full.log`. | verified |
| FR-3 | Runtime suite enforces LCP, CLS, long-task, painted-motion p95, initial bytes, pre-gesture audio and external-origin limits at 1280×800 against built preview. | Four tests in `tests/performance/performance.spec.ts`; `playwright.performance.config.ts` port 4175 Chromium 1280×800, fresh context, fonts loaded, audio stubbed, `retries: 0`. | verified |
| FR-4 | Firefox installed in E2E CI job; performance command documented and run in `verify:full` and CI. | `package.json`, `.github/workflows/ci.yml`, final `pnpm verify:full` run. | verified |
| NFR-1 | No new runtime dependency, storage key, third-party call or external link; existing static budgets unchanged. | Only `package.json`, new performance config/tests and `ci.yml` changed; `pnpm-lock.yaml` untouched; no runtime source changes; `deploy-artifacts` E2E budgets passed. | verified |
| NFR-2 | Deterministic CI-safe measurement: fresh context per measurement, fonts loaded, audio stubbed/muted, documented fixed sampling window, conservative headroom, no retry masking. | Fresh Playwright context per test; `document.fonts.ready` + 2 rAF + settle; `installAudioStub`; 500 ms warm-up + 2000 ms sampling window; `retries: 0`; 3 consecutive identical-pass runs. | verified |

## Evidence Paths

- `.conductor/evidence/phase-2-perf-run1.log`
- `.conductor/evidence/phase-2-perf-run2.log`
- `.conductor/evidence/phase-2-perf-run3.log`
- `.conductor/evidence/phase-2-verify-full.log`

## Deviations

None. All code/test changes are within `package.json`, `playwright.performance.config.ts`, `tests/performance/**`, and `.github/workflows/ci.yml`; `playwright.config.visual.ts`, `tests/visual/**` and `tests/e2e/**` were not modified. The performance spec imports the existing `tests/e2e/audio-fixtures.ts` helpers read-only.

## Notes

- Machine was under normal local load; timings and byte counts were stable across all three standalone runs (byte total and frame count identical; LCP/long-task/navigation paint varied by a few ms, well inside conservative headroom).
- The first library→story navigation is the library card's Open link to the canonical cover route `/stories/tortoise-and-hare` (first story route in the SPA journey). Because this is a client-side route transition, its LCP budget is enforced as route paint latency (activation → new route's painted image decoded and two rAFs presented); cold document LCP is enforced separately on `/`.
- Initial-view encoded bytes total 456.7 KB against the 800 KB budget with 343 KB headroom; JS/CSS are served gzip-encoded while the two WebPs and fonts are encoded as-is.
- `pnpm test:perf` rebuilds the production app in its own webServer command so it works standalone, while `verify:full` also runs `pnpm build` inside `pnpm verify` before `pnpm test:perf`. The preview server exits after Playwright finishes; ports 4173, 4174 and 4175 were verified free after the full gate.
- E2E's 16 skipped tests are pre-existing skips unrelated to this phase; all non-skipped E2E tests passed on Chromium, WebKit and Firefox.
- Lint warnings are warnings only (exit 0); the new performance spec emits the same style of `no-underscore-dangle` probe-global warnings already present across existing E2E/visual specs.

## Primary Verification (post-delegate independent check)

- Primary ran `pnpm verify:full` independently on `0dfa6fa` (same tree, before state commit) with exit code 0; log: `.conductor/evidence/phase-2-primary-verify-full.log`.
- `pnpm verify`: format check passed, `oxlint` exit 0, `svelte-check` 0 errors, Vitest 45 files / 617 tests passed, asset validation 8/8, content validation passed, docs 35 files / 510 links / 0 issues, `vite build` passed.
- `pnpm test:perf`: 4 passed (20.3s); cold LCP 324 ms, CLS 0.0008, longest long task 80 ms; navigation paint 32.7 ms, CLS delta 0, 0 long tasks; frame pacing p95 16.7 ms (121 frames, median 16.7 ms, max 16.8 ms); initial view 467,664 B / 456.7 KB, 7 resources, 0 audio requests, 0 external requests.
- `pnpm test:e2e`: 548 passed, 16 existing skipped, 0 failed across chromium/webkit/firefox (564 tests, 18.2m).
- `pnpm test:visual`: 28 passed Chromium-only (55.2s); visual runner/config untouched.
- `phase_guard.py --phase 2` before state commit: `ok: true`, no state/secret/outside-touch violations; all six changed code files in Touches plus phase evidence.
