## Summary

Adds a complete WCAG 2.2 A/AA audit and non-certification conformance record in `docs/accessibility.md`, expands axe coverage to WCAG 2.0/2.1/2.2 A/AA tags across routes and states in Chromium and WebKit, and remediates the prioritized findings from the audit. Fixes include compact-viewport hotspot stacking clear of the story panel/caption, live-region semantics for narration status, and labelled landmarks for the library and not-found views, with regression coverage and synced documentation.

## Track

- **ID:** `20261221-wcag-22-aa-audit`
- **Type:** `feature`
- **Spec:** [`conductor/archive/20261221-wcag-22-aa-audit/spec.md`](conductor/archive/20261221-wcag-22-aa-audit/spec.md)
- **Plan:** [`conductor/archive/20261221-wcag-22-aa-audit/plan.md`](conductor/archive/20261221-wcag-22-aa-audit/plan.md)
- **Review:** [`conductor/archive/20261221-wcag-22-aa-audit/review.md`](conductor/archive/20261221-wcag-22-aa-audit/review.md)

## What happened

| Phase | Goal | Result | Checkpoint | Notes |
| --- | --- | --- | --- | --- |
| 1: WCAG 2.2 AA Audit Baseline and Expanded Axe Coverage | Inventory, methodology, complete WCAG 2.2 A/AA criterion table, expanded axe tags, manual/browser audit, prioritized findings | verified | `1ed54ac` | Accepted deviation: `tests/e2e/painted-cover.spec.ts` expanded axe tags (smallest necessary change) |
| 2: Remediation and Regression Tests | Fix prioritized findings (compact hotspot stacking, narration live status, named regions) with regression tests | verified | `1fad85a` | Audit findings F4/F5 documented as accepted design decisions; 28 visual baselines unchanged |
| 3: Conformance Record, Docs Sync, and Full Verification | Finalize conformance record, sync reader docs, run `pnpm verify:full` | verified | `8b7cb8a` | Conductor doc sync completed separately in `511a264`; RM-19 manual hardware/VoiceOver handoff recorded |
| R1: Review Fixes | Resolve review findings F1–F5 | verified | `2a77ff8` | Archive-safe doc links, `expect.poll` WebKit focus-scroll stabilization, docs/test polish |

## Requirements

- [x] `FR-1` — Complete audit inventory and WCAG 2.2 A/AA criterion-by-criterion table in `docs/accessibility.md` (test: `tests/unit/accessibility-record.test.ts`)
- [x] `FR-2` — Identified failures fixed or explicitly documented with rationale/handoff (`tests/e2e/reader-accessibility.spec.ts`, `tests/e2e/reader-hotspots.spec.ts`)
- [x] `FR-3` — Axe runs WCAG 2.0/2.1/2.2 A/AA tags across routes/states in Chromium and WebKit with zero violations (`tests/e2e/reader-accessibility.spec.ts`, `tests/e2e/grown-ups.spec.ts`, `tests/e2e/painted-cover.spec.ts`)
- [x] `FR-4` — Keyboard/focus operation, order, visibility, non-obscured focus, no traps, shortcuts, and main focus verified (`tests/e2e/reader-accessibility.spec.ts`, `tests/e2e/reader-shell.spec.ts`)
- [x] `FR-5` — Contrast, zoom 200%/400%, text spacing/reflow, reduced motion, audio/narration controls verified (`tests/e2e/reader-accessibility.spec.ts`, `tests/e2e/reader-narration.spec.ts`, `tests/e2e/reader-motion.spec.ts`)
- [x] `FR-6` — Landmarks, headings, names/roles/states, live status, titles, lang, hidden decorative art verified (`tests/e2e/reader-accessibility.spec.ts`, `tests/unit/audio-ui.test.ts`, `tests/unit/painted-views.test.ts`)
- [x] `FR-7` — Target sizes/spacing, pointer alternatives, distinct states, and consistent navigation/help/errors verified (`tests/e2e/reader-accessibility.spec.ts`, `tests/unit/grown-ups-view.test.ts`)
- [x] `FR-8` — All 13 non-applicable criteria documented with rationales (`tests/unit/accessibility-record.test.ts`)
- [x] `FR-9` — Honest non-certification conformance record, limitations, RM-19 handoff; synced docs without in-app accessibility section (`docs/accessibility.md`, `README.md`, `docs/reader-shell.md`, `docs/grown-ups.md`)
- [x] `FR-10` — Unit, E2E, axe, visual coverage updated; ≥80% coverage; `pnpm verify:full` and `pnpm check:docs` pass (`tests/unit/*`, `tests/e2e/*`)
- [x] `NFR-1` — Painted art, calm aesthetic, narration/read-along, hotspots, and layout preserved; 28/28 visual baselines unchanged
- [x] `NFR-2` — Chromium + WebKit verified; real assistive-technology/hardware QA handed off to RM-19, not claimed passed
- [x] `NFR-3` — No new runtime dependencies, storage keys, network requests, analytics, or external links; bundle budgets preserved (JS 98.14 kB / CSS 7.46 kB gzip)
- [x] `NFR-4` — Deterministic tests; WebKit focus-scroll race resolved with `expect.poll`
- [x] `NFR-5` — Docs accurate and link-checked; automated vs manual evidence distinguished (`pnpm check:docs`: 35 files / 505 links / 0 issues)
- [x] `AC-1` — Complete criterion table with 2.2 additions, N/A rationales, evidence, limitations, and RM-19 handoff in `docs/accessibility.md`
- [x] `AC-2` — All audit findings fixed or documented as accepted with rationale; no unresolved must-fix A/AA failure
- [x] `AC-3` — Zero WCAG 2.2 AA axe violations across routes/states in Chromium and WebKit (documented Chromium-only service-worker offline skips)
- [x] `AC-4` — Keyboard/focus tests verify Tab order, activation, shortcuts, main focus, visible/non-obscured focus, and no traps
- [x] `AC-5` — Contrast/non-text contrast, target sizes/spacing, zoom, text spacing, and reflow tests pass across target viewports
- [x] `AC-6` — Semantics/AT, live status, language/title, hidden art, audio controls, and reduced motion verified
- [x] `AC-7` — Consistent nav/help/error states, pointer alternatives, and N/A criteria verified/documented
- [x] `AC-8` — Docs synced, `pnpm check:docs` passes, no in-app accessibility section, honest non-certification language
- [x] `AC-9` — `pnpm verify:full` passes at final review-fix checkpoint `2a77ff8`: 90.6% statement coverage, budgets preserved, no visual baseline updates

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| format | `pnpm format:check` | pass | 195 files at `2a77ff8` (`conductor/archive/20261221-wcag-22-aa-audit/verification/phase-R1.md`) |
| lint | `pnpm lint` | pass | Exit 0, warnings only at `2a77ff8` |
| typecheck | `pnpm check` | pass | 0 errors / 0 warnings at `2a77ff8` |
| unit + coverage | `pnpm test:coverage` | pass | Vitest 38 files / 576 tests; 90.6% statements, 85.38% branches, 90.37% functions, 90.7% lines |
| asset + content | `pnpm validate:assets`, `pnpm optimize:art:check`, `pnpm validate:content` | pass | 8/8 asset checks, 11/11 art checks, 1 story manifest validated |
| docs | `pnpm check:docs` | pass | 35 files / 505 links / 0 issues (archive-safe after F1 fix) |
| build | `pnpm build` | pass | JS 98.14 kB gzip / CSS 7.46 kB gzip; PWA precache 25 entries |
| e2e / a11y | `pnpm test:e2e` | pass | Chromium + WebKit 346 tests: 342 passed, 4 intentional Chromium-only service-worker skips |
| visual | `pnpm test:visual` | pass | 28/28 Chromium visual baselines passed; no baseline updates |
| integrated | `pnpm verify:full` | pass | `conductor/archive/20261221-wcag-22-aa-audit/verification/integrated.md`, `phase-3.md`, `phase-R1.md` |

## Media

Compact 320×568 story page 3 at checkpoint `2a77ff8`, showing the remediation where the hotspot stacks below the story panel/caption and remains keyboard-focusable (screenshot captured against the branch under review):

![Compact page 3 hotspot stacked below story panel and caption](https://github.com/user-attachments/assets/caa95ae1-4d26-4215-b73d-749bc90de7c1)

## Review

- **Verdict:** `PASS`
- **Rounds:** 2
- **Fixed:** 5 findings (F1–F5 in round 1; round 2 confirmed all resolved with zero new findings)
- **Accepted/deferred:** 0 review findings (audit findings F4/F5 are documented accepted design decisions in `docs/accessibility.md`)

## Deviations and risks

- `tests/e2e/painted-cover.spec.ts` was outside Phase 1's `tests/e2e/reader-*.spec.ts` wildcard; expanded its two untagged axe runs to WCAG 2.2 A/AA tags as the smallest necessary change, reported and accepted in `verification/phase-1.md`.
- Conductor product/guideline/tech-stack doc sync (`conductor/product.md`, `conductor/product-guidelines.md`, `conductor/tech-stack.md`) is owned by the primary agent and committed separately in `511a264`; phase subagents independent verification guard excludes conductor doc edits.
- Real VoiceOver/NVDA/JAWS/TalkBack, physical keyboard/switch/touch, OS text size, hardware audio, and calibrated display contrast remain manual handoff under RM-19 and are not claimed as passed.
- No runtime dependencies, storage keys, network calls, or analytics were added.

## Follow-ups

- RM-19 manual assistive-technology and hardware QA handoff is documented in `docs/accessibility.md`; no other follow-ups.

## Rollback

```bash
# Merge commit
git revert --no-edit -m 1 <merge-commit>

# Squash commit
git revert --no-edit <squash-commit>
```

No data migration or feature flag applies. The branch changes are code/docs/tests only and can be reverted with a standard revert commit.
