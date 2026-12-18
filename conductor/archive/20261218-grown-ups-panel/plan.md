# Add the "For grown-ups" panel with credits, synthetic-narration disclosure, privacy note, and licence ledger — Implementation Plan

> **Branch:** `feat/20261218-grown-ups-panel`
> **Base:** `main` @ `c820a855d71911ddf14e2572ad54fd3fbad39def`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

## Phase 1: Structured Grown-ups Data, Licence Ledger & Sync Checks

- **Goal:** One typed structured data module provides story credits/source, synthetic-narration disclosure, privacy note and full licence ledger, with pure validation helpers and unit tests that fail on drift from manifests, `LICENSE`, narration docs, font records and dependency docs.
- **Depends on:** none
- **Covers:** FR-3, FR-4, FR-5, FR-6, FR-7, AC-3, AC-4, AC-5, AC-6, AC-7, NFR-3, NFR-4
- **Touches:** `src/lib/grown-ups/**`, `tests/unit/grown-ups-data.test.ts`
- **Verification:** `pnpm verify`
- **Status:** verified
**Result:** verified
**Checkpoint:** 657b1e0
**Evidence:** conductor/tracks/20261218-grown-ups-panel/verification/phase-1.md

- [x] **P1.T1: Define typed grown-ups content model, ledger categories and validation helpers** — covers: FR-6, NFR-3, NFR-4
- [x] **P1.T2: Populate structured ledger, narration disclosure, privacy note and story-credit derivation** — covers: FR-3, FR-4, FR-5, FR-6
- [x] **P1.T3: Add sync/drift unit tests against manifests, docs, licences, narration status and storage keys** — covers: FR-7, AC-3, AC-4, AC-5, AC-6, AC-7

## Phase 2: `/grown-ups` Route, Page & Quiet Reader Entry Links

- **Goal:** `/grown-ups` is a canonical, accessible dedicated route rendered from the structured data with token-only responsive styling, and quiet `For grown-ups` links appear on Library, Cover and End views while Story Pages remain unchanged and route changes stop narration.
- **Depends on:** Phase 1
- **Covers:** FR-1, FR-2, FR-3, FR-4, FR-5, FR-6, FR-8, AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, NFR-1, NFR-5
- **Touches:** `src/lib/reader/routes.ts`, `src/lib/reader/index.ts`, `src/lib/ui-strings.ts`, `src/components/reader/GrownUpsView.svelte`, `src/components/reader/LibraryView.svelte`, `src/components/reader/CoverView.svelte`, `src/components/reader/EndView.svelte`, `src/App.svelte`, `src/styles/grown-ups.css`, `tests/unit/reader-routes.test.ts`, `tests/unit/reader-ui-strings.test.ts`, `tests/unit/grown-ups-view.test.ts`
- **Verification:** `pnpm verify`
- **Status:** verified
**Result:** verified
**Checkpoint:** 26b9349
**Evidence:** conductor/tracks/20261218-grown-ups-panel/verification/phase-2.md

- [x] **P2.T1: Add `/grown-ups` route parsing, history state, helper and document title with unit coverage** — covers: FR-1, AC-1
- [x] **P2.T2: Build accessible semantic `GrownUpsView` and token-only responsive styles from structured data** — covers: FR-3, FR-4, FR-5, FR-6, FR-8, NFR-1, NFR-5
- [x] **P2.T3: Wire route/App narration stop, Back to library and quiet Library/Cover/End entry links via `UI_STRINGS`** — covers: FR-1, FR-2, AC-1, AC-2

## Phase 3: Browser Accessibility, Offline, Visual & Budget Hardening

- **Goal:** Chromium + WebKit E2E, axe, keyboard/target/zoom/reflow, offline deep-link, visual baseline and bundle/precache/no-new-dependency checks pass for `/grown-ups` and entry links without changing child reading flows.
- **Depends on:** Phase 2
- **Covers:** FR-1, FR-2, FR-8, FR-9, AC-1, AC-2, AC-8, AC-9, NFR-1, NFR-2, NFR-3, NFR-5, NFR-6
- **Touches:** `tests/e2e/grown-ups.spec.ts`, `tests/e2e/deploy-artifacts.spec.ts`, `tests/visual/reader-shell.spec.ts`, `tests/visual/__screenshots__/reader-shell.spec.ts/**`, `tests/unit/reader-shell-discipline.test.ts`, `src/styles/grown-ups.css`
- **Verification:** `pnpm verify:full`
- **Status:** verified
**Result:** verified
**Checkpoint:** 54e0085
**Evidence:** conductor/tracks/20261218-grown-ups-panel/verification/phase-3.md

- [x] **P3.T1: Add E2E journeys for entry links, route/history, narration stop, offline deep link, zero-story state and child-flow regression** — covers: FR-1, FR-2, FR-3, AC-1, AC-2, AC-9, NFR-2, NFR-6
- [x] **P3.T2: Add Chromium/WebKit axe, keyboard, focus, contrast, 64 px target and zoom/reflow checks normal and reduced motion** — covers: FR-8, AC-8, NFR-1, NFR-3, NFR-6
- [x] **P3.T3: Add deterministic visual baseline(s) and update budget/precache/runtime-dependency/no-external-link guards** — covers: FR-9, AC-9, NFR-2, NFR-3, NFR-5, NFR-6

## Phase 4: Documentation Sync & Final Verification

- **Goal:** New and existing docs accurately describe the route, entry links, credits, disclosure, privacy and structured ledger, with docs-sync/link checks passing and full verification green.
- **Depends on:** Phase 3
- **Covers:** FR-7, FR-9, AC-7, AC-9, NFR-4, NFR-6
- **Touches:** `docs/grown-ups.md`, `docs/dependency-licenses.md`, `docs/reader-shell.md`, `README.md`, `conductor/product.md`, `conductor/product-guidelines.md`, `conductor/tech-stack.md`, `tests/unit/check-docs.test.ts`, `tests/unit/grown-ups-data.test.ts`
- **Verification:** `pnpm verify:full`
- **Status:** verified
**Result:** verified
**Checkpoint:** 4600499
**Evidence:** conductor/tracks/20261218-grown-ups-panel/verification/phase-4.md

- [x] **P4.T1: Create `docs/grown-ups.md` and synchronize dependency-licence, reader-shell, README, product/guideline and tech-stack docs** — covers: FR-7, AC-7, NFR-4
- [x] **P4.T2: Update docs-sync/check-docs tests for new docs, anchors and ledger cross-references and confirm full verification** — covers: FR-7, FR-9, AC-7, AC-9, NFR-4, NFR-6

## Phase R1: Review Fixes

- **Goal:** Resolve review findings F1, F2, F3, F4.
- **Depends on:** Phase 4
- **Covers:** F1, F2, F3, F4
- **Touches:** `src/styles/grown-ups.css`, `tests/e2e/grown-ups.spec.ts`, `src/components/reader/LibraryView.svelte`, `src/lib/ui-strings.ts`, `tests/unit/reader-ui-strings.test.ts`, `README.md`, `tests/unit/check-docs.test.ts`
- **Verification:** `pnpm verify:full`
- **Status:** verified
**Result:** verified
**Checkpoint:** e2f0fe0
**Evidence:** conductor/tracks/20261218-grown-ups-panel/verification/phase-R1.md

- [x] **R1.T1: Resolve F1 (Library topbar flex-wrap + narrow-viewport Library overflow check)** — covers: F1
- [x] **R1.T2: Resolve F2 (remove Motion-preferences aria-label from Library topbar header)** — covers: F2
- [x] **R1.T3: Resolve F3 (remove unused storageKeyLabel and its assertion)** — covers: F3
- [x] **R1.T4: Resolve F4 (README duplicate "and" + baseline-count wording)** — covers: F4
