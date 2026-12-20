# Phase 2 Verification — WCAG 2.2 AA Remediation and Regression Coverage

- **Track:** 20261221-wcag-22-aa-audit — Audit and remediate accessibility to WCAG 2.2 AA across reader, calm mode, narration, and overlays
- **Phase:** 2 — Remediate WCAG 2.2 AA findings and add regression coverage
- **Date:** 2026-12-21
- **Branch:** `feat/20261221-wcag-22-aa-audit`
- **Base commit:** `779f6379ed4cc53c50dcca35f28713716d3b55fa`
- **Head commit (verified implementation state):** `28c758d` (`docs(a11y): record Phase 2 remediation and accepted design decisions`), preceded by `49e7bfd` (`test(a11y): cover compact hotspots, status semantics, regions and reflow`), `7838c94` (`fix(a11y): stack compact hotspots clear of story panels`), and `bf0219e` (`fix(a11y): announce narration loading and name reader regions`); this evidence file is recorded in a follow-up verification commit.
- **Result:** verified

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| Reflow overlap audit | `node .conductor/evidence/viewport-overlap-audit.mjs` | 0 | Post-fix audit at 1280×800, 640×400, 390×844, and 320×568 across pages 1–8 returned `results: []` (no hotspot/panel/caption overlaps, no horizontal overflow); updated `.conductor/evidence/viewport-overlap-audit.json`. |
| Unit (targeted) | `pnpm exec vitest run --maxWorkers=2 tests/unit/audio-ui.test.ts tests/unit/painted-hotspot.test.ts tests/unit/reader-library-render.test.ts tests/unit/painted-views.test.ts tests/unit/motion-ui.test.ts tests/unit/hotspot-ui.test.ts tests/unit/reader-shell-discipline.test.ts` | 0 | 7 files, 71 tests passed (74.92s); covers loading/error single polite `role="status"`, compact hotspot fallback geometry, library/not-found region labels, painted view contracts, and reader-shell discipline. |
| E2E Chromium (accessibility + hotspots) | `pnpm exec playwright test --project=chromium tests/e2e/reader-accessibility.spec.ts tests/e2e/reader-hotspots.spec.ts --workers=2` | 0 | 85 tests passed (4.6m); includes expanded WCAG 2.0/2.1/2.2 A/AA axe tags across routes/states, compact 640×400/320×568 hotspot/panel checks pages 1–8, loading narration status assertions, named regions, compact calm-toggle/navigation checks, and reflow/text-spacing tests. |
| E2E WebKit (new/affected Phase 2 tests) | `pnpm exec playwright test --project=webkit tests/e2e/reader-accessibility.spec.ts tests/e2e/reader-hotspots.spec.ts -g "names every reader view\|stacks compact-viewport\|keeps compact phone\|reflows without clipping\|activates during narration loading" --workers=2` | 0 | 5 tests passed (24.0s); confirms named regions, compact hotspot stacking with axe on page 3 idle/responding, compact calm-toggle/navigation, reflow/text spacing, and narration loading status in WebKit. |
| Visual baselines | `pnpm test:visual` | 0 | 28 Chromium visual tests passed (38.0s); no baseline updates needed (only compact short/narrow viewports were affected). |
| Phase verification | `pnpm verify` | 0 | Passed all stages on retry: `format:check` (194 files), `oxlint` (warnings only, no errors), `svelte-check` (0 errors/0 warnings), `vitest run --coverage` (37 files, 571 tests passed; statements 90.6%, branches 85.38%, functions 90.37%, lines 90.7%), `validate:assets` (8/8), `optimize:art:check` (11/11), `validate:content` (1 story manifest), `check:docs` (35 files, 367 links, 0 issues), `vite build` + PWA precache (25 entries; JS 98.14 kB gzip, CSS 7.46 kB gzip, within budgets). |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| FR-2 | Remediate every identified WCAG 2.2 A/AA failure or document accepted/deferred findings with rationale. | F1 fixed in `TapHotspot.svelte`/`reader.css`, F2 fixed in `NarrationStatus.svelte`, F3 fixed in `LibraryView.svelte`/`NotFoundView.svelte`; F4 and F5 recorded as accepted design decisions with regression assertions in `docs/accessibility.md` and `tests/e2e/reader-accessibility.spec.ts`. | Met |
| FR-4 | Keyboard and focus accessibility verified, including order, activation, visible focus, non-obscured focus, and arrow-key exclusions. | Existing Tab/focus-order/main-focus/Enter/Space tests plus compact hotspot keyboard reachability, visible outline, Enter activation tests in `tests/e2e/reader-accessibility.spec.ts`; arrow shortcut modifier/editable-target exclusions covered by `tests/unit/reader-input.test.ts` and `tests/e2e/reader-shell.spec.ts`; existing non-trap audit. | Met |
| FR-5 | Perceptual requirements verified: contrast, non-text contrast, colour-only cues, 200%/400% zoom, text spacing, reflow, reduced motion, audio controls. | Baseline computed contrast/audio/reduced-motion checks in `docs/accessibility.md`; F1 zoom/reflow fix with committed reflow at 640×400/320×568/320×200 across all views and text-spacing overrides at 1280×800/390×844; F4 colour/accessible-state rationale; `reader-motion`, `reader-narration`, and `reader-audio-mix` suites unchanged and green in Phase 1/visual checks. | Met |
| FR-6 | Semantics and assistive-technology support verified: landmarks, headings, names/roles/states, live regions, titles, lang, decorative art hiding. | Named-region E2E test across all views (F3), loading/error single atomic `role="status"` unit and E2E assertions (F2), existing title/lang/heading/decorative-SVG/aria-describedby tests; axe WCAG 2.2 A/AA tags zero violations. | Met |
| FR-7 | Pointer, target size, and consistency requirements verified, including pointer alternatives and consistent navigation/help/error presentation. | Existing 64px minimum target checks extended to compact 640×400/320×568; visual-only F5 reading-chrome pattern documented with entry-link and compact navigation assertions; pointer/swipe alternatives and error recovery copy verified by existing hotspot/narration tests and axe suites. | Met |
| FR-8 | Non-applicable criteria documented as N/A with rationale. | `docs/accessibility.md` 55-row WCAG 2.2 A/AA table retains N/A rationales for audio-description/live-caption/input-purpose/motion-actuation/forms/auth/redundant-entry criteria and 3.2.6 consistent-help rationale updated for accepted F5. | Met |
| AC-2 | All findings fixed or documented as accepted with rationale. | F1–F5 resolution blocks in `docs/accessibility.md` updated with file/test evidence; `tests/e2e/reader-accessibility.spec.ts`, `tests/e2e/reader-hotspots.spec.ts`, and unit tests cover each resolution. | Met |
| AC-3 | Axe WCAG 2.0/2.1/2.2 A/AA tags return zero violations across routes/states in Chromium and WebKit, including narration, hotspot, calm, offline/error states. | Phase 1 baseline: 52-run baseline 0 violations, 114 reader-accessibility + 39 grown-ups/painted-cover E2E passed Chromium+WebKit. Phase 2: Chromium accessibility/hotspots 85 tests passed, targeted WebKit new/affected tests 5 passed including axe on compact hotspots; loading/error status semantics added without duplicate status. Existing Chromium-only offline test and WebKit offline skip remain documented limitations; Phase 3 runs full `pnpm verify:full`. | Met (Phase 2 targeted; Phase 3 final full-run confirmation) |
| AC-4 | Keyboard/focus regression tests exist and pass (Tab order, activation, shortcuts, main focus, visible/non-obscured focus, no traps). | `tests/e2e/reader-accessibility.spec.ts` focus/keys/compact hotspot tests and existing `reader-shell` modifier/editable-shortcut tests; targeted Chromium 85 tests and WebKit Phase 2 tests passed; `pnpm verify` unit coverage 90.6%. | Met |
| AC-5 | Contrast, 64px+ targets/24×24 minimum, zoom 200%/400%, text spacing, and reflow verified at 1280×800, 1024×768, 390×844 (plus compact/zoom viewports). | Existing viewport/target/contrast baseline checks retained; new compact 640×400/320×568/320×200 reflow and 1280×800/390×844 text-spacing tests; compact hotspot overlap audit `results: []`; 28 visual baselines unchanged; axe incomplete painted-contrast limitation documented with RM-19 handoff. | Met |
| AC-6 | Semantics/AT/live announcements/titles/lang/decorative art/audio/reduced motion verified. | `tests/unit/audio-ui.test.ts` loading/error role/atomic tests; `tests/e2e/reader-hotspots.spec.ts` narration-loading single status assertions; named-region E2E across all routes; existing title/lang/heading/decorative/audio/reduced-motion tests green; `pnpm verify` passed. | Met |
| AC-7 | Consistent navigation/help/error/pointer alternatives and N/A rationales verified. | F5 accepted reading-chrome pattern documented and covered by `tests/unit/grown-ups-view.test.ts` plus compact E2E navigation assertions; error recovery copy/single status covered; pointer/swipe alternatives existing tests; N/A rationales preserved in criterion table. | Met |

## Findings resolution

| Finding | Resolution | Files and tests |
| --- | --- | --- |
| F1 — High: hotspot overlaps story panel/caption at 640×400 and 320×568 on pages 1, 3, 5, 6, 7, 8 | Fixed: when no in-viewport safe candidate exists beside the panel/topbar, `projectHotspot` stacks the hotspot below the lowest avoided edge with cue-radius clearance; compact media rule (`max-height: 480px` or `max-width: 360px`) reserves bottom scroll room on story pages. Normal 1280×800/1024×768/390×844 placement and visual baselines are unchanged; overlap audit returns zero entries. | `src/components/reader/TapHotspot.svelte`, `src/styles/reader.css`; `tests/e2e/reader-accessibility.spec.ts` compact hotspot test (pages 1–8 × 640×400/320×568: no panel/caption intersection, 72×72 target, focus ring, Tab/Enter reachability, axe page 3 idle/responding), reflow test; `tests/unit/painted-hotspot.test.ts` fallback geometry test; `.conductor/evidence/viewport-overlap-audit.json`. |
| F2 — Medium: narration loading text lacked live status semantics | Fixed: `NarrationStatus.svelte` renders loading and error as single `role="status"` messages with `aria-atomic="true"`; hotspot live region remains separate. | `src/components/reader/NarrationStatus.svelte`; `tests/unit/audio-ui.test.ts` loading/error status assertions; `tests/e2e/reader-hotspots.spec.ts` narration-loading single `role="status"`/atomic assertions (Chromium+WebKit targeted). |
| F3 — Low: library and not-found view sections unnamed | Fixed: sections named `Little Library bookshelf` and `Page not found` via `UI_STRINGS` region labels, consistent with other views and no layout change. | `src/components/reader/LibraryView.svelte`, `src/components/reader/NotFoundView.svelte`; `tests/e2e/reader-accessibility.spec.ts` named-region test for all 13 routes; unit assertions in `tests/unit/reader-library-render.test.ts`, `tests/unit/painted-views.test.ts`, `tests/unit/motion-ui.test.ts`. |
| F4 — Low/observation: forced-system calm explanation hidden visually at phone widths | Accepted design decision (not a failure): compact phone layout intentionally hides `.reader-calm-toggle__meta` to protect the calm topbar/target/visual budgets; the button accessible name and `aria-pressed` state retain the forced-system explanation and calm state. Criteria 1.3.1 and 1.4.1 remain Supports/Pass with rationale. | `docs/accessibility.md`; `tests/e2e/reader-accessibility.spec.ts` compact phone test (320×568 reduced motion: accessible name/pressed state, meta hidden, 64×64 targets; desktop meta visible) and existing calm-toggle tests. |
| F5 — Observation: For grown-ups entry on library/cover/ending only | Accepted design decision (not a failure): story pages use the focused reading-chrome pattern (calm toggle, read-aloud controls, Back/Next, library via Back/ending); existing entry-link contract unchanged. Criterion 3.2.3 remains Supports/Pass with rationale. | `docs/accessibility.md`; `tests/unit/grown-ups-view.test.ts` entry-link scope test; `tests/e2e/reader-accessibility.spec.ts` compact story-page navigation assertions. |

## Evidence paths

- `docs/accessibility.md`
- `tests/e2e/reader-accessibility.spec.ts`
- `tests/e2e/reader-hotspots.spec.ts`
- `tests/unit/audio-ui.test.ts`
- `tests/unit/painted-hotspot.test.ts`
- `tests/unit/motion-ui.test.ts`
- `tests/unit/painted-views.test.ts`
- `tests/unit/reader-library-render.test.ts`
- `tests/unit/reader-shell-discipline.test.ts`
- `tests/unit/reader-input.test.ts`
- `tests/e2e/reader-shell.spec.ts`
- `src/components/reader/TapHotspot.svelte`
- `src/components/reader/NarrationStatus.svelte`
- `src/components/reader/LibraryView.svelte`
- `src/components/reader/NotFoundView.svelte`
- `src/styles/reader.css`
- `.conductor/evidence/viewport-overlap-audit.mjs`
- `.conductor/evidence/viewport-overlap-audit.json` (post-fix `results: []`)
- `.conductor/evidence/manual-browser-audit.json` and `.conductor/evidence/axe-baseline.json` (Phase 1 baseline retained)
- `.conductor/evidence/screenshots/` (Phase 1 baseline screenshots)
- `conductor/tracks/20261221-wcag-22-aa-audit/verification/phase-1.md` (Phase 1 baseline)
- `conductor/tracks/20261221-wcag-22-aa-audit/verification/phase-2.md` (this report)

## Deviations

- None. All implementation, test, and documentation changes stayed within the Phase 2 Touches paths; no product docs, conductor state files, runtime dependencies, storage keys, network calls, or visual baselines were modified.

## Notes

- The final `pnpm verify` passed cleanly on retry after one transient Vitest worker-startup saturation run (37 workers spawned; unrelated hook/test timeouts across the suite, matching the pre-existing Windows suite resource flake; rerun immediately passed 37 files/571 tests). The retry needed no code changes. `oxlint` exited 0 with warnings only (existing repository warnings plus test-helper scoping/shadow warnings in the new `tests/e2e/reader-accessibility.spec.ts` assertions; no errors).
- Bundle and asset budgets remain within limits: JS 98.14 kB gzip (≤100 kB), CSS 7.46 kB gzip (≤30 kB), 25 precache entries, 11 painted art WebPs unchanged, and no new runtime dependencies or storage keys.
- Phase 3 handoff: no product documentation changes (`README.md`, `docs/grown-ups.md`) are required because no user-facing controls, copy strings, storage, or routes changed; conductor state updates (`plan.md`, `metadata.json`, `tracks.md`, `conductor/index.md`, `review.md`, `pr.md`) are left to the orchestrator/Phase 3 per workflow rules. Phase 3 must run `pnpm verify:full` for the full Chromium + WebKit E2E and visual gate and finalize the conformance record; RM-19 real-AT/hardware and manual real-zoom checks remain documented handoff limitations.

## Primary verification

- **Verified by:** primary agent (independent re-run after phase subagent completion)
- **Date:** 2026-12-20 (UTC)
- **Command:** `pnpm verify`
- **Exit code:** 0
- **Result:** passed all stages — `format:check` (194 files), `oxlint` (warnings only, no errors), `svelte-check` (0 errors, 0 warnings), `vitest run --coverage` (37 files, 571 tests passed; statements 90.6%, branches 85.38%, functions 90.37%, lines 90.7%), `validate:assets` (8/8), `optimize:art:check` (11/11), `validate:content` (1 story manifest), `check:docs` (35 files, 367 links, 0 issues), and `vite build` + PWA precache (25 entries; JS 98.14 kB gzip, CSS 7.46 kB gzip).
- **Scope review:** working tree clean; all changed files are within Phase 2 `Touches` (`src/components/reader/**`, `src/styles/**`, `tests/e2e/**`, `tests/unit/**`, `docs/accessibility.md`, phase verification evidence); no state or secret violations, no unreported deviations, no runtime dependency/storage/network changes.
- **Code review:** F1 fix adds a below-panel stacking fallback in `TapHotspot.svelte` with cue clearance plus compact-viewport bottom scroll room in `reader.css`; F2 adds single atomic `role="status"` semantics to narration loading/error; F3 labels library and not-found view regions via `UI_STRINGS`; F4/F5 are documented as accepted design decisions with regression assertions and the corresponding criterion rows and N/A/consistency rationales in `docs/accessibility.md` are updated. Regression tests cover compact-viewport overlap/focus/activation and axe, named regions, loading status uniqueness, reflow/text-spacing, and compact calm-toggle/navigation contracts.
- **Acceptance review:** AC-2 through AC-7 are supported by the committed tests and evidence; targeted Chromium/WebKit Phase 2 tests and unchanged 28 visual baselines are recorded in the phase evidence, with the full `pnpm verify:full` gate deferred to Phase 3 per plan.
