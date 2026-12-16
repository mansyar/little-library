# Build the AudioController and read-along narration UI with word highlighting, pause/replay, and mute — Implementation Plan

> **Branch:** `feat/20261216-audio-controller-readaloud`
> **Base:** `main` @ `311a9bbeb86e20bad39c03740c31a3d2deab022a`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

## Phase 1: Narration Data & AudioController Core

- **Goal:** Typed narration discovery plus the AudioController, word-timing resolver, and persisted sound preference modules pass their unit tests.
- **Depends on:** none
- **Covers:** FR-1, FR-2, FR-5, FR-6, FR-7, FR-9, NFR-4, NFR-6, AC-1, AC-2
- **Touches:** `src/lib/reader/narration.ts`, `src/lib/reader/audio.ts`, `src/lib/reader/sound-preference.ts`, `src/lib/reader/index.ts`, `tests/unit/narration.test.ts`, `tests/unit/audio.test.ts`, `tests/unit/sound-preference.test.ts`
- **Verification:** `pnpm verify`
- **Status:** verified

**Result:** verified
**Checkpoint:** 200732c
**Evidence:** conductor/tracks/20261216-audio-controller-readaloud/verification/phase-1.md

- [x] **P1.T1: Discover and validate narration manifests per story** - covers: FR-1
  - Add guarded raw import of sibling `stories/*/narration.json` files validated with `NarrationManifestSchema`.
  - Map sentence IDs/page IDs to story pages; ignore missing/invalid manifests so book rendering is unaffected.
- [x] **P1.T2: Implement the AudioController state machine and sentence queue** - covers: FR-2, FR-5, FR-9
  - Wrap one reusable `HTMLAudioElement` behind an injectable factory/clock; expose playback state, unlock, play, pause, resume, replay-page, stop, and mute.
  - Sequence page sentences by `ended` events, resolve public clip paths from the manifest, and handle rejected play promises/network/decode errors without uncaught errors.
- [x] **P1.T3: Implement the word-highlight timing resolver** - covers: FR-7
  - Resolve the current word from manifest `words[]` times and audio currentTime with clamping, boundary gaps, and estimated timings.
  - Reset/retain highlight rules for stop, replay, pause, and end.
- [x] **P1.T4: Add persisted Sound preference storage** - covers: FR-6
  - Versioned local storage key with default-on value and safe fallbacks for unavailable, corrupt, wrong-version, or quota-failing storage.
- [x] **P1.T5: Unit-test the core modules** - covers: AC-1, AC-2
  - Use a fake audio element and fake timers to cover sequencing, controls, mute, errors, highlight timing, narration discovery/fallback, and storage edge cases.

## Phase 2: Reader Integration & Read-Along UI

- **Goal:** Narration controls, gesture unlock, auto-play, word highlighting, and lifecycle handling are integrated into the reader with accessible responsive UI.
- **Depends on:** Phase 1
- **Covers:** FR-3, FR-4, FR-5, FR-6, FR-7, FR-8, FR-9, FR-10, NFR-2, NFR-3, AC-3, AC-4, AC-5, AC-6, AC-7
- **Touches:** `src/App.svelte`, `src/components/reader/**`, `src/lib/ui-strings.ts`, `src/lib/reader/index.ts`, `src/styles/reader.css`, `tests/unit/reader-shell-discipline.test.ts`, `tests/unit/audio-ui.test.ts`
- **Verification:** `pnpm verify`
- **Status:** verified

**Result:** verified
**Checkpoint:** a925faa
**Evidence:** conductor/tracks/20261216-audio-controller-readaloud/verification/phase-2.md

- [x] **P2.T1: Wire narration lifecycle into App and route navigation** - covers: FR-3, FR-4, FR-8, FR-9
  - Unlock synchronously from `Start story` and Listen gestures; auto-play story pages after unlock when Sound is on; cover/end explicit-only; stop/reset on navigation, history, `Read again`, and teardown.
  - Pause on `visibilitychange` hidden and remain paused on return; clean up listeners.
- [x] **P2.T2: Build Listen/Pause, Replay, and Sound controls with UI copy** - covers: FR-5, FR-6, FR-10
  - Add centralised labels/status copy in `UI_STRINGS`, accessible names, `aria-pressed` Sound state, disabled/loading states, and calm error status with retry.
- [x] **P2.T3: Render synchronized read-along word highlighting** - covers: FR-7
  - Expose narration-derived word tokens for story-page read-aloud copy without changing displayed text or causing layout shift; apply stable non-color-only highlight styling.
- [x] **P2.T4: Style controls and states with tokens and responsive targets** - covers: FR-10, NFR-2, NFR-3
  - Use existing design/art tokens only, 64px+ targets, visible focus, sufficient contrast, and layouts that do not overflow at 1280×800, 1024×768, or 390×844.
- [x] **P2.T5: Add UI/SSR component tests and update discipline tests** - covers: AC-4, AC-7
  - Verify control labels/states, fallback rendering, SSR safety, and reader-shell discipline checks (copy in `UI_STRINGS`, no raw hex/rasters, etc.).

## Phase 3: Browser Verification & Docs

- **Goal:** Deterministic Chromium+WebKit E2E, axe, visual coverage, budget checks, and documentation pass the full gate.
- **Depends on:** Phase 2
- **Covers:** FR-1, FR-2, FR-3, FR-4, FR-5, FR-6, FR-7, FR-8, FR-9, FR-10, NFR-1, NFR-2, NFR-3, NFR-4, NFR-5, NFR-6, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8, AC-9
- **Touches:** `tests/e2e/**`, `tests/visual/**`, `docs/reader-shell.md`, `docs/audio/narration.md`, `conductor/tech-stack.md`, `conductor/product.md`, `README.md`
- **Verification:** `pnpm verify:full`
- **Status:** verified

**Result:** verified
**Checkpoint:** e54c973
**Evidence:** conductor/tracks/20261216-audio-controller-readaloud/verification/phase-3.md

- [x] **P3.T1: Add deterministic audio-stub E2E journeys in Chromium and WebKit** — covers: AC-3, AC-4, AC-5, AC-6
  - Stub `HTMLAudioElement` playback/time to prove no pre-gesture play, unlock, auto-play, highlight progression, pause/replay/mute persistence, navigation/visibility lifecycle, and missing/blocked clip fallback.
- [x] **P3.T2: Add axe, accessibility, target, and responsive checks** — covers: AC-7
  - Run axe across reader views with narration controls and assert labels/states, visible focus, 64px+ targets, contrast, and overflow at the three viewports.
- [x] **P3.T3: Update or add visual baselines for narration controls and highlight states** — covers: AC-3, AC-4
  - Keep the existing text-glyph masking policy and freeze deterministic audio/highlight timing for stable screenshots.
- [x] **P3.T4: Verify budgets, coverage, and unchanged precache config** — covers: AC-8
  - Confirm ≤100 KB gzip JS and ≤30 KB gzip CSS, ≥80% changed/new-code coverage, no new runtime dependency, no precache glob changes, and record evidence.
- [x] **P3.T5: Sync documentation and run the full gate** — covers: AC-9
  - Document playback behavior, sound persistence key, fallback UX, and the RM-16 precache deferral in reader/narration/tech-stack/product docs; run `pnpm verify:full` and capture evidence.

