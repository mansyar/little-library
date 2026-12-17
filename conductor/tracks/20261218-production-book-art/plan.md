# Produce the remaining spreads, cover, and end page to production fidelity and approve the final art — Implementation Plan

> **Conductor - Plan Formatting Rules**
>
> - Each phase is a checkpoint: start from a clean tree, execute tasks in order, and verify before moving on.
> - Verification runs the project's configured phase verification command.
> - The implementation phase must not manually edit phase status; Conductor marks phases complete as tasks are verified.
> - The review phase is appended by Conductor when review is needed; do not create it manually.

---

## Phase 1: Complete the production kit inventory and scene recipes

**Goal:** Extend the modular art kit and scene composition/schema/runtime so every remaining production view — library, cover, Story Pages 1–2 and 4–8, and end — has a validated, style-bible-compliant scene recipe with production hotspot placements and budgets, while preserving the delivered Story Page 3 slice.

**Depends on:** None.

**Covers:** FR-1, FR-2, FR-3, FR-6 (scene hotspot placements), FR-7 (scene hook/rig metadata), NFR-1, NFR-6.

**Touches:** `src/lib/art/**`, `tools/assets/{build-kit-gallery.ts,optimize-svg.ts,validate-assets.ts}`, `tests/unit/{art-*,optimize-svg,validate-assets,production-scene-generator}.test.ts`

**Verification:** `pnpm verify`

**Status:** pending

- [x] **P1.T1: Extend the scene key registry and recipe schema/runtime for all production views while preserving Page 3** — covers: FR-1, FR-2
  - Support the `tortoise-and-hare-library`, cover, Story Pages 1–8, and end production scene keys with validated layer/lighting/placement/hotspot rules and safe-zone enforcement.
  - Preserve the existing Page 3 recipe behavior and make multi-scene composition deterministic.
- [x] **P1.T2: Add only the reusable kit parts required by the remaining scenes, with full pipeline integration** — covers: FR-3, NFR-6
  - Update `kit.json`, canonical SVG sources, schema/validator, optimizer, generated gallery, scene recipes, and tests for any new part; document its purpose and review-visible use.
  - Re-run canonical asset optimization so gallery and validator freshness checks pass.
- [x] **P1.T3: Author production scene recipes for the library, cover, Story Pages 1–2 and 4–8, and end page** — covers: FR-1, FR-2, FR-6, FR-7
  - Follow the style bible's beat maps and global house style for layer order, lighting, framing, cast/props, interactive cue layer, and calm visual.
  - Declare a safe-zone `interactive` hotspot placement for each Story Page 1–8 matching its `tapMoment`; keep Page 3 intact.
  - Verify token-only art, no raster/`<text>`/script/external content, and all production scene budgets.
- [x] **P1.T4: Add unit/asset coverage for every production scene, budget, hotspot placement, and Page 3 regression** — covers: FR-1, FR-2, FR-3, NFR-1
  - Cover recipe validation, safe-zone/crop bounds, element/animated/placement/concurrency metrics, kit catalog/gallery freshness, and deterministic composition order.
  - Ensure asset validation fails clearly for unknown scene keys, missing parts, invalid hotspot placements, or stale generated catalog/gallery.

---

## Phase 2: Inline all production scenes and wire the remaining reader views

**Goal:** Generalize the deterministic inline scene builder to emit all production scenes and metadata into `index.html`, then render production art for the library, cover, all story pages, and end page behind the existing HTML overlays, narration/navigation/calm/hotspot controls, and accessibility/offline contracts.

**Depends on:** Phase 1.

**Covers:** FR-4, FR-5, FR-6, FR-7, FR-9 (reader-side tests), NFR-3.

**Touches:** `tools/assets/build-production-scene-inline.ts`, `index.html`, `src/lib/reader/production-scene.ts`, `src/components/reader/**`, `tests/unit/{production-scene-generator,reader-production-scene,reader-shell-discipline,reader-library-render}.test.ts`

**Verification:** `pnpm verify`

**Status:** pending

- [ ] **P2.T1: Generalize the inline production scene generator and freshness checks to all production scenes** — covers: FR-4, NFR-3
  - Emit deterministic `<template>` scene blocks and scene metadata for every production scene into `index.html` using the existing `build:production-scene` / `check:production-scene` commands and shell precache.
  - Add freshness/discipline tests proving runtime reader modules import art types only, `dist/`/precache exclude kit SVGs/`kit.json`/gallery files, and scenes require zero runtime fetches.
- [ ] **P2.T2: Add production stage rendering for the library, cover, story pages, and end page while preserving existing overlays and fallbacks** — covers: FR-5, FR-9
  - Replace placeholder `LibraryNook`, `BookCoverArt`, and `ReaderStage` usage on the production story path with production inline scenes and shared adapter/stage rendering; preserve library, cover, end, story overlays, narration/read-along, navigation, focus, progress, calm toggle, and Sound behavior.
  - Keep not-found as a simple HTML/typographic fallback and retain a safe fallback for stories without a production recipe.
- [ ] **P2.T3: Wire production hotspot cue/response anchoring for Story Pages 1–8 to the existing accessible TapHotspot contract** — covers: FR-6, FR-7
  - Resolve each scene's interactive hotspot placement to the existing hotspot button/caption/live-status/Sound/controller contract and preserve repeatable no-fail behavior.
  - Align production cue/response visuals with stage slice projection and keep controls ≥64 px, keyboard focusable, non-color-cued, and readable in normal/calm/Sound-off states.
- [ ] **P2.T4: Wire layer parallax, ambient drift, and token-derived rig motion/calm hooks for every production view** — covers: FR-7, FR-9, NFR-3
  - Expose reader layer hooks and rig-group pivots for all production scenes; animate only transform/opacity with one active gesture, suspend on hidden tabs, and reset cleanly on route changes.
  - Implement calm/OS-reduced-motion held poses/static glow equivalents and add focused unit tests for adapter hooks, motion, and hotspot state transitions.

---

## Phase 3: Cross-browser, accessibility, visual, and performance hardening

**Goal:** Prove the full production reader across Chromium and WebKit at the target tablet/phone viewports, cover all production views and states with E2E/axe/visual tests, fix layout/crop/accessibility/performance issues, and measure budgets and inline/precache growth.

**Depends on:** Phase 2.

**Covers:** FR-9, NFR-1, NFR-2, NFR-3, NFR-4, NFR-5.

**Touches:** `tests/e2e/**`, `tests/visual/**`, `src/styles/reader.css`, `src/components/reader/**`, `src/lib/reader/**`

**Verification:** `pnpm verify:full`

**Status:** pending

- [ ] **P3.T1: Add/update E2E and axe coverage for all production views, hotspot states, narration, and target viewports** — covers: FR-9, FR-5, FR-6, NFR-2
  - Cover library, cover, Story Pages 1–8, end, and not-found fallback in Chromium and WebKit, including normal/calm states, hotspot activation/repeat, narration interaction, keyboard focus, and 64 px+ target checks.
  - Verify production scenes and hotspot controls at `1280×800`, `1024×768`, and phone portrait `390×844`, and keep axe serious/critical violations at zero.
- [ ] **P3.T2: Update visual baselines for the production views and all required states, reviewing every diff** — covers: FR-9, NFR-4
  - Add/refresh Chromium visual baselines for library, cover, all story pages, end, normal/calm, and activated hotspot states with deterministic motion/audio stubs.
  - Validate that each baseline diff is an intentional placeholder-to-production change or approved art refinement, not an unreviewed visual regression.
- [ ] **P3.T3: Harden responsive crop, hotspot alignment, focus/contrast, and reduced-motion behavior across viewports** — covers: FR-7, FR-6, NFR-2, NFR-3, NFR-5
  - Resolve any safe-zone crop, panel overlap, hotspot misalignment, keyboard/focus, contrast, or phone-portrait issues discovered by E2E/axe/visual checks while preserving overlay accessibility and calm behavior.
  - Verify hidden-tab suspend/resume and runtime calm/OS-reduced-motion toggles reset motion and leave captions/controls usable.
- [ ] **P3.T4: Measure and guard per-scene, bundle, and inline/precache budgets** — covers: NFR-1, FR-4, NFR-3, FR-9
  - Enforce per-scene raw SVG/element/animated placement/concurrent rig limits, JS ≤100 KB gzip and CSS ≤30 KB gzip, and existing shell precache entries/globs with zero kit/gallery/narration precache additions.
  - Record aggregate `index.html`/precache growth from all inline scenes and add deterministic build/check guards or documented measured thresholds.

---

## Phase 4: Fidelity review, review renders, documentation, and final-art approval readiness

**Goal:** Produce deterministic review renders/contact sheet for all production views and states, complete the fidelity-checklist review and deviation record, synchronize documentation, and prepare the human final-art approval gate before merge.

**Depends on:** Phase 3.

**Covers:** FR-8, FR-10, FR-9, NFR-4, NFR-6.

**Touches:** `tools/assets/render-art-plates.ts`, `docs/art/**`, `docs/reader-shell.md`, `README.md`, `conductor/{product.md,product-guidelines.md,tech-stack.md}`, `conductor/tracks/20261218-production-book-art/verification/**`, `tests/unit/check-docs.test.ts`

**Verification:** `pnpm verify:full`

**Status:** pending

- [ ] **P4.T1: Add deterministic review-render/contact-sheet output for every production view in normal and calm states (plus activated hotspots)** — covers: FR-8, NFR-6
  - Reuse or extend the existing art-plate/render tooling with a documented command and stable ordering; include review image paths and PR preview steps so a human can inspect library, cover, Story Pages 1–8, and end page without hidden placeholder content.
  - Keep review artifacts out of runtime bundles/precache and captured in track verification artifacts.
- [ ] **P4.T2: Conduct and record the final fidelity review against the style bible and fidelity checklist, resolving or documenting deviations** — covers: FR-8, NFR-4, NFR-6
  - Review each production view for framing/lighting/layers/cast/props/cue visibility/calm equivalence/motion quality/accessibility/performance and log results and any accepted deviations in track review artifacts.
  - Confirm the PR preview is ready for human final-art approval; do not merge until explicit human approval is recorded through the tower merge gate.
- [ ] **P4.T3: Synchronize art, reader, README, and conductor docs with the complete production-art delivery state** — covers: FR-10, FR-8
  - Update production status/inventory/regeneration/review commands, inline multi-scene and budget facts, library/cover/pages/end production coverage, not-found/future fallback, human approval status, and residual out-of-scope milestones across art docs, reader shell docs, README, and conductor product/tech notes.
- [ ] **P4.T4: Update docs assertions and final regression references so documentation checks verify the new production-view descriptions and commands** — covers: FR-9, FR-10
  - Keep doc-check tests anchored to the exact commands, artifacts, fallback rules, and approval status without brittle prose; ensure clean-tree generation/check commands remain repeatable for PR review.
