# Painted/Hybrid Book Art Rework - Implementation Plan

> **Branch:** `feat/20261220-painted-book-art-rework`
> **Base:** `main` @ `5cea3299f61e3b80085a67a75695722e5be87a09`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

## Phase 1: Painted Pipeline Foundation and Page 3 Vertical Slice

- **Goal:** Painted WebP stage, manifest schema, optimizer/validator, hybrid gentle motion, and hotspot anchors work end-to-end for Story Page 3 without regressing existing views.
- **Depends on:** none
- **Covers:** FR-2, FR-3, FR-4, FR-5, FR-6, FR-12, AC-2, AC-3, AC-4, AC-5, AC-6
- **Touches:** `src/lib/art/**`, `src/lib/reader/**`, `src/components/reader/**`, `src/styles/**`, `stories/tortoise-and-hare/art.json`, `public/art/**`, `docs/art/masters/**`, `tools/assets/**`, `package.json`, `tests/unit/**`, `tests/e2e/**`, `docs/reader-shell.md`, `conductor/tracks/20261220-painted-book-art-rework/verification/**`
- **Verification:** `pnpm verify`
- **Status:** verified

- [x] **P1.T1: Art Manifest Schema and Fail-Closed Loader** - covers: FR-2
  - [x] **P1.T1.1: Define painted art schema/types and loader for `stories/tortoise-and-hare/art.json` (schemaVersion, scene entries, image path, 1600x1000 dimensions, master path, hotspot anchor, overlay preset, provenance)**
  - [x] **P1.T1.2: Add unit tests for valid and invalid manifests (missing image, wrong dimensions, over-budget, duplicate/missing scenes, missing Story Page 1-8 anchors)**
- [x] **P1.T2: Painted Asset Optimizer and Validator** - covers: FR-3
  - [x] **P1.T2.1: Add exact-pinned `sharp` devDependency and `tools/assets/optimize-painted-art.ts` wired to `optimize:art` and `optimize:art:check`**
  - [x] **P1.T2.2: Commit the Story Page 3 1600x1000 PNG master (docs-only) and generate its WebP derivative; extend `validate:assets` to validate painted manifest, files, dimensions, provenance, and size budgets**
  - [x] **P1.T2.3: Add unit tests for optimizer deterministic parity, check mode, and validator failure modes**
- [x] **P1.T3: Painted Stage with Hybrid Gentle Motion** - covers: FR-4, FR-5
  - [x] **P1.T3.1: Build the painted stage component with slice-equivalent full-bleed image mapping, eager loading without fallback flicker, explicit aspect/dimensions, and graceful token/paper fallback on image error**
  - [x] **P1.T3.2: Implement overscan drift and pointer parallax using existing motion tokens plus manifest overlay presets (aria-hidden, pointer-events none, frozen under Calm and prefers-reduced-motion); wire Story Page 3 to the painted stage while legacy scenes remain for other views until Phase 2**
  - [x] **P1.T3.3: Add unit/component tests for mapping, fallback, motion tokens, and Calm/reduced-motion freeze behavior**
- [x] **P1.T4: Painted Hotspot Anchor Integration** - covers: FR-6
  - [x] **P1.T4.1: Drive the existing TapHotspot production anchor from manifest stage coordinates for Story Page 3 and verify cue projection/panel avoidance at 1280x800 and 1024x768**
  - [x] **P1.T4.2: Add/update tests for anchor projection, keyboard activation, repeatable response, and calm static response**
- [x] **P1.T5: Painted Review Render Scaffold and Phase 1 Verification** - covers: FR-12
  - [x] **P1.T5.1: Add painted review-render script support for 1280x800 and 1024x768 captures and capture a Story Page 3 proof render in track verification**
  - [x] **P1.T5.2: Run `pnpm verify`, record evidence in `verification/phase-1.md`, and mark phase verified**

**Result:** verified
**Checkpoint:** 6c5f4b6
**Evidence:** conductor/tracks/20261220-painted-book-art-rework/verification/phase-1.md

## Phase 2: All 11 Production Spreads, Cover Refinement, and Human Art Approval

- **Goal:** All 11 reader views render production painted spreads with correct anchors, overlays, and safe zones; the cover composition and panel are refined; human final-art approval is recorded.
- **Depends on:** Phase 1
- **Covers:** FR-1, FR-6, FR-7, FR-8, FR-12, AC-1, AC-6, AC-7, AC-8, AC-12
- **Touches:** `docs/art/masters/**`, `public/art/**`, `stories/tortoise-and-hare/art.json`, `src/components/reader/**`, `src/lib/art/**`, `src/styles/**`, `tools/assets/**`, `tests/**`, `conductor/tracks/20261220-painted-book-art-rework/verification/**`
- **Verification:** `pnpm verify`
- **Status:** verified

- [x] **P2.T1: Produce Painted Masters for All Views** - covers: FR-1, FR-7
  - [x] **P2.T1.1: Reuse the approved spike anchors (Cover recomposed, Story Page 3, Story Page 7) and generate the remaining 8 spreads (library, Story Pages 1, 2, 4, 5, 6, 8, end) in consistent gouache/paper-cut style as 1600x1000 PNG masters, depicting every page's tap object and respecting tablet safe zones**
  - [x] **P2.T1.2: Review each master against the safe-zone/character-consistency brief and regenerate any obscured-focal, off-style, or artifacting view before integration**
- [x] **P2.T2: Integrate All 11 Views, Anchors, Overlays, and Library Card** - covers: FR-1, FR-6, FR-8
  - [x] **P2.T2.1: Add manifest entries for all 11 scene keys with explicit Story Page 1-8 hotspot anchors, overlay presets, and provenance; generate and validate all WebPs via the optimizer**
  - [x] **P2.T2.2: Switch library, cover, all 8 story pages, and end page to the painted stage and update Library card artwork to the painted cover; confirm no production view uses a legacy SVG scene**
- [x] **P2.T3: Cover Overlay Refinement** - covers: FR-7
  - [x] **P2.T3.1: Refine cover panel width/surface treatment while keeping title, tagline, credit, buttons, narration controls, and calm toggle AA-legible; verify Tortoise and Hare are fully visible at 1280x800 and 1024x768**
  - [x] **P2.T3.2: Add/update visual and E2E checks for cover character visibility, non-overlap, contrast/axe, and phone best-effort layout**
- [x] **P2.T4: Painted Review Pack and Human Final-Art Approval** - covers: FR-12, AC-12
  - [x] **P2.T4.1: Finalize the review-render script to commit a contact sheet plus all 11 views at 1280x800 and 1024x768, including calm and hotspot-active states, under track verification**
  - [x] **P2.T4.2: Present the review pack for human final-art approval and record approval (or requested revisions) in `verification/phase-2.md` before Phase 3**
- [x] **P2.T5: Phase 2 Verification** - covers: AC-1
  - [x] **P2.T5.1: Run `pnpm verify`, record evidence in `verification/phase-2.md` with the human approval record, and mark phase verified**

**Result:** verified
**Checkpoint:** 2286c44
**Evidence:** conductor/tracks/20261220-painted-book-art-rework/verification/phase-2.md

## Phase 3: Retire SVG Pipeline, PWA Precache, Tests, Docs, and Licence Ledger

- **Goal:** The legacy SVG production pipeline is removed, painted art is precached offline, tests/docs/ledger are synced, and `pnpm verify:full` passes.
- **Depends on:** Phase 2
- **Covers:** FR-9, FR-10, FR-11, FR-13, NFR-1, NFR-2, NFR-3, NFR-4, NFR-5, NFR-6, AC-9, AC-10, AC-11, AC-13
- **Touches:** `index.html`, `package.json`, `src/lib/art/**`, `src/lib/reader/**`, `src/components/reader/**`, `src/lib/grown-ups/**`, `src/styles/**`, `vite.config.ts`, `tools/**`, `tests/**`, `docs/**`, `README.md`, `conductor/product.md`, `conductor/product-guidelines.md`, `conductor/tech-stack.md`, `conductor/workflow.md`, `stories/tortoise-and-hare/art.json`, `conductor/tracks/20261220-painted-book-art-rework/verification/**`
- **Verification:** `pnpm verify:full`
- **Status:** verified

- [x] **P3.T1: Remove Legacy SVG Production Pipeline and Scripts** - covers: FR-9
  - [x] **P3.T1.1: Delete SVG kit assets, scene recipes, kit/scene schemas/runtime, rig motion wiring, legacy production stage/cover-art components, SVG optimizer/gallery/plate/inline-scene tools, and remove inline production-scene templates/metadata from `index.html`**
  - [x] **P3.T1.2: Clean `package.json` scripts, `src/lib/reader/index.ts` exports, and retained token fallback wiring; verify no dead legacy references remain**
- [x] **P3.T2: PWA Precache and Offline Painted Art** - covers: FR-10, NFR-1
  - [x] **P3.T2.1: Add the 11 painted WebPs to Workbox precache configuration and verify the production build precache manifest includes them within the size budget**
  - [x] **P3.T2.2: Update PWA/deploy E2E tests for offline painted views and precache assertions (audio precache remains deferred to RM-16)**
- [x] **P3.T3: Test Suite Modernization, Accessibility, and Visual Baselines** - covers: FR-13, NFR-2, NFR-5, AC-13
  - [x] **P3.T3.1: Remove legacy kit/scene/rig/inline-generator unit tests; add/update painted manifest/stage/motion/hotspot/fallback tests to keep >= 80% coverage on new/changed code**
  - [x] **P3.T3.2: Update E2E/a11y specs (reader-production-scene, art-kit, reader-accessibility, deploy-artifacts, pwa) and regenerate visual baselines for all views, calm, and hotspot states**
  - [x] **P3.T3.3: Run axe across reader and grown-ups views, confirm zero critical/serious violations, and verify 1280x800, 1024x768, and phone fallback layouts**
- [x] **P3.T4: Docs, Provenance, and Grown-Ups Licence Ledger** - covers: FR-11, NFR-6
  - [x] **P3.T4.1: Update README, `docs/reader-shell.md`, style bible, asset conventions, fidelity checklist, and replace the art-kit guide with a painted art pipeline/master/regeneration guide; sync product/guidelines/tech-stack deviation notes**
  - [x] **P3.T4.2: Add AI-generation provenance to the art manifest, docs, and `/grown-ups` structured licence ledger (`src/lib/grown-ups/data.ts`, `docs/grown-ups.md`, `docs/dependency-licenses.md` including `sharp`); keep zero external links and update disclosure tests**
- [x] **P3.T5: Full Verification and Evidence** - covers: FR-13, AC-13
  - [x] **P3.T5.1: Run `pnpm verify:full`, record evidence in `verification/phase-3.md`, and mark phase verified**

**Result:** verified
**Checkpoint:** 8dd771e
**Evidence:** conductor/tracks/20261220-painted-book-art-rework/verification/phase-3.md

## Phase R1: Review Fixes

- **Goal:** Resolve review findings F1, F2, F3, F4, F5.
- **Depends on:** Phase 3
- **Covers:** F1, F2, F3, F4, F5
- **Touches:** `stories/tortoise-and-hare/art.json`, `src/components/reader/PaintedStage.svelte`, `src/components/reader/StoryPageView.svelte`, `tools/assets/render-painted-review.ts`, `docs/dependency-licenses.md`, `src/lib/grown-ups/data.ts`, `tests/unit/painted-art-manifest.test.ts`, `tests/unit/painted-review-plan.test.ts`, `tests/unit/painted-stage.test.ts`, `tests/e2e/reader-painted-views.spec.ts`, `tests/e2e/reader-accessibility.spec.ts`, `tests/visual/__screenshots__/reader-shell.spec.ts/**`, `conductor/tracks/20261220-painted-book-art-rework/verification/**`
- **Verification:** `pnpm verify:full`
- **Status:** verified

- [x] **R1.T1: Resolve F1 (painted error-fallback motion teardown)** — covers: F1
- [x] **R1.T2: Resolve F2 (Story Page 4 painted hotspot anchor + projection check)** — covers: F2
- [x] **R1.T3: Resolve F3 (contact-sheet HTML escaping + test)** — covers: F3
- [x] **R1.T4: Resolve F4 (duplicate data-painted-stage wrapper attribute)** — covers: F4
- [x] **R1.T5: Resolve F5 (dependency-licences wording + Zod ledger summary)** — covers: F5
- [x] **R1.T6: Run `pnpm verify:full`, record phase-R1 evidence, mark verified** — covers: F1, F2, F3, F4, F5

**Result:** verified
**Checkpoint:** adfd93e
**Evidence:** conductor/tracks/20261220-painted-book-art-rework/verification/phase-R1.md
