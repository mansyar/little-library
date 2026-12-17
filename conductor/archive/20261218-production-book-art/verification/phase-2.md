# Phase 2 verification — Inline all production scenes and wire the remaining reader views

- **Track:** 20261218-production-book-art
- **Phase:** 2 (P2.T1–P2.T4)
- **Base:** `bfb1b77`
- **Branch:** `t3/production-book-art`

## Tasks

### P2.T1 — Generalize the generator and freshness check to all scenes

- `tools/assets/build-production-scene-inline.ts` now iterates
  `listProductionSceneKeys()` (registry order: library, cover, pages 1–8,
  end) and emits one deterministic `<template>` block plus metadata `<script>`
  per scene into `index.html`.
- `createInlineProductionScenesBlock` joins the per-scene blocks;
  `replaceProductionSceneBlock` removes the stale multi-scene run (marker-led
  template/script chunks) before inserting the fresh block, so regeneration is
  idempotent. `summarizeProductionScenes` reports every scene.
- `pnpm build:production-scene` regenerated `index.html`; committed templates
  and metadata appear in registry order.
- Discipline tests assert: type-only art imports in reader runtime sources, no
  kit SVGs/`kit.json`/gallery references in `index.html` or the precache glob,
  and zero runtime fetches for scene art (shell precache glob unchanged:
  `**/*.{js,css,html,woff2,txt}`).
- `adaptProductionSceneForReader` ambient-hook selection was generalized: it
  prefers a layer-kind placement in `light-atmosphere` (Page 3 contract
  preserved) and falls back to the first placement in that layer.

### P2.T2 — Production scenes on the library, cover, story pages, and end

- `LibraryView` renders the production library scene behind shelf cards and
  the production cover in each produced story card; `CoverView` and `EndView`
  render their production scenes; `StoryPageView` renders production scenes
  for pages 1–8.
- Placeholder stages (`LibraryNook`, `BookCoverArt`, `ReaderStage`) remain the
  fallback for stories without an inline production scene.
- Existing narration/read-along, navigation, focus, progress, calm, and Sound
  overlays are unchanged. The not-found typographic fallback is untouched.

### P2.T3 — Hotspot anchors on pages 1–8

- `getProductionHotspotAnchor` was generalized from the Page-3 daisy to any
  preset page whose scene hotspot placement sits inside the safe inset.
- Anchors feed the existing `TapHotspot` contract (≥64px target, keyboard
  focusable, non-color cueing, readable in normal/calm/Sound-off states) for
  pages 1, 2, 4–8 as well as Page 3.

### P2.T4 — Parallax, ambient drift, and rig motion on every production view

- `deriveProductionRigPlacements` derives ambient choreography from animated
  rig groups in registry order; `deriveProductionRigResponse` prefers
  `bloom-center`, else the hotspot placement's first animated group.
- `createProductionRigMotion` accepts scene-derived `placements`/`responses`
  (Page 3 defaults unchanged). Motion stays transform/opacity-only, one
  gesture at a time, suspended on hidden tabs, disposed on route change.
- Story pages derive rig placements/responses in `StoryPageView`; library,
  cover, and end use the new `productionStageMotion` action with the same
  calm/suspend/dispose lifecycle. Layer parallax and ambient drift keep
  flowing through the existing `stageParallax` action and semantic layer
  hooks; calm/reduced-motion holds static poses.

## Deviations

- `tools/assets/build-production-scene-inline.ts`: the build result shape
  changed from a single-scene summary to `{ adapted, sceneKeys, ... }` to
  cover all scenes. Internal tool/test surface only; CLI output remains
  human-readable and `--check` semantics are unchanged.
- `src/components/reader/ProductionCoverArt.svelte` (new): cover sizing lives
  in a small child component instead of a scoped `<style>` in `LibraryView`,
  because Svelte style scoping added hash classes to every `LibraryView`
  element and broke existing exact-class SSR contracts.
- `src/lib/reader/production-scene.ts`: ambient-hook fallback to the first
  `light-atmosphere` placement when no layer-kind placement exists (above).

## Verification

Command: `pnpm verify` — passed (exit 0).

Highlights from the passing run:

- Format, lint (warnings only, pre-existing), and `svelte-check` (0 errors,
  0 warnings) clean.
- Unit tests: 34 files, 590 tests passed, including updated
  `production-scene-generator`, `reader-production-scene`,
  `reader-shell-discipline`, and `reader-library-render` suites.
- `check:production-scene` fresh for all 11 scenes (raw SVG bytes / elements /
  animated placements): library 19817/149/1, cover 144410/1115/4, page-1
  138804/1067/5, page-2 153303/1209/5, page-3 174644/1338/6, page-4
  118617/918/2, page-5 124842/972/5, page-6 145960/1138/4, page-7
  160737/1247/5, page-8 131033/1025/3, end 138005/1088/3. Page 3 metrics are
  unchanged from Phase 1.
- `validate:assets`, `validate:content`, and `check:docs` passed.
- Production build green: JS 310.65 kB (87.35 kB gzip, within the 100 kB
  budget), CSS 32.87 kB (6.30 kB gzip, within the 30 kB budget), precache
  14 entries.

## Notes for later phases

- Browser-matrix and visual evidence remain Phase 3–4 scope.
- When the library view mounts the library scene and a cover scene at the
  same time, their inline SVGs repeat internal part ids (recipes are
  immutable in this phase). Phase 3 visual checks should confirm rendering
  still resolves as expected in real browsers.
