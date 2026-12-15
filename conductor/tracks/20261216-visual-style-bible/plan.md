# Author the visual style bible, fidelity checklist, art tokens, and asset conventions — Implementation Plan

> **Branch:** `chore/20261216-visual-style-bible`
> **Base:** `main` @ `6157257492eb7af68b63474990d5e77a1da8686c`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

## Phase 1: Art Tokens and Visual System Documents

- **Goal:** The art-token foundation exists and is wired into the app token entry point without changing the start-screen look, and the three art guides (global + Sunny Meadow chapter, fidelity checklist, asset conventions) are complete and mutually consistent.
- **Depends on:** none
- **Covers:** FR-1, FR-2, FR-4, FR-5, FR-6, NFR-1, NFR-3, NFR-7, AC-1, AC-3, AC-4, AC-5 (token part)
- **Touches:** `src/styles/art-tokens.css`, `src/styles/tokens.css`, `docs/art/style-bible.md`, `docs/art/fidelity-checklist.md`, `docs/art/asset-conventions.md`
- **Verification:** `pnpm verify:full`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** c68ace5
- **Evidence:** `conductor/tracks/20261216-visual-style-bible/verification/phase-1.md`

- [x] **P1.T1: Create and wire the art token layer** — covers: FR-6
- [x] **P1.T2: Write the global visual system and the Sunny Meadow Race chapter with 10 page art beat maps in `docs/art/style-bible.md`** — covers: FR-1, FR-2
- [x] **P1.T3: Write `docs/art/fidelity-checklist.md` and `docs/art/asset-conventions.md`** — covers: FR-4, FR-5

## Phase 2: Reference Plates and Previews

- **Goal:** All five token-based SVG reference plates and their PNG previews are authored, visually reviewed, embedded in the style bible with alt text, and reproducible from a documented local render tool; nothing ships in the app bundle.
- **Depends on:** Phase 1
- **Covers:** FR-3, NFR-4, AC-2, AC-7 (plate artefact part), AC-9 (docs-only part)
- **Touches:** `docs/art/reference/**`, `docs/art/style-bible.md`, `tools/assets/render-art-plates.ts`
- **Verification:** `pnpm verify:full`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** b07f95a
- **Evidence:** `conductor/tracks/20261216-visual-style-bible/verification/phase-2.md`

- [x] **P2.T1: Author plates 1–3 — palette/light/type swatch sheet, Tortoise + Hare model sheet, meadow friends + props/landmarks sheet** — covers: FR-3, FR-4
- [x] **P2.T2: Author plates 4–5 — Sunny Meadow world style frame and parallax depth-layer/motion-cue study** — covers: FR-3, FR-4
- [x] **P2.T3: Add the reproducible plate render tool, generate PNG previews, embed previews in `style-bible.md` with alt text, inspect renders and refine plates** — covers: FR-3

## Phase 3: Automated Validation and Render Checks

- **Goal:** `pnpm validate:assets` and unit tests enforce art token groups, contrast pairs, plates/previews and token-fallback consistency with actionable errors, and Playwright renders every plate in Chromium and WebKit with no console errors or external requests, writing review screenshots; the full gate passes.
- **Depends on:** Phase 2
- **Covers:** FR-7, NFR-5, AC-6, AC-7, AC-9
- **Touches:** `tools/assets/validate-assets.ts`, `tests/unit/validate-assets.test.ts`, `tests/e2e/art-plates.spec.ts`
- **Verification:** `pnpm verify:full`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** `994f25f`
- **Evidence:** `conductor/tracks/20261216-visual-style-bible/verification/phase-3.md`

- [x] **P3.T1: Extend the asset validator and unit tests for art token groups, WCAG contrast pairs, plate/preview presence and structure, art-token usage and fallback consistency, with negative cases** — covers: FR-7
- [x] **P3.T2: Add the Playwright art-plates render test across Chromium and WebKit with review screenshots and no console errors/external requests** — covers: FR-7

## Phase 4: Docs Sync and Stale-Docs Debt Cleanup

- **Goal:** README and Conductor docs link the art guides, product open questions reflect the defined style system, all stale Cloudflare Pages and pre-Workers-builds status wording is corrected while preserving real history, and internal links resolve.
- **Depends on:** Phase 3
- **Covers:** FR-8, NFR-1, NFR-2, AC-8, AC-10
- **Touches:** `README.md`, `conductor/product.md`, `conductor/product-guidelines.md`, `conductor/tech-stack.md`, `conductor/workflow.md`, `docs/deployment.md`
- **Verification:** `pnpm verify`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** `7161aea`
- **Evidence:** `conductor/tracks/20261216-visual-style-bible/verification/phase-4.md`

- [x] **P4.T1: Update README and `conductor/product-guidelines.md` with art-doc links, accurate project status and current PWA/story caveats** — covers: FR-8
- [x] **P4.T2: Fix stale hosting/status wording and update open questions/assumptions across `product.md`, `tech-stack.md`, `workflow.md` and `docs/deployment.md`; verify internal links** — covers: FR-8

## Phase R1: Review Fixes

- **Goal:** Resolve review findings F1-F8: convert new/edited docs to US English, align reference plate guidance with the normative docs, tighten XML/external/raw-color validation, harden Playwright plate checks, remove duplicated plate constants, and clean trailing whitespace.
- **Depends on:** Phase 4
- **Covers:** F1, F2, F3, F4, F5, F6, F7, F8
- **Touches:** `docs/art/style-bible.md`, `docs/art/fidelity-checklist.md`, `docs/art/asset-conventions.md`, `docs/art/reference/**`, `README.md`, `conductor/product.md`, `conductor/product-guidelines.md`, `conductor/tech-stack.md`, `conductor/workflow.md`, `docs/deployment.md`, `tools/assets/validate-assets.ts`, `tools/assets/render-art-plates.ts`, `tests/unit/validate-assets.test.ts`, `tests/e2e/art-plates.spec.ts`, `conductor/tracks/20261216-visual-style-bible/verification/phase-1.md`
- **Verification:** `pnpm verify:full`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** `e5bda66`
- **Evidence:** `conductor/tracks/20261216-visual-style-bible/verification/phase-R1.md`

- [x] **R1.T1: Convert new and edited docs and plate annotations to US English and trim trailing blank line** — covers: F1, F8
- [x] **R1.T2: Align plates 4 and 5 lighting/parallax guidance with the style bible and asset conventions; regenerate previews** — covers: F2
- [x] **R1.T3: Tighten XML entity/attribute validation, restrict external resource scanning to markup/style, ignore local fragment refs in raw-color scan, and add negative tests** — covers: F3, F4, F7
- [x] **R1.T4: Harden Playwright plate/dist checks and import shared plate constants in the renderer** - covers: F5, F6

## Phase R2: Review Fixes (Round 2)

- **Goal:** Resolve the round-2 delta review findings: finish the US English cleanup (including the `Optimiztic` typo and residual spellings in art docs, product guidelines and art tokens), keep review state accurate, and correct evidence/metadata drift from Phase R1.
- **Depends on:** Phase R1
- **Covers:** F1-R2, M1-New, L1-New
- **Touches:** `docs/art/style-bible.md`, `docs/art/fidelity-checklist.md`, `conductor/product-guidelines.md`, `src/styles/art-tokens.css`, `conductor/tracks/20261216-visual-style-bible/verification/phase-4.md`, `conductor/tracks/20261216-visual-style-bible/verification/phase-R1.md`
- **Verification:** `pnpm verify:full`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** `687add8`
- **Evidence:** `conductor/tracks/20261216-visual-style-bible/verification/phase-R2.md`

- [x] **R2.T1: Fix residual US English spellings and the `Optimiztic` typo; re-scan changed docs** - covers: F1-R2
- [x] **R2.T2: Correct Phase 4/Phase R1 evidence accuracy and metadata progress for R1, and record the review-record restoration and other deviations** - covers: M1-New, L1-New
