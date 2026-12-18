# Produce and integrate SFX, ambience, and a gentle music bed with ducking and quiet handling — Implementation Plan

> **Branch:** `feat/20261218-audio-sfx-music-ducking`
> **Base:** `main` @ `c820a855d71911ddf14e2572ad54fd3fbad39def`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

## Phase 1: Deterministic Audio Generator, Story Audio Assets & Manifest

- **Goal:** A reproducible local `tools/audio/` generator produces committed ambience/music loops, a strict typed story audio manifest and provenance; repo checks validate the manifest/assets without runtime or CI dependency on Python/ffmpeg.
- **Depends on:** none
- **Covers:** FR-1, FR-2, AC-1, AC-2, NFR-1, NFR-2, NFR-3
- **Touches:** `tools/audio/**`, `src/lib/book/audio-schema.ts`, `stories/tortoise-and-hare/audio.json`, `public/audio/tortoise-and-hare/ambience/**`, `public/audio/tortoise-and-hare/music/**`, `tests/unit/audio-schema.test.ts`, `tests/unit/audio-manifest.test.ts`
- **Verification:** `pnpm verify`
- **Status:** verified

- [x] **P1.T1: Build deterministic local synthesis/encoding tool and recipe format** — covers: FR-1, NFR-1
- [x] **P1.T2: Author story ambience/music recipes matching the manuscript and generate committed loops + manifest** — covers: FR-1, FR-2, NFR-2, NFR-3
- [x] **P1.T3: Add strict Zod audio manifest schema and repo validation tests** — covers: FR-1, AC-1, AC-2, NFR-1

## Phase 2: Procedural Web Audio SFX & Shared Mix Engine

- **Goal:** Eight page-specific SFX motifs and a typed mix/orchestration engine implement Web Audio loop playback, ducking, transitions, gesture/Sound/hidden-tab/navigation cleanup and graceful fallbacks, fully covered by unit tests.
- **Depends on:** Phase 1
- **Covers:** FR-3, FR-4, FR-5, FR-6, AC-3, AC-4, AC-5, AC-6, NFR-3, NFR-4, NFR-6
- **Touches:** `src/lib/reader/audio.ts`, `src/lib/reader/cue-audio.ts`, `src/lib/reader/hotspot-controller.ts`, `src/lib/reader/audio-mix.ts`, `tests/unit/audio.test.ts`, `tests/unit/cue-audio.test.ts`, `tests/unit/audio-mix.test.ts`
- **Verification:** `pnpm verify`
- **Status:** verified

- [x] **P2.T1: Enrich procedural CueAudioEngine SFX for all eight hotspot responses** — covers: FR-3, NFR-3, NFR-4
- [x] **P2.T2: Implement lazy Web Audio mix controller for manifest-driven ambience/music loops** — covers: FR-1, FR-2, FR-4, NFR-4
- [x] **P2.T3: Implement narration-priority ducking, fades, transitions and full Sound/lifecycle cleanup** — covers: FR-4, FR-5, FR-6, NFR-3, NFR-4
- [x] **P2.T4: Add unit tests for SFX, loop/ducking policy, rapid repeats, hidden tab and failure fallbacks** — covers: AC-3, AC-4, AC-5, AC-6, NFR-6

## Phase 3: Reader Integration, Browser Accessibility & Regression Hardening

- **Goal:** The reader uses the shared mix controller under the existing Sound control and narration lifecycle; Chromium/WebKit E2E, axe, visual, bundle and precache regression checks pass with deterministic audio stubs.
- **Depends on:** Phase 2
- **Covers:** FR-2, FR-3, FR-4, FR-5, FR-6, FR-8, AC-2, AC-3, AC-4, AC-5, AC-6, AC-8, NFR-2, NFR-4, NFR-5, NFR-6
- **Touches:** `src/App.svelte`, `src/components/reader/**`, `src/lib/reader/index.ts`, `src/styles/reader.css`, `tests/e2e/**`, `tests/visual/**`, `tests/unit/audio-ui.test.ts`, `tests/unit/sound-preference.test.ts`
- **Verification:** `pnpm verify:full`
- **Status:** verified

- [x] **P3.T1: Wire audio mix controller into App, routes and existing Sound preference without changing UI semantics** — covers: FR-4, FR-5, FR-6, FR-8, AC-4, AC-5
- [x] **P3.T2: Add deterministic audio fixtures and Chromium/WebKit E2E journeys for unlock, Sound, ducking, hidden tab, navigation, repeats and fallback** — covers: FR-2, FR-3, FR-4, FR-5, FR-6, AC-2, AC-3, AC-4, AC-5, AC-6
- [x] **P3.T3: Hardening pass for axe, visual regressions, bundle budgets, unchanged precache and no-new-dependency guards** — covers: FR-8, AC-8, NFR-2, NFR-4, NFR-5, NFR-6

## Phase 4: Listening Review Pack, Human Approval & Documentation

- **Goal:** A deterministic docs-only listening review pack (samples + asset/loudness/mix summary) is published outside `dist/`, documentation/licence records are synced, and explicit human listening approval is recorded as the merge gate.
- **Depends on:** Phase 3
- **Covers:** FR-7, FR-8, AC-7, AC-8, NFR-1, NFR-2, NFR-3, NFR-6, NFR-7
- **Touches:** `tools/audio/**`, `docs/audio/**`, `docs/reader-shell.md`, `docs/dependency-licenses.md`, `README.md`, `conductor/tech-stack.md`, `conductor/product.md`, `conductor/product-guidelines.md`, `tests/unit/audio-review.test.ts`, `tests/unit/check-docs.test.ts`
- **Verification:** `pnpm verify:full`
- **Status:** verified

- [x] **P4.T1: Build deterministic docs-only listening review pack generator and publish samples + summary** — covers: FR-7, NFR-1, NFR-3
- [x] **P4.T2: Document audio generation/playback/regeneration, licence provenance, budgets and human listening approval gate across repo docs** — covers: FR-7, FR-8, NFR-7
- [x] **P4.T3: Add review-pack/docs validation tests and confirm review artifacts stay out of dist/ and precache** — covers: AC-7, AC-8, NFR-2, NFR-6, NFR-7
