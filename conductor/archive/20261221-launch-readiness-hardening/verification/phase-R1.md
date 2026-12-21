# Phase R1 Verification — Review Fixes (F1–F8)

- **Track:** `20261221-launch-readiness-hardening` — Enforce performance budgets, cross-browser checks, and real iPad/Android QA
- **Phase:** R1 — Review Fixes (resolve F1–F8 from review round 1)
- **Date:** 2026-12-21
- **Branch:** `chore/20261221-launch-readiness-hardening`
- **Base:** `387eea172c31544b06ee6a6634b010f8145234b9`
- **Head:** commit containing these changes (see task report / `git log --oneline 387eea1..HEAD`)
- **Result:** verified

## Commands

| Purpose | Command | Exit | Summary |
| --- | --- | --- | --- |
| Performance run 1 | `pnpm test:perf` | 0 | 4 passed (9.5s); all budgets within thresholds; 0 external-origin requests in all 4 tests. Log: `.conductor/evidence/phase-R1-perf-run1.log`. |
| Performance run 2 | `pnpm test:perf` | 0 | 4 passed (9.3s); all budgets within thresholds; 0 external-origin requests in all 4 tests. Log: `.conductor/evidence/phase-R1-perf-run2.log`. |
| Performance run 3 | `pnpm test:perf` | 0 | 4 passed (9.3s); all budgets within thresholds; 0 external-origin requests in all 4 tests. Log: `.conductor/evidence/phase-R1-perf-run3.log`. |
| Full gate | `pnpm verify:full` | 0 | `pnpm verify` (format clean; `oxlint` 0 errors, no new performance-spec warnings; `svelte-check` 0/0; Vitest 45 files / 617 tests; coverage 90.89% statements / 85.81% branches / 90.89% functions / 90.99% lines; assets 8/8; painted WebPs 11/11; content 1 story; docs 37 files / 598 links / 0 issues; build 70 precache entries) → `pnpm test:perf` 4 passed (9.4s) → `pnpm test:e2e` 548 passed / 16 skipped (Chromium, WebKit, Firefox; 6.4m) → `pnpm test:visual` 28 passed (22.7s). Log: `.conductor/evidence/phase-R1-verify-full.log`. |
| Docs check | `pnpm check:docs` | 0 | `Docs check passed: files checked 37, links checked 598, issues 0.` |
| Archive immutability | `git diff --name-only -- conductor/archive` | 0 | empty (no archive file modified). |
| Active-doc track-link audit | `rg -n "conductor/tracks/20261221-launch-readiness-hardening\|tracks/20261221-launch-readiness-hardening" README.md docs conductor/product.md conductor/product-guidelines.md conductor/tech-stack.md conductor/workflow.md --glob '!docs/art/reference/**'` | 1 | no matches (no live Markdown links or backticked references to this track's `conductor/tracks/` path remain in active docs). |
| Lint (performance spec) | `pnpm exec oxlint tests/performance/performance.spec.ts` | 0 | no output; no warnings or errors in the new performance files. |

## Finding resolution

| Finding | File / lines | Fix | Status | Verification |
| --- | --- | --- | --- | --- |
| F1 — route-paint wait | `tests/performance/performance.spec.ts:315–349` (was `276`) | `navigateToCoverAndPaint` now polls inside a bounded 5000 ms timeout until both `window.location.pathname === destination` and `.cover-view .painted-stage__image` is an `HTMLImageElement` (clear timeout error otherwise), awaits `image.decode()` without swallowing errors, asserts `image.complete && image.naturalWidth > 0`, then waits two `requestAnimationFrame` ticks before `probe.endNavigation()`. | resolved | 3 standalone `pnpm test:perf` runs passed with fresh baselines below; full gate `pnpm test:perf` segment passed. |
| F2 — active-doc links into `conductor/tracks/` | `docs/manual-qa.md:13–15`, `docs/performance.md:72–77`, `docs/accessibility.md:151,510–512`, `conductor/workflow.md:264` | Removed duplicate handoff link; converted all live links to this track's verification files into backticked future archive paths (`conductor/archive/20261221-launch-readiness-hardening/verification/...`); updated the existing backticked `phase-1.md` reference in `docs/accessibility.md` to the archive path. | resolved | `pnpm check:docs` passes (37 files / 598 links / 0 issues); `rg` audit returns no matches. |
| F3 — CI E2E timeout | `.github/workflows/ci.yml:44`, `docs/deployment.md:68` | Raised `jobs.e2e.timeout-minutes` from 15 to 30; updated deployment runbook timeout sentence (`verify`/`visual` 15-minute, `e2e` 30-minute, `performance` 20-minute); triggers, permissions, concurrency, Node setup and artifact patterns unchanged. | resolved | Full gate passed; workflow reviewed in diff. |
| F4 — external-origin tracking | `tests/performance/performance.spec.ts:121–149`, `363–367`, `399–409`, `459–462`, `519–522`, `541–587` | Extracted `attachRequestTracker` / `externalOriginRequests` / `expectNoExternalRequests`; attached tracking before navigation in all four performance tests and asserted zero external-origin requests in each (cold library load, first library→story navigation, painted motion, initial library view); removed duplicate inline assertion in initial-view test. | resolved | 3 standalone runs and full-gate perf run report `externalRequestCount: 0` for all four suites. |
| F5 — residual two-engine wording | `conductor/tech-stack.md:56`, `docs/art/fidelity-checklist.md:15`, `docs/art/style-bible.md:118,121` | Updated wording to Chromium, WebKit and Firefox / all three engines. | resolved | Diff reviewed; docs check passes. |
| F6 — README project tree | `README.md:167,180` | Added `tests/performance/` entry under `tests/` and `playwright.performance.config.ts` to the config line. | resolved | Diff reviewed; docs check passes. |
| F7 — lint warnings in performance spec | `tests/performance/performance.spec.ts:192–236` (`observe` helper replaced by `observerSpecs` loop), `277`, `295`, `311` (`__perfProbe` → `perfProbe`) | Removed top-level-in-callback `observe` helper (oxlint `consistent-function-scoping`) and renamed `__perfProbe` to `perfProbe` (`no-underscore-dangle`). | resolved | `pnpm exec oxlint tests/performance/performance.spec.ts` clean; full-gate `pnpm lint` shows no warnings from performance spec. |
| F8 — reusable fidelity checklist | `docs/art/fidelity-checklist.md:185,210` | Restored `[ ]` on both template items while keeping the parenthetical approval note for the current 11 views (approved 2026-12-21) and archive approval link. | resolved | Diff reviewed; docs check passes. |

## Refreshed 3-run performance baseline

Fresh values from the fixed harness, measured 2026-12-21 on the local Windows workstation (Node v24.22.2, Playwright 1.66.0, Chromium headless, fresh context per test) against built `vite preview`. All runs passed with `retries: 0`; no budget threshold changed.

| Metric | Budget | Run 1 | Run 2 | Run 3 |
| --- | --- | --- | --- | --- |
| Cold library LCP | ≤ 2500 ms (`LCP_BUDGET_MS`) | 128 ms (PASS) | 120 ms (PASS) | 112 ms (PASS) |
| Cold library CLS | ≤ 0.05 (`CLS_BUDGET`) | 0.0008 (PASS) | 0.0008 (PASS) | 0 (PASS) |
| Cold library longest long task | ≤ 200 ms (`LONG_TASK_BUDGET_MS`) | 0 ms (PASS) | 0 ms (PASS) | 0 ms (PASS) |
| First library→story route paint | ≤ 2500 ms (`LCP_BUDGET_MS`) | 45.7 ms (PASS) | 41.3 ms (PASS) | 44.0 ms (PASS) |
| First library→story navigation CLS delta | ≤ 0.05 (`CLS_BUDGET`) | 0 (PASS) | 0 (PASS) | 0 (PASS) |
| First library→story navigation longest long task | ≤ 200 ms (`LONG_TASK_BUDGET_MS`) | 0 ms (PASS) | 0 ms (PASS) | 0 ms (PASS) |
| Painted-motion frame interval p95 | ≤ 34 ms (`PAINTED_MOTION_P95_BUDGET_MS`) | 16.8 ms (PASS) | 16.7 ms (PASS) | 16.7 ms (PASS) |
| Painted-motion median / max | — | 16.7 / 16.8 ms | 16.7 / 16.8 ms | 16.7 / 16.8 ms |
| Painted-motion sampled frames | — | 121 | 121 | 122 |
| Initial library-view encoded bytes | ≤ 819,200 B (`INITIAL_VIEW_BYTES_BUDGET`) | 467,676 B / 456.71 KB (PASS) | 467,676 B / 456.71 KB (PASS) | 467,676 B / 456.71 KB (PASS) |
| Initial library view resource count | — | 7 | 7 | 7 |
| Audio requests before user gesture | 0 | 0 (PASS) | 0 (PASS) | 0 (PASS) |
| External-origin requests (all four tests) | 0 | 0 (PASS) | 0 (PASS) | 0 (PASS) |

Initial-view breakdown (identical each run): document `/` 749 B; `cover.webp` 142,384 B; `library.webp` 182,280 B; Andika 400 woff2 19,208 B; Fredoka 600 woff2 16,468 B; JS bundle 98,985 B; CSS bundle 7,602 B (total 467,676 B encoded; JS bundle +12 B vs Phase 2 due to current build output). Full-gate performance segment: cold LCP 132 ms, CLS 0.0008, longest long task 0 ms; navigation paint 50.5 ms, CLS delta 0, 0 long tasks; frame p95 16.7 ms (121 frames, median 16.7 ms, max 16.8 ms); initial view 467,676 B, 7 resources, 0 audio requests, 0 external requests.

`docs/performance.md` updated with these re-recorded values, initial-view breakdown, route-paint mount/decode wording, and the R1 re-recording note; Phase 2 historical evidence remains in `phase-2.md`.

## Docs link / archive checks

- `pnpm check:docs`: pass — 37 files, 598 links, 0 issues.
- `git diff --name-only -- conductor/archive`: empty.
- `rg` active-doc audit for `conductor/tracks/20261221-launch-readiness-hardening` / `tracks/20261221-launch-readiness-hardening` across `README.md`, `docs`, `conductor/product.md`, `conductor/product-guidelines.md`, `conductor/tech-stack.md`, `conductor/workflow.md` (excluding `docs/art/reference/**`): no matches (exit 1).
- Active-doc stale-claim audit from Phase 3 remains clean on the touched docs (no new stale final-art/placeholder/active-SVG/browser claims introduced); narration-voice, SFX/music listening, and manual QA items remain pending as before.

## Evidence paths

- `conductor/tracks/20261221-launch-readiness-hardening/verification/phase-R1.md`
- `.conductor/evidence/phase-R1-perf-run1.log`
- `.conductor/evidence/phase-R1-perf-run2.log`
- `.conductor/evidence/phase-R1-perf-run3.log`
- `.conductor/evidence/phase-R1-verify-full.log`

## Deviations

None. All edits are within the Phase R1 Touches list plus this evidence file; no budget thresholds, plan/spec/metadata/tracks/review/pr/index/roadmap/archive files were edited.

## Notes

- None of the performance budgets were changed. Cold-load LCP/long-task figures are lower than the Phase 2 baseline on this run; route-paint values now include Svelte mount, image decode and two animation frames as intended.
- Full gate required no retries and exited 0 on the first run.

## Primary Verification (post-delegate independent check)

- Primary ran `pnpm verify:full` independently on R1 head `bbb04c7` with exit code 0; log: `.conductor/evidence/phase-R1-primary-verify-full.log`.
- `pnpm verify`: format check clean; `oxlint` exit 0; `svelte-check` 0 errors / 0 warnings; Vitest 45 files / 617 tests passed; asset validation 8/8; optimize-art parity 11/11; content validation passed; docs check 37 files / 598 links / 0 issues; production build + PWA 70 precache entries passed.
- `pnpm test:perf`: 4 passed (9.6s); cold LCP 236 ms, CLS 0.0008, longest long task 0 ms; navigation paint 34.1 ms, CLS delta 0, 0 long tasks; painted-motion p95 16.7 ms (121 frames, median 16.7 / max 16.8 ms); initial view 467,676 B / 456.71 KB (7 resources), 0 audio requests, 0 external requests in all four suites (`externalRequestCount: 0`).
- `pnpm test:e2e`: 548 passed, 16 expected skips, 0 failed across Chromium/WebKit/Firefox (6.4m); `pnpm test:visual`: 28 passed Chromium-only (23.1s).
- `pnpm check:docs`: 37 files / 598 links / 0 issues. Active-doc grep for `conductor/tracks/20261221-launch-readiness-hardening` returned no matches (exit 1). `git diff --name-only 387eea1..HEAD -- conductor/archive` empty.
- `phase_guard.py --phase R1` before state commit: no secret/outside-touch violations; `conductor/tech-stack.md` and `conductor/workflow.md` flagged by the generic `conductor/**` state rule, but both are explicitly in Phase R1 Touches for F2/F5 — expected false positive.
