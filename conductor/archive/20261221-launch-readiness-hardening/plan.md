# Enforce performance budgets, cross-browser checks, and real iPad/Android QA - Implementation Plan

> **Branch:** `chore/20261221-launch-readiness-hardening`
> **Base:** `main` @ `146b7db4f098e73c053ab9c6400e8673c0e2329a`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

## Phase 1: Firefox E2E + axe parity

- **Goal:** The complete Playwright E2E + axe suite passes on Chromium, WebKit and Desktop Firefox with audited, explicit capability skips and any genuine Firefox compatibility fixes covered by regression tests.
- **Depends on:** none
- **Covers:** FR-1, FR-2, NFR-2, NFR-3, AC-1, AC-2
- **Touches:** `playwright.config.ts`, `tests/e2e/**`, `src/**` (minimal compatibility fixes only)
- **Verification:** `pnpm verify:full`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** a906ac2
- **Evidence:** conductor/tracks/20261221-launch-readiness-hardening/verification/phase-1.md

- [x] **P1.T1: Add Firefox to the Playwright E2E matrix** - covers: FR-1
  - [x] **P1.T1.1: Configure the Desktop Firefox project** — add a `firefox` project using `devices['Desktop Firefox']` alongside `chromium` and `webkit` in `playwright.config.ts`; keep visual baselines Chromium-only.
  - [x] **P1.T1.2: Audit every browser skip and condition** — inspect existing `test.skip`/browser-name branches across `tests/e2e/**`, preserve intentional Chromium-only service-worker/offline skips with explicit capability reasons, and ensure no test silently skips on Firefox without justification.
- [x] **P1.T2: Triage and fix Firefox failures** - covers: FR-2
  - [x] **P1.T2.1: Run and classify the full Firefox suite** — execute `pnpm test:e2e` and classify every failure as a genuine compatibility defect, an incorrect test assumption, or a documented browser-automation capability gap; record the triage table in phase evidence.
  - [x] **P1.T2.2: Fix genuine compatibility defects with regression coverage** — make the smallest behavior-preserving fixes in `src/**` and/or test harness corrections in `tests/e2e/**`; do not waive failures without explicit documented reasons.
- [x] **P1.T3: Prove all-engine parity and publish skip inventory** - covers: FR-1, FR-2
  - [x] **P1.T3.1: Run the full integrated gate** — re-run `pnpm verify:full` and confirm Chromium, WebKit and Firefox all pass with zero unexpected failures, console errors or axe violations, and Chromium/WebKit coverage is unchanged.
  - [x] **P1.T3.2: Record the skip inventory** — write the explicit engine/test/reason skip inventory into phase evidence for downstream CI and documentation tasks.

## Phase 2: Runtime performance budgets and CI wiring

- **Goal:** A deterministic runtime performance suite passes against the production build, enforces the agreed conservative budgets, runs via `pnpm test:perf`, is part of `pnpm verify:full`, and CI installs Firefox and runs the performance gate.
- **Depends on:** Phase 1
- **Covers:** FR-3, FR-4, NFR-1, NFR-2, AC-3, AC-4
- **Touches:** `package.json`, `playwright.performance.config.ts`, `tests/performance/**`, `.github/workflows/ci.yml`
- **Verification:** `pnpm verify:full`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** 7e209ac
- **Evidence:** conductor/tracks/20261221-launch-readiness-hardening/verification/phase-2.md

- [x] **P2.T1: Build the runtime performance measurement harness** - covers: FR-3
  - [x] **P2.T1.1: Add the dedicated performance Playwright config** — target the built preview in Chromium at 1280×800, fresh browser context per measurement, fonts loaded, audio stubbed/muted, and no changes to the deterministic visual runner.
  - [x] **P2.T1.2: Enforce load, layout and navigation budgets** — measure cold library load and first library→story-page navigation: LCP ≤ 2500 ms, CLS ≤ 0.05, no long task > 200 ms; expose thresholds as clearly named committed constants and fail with readable budget names.
  - [x] **P2.T1.3: Enforce gentle painted-motion frame pacing** — measure rAF intervals during normal-motion painted stage motion with documented warm-up/fixed window and assert p95 ≤ 34 ms.
- [x] **P2.T2: Liquidate the initial-view resource and network budgets** - covers: FR-3
  - [x] **P2.T2.1: Assert initial-view bytes and request discipline** — initial library-view encoded bytes ≤ 800 KB excluding audio (shell, fonts, styles, scripts, library painted WebP); zero audio requests before a user gesture; zero external-origin requests.
  - [x] **P2.T2.2: Verify stability across repeated runs** — run the performance suite at least three consecutive times, record measured baselines and any CI-environment notes in phase evidence, and ensure no flake-driven retry masking is used.
- [x] **P2.T3: Wire commands and CI** - covers: FR-4
  - [x] **P2.T3.1: Add the performance command and full-gate integration** — add `test:perf` to `package.json` and include it in `verify:full`; ensure preview servers start/stop cleanly and no watch process remains.
  - [x] **P2.T3.2: Extend CI with Firefox and performance** — update `.github/workflows/ci.yml` so the E2E job installs Firefox alongside Chromium/WebKit, and add the performance suite on a Chromium-enabled CI job/step with the existing trigger policy preserved.
  - [x] **P2.T3.3: Verify the wired gate end-to-end** — run `pnpm verify:full`, confirm `test:e2e` executes all three engines and `test:perf` executes after the build, and record command evidence.

## Phase 3: Unified manual QA runbook, performance docs and truth sync

- **Goal:** Committed documentation is truthful and complete: `docs/performance.md` documents measured budgets and governance; `docs/manual-qa.md` provides the unified pending human-QA runbook; stale active-doc claims are corrected without touching archives or falsely resolving pending approvals.
- **Depends on:** Phase 2
- **Covers:** FR-5, FR-6, FR-7, NFR-4, AC-5, AC-6, AC-7
- **Touches:** `docs/**`, `README.md`, `conductor/product.md`, `conductor/product-guidelines.md`, `conductor/tech-stack.md`, `conductor/workflow.md`, `conductor/tracks/20261221-launch-readiness-hardening/verification/manual-qa-handoff.md`
- **Verification:** `pnpm verify`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** 4298feb
- **Evidence:** conductor/tracks/20261221-launch-readiness-hardening/verification/phase-3.md

- [x] **P3.T1: Author performance documentation and update workflow references** - covers: FR-5
  - [x] **P3.T1.1: Create `docs/performance.md`** — document budget table, measurement methodology, recorded baseline results from Phase 2, exclusions (deferred audio, headless CI variance, physical-device 60 fps manual target), commands, and the governance rule that thresholds/waivers are never loosened silently.
  - [x] **P3.T1.2: Update workflow and stack references** — update `conductor/workflow.md` and `conductor/tech-stack.md` (and related testing/commands sections) for Firefox E2E + axe coverage, the `test:perf` gate, the skip inventory, and the unified manual QA handoff.
- [x] **P3.T2: Create the unified manual QA runbook and pending handoff** - covers: FR-6
  - [x] **P3.T2.1: Create `docs/manual-qa.md`** — cover iPad Safari, Android Chrome, VoiceOver (macOS/iOS), NVDA/JAWS, TalkBack, keyboard/switch/touch, 200%/400% zoom and OS text size, hardware audio/pronunciation, and reduced-motion checks with preconditions, steps, expected pass criteria, evidence fields, and a sign-off table; mark every item `pending — not yet executed`.
  - [x] **P3.T2.2: Link and consolidate manual QA references** — update `README.md`, `docs/accessibility.md`, `docs/deployment.md` and `conductor/product-guidelines.md` to point at the unified runbook, remove the duplicate deployment checklist, and ensure no active doc claims manual QA has passed.
  - [x] **P3.T2.3: Record the merge-gate handoff** — commit `verification/manual-qa-handoff.md` listing the pending manual items, runbook link and explicit human-gate note for PR/merge, without marking any manual check passed.
- [x] **P3.T3: Reconcile stale active documentation claims** - covers: FR-7
  - [x] **P3.T3.1: Sync final-art approval status** — update README, `conductor/product.md`, `conductor/tech-stack.md`, `conductor/product-guidelines.md` and other active docs that still say final art approval is pending, pointing to the 2026-12-21 human approval in `conductor/archive/20261220-painted-book-art-rework/verification/final-art-approval.md`; keep narration-voice and SFX/music listening approvals explicitly pending.
  - [x] **P3.T3.2: Fix PWA-icon and retired-SVG wording** — remove the README placeholder-icon claim, correct active current-state wording that implies the retired modular SVG production pipeline is still active, and record the audited file list plus remaining pending claims in phase evidence.
  - [x] **P3.T3.3: Verify docs integrity and archive immutability** — run `pnpm check:docs` and confirm `git diff --name-only -- conductor/archive` is empty; ensure no archived historical record was edited.

## Phase R1: Review Fixes

- **Goal:** Resolve review findings F1, F2, F3, F4, F5, F6, F7, F8.
- **Depends on:** Phase 3
- **Covers:** F1, F2, F3, F4, F5, F6, F7, F8 (FR-3, FR-4, FR-5, FR-7, NFR-2, NFR-4, AC-3, AC-4, AC-5, AC-7)
- **Touches:** `tests/performance/performance.spec.ts`, `docs/manual-qa.md`, `docs/performance.md`, `docs/accessibility.md`, `conductor/workflow.md`, `.github/workflows/ci.yml`, `docs/deployment.md`, `conductor/tech-stack.md`, `docs/art/fidelity-checklist.md`, `docs/art/style-bible.md`, `README.md`
- **Verification:** `pnpm verify:full`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** bbb04c7
- **Evidence:** conductor/tracks/20261221-launch-readiness-hardening/verification/phase-R1.md

- [x] **R1.T1: Resolve review findings F1-F8** - covers: F1, F2, F3, F4, F5, F6, F7, F8

<!--
Review fixes are appended by `conductor-review` as Phase R1 etc. if needed.
-->

---

**Plan summary:** 3 phases, 9 top-level tasks / 31 checkboxes total, disjoint phase scopes, dependencies `Phase 1 → Phase 2 → Phase 3`. Phase 1 proves cross-browser parity; Phase 2 builds and wires performance + CI; Phase 3 delivers honest docs and the human QA gate.

