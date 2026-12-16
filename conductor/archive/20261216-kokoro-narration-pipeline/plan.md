# Build the Kokoro narration pipeline with voice audition, sentence clips, word timings, loudness, and licence metadata — Implementation Plan

> **Branch:** `feat/20261216-kokoro-narration-pipeline`
> **Base:** `main` @ `eac6740b4c7b46939d4b6ae6b3e72ab628381948`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

## Phase 1: Tool Foundation, Runtime Selection, and Manuscript Parsing

- **Goal:** An isolated `tools/narrate/` CLI with pinned dependencies and a proven Kokoro v1.0 runtime parses the manuscript into deterministic page sentences with unit tests passing.
- **Depends on:** none
- **Covers:** FR-1, FR-2, FR-3, FR-4, FR-11, AC-1, AC-6, NFR-1, NFR-2, NFR-4, NFR-6
- **Touches:** `tools/narrate/**`, `.gitignore`
- **Verification:** `python -m unittest discover -s tools/narrate/tests -p "test_*.py" && pnpm verify`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** 29c3f8f
- **Evidence:** conductor/tracks/20261216-kokoro-narration-pipeline/verification/phase-1.md

- [x] **P1.T1: Scaffold tools/narrate CLI, pinned dependency manifest, and gitignore entries** - covers: FR-1, NFR-1, NFR-6
- [x] **P1.T2: Run the Kokoro v1.0 runtime spike and pin the working runtime, model revision, and voice config** - covers: FR-1, FR-2, NFR-2, NFR-4
- [x] **P1.T3: Implement deterministic manuscript parser and sentence splitter with tests for all 10 pages** - covers: FR-3, FR-4, FR-11

## Phase 2: Synthesis, Word Timings, Loudness, and Manifest Generation

- **Goal:** The documented pipeline generates the complete `af_heart` narration, three voice audition samples, and a contract-valid `narration.json` with measured loudness and timing checks passing.
- **Depends on:** Phase 1
- **Covers:** FR-5, FR-6, FR-7, FR-8, FR-9, FR-11, AC-1, AC-2, AC-3, AC-4, AC-6, NFR-2, NFR-3, NFR-5, NFR-7
- **Touches:** `tools/narrate/**`, `public/audio/tortoise-and-hare/**`, `stories/tortoise-and-hare/narration.json`, `docs/audio/auditions/tortoise-and-hare/**`
- **Verification:** `python -m unittest discover -s tools/narrate/tests -p "test_*.py" && tools/narrate/.venv/Scripts/python.exe tools/narrate/narrate.py validate --story tortoise-and-hare && pnpm verify`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** ad2edf2
- **Evidence:** conductor/tracks/20261216-kokoro-narration-pipeline/verification/phase-2.md

- [x] **P2.T1: Implement sentence synthesis to deterministic MP3 clips with stale-clip pruning** — covers: FR-5, AC-1, AC-4
- [x] **P2.T2: Implement word timings with model timestamps or deterministic fallback, duration probing, and story-level loudness normalisation** — covers: FR-6, FR-7, AC-2, AC-3, NFR-7
- [x] **P2.T3: Implement atomic narration.json writer and artifact validation command** — covers: FR-8, FR-11, AC-2
- [x] **P2.T4: Generate the full af_heart story narration and three voice audition MP3s, recording loudness and size evidence** — covers: FR-5, FR-6, FR-7, FR-8, FR-9, AC-1, AC-2, AC-3, AC-4
- [x] **P2.T5: Add failure-mode, atomicity, and alternate-voice regeneration tests** — covers: FR-5, FR-8, FR-11, AC-4, AC-6, NFR-5

## Phase 3: Documentation, Licence Metadata, and Integrated Verification

- **Goal:** Setup, regeneration, audition, licence/provenance, and pending-voice-approval notes are documented and synchronized, and the full app verification gate passes on the integrated tree.
- **Depends on:** Phase 2
- **Covers:** FR-10, AC-5, AC-6, AC-7, NFR-1, NFR-3, NFR-4, NFR-8
- **Touches:** `tools/narrate/README.md`, `docs/audio/narration.md`, `docs/dependency-licenses.md`, `conductor/product.md`, `conductor/tech-stack.md`, `README.md`
- **Verification:** `tools/narrate/.venv/Scripts/python.exe tools/narrate/narrate.py validate --story tortoise-and-hare && pnpm verify:full`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** c5de55a
- **Evidence:** conductor/tracks/20261216-kokoro-narration-pipeline/verification/phase-3.md

- [x] **P3.T1: Write tools/narrate/README.md and docs/audio/narration.md with commands, model/runtime/licence provenance, and audition notes** — covers: FR-10, AC-5, NFR-4
- [x] **P3.T2: Update dependency licences, product open questions, tech stack, and README notes; verify links and integrated output** — covers: FR-10, AC-5, AC-6, AC-7, NFR-8

## Phase R1: Review Fixes

- **Goal:** Resolve review findings F1, F2, F3, F4.
- **Depends on:** Phase 3
- **Covers:** F1, F2, F3, F4
- **Touches:** `tools/narrate/**`, `docs/audio/narration.md`
- **Verification:** `python -m unittest discover -s tools/narrate/tests -p "test_*.py" && tools/narrate/.venv/Scripts/python.exe tools/narrate/narrate.py validate --story tortoise-and-hare && pnpm verify:full`
- **Status:** verified

- [x] **R1.T1: Resolve F1 (clip/manifest publish rollback on failure)** — covers: F1
- [x] **R1.T2: Resolve F2 (enforce pinned model SHA-256 digests)** — covers: F2
- [x] **R1.T3: Resolve F3 (direct synthesis-layer unit tests)** — covers: F3
- [x] **R1.T4: Resolve F4 (defer audition publication until all voices succeed)** — covers: F4

**Result:** verified
**Checkpoint:** d5a10a7
**Evidence:** conductor/tracks/20261216-kokoro-narration-pipeline/verification/phase-R1.md

<!--
The primary appends after acceptance:
**Result:** verified
**Checkpoint:** <short-sha>
**Evidence:** conductor/tracks/<track-id>/verification/phase-1.md
-->
