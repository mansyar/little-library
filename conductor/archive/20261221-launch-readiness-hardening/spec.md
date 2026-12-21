# Enforce performance budgets, cross-browser checks, and real iPad/Android QA - Specification

## Overview

Harden Little Library's V1 launch readiness without changing the reader experience: extend the existing Playwright E2E + axe suite to Firefox, add conservative runtime performance regression budgets alongside the existing static build budgets, create one unified manual QA runbook for real iPad Safari, Android Chrome, and real assistive-technology/hardware checks with an explicit pending human gate, and reconcile stale project documentation with current repo truth (final art approval, PWA icons, retired SVG pipeline).

## Problem / Motivation

The shipped reader, PWA and WCAG 2.2 AA audit pass in Chromium and WebKit, but the tech stack names Firefox as a browser target and Playwright does not yet run it. Performance is enforced only through static gzip/asset/precache caps, with no runtime check of load, layout stability, long tasks or frame pacing. Real-device and real-AT/hardware QA is scattered across `docs/accessibility.md` and `docs/deployment.md` without one actionable checklist/evidence format, so it risks being skipped or misreported. Meanwhile, active docs still claim final art approval is pending and PWA icons are placeholders even though both have been resolved, which undermines trust in launch status.

## Goals & Success Metrics

- **Goal:** Every automated browser and performance gate named by RM-19 passes in local and CI runs, manual device/AT QA is one explicit human-gated runbook, and active docs state the truth about approvals and assets.
- **Metric:** `pnpm test:e2e` passes E2E + axe on Chromium, WebKit and Firefox; `pnpm test:perf` passes all committed runtime budgets; `pnpm verify:full` and CI pass with Firefox and performance checks wired in; `docs/manual-qa.md` exists with all manual items marked pending; active docs contain no stale "final art pending" or "placeholder icons" claims; `pnpm check:docs` passes.

## Scope

### In Scope

- Add a full Playwright Firefox E2E + axe project alongside Chromium and WebKit, including CI browser install and full-suite execution.
- Triage and fix genuine Firefox compatibility or test-harness defects uncovered by the new project while preserving intended behavior; audit and document every remaining browser-capability skip.
- Add a deterministic runtime performance budget suite against the built preview with the agreed conservative thresholds and initial-view resource budget.
- Expose performance checks through an agreed command, wire them into `pnpm verify:full` and CI, and document methodology, baselines and budget governance in `docs/performance.md`.
- Create a unified manual QA runbook (`docs/manual-qa.md`) covering iPad Safari, Android Chrome and all real-AT/hardware items from `docs/accessibility.md`, with evidence fields and a clear pending human sign-off gate; link it from README/accessibility/deployment docs and consolidate the duplicate deployment checklist.
- Audit and correct stale, non-archive project documentation claims about final art approval, PWA icons, and retired SVG production pipeline in current-state sections.
- Record the pending manual QA handoff in track verification and PR notes without marking it passed.

### Out of Scope

- New reader features, visual/art/audio/content changes, or design changes.
- Executing physical iPad/Android/AT/hardware QA autonomously or claiming it as passed; hardware procurement.
- Strict target-level timing gates (e.g. 17 ms p95 60 fps CI gate) or Lighthouse CI / paid monitoring services.
- Changing product behavior beyond minimal genuine Firefox compatibility fixes.
- Editing historical `conductor/archive/**` evidence, `conductor/roadmap.md` / `conductor/tracks.md` outside Conductor workflow, voice approval, or SFX/music listening approval.
- Fixing unrelated accepted debt (audio N1) or stale local branches/worktrees.

## Functional Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | Playwright runs the complete E2E + axe suite on Desktop Firefox in addition to Chromium and WebKit; visual snapshots remain Chromium-only for determinism. | must |
| FR-2 | Genuine Firefox compatibility defects found by the suite are fixed with regression coverage and no loss of existing behavior; remaining skips are explicit, capability-based and documented (e.g. automation limitations for service-worker/offline checks). | must |
| FR-3 | A runtime performance suite runs against the built preview at 1280×800 tablet landscape and enforces: LCP ≤ 2500 ms, CLS ≤ 0.05, no long task > 200 ms during initial load and first library→story navigation, p95 animation-frame interval ≤ 34 ms during gentle painted motion, initial library-view encoded bytes ≤ 800 KB excluding audio, zero audio requests before a user gesture, and zero external-origin requests. | must |
| FR-4 | Performance and Firefox gates are integrated into project commands and CI: Firefox is installed in the E2E CI job, the performance suite has a documented command and runs in `pnpm verify:full` and CI. | must |
| FR-5 | `docs/performance.md` records the budget table, measurement methodology, baseline results, exclusions, how to run the suite, and a governance rule that thresholds/waivers are never loosened silently; workflow/tech-stack/README references are updated. | must |
| FR-6 | `docs/manual-qa.md` provides a unified, actionable manual QA runbook and evidence template covering iPad Safari, Android Chrome and every real-AT/hardware item in `docs/accessibility.md`, with all checks explicitly marked pending/not yet executed; README, `docs/accessibility.md`, `docs/deployment.md` and product guidelines link to it and duplicate deployment checklists are consolidated. | must |
| FR-7 | Active non-archive docs are audited and corrected where they claim final art approval is pending, PWA icons are placeholders, or retired SVG production tooling is current; genuinely pending narration-voice, SFX/music listening and manual QA approvals remain explicitly pending, and historical archive records remain unchanged. | must |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | No new runtime dependency, storage key, third-party network call or external link; Firefox browser binary is dev/CI tooling only. Existing JS/CSS/WebP/precache budgets remain unchanged and enforced. |
| NFR-2 | Performance and cross-browser checks are deterministic and CI-safe: fresh browser context per measurement, fonts loaded, audio stubbed/muted as appropriate, documented fixed sampling windows and conservative headroom; no hidden retry-based masking of failures. |
| NFR-3 | Accessibility does not regress: the full axe suite runs on all three engines with zero reported violations, and calm/reduced-motion and 64 px target behavior remain verified. |
| NFR-4 | Honesty and traceability: pending manual evidence is never reported as passed; threshold constants and skip reasons are explicit and reviewable; archive history is untouched; docs links/anchors pass `pnpm check:docs`. |

## Acceptance Criteria

| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | `playwright.config.ts` includes `chromium`, `webkit` and `firefox` projects (Desktop Firefox); `pnpm test:e2e` passes E2E + axe on all three engines, and visual baselines still run Chromium-only. | FR-1 |
| AC-2 | The Firefox run completes with zero unexpected failures, console errors or axe violations; every skipped test has an explicit documented capability reason; any compatibility fixes are committed with regression tests. | FR-2 |
| AC-3 | The documented performance command passes against the production build and enforces all FR-3 thresholds, with failures clearly naming the breached budget; baseline measurements are recorded. | FR-3 |
| AC-4 | CI installs Firefox in the E2E job and runs the performance gate; `pnpm verify:full` includes the performance gate, and the full local gate passes. | FR-4 |
| AC-5 | `docs/performance.md` exists with methodology, baseline, budget table, exclusions and governance rule; README, workflow and tech-stack references point to it accurately. | FR-5 |
| AC-6 | `docs/manual-qa.md` covers iPad Safari, Android Chrome, VoiceOver, NVDA/JAWS, TalkBack, keyboard/switch/touch, zoom/text size, hardware audio/pronunciation and reduced motion with steps, expected results and evidence fields; every item is marked pending, and README/accessibility/deployment/product docs link to it without claiming manual QA passed. | FR-6 |
| AC-7 | Stale active-doc claims are corrected (final art approved 2026-12-21 per the archived approval record; production PWA icons; retired SVG pipeline framing); voice/SFX-listening/manual QA remain pending; no archived record was edited; `pnpm check:docs` passes and the audit list is recorded in verification. | FR-7 |

## Edge Cases

- Firefox headless/Playwright cannot automate some service-worker, offline or install-prompt flows; those tests may skip only on unsupported engines with explicit reasons, while Chromium coverage remains intact.
- Shared CI runner timing jitter: measurements use fresh contexts, warm-up and conservative ceilings; if a budget fails, reproduce, fix the regression, or document evidence before changing a threshold.
- Calm/reduced-motion mode intentionally disables motion; frame-pacing measurement targets normal motion, while existing calm-mode tests continue to verify frozen motion.
- Cold cache vs warm preview server: initial-view byte and network assertions use a fresh browser context; audio must not be requested before a user gesture.
- Pending hardware/AT QA may be blocked by unavailable devices; mark `not run`/`blocked`, never `passed` or `N/A` without justification.
- Archived documents legitimately contain historical "pending" language; they must not be rewritten during doc sync.
- Firefox may surface real app defects; scope allows minimal compatibility fixes, but a product-behavior redesign is a stop-and-ask condition.

## Dependencies

- **Tracks:** `20261218-production-book-art`, `20261218-audio-sfx-music-ducking`, `20261221-pwa-completion` — all merged on `main`. (Known drift: RM-14 archive metadata uses `completed` instead of `complete`; merge commit `d455e85` is on `main`.)
- **External:** Playwright Firefox browser binary for local/CI; physical iPad Safari, Android Chrome and real-AT/hardware access for the manual human gate (results may remain pending at track completion).

## Open Questions & Assumptions

- **Assumption:** Runtime performance budgets run in Chromium at 1280×800 tablet landscape against the built preview for determinism; cross-browser E2E + axe runs on all three engines; visual baselines remain Chromium-only.
- **Assumption:** Initial library-view byte ceiling is 800 KB encoded/excluding audio, generously covering shell + fonts + library painted WebP while proving audio is not loaded before interaction; baseline values will be recorded and thresholds may be tightened later only with evidence.
- **Assumption:** Existing Chromium-only service-worker/offline coverage may remain skipped on unsupported engines with documented reasons; no existing Chromium/WebKit coverage is removed.
- **Assumption:** The manual QA human gate follows the project's existing merge-gate pattern (as with final-art approval): the track can complete and reach `awaiting-merge` with manual results explicitly pending, and the merge/PR note surfaces that gate without claiming a pass.
- **Assumption:** No new open product questions; existing project docs and the user's scope choices above settle the requirements.

## References

- `conductor/roadmap.md` — RM-19 row
- `docs/accessibility.md` — RM-19 manual handoff
- `docs/deployment.md` — manual iPad smoke checklist
- `conductor/tech-stack.md` — browser targets and testing/quality layers
- `conductor/workflow.md` — verification tiers, commands, human-only exceptions
- `conductor/archive/20261220-painted-book-art-rework/verification/final-art-approval.md` — human final-art approval record
- `README.md` — stale approval/icon claims
