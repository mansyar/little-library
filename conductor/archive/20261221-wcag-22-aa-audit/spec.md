# Audit and remediate accessibility to WCAG 2.2 AA across reader, calm mode, narration, and overlays - Specification

> Requirements are stable. Once an `FR`, `NFR`, or `AC` ID is approved, do not
> renumber it. If a requirement is removed, mark it `Withdrawn` instead of
> deleting it.

## Overview

Conduct a full, criterion-by-criterion WCAG 2.2 A/AA accessibility audit across
all reader, grown-ups, and fallback routes and their interactive states; fix
every identified failure in the app without regressing the painted art, calm
mode, narration, hotspot, or layout contracts; strengthen automated axe and
browser checks to WCAG 2.2 AA; and commit a plain-language conformance record
(`docs/accessibility.md`) with evidence, honest limitations, and the handoff for
hardware/VoiceOver QA in RM-19.

## Problem / Motivation

The project has a strong accessibility baseline — semantic landmarks, visible
focus, 64 px targets, keyboard operation, calm/reduced-motion support, and
Playwright axe checks with zero serious/critical violations — but there has been
no systematic WCAG 2.2 AA criterion-by-criterion audit. Existing axe checks
target serious/critical violations only, not full A/AA rule coverage; manual
criteria such as focus not obscured, reflow/text spacing/zoom, non-text
contrast, consistent help/navigation, pointer alternatives, and screen-reader
semantics have not been consolidated and verified end to end. Without this
audit, the "accessible by default" promise and the public showcase claim are
unverified.

## Goals & Success Metrics

- **Goal:** Produce a complete WCAG 2.2 AA audit and remediate all findings
  across every current route and interactive state, with automated regression
  coverage and an honest conformance record.
- **Metric:** Criterion-by-criterion record in `docs/accessibility.md` covering
  all A/AA criteria (including WCAG 2.2 additions); WCAG 2.2 AA axe suites pass
  with zero violations across all views/states in Chromium + WebKit; targeted
  keyboard/focus, contrast/target, zoom/reflow/text-spacing, and semantics
  tests pass; `pnpm verify:full` green with ≥80% coverage on changed code.

## Scope

### In Scope

- Audit inventory and method covering library, cover, Story Pages 1–8, end,
  grown-ups, and not-found routes; normal and calm modes (in-app and OS reduced
  motion); narration idle/playing/paused/ended/muted/error; hotspot idle/
  responding/Sound off; keyboard/focus/Tab order; pointer/touch/swipe
  alternatives; 1280×800, 1024×768, and 390×844; offline and image-error
  fallbacks.
- Full WCAG 2.2 A/AA criterion-by-criterion review, explicitly including 2.2
  criteria: 2.4.11 Focus Not Obscured (Minimum), 2.5.7 Dragging Movements,
  2.5.8 Target Size (Minimum), 3.2.6 Consistent Help, 3.3.7 Redundant Entry,
  and 3.3.8 Accessible Authentication (Minimum), with not-applicable criteria
  documented with reasons.
- Remediation of all identified A/AA failures in app code, styles, copy, or
  interaction while preserving the approved painted art, calm-mode aesthetic,
  narration/hotspot semantics, and existing budgets.
- Expanded automated axe coverage using WCAG 2.0/2.1/2.2 A/AA tags across all
  routes and states in Chromium and WebKit, plus targeted Playwright/unit tests
  for keyboard/focus, contrast/target sizes, zoom 200%/400%, text spacing,
  reflow, semantics/AT names/roles/live regions, and reduced motion.
- Committed `docs/accessibility.md` conformance record with scope, methodology,
  criterion table, results, evidence links, known limitations, and manual
  hardware/VoiceOver QA handoff for RM-19; docs sync for affected contracts.

### Out of Scope

- Newly introduced PWA install/update UI from RM-16 (audited in RM-16's own
  accessibility acceptance; final cross-check belongs to RM-18 coverage).
- Real iPad Safari / VoiceOver / Android TalkBack hardware QA (RM-19 manual
  gate).
- New product features, art master regeneration, narration/audio changes,
  backend/accounts, or multi-book catalog work.
- WCAG AAA criteria, formal third-party certification, or adding an in-app
  accessibility statement page/section (docs-only record chosen).
- Cleanup of unrelated stale post-art-approval docs and roadmap/doctor debt
  (separate fast-track chore).

## Functional Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | A complete audit inventory and criterion-by-criterion WCAG 2.2 A/AA table (including WCAG 2.2 additions) covers all routes/states, with applicability, result, evidence, and limitations recorded in `docs/accessibility.md`. | must |
| FR-2 | Every identified WCAG 2.2 A/AA failure is remediated in app code/styles/copy, or explicitly documented as an accepted/deferred limitation with rationale and owner/handoff. | must |
| FR-3 | Axe tests run WCAG 2.0/2.1/2.2 A/AA tags across all routes/states (normal/calm, narration, hotspot, offline/error) in Chromium and WebKit and pass with zero violations (or documented justified exception). | must |
| FR-4 | Keyboard and focus behavior is audited and regression-tested: full keyboard operation, logical focus order, visible focus, focus not obscured, no keyboard traps, main focus after route changes, shortcuts, and editable-target exclusions. | must |
| FR-5 | Perceptual requirements are audited/remediated and tested: text and non-text/focus contrast, no colour-only cues, 200%/400% zoom and text-spacing/reflow without clipped content or horizontal overflow at target viewports, reduced motion/calm, and audio/narration controls/alternatives. | must |
| FR-6 | Semantics and assistive-technology support is verified: landmarks, heading hierarchy, accessible names/roles/states, live-region/status announcements, document titles, language, and decorative art hidden from assistive tech. | must |
| FR-7 | Pointer/target and consistency requirements are verified: interactive targets meet minimum size (project 64 px+) and spacing, drag/swipe gestures have simple button/keyboard alternatives, hover/focus/down states are distinct, and navigation/help/error identification is consistent. | must |
| FR-8 | Non-applicable criteria (e.g., authentication, redundant entry, time limits, moving-content pause if not applicable) are explicitly documented as Not Applicable with rationale rather than left blank. | must |
| FR-9 | `docs/accessibility.md` is a clear, honest conformance record (non-certification language, known limitations, RM-19 manual device/VoiceOver handoff) and affected docs are synced without adding an in-app accessibility section; no unsupported conformance claims. | must |
| FR-10 | Unit, E2E, axe, and visual tests are updated (visual baselines only when intentional UI changes); new/changed code keeps ≥80% coverage; `pnpm verify:full` and `pnpm check:docs` pass. | must |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | WCAG 2.2 AA is the target; remediation must not regress approved painted art, calm-mode aesthetic, narration/read-along, hotspots, or layout contracts. |
| NFR-2 | Verification runs in Chromium and WebKit; hardware-dependent VoiceOver/Safari/Android checks are recorded as manual QA handoff (RM-19), not claimed as passed. |
| NFR-3 | No new runtime dependencies, storage keys, network requests, analytics, or external links; no dependency or bundle-budget regressions. |
| NFR-4 | Tests are deterministic; any accepted exception is narrow, documented, and linked from the conformance record. |
| NFR-5 | Documentation stays accurate and link-checked; accessibility records use honest language and distinguish automated vs manual evidence. |

## Acceptance Criteria

| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | `docs/accessibility.md` contains the inventory, methodology, complete WCAG 2.2 A/AA criterion table (incl. 2.2 additions and N/A rationales), evidence, limitations, and RM-19 handoff. | FR-1, FR-8, FR-9 |
| AC-2 | All audit findings are fixed with regression tests or explicitly documented as accepted/deferred with rationale; no unresolved must-fix A/AA failure remains. | FR-2 |
| AC-3 | WCAG 2.2 AA axe suites pass with zero violations across all routes/states in Chromium and WebKit, including narration, hotspot, calm, offline, and error states. | FR-3 |
| AC-4 | Keyboard/focus tests verify Tab order, activation, shortcuts, main-focus navigation, visible focus, non-obscured focus, and absence of traps. | FR-4 |
| AC-5 | Contrast/non-text contrast, target size/spacing, zoom 200%/400%, text spacing, and reflow tests pass at 1280×800, 1024×768, and 390×844 without clipping primary controls/content. | FR-5, FR-7 |
| AC-6 | Semantics/AT tests confirm landmarks, headings, names/roles/states, live status announcements, titles, lang, and hidden decorative art; audio controls/alternatives and reduced-motion behavior verified. | FR-5, FR-6 |
| AC-7 | Consistent navigation/help/error states and pointer alternatives are verified; non-applicable criteria are documented with rationale. | FR-7, FR-8 |
| AC-8 | Docs and `docs/accessibility.md` are synced, `pnpm check:docs` passes, no in-app accessibility section is added, and conformance language is honest/non-certification. | FR-9, NFR-5 |
| AC-9 | `pnpm verify:full` passes with ≥80% coverage on new/changed code, existing budgets preserved, and visual baselines updated only for intentional UI changes. | FR-10, NFR-1, NFR-3 |

## Edge Cases

- Focus after client-side route changes, history navigation, or dialogue-free
  view swaps: focus target exists, is visible, and is not hidden behind
  headers/panels.
- OS reduced-motion changes live or in-app calm toggles mid-animation/mid-calm:
  state reflects both, no motion/confusing announcements.
- Narration error/loading/muted/paused status and hotspot polite live status:
  announcements are distinct, atomic, and not duplicated or stolen.
- Hotspot button near panel/viewport edge at 1024×768 or phone portrait:
  focus outline/target not obscured; panel avoidance preserved.
- Keyboard arrows on story pages vs editable targets/modifiers; Enter/Space on
  hotspot activates once; swipe has equivalent buttons/keys.
- 200%/400% zoom, text spacing, phone 390×844 scrolling: panels wrap/scroll and
  controls remain reachable; no horizontal overflow.
- Dynamic inline style attributes (hotspot position, painted transforms) remain
  compatible with color/contrast and CSP unaffected; focus rings remain 3 px+
  and visible on painted backgrounds.
- Offline deep links/fallback error states (missing image/audio, 404): same
  focus/heading/live-region guarantees.
- Visual baselines: only intentional UI changes refresh baselines; no accidental
  large diffs from font/rendering drift.

## Dependencies

- **Tracks:** `20261216-reader-shell`,
  `20261216-audio-controller-readaloud`,
  `20261216-motion-parallax-calm-mode`,
  `20261217-tap-to-discover-hotspot-system`,
  `20261218-production-book-art`, `20261218-grown-ups-panel`,
  `20261220-painted-book-art-rework` (all complete and merged).
- **External:** none; uses existing Playwright Chromium/WebKit, axe-core, and
  the existing test stack. No new services or dependencies.

## Open Questions & Assumptions

- **Assumption (approved):** Full criterion-by-criterion audit + remediation +
  committed conformance record is in scope; hardware VoiceOver/iPad checks
  remain manual QA deferred to RM-19.
- **Assumption (approved):** Accessibility record is docs-only; no new in-app
  accessibility section on `/grown-ups` or elsewhere.
- **Assumption (approved):** New RM-16 install/update UI is verified for
  accessibility within RM-16; this track audits the current merged surfaces.
- **Assumption:** Axe violations at any impact level for WCAG 2.2 AA tags are
  treated as findings unless explicitly documented as an accepted exception
  with rationale; existing zero serious/critical baseline remains a minimum.
- **Assumption:** Visual baselines refresh only where remediation intentionally
  changes UI; calm/painted/hotspot contracts remain unchanged.

## References

- Accessibility baseline and product guidelines: `conductor/product.md`,
  `conductor/product-guidelines.md` (Accessibility section), `conductor/tech-stack.md`.
- Current reader/accessibility behavior: `docs/reader-shell.md`,
  `docs/grown-ups.md`, `README.md`.
- Existing test suites: `tests/e2e/reader-accessibility.spec.ts`,
  `tests/e2e/grown-ups.spec.ts`, `tests/e2e/reader-*.spec.ts`,
  `tests/e2e/painted-cover.spec.ts`, `tests/visual/reader-shell.spec.ts`.
- Roadmap item: `RM-17`.
