# Define the typed book.json story schema, content validation, and fixture story — Implementation Plan

> **Branch:** `feat/20261216-book-schema-fixture-story`
> **Base:** `main` @ `eac6740b4c7b46939d4b6ae6b3e72ab628381948`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

## Phase 1: Typed Schema Contracts and Fixture Corpus

- **Goal:** Strict Zod schemas and exported TypeScript types for `book.json` and `narration.json` compile, with valid/invalid fixture books and schema unit tests passing.
- **Depends on:** none
- **Covers:** FR-1, FR-2, FR-3, FR-9, AC-1, NFR-1, NFR-4, NFR-6
- **Touches:** `package.json`, `pnpm-lock.yaml`, `docs/dependency-licenses.md`, `src/lib/book/**`, `tests/fixtures/books/**`, `tests/unit/book-schema.test.ts`
- **Verification:** `pnpm verify`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** `2a8a50c`
- **Evidence:** `conductor/tracks/20261216-book-schema-fixture-story/verification/phase-1.md`

- [x] **P1.T1: Add pinned Zod dependency and licence note** — covers: FR-1, NFR-4
- [x] **P1.T2: Implement strict book and narration schemas with exported types** — covers: FR-1, FR-2, FR-3, NFR-1
- [x] **P1.T3: Add valid/invalid fixture books and schema unit tests** — covers: FR-2, FR-3, FR-9, AC-1

## Phase 2: Real Story Manifest and Content Validator CLI

- **Goal:** `stories/tortoise-and-hare/book.json` matches the manuscript, `tools/content/validate-books.ts` validates schema/manuscript/narration with actionable errors, and `pnpm validate:content` is enforced inside `pnpm verify`.
- **Depends on:** Phase 1
- **Covers:** FR-4, FR-5, FR-6, FR-7, FR-8, FR-9, AC-2, AC-3, AC-4, AC-5, NFR-2, NFR-3, NFR-6, NFR-7
- **Touches:** `stories/tortoise-and-hare/book.json`, `tools/content/**`, `tests/fixtures/books/**`, `tests/unit/validate-books.test.ts`, `tests/unit/book-schema.test.ts`, `package.json`
- **Verification:** `pnpm verify:full`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** `ece9cf9`
- **Evidence:** `conductor/tracks/20261216-book-schema-fixture-story/verification/phase-2.md`

- [x] **P2.T1: Create the real tortoise-and-hare book.json from the manuscript** — covers: FR-4, AC-2
- [x] **P2.T2: Implement strict content validator with manuscript and narration cross-checks** — covers: FR-5, FR-6, FR-7, NFR-2, NFR-3, NFR-7
- [x] **P2.T3: Wire validate:content into pnpm verify and add fixture-driven validator tests** — covers: FR-8, FR-9, AC-3, AC-4, AC-5

## Phase 3: Content Contract Documentation and Docs Sync

- **Goal:** The schema contract and validator usage are documented, Conductor/project docs are synchronized, links resolve, and the full verification gate passes on the integrated tree.
- **Depends on:** Phase 2
- **Covers:** FR-10, AC-6, AC-7, NFR-5, NFR-6
- **Touches:** `docs/content-schema.md`, `conductor/workflow.md`, `conductor/tech-stack.md`, `conductor/product.md`, `README.md`
- **Verification:** `pnpm verify:full`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** `5d7a4c1`
- **Evidence:** `conductor/tracks/20261216-book-schema-fixture-story/verification/phase-3.md`

- [x] **P3.T1: Write docs/content-schema.md for both manifest contracts and downstream usage** — covers: FR-10, AC-6
- [x] **P3.T2: Synchronize README, workflow, tech-stack, and product open questions** — covers: FR-10, AC-6, AC-7

## Phase R1: Review Fixes

- **Goal:** Resolve review findings F1 and F2.
- **Depends on:** Phase 3
- **Covers:** F1, F2
- **Touches:** `src/lib/book/narration-schema.ts`, `tools/content/validate-books.ts`, `tests/unit/book-schema.test.ts`, `tests/unit/validate-books.test.ts`, `docs/content-schema.md`
- **Verification:** `pnpm verify:full`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** `5c23b4d`
- **Evidence:** `conductor/tracks/20261216-book-schema-fixture-story/verification/phase-R1.md`

- [x] **R1.T1: Resolve F1 (reject whitespace-containing word tokens) and F2 (reject cover/end manuscript Tap moment fields, document v1 exclusion)** — covers: F1, F2

<!--
The primary appends after acceptance:
**Result:** verified
**Checkpoint:** <short-sha>
**Evidence:** conductor/tracks/<track-id>/verification/phase-1.md
-->
