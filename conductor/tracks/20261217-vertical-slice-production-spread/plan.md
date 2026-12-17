# Prove the vertical slice: one production-grade spread end-to-end on tablet - Implementation Plan

> **Branch:** `feat/20261217-vertical-slice-production-spread`
> **Base:** `main` @ `47fa5fb964844fe8de8a0df47d9bb86555098548`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

## Phase 1: Production Page 3 Scene Composition & Kit Support

- **Goal:** Page 3 has a validated, typed, inline-ready production scene composed from kit parts and metadata, including any required new kit parts.
- **Depends on:** none
- **Covers:** FR-1, NFR-4, NFR-6, AC-1
- **Touches:** `src/lib/art/**`, `tools/assets/**`, `docs/art/gallery/**`, `tests/unit/art-*.test.ts`
- **Verification:** `pnpm verify`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** 7e75d6e
- **Evidence:** conductor/tracks/20261217-vertical-slice-production-spread/verification/phase-1.md

- [x] **P1.T1: Audit Page 3 beat map against the kit catalog and add any required validated kit parts** - covers: FR-1
  - [x] **P1.T1.1:** Map sky/far/mid/cast/interactive/foreground/light-atmosphere and the Page 3 beat-map elements to existing kit parts; identify only genuine gaps (for example notes, motion trail or petal accents).
  - [x] **P1.T1.2:** Add any needed parts with catalog/schema metadata, token-only SVG, pivots/ground/expressions/lighting hooks, validator inventory updates, optimizer input and gallery/test coverage.
  - [x] **P1.T1.3:** Regenerate the kit gallery and optimizer outputs and add/update catalog tests for any added parts.
- [x] **P1.T2: Build the reusable production scene recipe and inline SVG runtime module** - covers: FR-1
  - [x] **P1.T2.1:** Define a typed scene recipe keyed by `sceneKey` (`tortoise-and-hare-page-3`) describing ordered layers, part placements/pivots, parallax hooks, rig groups, safe-zone placement and lighting.
  - [x] **P1.T2.2:** Compose the scene from kit SVG sources as reusable inline-ready output with no runtime fetch, preserving token discipline, no rasters/`<text>`, stage master `1600×1000`, bleed and safe zone.
  - [x] **P1.T2.3:** Add unit tests for recipe completeness, layer order, scene-key lookup, new-part coverage and asset budgets (raw SVG size, element count, animated-group count).

## Phase 2: Reader Integration, Rig Motion, Calm Mode & Production Hotspot

- **Goal:** Story Page 3 renders the production scene in the reader with existing parallax/calm motion contracts, gentle rig motion, production daisy hotspot visuals, and unchanged narration/read-along behavior.
- **Depends on:** Phase 1
- **Covers:** FR-2, FR-3, FR-4, FR-5, FR-6, NFR-4, NFR-5, AC-2, AC-3, AC-4, AC-5, AC-6
- **Touches:** `src/components/reader/**`, `src/lib/reader/**`, `src/lib/motion/**`, `src/styles/reader.css`, `tests/unit/reader-*.test.ts`, `tests/unit/motion-*.test.ts`
- **Verification:** `pnpm verify`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** e421ae0
- **Evidence:** conductor/tracks/20261217-vertical-slice-production-spread/verification/phase-2.md

- [x] **P2.T1: Render the production stage only on Story Page 3 while keeping placeholder fallback** - covers: FR-2
  - [x] **P2.T1.1:** Wire scene lookup into the reader stage rendering path for `page-3` only; keep library/cover/end/other pages on the existing placeholder `ReaderStage` contract.
  - [x] **P2.T1.2:** Preserve `.reader-stage`/overlay separation, route aliases, deep links/reloads, focus/scroll behavior and no runtime asset requests; update discipline tests to permit approved production scene modules while retaining no-raster/`<text>`/token/no-fetch rules.
- [x] **P2.T2: Map production layers onto existing parallax/ambient motion and add Page 3 rig choreography with calm equivalents** - covers: FR-3, FR-4
  - [x] **P2.T2.1:** Assign `data-layer`/`data-parallax` and ambient-drift hooks on production layers using existing parallax presets/tokens; keep pointer-only fine-pointer behavior, page transitions and lifecycle suspend/cleanup.
  - [x] **P2.T2.2:** Add gentle pivot-driven rig motion for Page 3 cast/prop groups using the existing Motion runtime and timing/easing tokens (transform/opacity only, one gesture at a time, repeat-safe, no rapid/flashing motion).
  - [x] **P2.T2.3:** Define and wire calm-mode equivalents (held pose/static/gentle fade), calm toggle and hidden-tab settle/cancel behavior; add deterministic unit tests for motion lifecycle, presets and cleanup.
- [x] **P2.T3: Re-anchor Page 3 daisy hotspot cue/response visuals to the production composition** - covers: FR-5
  - [x] **P2.T3.1:** Replace/re-anchor the Page 3 cue and response visuals on the production daisies within the safe zone; keep the native button ≥64 px, accessible label, caption, live status, keyboard activation, swipe exclusion and focus behavior intact.
  - [x] **P2.T3.2:** Preserve the happy bob/sway + two-petal response, repeat-safe restart/cleanup, calm held/static equivalent, shared Sound preference and existing synthesized cue-audio hook; ensure hotspot activation never interferes with narration.
- [x] **P2.T4: Preserve narration, read-along and responsive overlay layout over production art** - covers: FR-6
  - [x] **P2.T4.1:** Verify/adjust overlay safe zones and contrast/scrims so read-aloud text, word highlights, narration controls and Back/Next controls stay readable and clickable at tablet/phone viewports.
  - [x] **P2.T4.2:** Update unit tests for narration/read-along/hotspot coexistence and run `pnpm verify`.

## Phase 3: Browser, Accessibility, Visual & Performance Hardening

- **Goal:** Page 3 production spread is verified across browsers, tablet/phone viewports, accessibility, visual baselines and performance/offline budgets.
- **Depends on:** Phase 2
- **Covers:** FR-7, FR-8, FR-9, NFR-1, NFR-2, NFR-3, NFR-5, NFR-6, AC-7, AC-8
- **Touches:** `tests/e2e/**`, `tests/visual/**`, `src/components/reader/**`, `src/lib/reader/**`, `src/lib/art/**`, `src/styles/reader.css`
- **Verification:** `pnpm verify:full`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** 843e87c
- **Evidence:** conductor/tracks/20261217-vertical-slice-production-spread/verification/phase-3.md

- [x] **P3.T1: Extend E2E coverage for the production Page 3 journey** - covers: FR-7, NFR-6
  - [x] **P3.T1.1:** Cover deep link/reload, normal and calm modes, hotspot cue/response (pointer + keyboard + repeat + Sound off/on), narration/read-along states, route teardown, and hidden-tab/visibility behavior in Chromium and WebKit.
  - [x] **P3.T1.2:** Cover tablet landscape/portrait and phone viewports for overflow, overlapping controls, focus order, 64 px targets, swipe-ignore on hotspot and unchanged placeholder pages.
- [x] **P3.T2: Run accessibility and cross-browser hardening** - covers: FR-7, NFR-2, NFR-5
  - [x] **P3.T2.1:** Add/update axe checks for Page 3 in normal, calm, hotspot response and narration states; resolve any serious/critical violations including contrast, focus, names/states and reduced-motion behavior.
  - [x] **P3.T2.2:** Fix any Chromium/WebKit, motion cleanup or calm-toggle issues found; verify deterministic behavior and no regressions on other pages.
- [x] **P3.T3: Update deterministic visual baselines for the production spread** - covers: FR-9
  - [x] **P3.T3.1:** Update/refresh the affected Page 3 baselines and add deterministic production normal/calm/hotspot/read-along states as supported by the visual runner; confirm baselines for all other pages/views remain unchanged.
  - [x] **P3.T3.2:** Add/update visual scenario setup/fixtures for the production states and keep screenshot/evidence artifacts deterministic.
- [x] **P3.T4: Enforce performance, art-budget and offline invariants** - covers: FR-8, NFR-1, NFR-3
  - [x] **P3.T4.1:** Measure and record JS/CSS gzip output, Page 3 raw SVG size, SVG element/DOM node count and animated-group count; optimize composition if near/over limits.
  - [x] **P3.T4.2:** Add/update invariant tests for no new runtime dependency, no external/runtime asset requests, unchanged precache entries/glob, offline navigation to Page 3 after first load, and ≥80% new-code coverage.

## Phase 4: Fidelity Review & Documentation

- **Goal:** The Page 3 slice has a complete fidelity-checklist review record, accurate documentation and a green final full gate.
- **Depends on:** Phase 3
- **Covers:** FR-9, NFR-6, NFR-7, AC-9
- **Touches:** `docs/reader-shell.md`, `docs/art/art-kit.md`, `docs/art/asset-conventions.md`, `docs/art/style-bible.md`, `docs/art/fidelity-checklist.md`, `README.md`, `conductor/tech-stack.md`
- **Verification:** `pnpm verify:full`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** 78b58f1
- **Evidence:** conductor/tracks/20261217-vertical-slice-production-spread/verification/phase-4.md

- [x] **P4.T1: Produce the Page 3 fidelity-checklist review record and visual evidence** - covers: FR-9
  - [x] **P4.T1.1:** Evaluate the production spread against the fidelity checklist dimensions (style/palette, composition/layers, motion/calm equivalence, hotspot cue/response, accessibility, performance) and record evidence, screenshots and any accepted deviations in the track verification folder.
  - [x] **P4.T1.2:** Note that this record supports human art-direction approval at merge and that whole-book final art approval remains RM-13.
- [x] **P4.T2: Synchronize docs for the production slice and reusable scene pattern** - covers: FR-9, NFR-7
  - [x] **P4.T2.1:** Update `docs/reader-shell.md`, `docs/art/art-kit.md`, `docs/art/asset-conventions.md`, `docs/art/style-bible.md`, `docs/art/fidelity-checklist.md`, `README.md` and `conductor/tech-stack.md` to describe the production Page 3 slice, any added kit parts, inline delivery, rig/motion hooks and placeholder status of other pages.
  - [x] **P4.T2.2:** Update docs cross-references and generated docs/gallery references affected by the production scene architecture.

## Phase R1: Review Fixes

- **Goal:** Resolve review findings F1, F2, F3.
- **Depends on:** Phase 4
- **Covers:** F1, F2, F3
- **Touches:** `src/lib/art/**`, `src/lib/reader/production-rig.ts`, `src/components/reader/**`, `src/styles/reader.css`, `tools/assets/**`, `package.json`, `index.html`, `tests/unit/**`, `tests/e2e/**`, `tests/visual/**`, `docs/art/art-kit.md`, `docs/art/fidelity-checklist.md`, `docs/reader-shell.md`, `conductor/tech-stack.md`
- **Verification:** `pnpm verify:full`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** `516cbde`
- **Evidence:** `conductor/tracks/20261217-vertical-slice-production-spread/verification/phase-R1.md`

- [x] **R1.T1: Resolve F1 - restore `drifting-petals-high` rig groups and add scene-aware rig selector coverage** - covers: F1
- [x] **R1.T2: Resolve F2 - define the animated-group budget metric accurately and restrict `will-change` to active rig groups** - covers: F2
- [x] **R1.T3: Resolve F3 - commit a deterministic inline-scene generator, wire its script/check and document regeneration** - covers: F3
