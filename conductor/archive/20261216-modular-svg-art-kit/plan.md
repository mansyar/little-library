# Build the modular SVG art kit, asset validate/optimize tools, and kit gallery — Implementation Plan

> **Branch:** `feat/20261216-modular-svg-art-kit`
> **Base:** `main` @ `18d3f5fd092eede2e30e5555be1467659e15a5f4`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`. Only the primary agent writes this file. Phase subagents report results and the primary records them.

## Phase 1: Kit Catalog Schema and Fixture Tests

- **Goal:** A pure TypeScript Zod `KitManifest` schema with exported types and passing valid/invalid fixture tests.
- **Depends on:** none
- **Covers:** FR-1, AC-1
- **Touches:** `src/lib/art/**`, `tests/fixtures/art/**`, `tests/unit/art-kit-schema.test.ts`
- **Verification:** `pnpm verify`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** c3aecc9
- **Evidence:** `conductor/tracks/20261216-modular-svg-art-kit/verification/phase-1.md`

- [x] **P1.T1: Implement strict kit catalog schema and types** — covers: FR-1
- [x] **P1.T2: Add catalog fixtures and schema unit tests** — covers: FR-1

## Phase 2: Modular Sunny Meadow Kit SVG Masters and Catalog

- **Goal:** The real 32-part `tortoise-and-hare` kit catalog and token-based SVG masters exist, with rig groups, pivots, ground origins, lead expression groups, and three lighting/layer sets; every part is rendered and refined against the style bible and fidelity checklist.
- **Depends on:** Phase 1
- **Covers:** FR-2, FR-3, AC-2, AC-3
- **Touches:** `src/lib/art/kits/tortoise-and-hare/**`
- **Verification:** `pnpm verify:full`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** 45fd633
- **Evidence:** `conductor/tracks/20261216-modular-svg-art-kit/verification/phase-2.md`

- [x] **P2.T1: Author lead characters (Tortoise and Hare) with rig groups, pivots, ground origins, and expression groups** — covers: FR-2, FR-3
- [x] **P2.T2: Author meadow friends (squirrel, two rabbits, robin, bluebird, butterfly, snail) with pivots and ground origins** — covers: FR-2, FR-3
- [x] **P2.T3: Author landmarks and props (12 parts) with token styling and animatable pivots** — covers: FR-2, FR-3
- [x] **P2.T4: Author reusable layer primitives (11 bleed-viewBox parts across morning, midday, and golden-hour lighting)** — covers: FR-2, FR-3
- [x] **P2.T5: Assemble kit.json and run a render/critique/refine pass on all 32 parts with review screenshots** — covers: FR-2, FR-3

## Phase 3: Safe SVG Optimizer CLI and Canonical Kit

- **Goal:** Pinned `svgo` powers a preservation-safe optimizer with write/check modes, all-or-nothing writes, idempotence, unit tests, and canonical kit SVGs.
- **Depends on:** Phase 2
- **Covers:** FR-5, AC-5
- **Touches:** `package.json`, `pnpm-lock.yaml`, `docs/dependency-licenses.md`, `tools/assets/optimize-svg.ts`, `tests/unit/optimize-svg.test.ts`, `tests/fixtures/art/**`, `src/lib/art/kits/tortoise-and-hare/**`
- **Verification:** `pnpm verify`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** `0b0d715`
- **Evidence:** `conductor/tracks/20261216-modular-svg-art-kit/verification/phase-3.md`

- [x] **P3.T1: Pin SVGO and implement the preservation-safe optimizer CLI with `--check` and write modes plus unit tests** - covers: FR-5
- [x] **P3.T2: Wire `pnpm optimize:assets`, canonicalize all kit SVGs, and verify idempotence and preserved semantics** - covers: FR-5

## Phase 4: Kit Validator, Generated Gallery, and Browser Render Verification

- **Goal:** `pnpm validate:assets` enforces the catalog/SVG/rig/layer/optimizer/gallery contract; the docs-only gallery is generated from `kit.json`; Playwright renders every part and the gallery in Chromium and WebKit and proves the gallery is non-shipped.
- **Depends on:** Phase 3
- **Covers:** FR-4, FR-6, FR-8, AC-3, AC-4, AC-6, AC-8
- **Touches:** `tools/assets/validate-assets.ts`, `tools/assets/build-kit-gallery.ts`, `tests/unit/validate-assets.test.ts`, `tests/unit/art-kit-gallery.test.ts`, `tests/fixtures/art/**`, `tests/e2e/art-kit.spec.ts`, `docs/art/gallery/**`, `package.json`, `src/lib/art/kits/tortoise-and-hare/**`
- **Verification:** `pnpm verify:full`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** `ea64020`
- **Evidence:** `conductor/tracks/20261216-modular-svg-art-kit/verification/phase-4.md`

- [x] **P4.T1: Extend validate-assets with catalog, inventory, SVG safety/token, rig/layer, canonical, and gallery-freshness checks plus negative tests** - covers: FR-4
- [x] **P4.T2: Implement the deterministic static gallery generator, wire `pnpm gallery:assets`, generate docs/art/gallery, and test determinism/escaping** - covers: FR-6
- [x] **P4.T3: Add Chromium + WebKit Playwright tests for every kit SVG and gallery interactions, including non-shipping assertions and review screenshots** - covers: FR-8

## Phase 5: Documentation Sync and Integrated Verification

- **Goal:** Art conventions, style-bible links, kit usage guide, README, licence ledger, and Conductor docs describe the shipped kit/toolchain accurately and the full gate passes.
- **Depends on:** Phase 4
- **Covers:** FR-7, AC-7, NFR-1, NFR-2, NFR-3, NFR-4, NFR-5, NFR-6, NFR-7
- **Touches:** `docs/art/asset-conventions.md`, `docs/art/style-bible.md`, `docs/art/art-kit.md`, `README.md`, `docs/dependency-licenses.md`, `conductor/tech-stack.md`, `conductor/workflow.md`, `conductor/product.md`
- **Verification:** `pnpm verify:full`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** `8932576`
- **Evidence:** `conductor/tracks/20261216-modular-svg-art-kit/verification/phase-5.md`

- [x] **P5.T1: Update asset-conventions (coordinate/naming/catalog/toolchain/gallery), style-bible kit links, and add the kit usage guide** - covers: FR-7
- [x] **P5.T2: Sync README, dependency licence ledger, and Conductor docs; run manual link check and full verification** - covers: FR-7

## Phase R1: Review Fixes

- **Goal:** Resolve review findings ART-1, ART-2, and ART-3.
- **Depends on:** Phase 5
- **Covers:** ART-1, ART-2, ART-3
- **Touches:** `tools/assets/validate-assets.ts`, `tests/unit/validate-assets.test.ts`, `tests/e2e/art-kit.spec.ts`, `src/lib/art/kits/tortoise-and-hare/**`, `docs/art/gallery/**`, `conductor/tracks/20261216-modular-svg-art-kit/spec.md`, `conductor/tracks/20261216-modular-svg-art-kit/verification/phase-R1.md`
- **Verification:** `pnpm verify:full`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** `6060605`
- **Evidence:** `conductor/tracks/20261216-modular-svg-art-kit/verification/phase-R1.md`

- [x] **R1.T1: Fix ART-1 duplicate/unprefixed internal SVG IDs and add validator/e2e checks** — covers: ART-1
- [x] **R1.T2: Fix ART-2 validator named/raw colors and pure-black detection with tests** — covers: ART-2
- [x] **R1.T3: Fix ART-3 track spec relative links and rerun repo-wide link check** — covers: ART-3
