## Summary

Hardens Little Library's V1 launch readiness without changing the reader experience: Playwright E2E + axe now runs on Chromium, WebKit and Desktop Firefox with an explicit capability-skip inventory; a deterministic runtime performance budget suite runs via `pnpm test:perf` and is wired into `pnpm verify:full` and CI; `docs/manual-qa.md` provides one unified pending human-QA runbook with a recorded merge-gate handoff; and active docs now state the truth about the 2026-12-21 final-art approval, production PWA icons and the retired SVG pipeline.

**Human gate:** All manual QA items (real iPad Safari, Android Chrome, VoiceOver, NVDA, JAWS, TalkBack, keyboard/switch/touch, 200%/400% zoom and text size, hardware audio/pronunciation, reduced-motion/calm) remain **pending — not yet executed**. Narration-voice and SFX/music listening approvals also remain pending. This PR does not claim any manual or listening check passed.

## Track

- **ID:** `20261221-launch-readiness-hardening`
- **Type:** `chore`
- **Spec:** [`conductor/archive/20261221-launch-readiness-hardening/spec.md`](conductor/archive/20261221-launch-readiness-hardening/spec.md)
- **Plan:** [`conductor/archive/20261221-launch-readiness-hardening/plan.md`](conductor/archive/20261221-launch-readiness-hardening/plan.md)
- **Review:** [`conductor/archive/20261221-launch-readiness-hardening/review.md`](conductor/archive/20261221-launch-readiness-hardening/review.md)
- **Manual QA handoff:** `conductor/archive/20261221-launch-readiness-hardening/verification/manual-qa-handoff.md`

## What happened

| Phase | Goal | Result | Checkpoint | Notes |
| --- | --- | --- | --- | --- |
| 1: Firefox E2E + axe parity | Full E2E + axe passes on Chromium, WebKit and Desktop Firefox; explicit capability skips; genuine Firefox defects fixed with regression tests | verified | `a906ac2` | Added Desktop Firefox project; 8 SW/offline/update tests skip on WebKit and Firefox (16 skips; Chromium runs them); fixed Firefox lost-pointerup stale swipe state in `src/App.svelte` with E2E regression coverage |
| 2: Runtime performance budgets and CI wiring | Deterministic Chromium 1280×800 runtime budget suite against built preview; `pnpm test:perf` in `verify:full` and CI; Firefox in E2E CI | verified | `7e209ac` | Budgets: LCP ≤2500 ms, CLS ≤0.05, long task ≤200 ms, painted-motion rAF p95 ≤34 ms, initial library view ≤800 KB excluding audio, zero pre-gesture audio, zero external-origin requests; 3 consecutive baseline runs; new CI `performance` job; `retries: 0` |
| 3: Unified manual QA runbook, performance docs and truth sync | Authoritative `docs/performance.md`, unified pending `docs/manual-qa.md`, corrected active-doc truth, archived approval referenced, archives untouched | verified | `4298feb` | Final art marked approved 2026-12-21 per archived approval record; PWA icons documented as production; voice/SFX listening and manual QA kept pending; duplicate deployment iPad checklist consolidated; out-of-Touches ledger/test sync recorded as deviation |
| R1: Review Fixes | Resolve review round-1 findings F1–F8 at root cause | verified | `bbb04c7` | Route-paint measurement now awaits mount + `image.decode()` + completeness + two rAF; external-origin assertions in all 4 perf tests; archive-safe backticked handoff paths; E2E CI timeout 30 min; refreshed 3-run baselines; docs/lint/checklist fixes |

## Requirements

- [x] `FR-1` — Playwright runs full E2E + axe on Chromium, WebKit and Desktop Firefox; visual snapshots remain Chromium-only (`playwright.config.ts`)
- [x] `FR-2` — Genuine Firefox compatibility defect fixed with regression coverage; remaining skips explicit/capability-based (`src/App.svelte`, `tests/e2e/reader-shell.spec.ts`, phase-1 evidence)
- [x] `FR-3` — Runtime budgets enforced in `tests/performance/` against built preview (`playwright.performance.config.ts`, `budgets.ts`, `performance.spec.ts`)
- [x] `FR-4` — Firefox installed in E2E CI; performance command runs in `pnpm verify:full` and CI (`.github/workflows/ci.yml`, `package.json`)
- [x] `FR-5` — `docs/performance.md` documents budgets, methodology, refreshed R1 baseline, exclusions, commands and governance rule; README/workflow/tech-stack updated
- [x] `FR-6` — `docs/manual-qa.md` covers all required device/AT/zoom/audio/reduced-motion checks with steps/expected/evidence, every item `pending — not yet executed`; linked from README/accessibility/deployment/product docs; handoff recorded
- [x] `FR-7` — Active docs corrected for final-art approval, production PWA icons and retired SVG pipeline framing; voice/SFX/manual QA remain pending; `conductor/archive/**` untouched
- [x] `NFR-1` — No new runtime dependency, storage key, third-party call or external link; static build budgets unchanged; Firefox binary dev/CI tooling only
- [x] `NFR-2` — Deterministic CI-safe protocol: fresh browser context per measurement, fonts loaded, audio stubbed, fixed settle/warm-up/sampling windows, `retries: 0`
- [x] `NFR-3` — Accessibility unchanged: full axe suite across three engines, calm/reduced-motion and 64 px target E2E retained
- [x] `NFR-4` — Pending manual evidence never reported as passed; thresholds/skip reasons explicit; archive history untouched; `pnpm check:docs` passes
- [x] `AC-1` — Three-engine E2E passes; visual Chromium-only (548 passed / 16 skipped / 0 failed; 28 visual)
- [x] `AC-2` — Firefox zero unexpected failures, console errors or axe violations; documented skip inventory
- [x] `AC-3` — `pnpm test:perf` passes all FR-3 thresholds, names breached budgets, records baselines
- [x] `AC-4` — CI installs Firefox and runs performance; `pnpm verify:full` includes `pnpm test:perf` and passes
- [x] `AC-5` — `docs/performance.md` complete with accurate references
- [x] `AC-6` — `docs/manual-qa.md` complete, all pending, linked from required docs without claiming pass
- [x] `AC-7` — Stale active-doc claims corrected; archive diff empty; `pnpm check:docs` 37 files / 598 links / 0 issues; audit list in phase-3 evidence

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| static | `pnpm verify` (via `pnpm verify:full`) | pass | `conductor/archive/20261221-launch-readiness-hardening/verification/integrated.md`; `verification/phase-R1.md` |
| unit / coverage | Vitest 45 files / 617 tests | pass | `verification/integrated.md`; `verification/phase-R1.md` |
| lint / format / typecheck | `pnpm lint`, `pnpm format:check`, `pnpm check` | pass (0 errors) | `verification/integrated.md`; `verification/phase-R1.md` |
| assets / content / docs | `validate:assets`, `optimize:art:check`, `validate:content`, `check:docs` | pass (8/8, 11/11, 1 story, 37 files / 598 links / 0 issues) | `verification/integrated.md`; `verification/phase-R1.md` |
| build | `pnpm build` | pass (70 precache entries, 5,106.48 KiB) | `verification/integrated.md`; `verification/phase-R1.md` |
| e2e + a11y | `pnpm test:e2e` | pass (548 passed / 16 skipped, Chromium/WebKit/Firefox) | `verification/integrated.md`; `verification/phase-R1.md` |
| performance | `pnpm test:perf` | pass (4/4; R1 cold LCP 236 ms, CLS 0.0008, route paint 34.1 ms, p95 16.7 ms, 467,676 B, 0 audio/external) | `docs/performance.md`; `verification/phase-R1.md` |
| visual | `pnpm test:visual` | pass (28 Chromium-only) | `verification/integrated.md`; `verification/phase-R1.md` |

## Review

- **Verdict:** `PASS`
- **Rounds:** 2
- **Fixed:** 8 findings (F1–F8 resolved in R1 `bbb04c7`)
- **Accepted/deferred:** 0 (3 out-of-scope observations recorded in review Debt/Out of scope)
- **Out-of-scope follow-ups:** `tools/assets/render-painted-review.ts` generated review-pack pending phrase; `conductor/roadmap.md` stale modular-SVG wording; optional CI branch-protection required check for the new `performance` job after first green PR.

## Deviations and risks

- Phase 1 minimal compatibility fix in `src/App.svelte` (clear stale swipe state on fresh primary pointerdown) within `src/**` minimal allowance; regression-covered.
- Phase 3 minimal out-of-Touches sync: `src/lib/grown-ups/data.ts` and two pinned unit tests updated so the shipped `/grown-ups` ledger and docs/tests agree on the 2026-12-21 final-art approval; no behavior or threshold change.
- Manual QA and listening approvals remain human gates (pending — not yet executed); automated checks are not a substitute. PR must not be treated as manual QA passed.
- New CI `performance` job is not yet a required branch-protection check; follow up after it runs green.

## Rollback

```bash
# Merge commit
git revert --no-edit -m 1 <merge-commit>

# Squash commit
git revert --no-edit <squash-commit>
```

No migrations, storage keys or runtime dependencies changed; reverting restores Chromium/WebKit E2E, removes the runtime performance gate and restores prior active-doc wording.
