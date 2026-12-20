# Audit and remediate accessibility to WCAG 2.2 AA across reader, calm mode, narration, and overlays - Implementation Plan

> **Branch:** `feat/20261221-wcag-22-aa-audit`
> **Base:** `main` @ `d81420fea6ffbc9fa0f616f1d0c5125ee581cbd5`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

## Phase 1: WCAG 2.2 AA Audit Baseline and Expanded Axe Coverage

- **Goal:** Complete the criterion-by-criterion audit across all routes/states with findings prioritized; expand axe suites to WCAG 2.0/2.1/2.2 A/AA tags in Chromium and WebKit; draft `docs/accessibility.md` with the inventory, method, and initial findings.
- **Depends on:** none
- **Covers:** FR-1, FR-3, FR-8, AC-1
- **Touches:** `docs/accessibility.md`, `tests/e2e/reader-accessibility.spec.ts`, `tests/e2e/grown-ups.spec.ts`, `tests/e2e/reader-*.spec.ts`, `tests/unit/**`, `docs/reader-shell.md`, `conductor/tracks/20261221-wcag-22-aa-audit/verification/**`
- **Verification:** `pnpm verify`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** 1ed54ac
- **Evidence:** conductor/tracks/20261221-wcag-22-aa-audit/verification/phase-1.md

- [x] **P1.T1: Audit Inventory, Method, and Criterion Table Skeleton** - covers: FR-1
  - [x] **P1.T1.1: Document route/state inventory (library, cover, pages 1–8, end, grown-ups, not-found; normal/calm, narration, hotspot, keyboard, viewports, offline/fallback) and audit methodology**
  - [x] **P1.T1.2: Create the WCAG 2.2 A/AA criterion table in `docs/accessibility.md` including the WCAG 2.2 additions and planned/not-applicable rationales**
- [x] **P1.T2: Expand Axe Coverage to WCAG 2.2 AA Tags** - covers: FR-3
  - [x] **P1.T2.1: Update axe runs across all routes/states in Chromium and WebKit to include WCAG 2.0/2.1/2.2 A/AA tags and record baseline findings**
- [x] **P1.T3: Manual/Browser Criterion Checks** - covers: FR-1, FR-4, FR-5, FR-6, FR-7
  - [x] **P1.T3.1: Perform and record browser checks for keyboard/focus order/visibility/not-obscured/traps, zoom 200%/400%, text spacing, reflow, contrast/non-text contrast/target sizes, semantics/landmarks/names/roles/live regions, audio controls/reduced motion, consistent nav/help/errors/pointer alternatives**
  - [x] **P1.T3.2: Consolidate prioritized findings (with file/state evidence) into `docs/accessibility.md` and update the criterion table results baseline**
- [x] **P1.T4: Phase 1 Verification** - covers: AC-1 (partial)
  - [x] **P1.T4.1: Run `pnpm verify`, record evidence in `verification/phase-1.md`, and mark phase verified**

## Phase 2: Remediation and Regression Tests

- **Goal:** Resolve every identified WCAG 2.2 AA finding in app code/styles/copy and add automated regression coverage with zero WCAG 2.2 AA axe violations and no visual/calm/art regressions.
- **Depends on:** Phase 1
- **Covers:** FR-2, FR-4, FR-5, FR-6, FR-7, FR-8, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7
- **Touches:** `src/components/reader/**`, `src/lib/reader/**`, `src/App.svelte`, `src/lib/ui-strings.ts`, `src/styles/**`, `tests/e2e/**`, `tests/unit/**`, `tests/visual/**`, `docs/accessibility.md`, `conductor/tracks/20261221-wcag-22-aa-audit/verification/**`
- **Verification:** `pnpm verify`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** 1fad85a
- **Evidence:** conductor/tracks/20261221-wcag-22-aa-audit/verification/phase-2.md

- [x] **P2.T1: Semantics, AT, Focus, and Keyboard Remediation** - covers: FR-2, FR-4, FR-6
  - [x] **P2.T1.1: Fix all semantics/AT/focus/keyboard findings (landmarks, headings, names/roles/states, live regions/status announcements, titles/lang, focus order/visibility/not-obscured, keyboard shortcuts/traps)**
- [x] **P2.T2: Perceptual, Pointer, and Consistency Remediation** - covers: FR-2, FR-5, FR-7, FR-8
  - [x] **P2.T2.1: Fix all contrast/non-text contrast, target size/spacing, zoom/text-spacing/reflow, colour-only cue, motion/reduced-motion, audio-control, pointer-alternative, and consistent nav/help/error findings; document N/A criteria rationales**
- [x] **P2.T3: Regression Coverage for All Fixes** - covers: FR-3, FR-4, FR-5, FR-6, FR-7
  - [x] **P2.T3.1: Add/update automated tests: WCAG 2.2 AA axe zero violations across routes/states in Chromium+WebKit; keyboard/focus; contrast/target sizes; zoom 200%/400%/text spacing/reflow; semantics/AT/live regions; reduced motion/audio controls; refresh visual baselines only for intentional UI changes**
- [x] **P2.T4: Phase 2 Verification** - covers: AC-2, AC-3, AC-4, AC-5, AC-6, AC-7
  - [x] **P2.T4.1: Run `pnpm verify`, update findings/results in `docs/accessibility.md`, record evidence in `verification/phase-2.md`, and mark phase verified**

## Phase 3: Conformance Record, Docs Sync, and Full Verification

- **Goal:** Finalize the WCAG 2.2 AA conformance record with evidence, limitations, and RM-19 manual handoff; sync docs; pass `pnpm verify:full`.
- **Depends on:** Phase 2
- **Covers:** FR-9, FR-10, NFR-1, NFR-2, NFR-3, NFR-4, NFR-5, AC-1, AC-8, AC-9
- **Touches:** `docs/accessibility.md`, `docs/reader-shell.md`, `docs/grown-ups.md`, `README.md`, `conductor/product.md`, `conductor/product-guidelines.md`, `conductor/tech-stack.md`, `tests/**`, `conductor/tracks/20261221-wcag-22-aa-audit/verification/**`
- **Verification:** `pnpm verify:full`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** 8b7cb8a
- **Evidence:** conductor/tracks/20261221-wcag-22-aa-audit/verification/phase-3.md

- [x] **P3.T1: Finalize Conformance Record** - covers: FR-1, FR-9
  - [x] **P3.T1.1: Complete every criterion row (Supports / Partially Supports / Does Not Apply with rationale), link evidence tests, list known limitations and RM-19 manual hardware/VoiceOver handoff, and include a non-certification statement**
- [x] **P3.T2: Documentation Sync** - covers: FR-9
  - [x] **P3.T2.1: Update reader-shell/grown-ups/README and product/tech-stack docs for audit results and links; keep accessibility record docs-only (no in-app section); verify `pnpm check:docs`**
- [x] **P3.T3: Full Gate and Phase Evidence** - covers: FR-10, AC-8, AC-9
  - [x] **P3.T3.1: Run `pnpm verify:full`, confirm coverage/budgets/visual results, record evidence in `verification/phase-3.md`, and mark phase verified**

## Phase R1: Review Fixes

- **Goal:** Resolve review findings F1, F2, F3, F4, and F5.
- **Depends on:** Phase 3
- **Covers:** F1, F2, F3, F4, F5
- **Touches:** `docs/accessibility.md`, `tests/e2e/reader-accessibility.spec.ts`, `tests/e2e/grown-ups.spec.ts`, `conductor/tracks/20261221-wcag-22-aa-audit/verification/phase-R1.md`
- **Verification:** `pnpm verify:full`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** 2a77ff8
- **Evidence:** conductor/tracks/20261221-wcag-22-aa-audit/verification/phase-R1.md

- [x] **R1.T1: Resolve F1, F2, F3, F4, and F5** — covers: F1, F2, F3, F4, F5
