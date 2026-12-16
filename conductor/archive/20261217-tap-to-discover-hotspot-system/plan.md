# Build the tap-to-discover hotspot system with cues, idle hints, multi-sensory feedback, and accessibility — Implementation Plan

> **Branch:** `feat/20261217-tap-to-discover-hotspot-system`
> **Base:** `main` @ `90618d81d135aa4932a66c7618e572af32efee1f`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

## Phase 1: Hotspot Model, Response Presets & Cue Audio Engine

- **Goal:** A typed manifest-driven hotspot model, 8-page placeholder scenario/response/calm presets, a safe synthesized cue-audio adapter and a repeat/cancel lifecycle controller pass unit tests without touching reader UI.
- **Depends on:** none
- **Covers:** FR-1, FR-3, FR-5, FR-6, FR-7; NFR-2, NFR-3, NFR-4, NFR-7; AC-1, AC-4, AC-6, AC-8
- **Touches:** `src/lib/reader/hotspots.ts`, `src/lib/reader/cue-audio.ts`, `src/lib/reader/hotspot-controller.ts`, `src/lib/reader/index.ts`, `tests/unit/hotspot-model.test.ts`, `tests/unit/cue-audio.test.ts`
- **Verification:** `pnpm verify`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** 1b599e4
- **Evidence:** conductor/tracks/20261217-tap-to-discover-hotspot-system/verification/phase-1.md

- [x] **P1.T1: Define typed manifest-driven hotspot model and placeholder presets** — covers: FR-1, FR-3, FR-5, FR-7
  - [x] **P1.T1.1: Resolve hotspot id, accessibleLabel and caption directly from validated `page.tapMoment`** with a defensive guard; keep story copy out of UI strings.
  - [x] **P1.T1.2: Define placeholder 1600×1000 cue placements, 8 page-specific response presets, settle timings and calm static/held variants** for `page-1`..`page-8`.
- [x] **P1.T2: Implement lazy Web Audio synthesized cue adapter** — covers: FR-6
  - [x] **P1.T2.1: Add per-page gentle cue motifs (notes/envelope)** with no audio assets, network calls or new dependency.
  - [x] **P1.T2.2: Inject AudioContext/timer seams** with resume-on-gesture, stop/dispose and silent handling of missing/suspended/rejected audio APIs.
- [x] **P1.T3: Implement repeat/cancel hotspot response lifecycle controller** — covers: FR-5, FR-6, FR-7, FR-8
  - [x] **P1.T3.1: Enforce one active response with a generation guard** so rapid repeats cancel prior audio/motion/timers and restart cleanly before settling to baseline.
  - [x] **P1.T3.2: Handle calm changes, visibility suspend, page/route reset and dispose** without stale callbacks or leaks.
- [x] **P1.T4: Add unit coverage and export hotspot APIs** — covers: FR-1, FR-3, FR-5, FR-6, FR-7; NFR-2, NFR-3, NFR-4, NFR-7; AC-1, AC-4, AC-6, AC-8
  - [x] **P1.T4.1: Test all 8 manifest mappings, preset bounds/calm variants, repeat/cancel/reset/hidden paths and SSR/no-window safety.**
  - [x] **P1.T4.2: Test synthesized cue success, missing/rejected API, rapid repeat, stop/dispose with fake Web Audio/timers** and export helpers from `src/lib/reader/index.ts`.

## Phase 2: Reader Hotspot UI, Placeholder Responses, Caption & Sound Wiring

- **Goal:** Story pages render one accessible native hotspot, visible baseline cue/idle shimmer, persistent caption, all 8 placeholder response visuals with calm equivalents, and shared-Sound-gated synthesized cue audio without regressing narration/navigation; initial E2E/axe/visual coverage passes.
- **Depends on:** Phase 1
- **Covers:** FR-1, FR-2, FR-3, FR-4, FR-5, FR-6, FR-7, FR-8; NFR-1, NFR-2, NFR-3, NFR-4, NFR-5, NFR-6, NFR-7; AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8
- **Touches:** `src/components/reader/TapHotspot.svelte`, `src/components/reader/StoryPageView.svelte`, `src/App.svelte`, `src/styles/reader.css`, `src/lib/ui-strings.ts`, `src/lib/reader/index.ts`, `tests/unit/hotspot-ui.test.ts`, `tests/unit/reader-ui-strings.test.ts`, `tests/unit/reader-shell-discipline.test.ts`, `tests/e2e/reader-hotspots.spec.ts`, `tests/e2e/reader-accessibility.spec.ts`, `tests/visual/reader-shell.spec.ts`, `tests/visual/__screenshots__/reader-shell.spec.ts/`
- **Verification:** `pnpm verify:full`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** 49ab9fe
- **Evidence:** conductor/tracks/20261217-tap-to-discover-hotspot-system/verification/phase-2.md

- [x] **P2.T1: Render native hotspot control, persistent caption and polite live status** — covers: FR-1, FR-4, FR-8; NFR-1, NFR-5; AC-1, AC-2, AC-5
  - [x] **P2.T1.1: Add `TapHotspot.svelte` native `<button type="button">`** with manifest accessibleLabel, `aria-describedby` caption id, visible cue mark, ≥64×64 px target and slice-aligned projection over the placeholder stage.
  - [x] **P2.T1.2: Render persistent `.story-tap-caption` HTML text in the story panel** and a polite `aria-live` status that re-announces the manifest caption on each activation (including repeats).
  - [x] **P2.T1.3: Render exactly one hotspot on `page-1`..`page-8` and none on cover/end**, preserving focus order and existing reader controls.
- [x] **P2.T2: Build placeholder interactive cue/response visuals and calm equivalents** — covers: FR-2, FR-3, FR-5; NFR-1, NFR-2, NFR-5; AC-2, AC-3, AC-4
  - [x] **P2.T2.1: Add token-SVG cue/response layer aligned to the placeholder stage viewBox** with visible glow/ring + shape cue and gentle slow non-flashing idle shimmer.
  - [x] **P2.T2.2: Implement all 8 page-specific placeholder response visuals** (butterfly flutter, bluebird bob/notes, daisy sway/petals, leaf drift, snail peek/sparkles, bell swing/rings, basket shower, clover glow/sparkles) using transform/opacity-only motion tokens through `motion/mini` or CSS equivalents.
  - [x] **P2.T2.3: Add calm/reduced-motion equivalents and `data-calm` overrides** (steady glow/held pose/gentle fade, no loops/trails/bounce) and ensure decorative SVG is aria-hidden.
- [x] **P2.T3: Wire lifecycle, calm, navigation and visibility in the reader** — covers: FR-5, FR-7, FR-8; NFR-3, NFR-4; AC-3, AC-4, AC-7, AC-8
  - [x] **P2.T3.1: Connect `StoryPageView`/`TapHotspot` to the lifecycle controller keyed by page** so leaving/re-entering, Read again, history changes and hidden tabs cancel/reset without progress writes or navigation.
  - [x] **P2.T3.2: Preserve keyboard/touch/swipe behavior** (Enter/Space activation, arrow-key page navigation, swipe starting on hotspot ignored as page swipe) and integration with existing motion/calm state.
- [x] **P2.T4: Wire shared-Sound-gated synthesized cue audio** — covers: FR-6, FR-7, FR-8; NFR-2, NFR-3; AC-6, AC-7, AC-8
  - [x] **P2.T4.1: Pass existing Sound on/off state from `App`/`StoryPageView` to the hotspot** without new storage keys or toggles; a tap is its own gesture unlock when Sound is on; no cue on arrival.
  - [x] **P2.T4.2: Cancel cue on repeat/page/route/hidden/reset**, swallow audio failures silently, and keep narration/read-along untouched.
- [x] **P2.T5: Centralize hotspot copy and add UI/view-model unit tests** — covers: FR-1, FR-4, FR-8; NFR-1, NFR-4, NFR-5, NFR-7; AC-2, AC-5
  - [x] **P2.T5.1: Add hotspot labels/status copy to `UI_STRINGS`** and extend `reader-ui-strings.test.ts` + `hotspot-ui.test.ts` for markup/ARIA/live/projection/calm class behavior.
  - [x] **P2.T5.2: Add SSR render assertions** for one hotspot + caption on story pages and zero hotspots on cover/end, with no `src/lib/art/**` or raw-hex imports.
- [x] **P2.T6: Add initial browser coverage and refresh visual baselines** — covers: FR-1, FR-2, FR-3, FR-4, FR-5, FR-6, FR-7, FR-8; NFR-1, NFR-2, NFR-6; AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8
  - [x] **P2.T6.1: Add `tests/e2e/reader-hotspots.spec.ts`** covering 8-page labels/captions, activation/calm/Sound paths, repeat/reset/keyboard/swipe and extend `reader-accessibility.spec.ts` hotspot axe states.
  - [x] **P2.T6.2: Review and intentionally refresh Chromium visual baselines** for story cue/caption states and add activated/calm frames.

## Phase 3: Cross-Browser Hardening, Documentation & Visual Review

- **Goal:** Cross-browser/edge/a11y coverage is complete, placeholder response visuals are reviewed against the style bible with deterministic baselines, and docs are synchronized with full `pnpm verify:full` green.
- **Depends on:** Phase 2
- **Covers:** FR-2, FR-4, FR-5, FR-6, FR-7, FR-8, FR-9; NFR-1, NFR-2, NFR-3, NFR-4, NFR-5, NFR-6, NFR-7; AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8, AC-9
- **Touches:** `src/components/reader/TapHotspot.svelte`, `src/components/reader/StoryPageView.svelte`, `src/styles/reader.css`, `src/lib/ui-strings.ts`, `tests/e2e/reader-hotspots.spec.ts`, `tests/e2e/reader-narration.spec.ts`, `tests/e2e/reader-motion.spec.ts`, `tests/e2e/reader-accessibility.spec.ts`, `tests/visual/reader-shell.spec.ts`, `tests/visual/__screenshots__/reader-shell.spec.ts/`, `docs/reader-shell.md`, `README.md`, `conductor/tech-stack.md`
- **Verification:** `pnpm verify:full`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** 7bb88c2
- **Evidence:** conductor/tracks/20261217-tap-to-discover-hotspot-system/verification/phase-3.md

- [x] **P3.T1: Add narration-independence and gesture-integration E2E coverage** — covers: FR-7, FR-8; NFR-3, NFR-6; AC-7
  - [x] **P3.T1.1: Cover Chromium + WebKit activation during narration loading/playing/paused/ended/error** asserting no pause/restart/duck, no Sound preference write and no route/progress change.
  - [x] **P3.T1.2: Cover pointer/touch Enter/Space, arrow-key navigation, swipe starting on/off hotspot and focus return** with existing reader-shell/narration tests green.
- [x] **P3.T2: Add cross-browser lifecycle and audio edge coverage** — covers: FR-5, FR-6, FR-7; NFR-1, NFR-2, NFR-3, NFR-6; AC-6, AC-8
  - [x] **P3.T2.1: Cover OS reduced-motion/in-app calm toggles mid-idle/mid-response, rapid repeat taps and visibility hidden/route reset** in both engines with deterministic audio/timers.
  - [x] **P3.T2.2: Assert Sound off/missing/failing Web Audio remains silent/no-error, no cue on arrival, no new storage key/precache/audio asset, and no stale callbacks.**
- [x] **P3.T3: Harden accessibility, focus, targets and responsive layouts** — covers: FR-2, FR-4, FR-8; NFR-1, NFR-5; AC-2, AC-3, AC-5
  - [x] **P3.T3.1: Run axe across library/cover/story/end normal/calm/Sound-off/responding and fix any contrast, label, focus or live-status findings** to zero serious/critical.
  - [x] **P3.T3.2: Verify ≥64×64 px targets, caption wrapping/no-overflow and focus order at 1280×800, 1024×768 and 390×844**, adjusting only minimal component/CSS if findings appear.
- [x] **P3.T4: Review placeholder responses against the style bible and refresh baselines** — covers: FR-2, FR-3, FR-5; NFR-2, NFR-5, NFR-6; AC-3, AC-4
  - [x] **P3.T4.1: Capture baseline/response/calm frames for all 8 placeholder scenarios** and critique cues/caption readability, motion calmness and transform/opacity-only performance; tune timings/tokens minimally if needed.
  - [x] **P3.T4.2: Update deterministic visual tests/baselines** for cue/caption/response/calm states after deliberate review; record refreshed evidence.
- [x] **P3.T5: Synchronize reader, README and stack documentation** — covers: FR-9; NFR-5, NFR-7; AC-9
  - [x] **P3.T5.1: Update `docs/reader-shell.md`** with delivered hotspot/caption/synthesized Sound-gated cue/calm behavior and future seams for RM-12 art re-anchoring, RM-14 SFX/ducking and RM-32 hints/haptics.
  - [x] **P3.T5.2: Update `README.md` status/feature/verification copy and `conductor/tech-stack.md` Web Audio note**, keeping content/progress/Sound/precache contracts unchanged and internal links valid.

## Phase R1: Review Fixes

- **Goal:** Resolve review findings F1, F2.
- **Depends on:** Phase 3
- **Covers:** F1, F2
- **Touches:** `src/lib/reader/hotspot-controller.ts`, `src/components/reader/StoryPageView.svelte`, `src/components/reader/TapHotspot.svelte`, `tests/unit/cue-audio.test.ts`, `tests/unit/hotspot-model.test.ts`, `tests/unit/hotspot-ui.test.ts`, `tests/e2e/reader-hotspots.spec.ts`, `tests/e2e/reader-motion.spec.ts`
- **Verification:** `pnpm verify:full`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** bda1f10
- **Evidence:** conductor/tracks/20261217-tap-to-discover-hotspot-system/verification/phase-R1.md

- [x] **R1.T1: Resolve F1** — covers: F1
  - [x] **R1.T1.1: Do not stop the synthesized cue from the response settle handler**, letting the audio motif finish via its own cleanup schedule while keeping cancellation on repeat/page/route/hidden/Sound-off/reset/calm-toggle/dispose; add unit and E2E coverage for reduced-motion + Sound-on cue duration.
- [x] **R1.T2: Resolve F2** — covers: F2
  - [x] **R1.T2.1: Clear the polite live status and invalidate pending announcement tokens when visibility hidden**, unsubscribing on cleanup; extend unit/E2E hidden-tab coverage to assert cleared `[data-story-tap-status]`.

## Phase R2: Review Fixes

- **Goal:** Resolve review finding F3.
- **Depends on:** Phase R1
- **Covers:** F3
- **Touches:** `src/lib/reader/hotspot-controller.ts`, `tests/unit/hotspot-model.test.ts`, `tests/unit/cue-audio.test.ts`, `tests/e2e/reader-hotspots.spec.ts`
- **Verification:** `pnpm verify:full`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** 9e49447
- **Evidence:** conductor/tracks/20261217-tap-to-discover-hotspot-system/verification/phase-R2.md

- [x] **R2.T1: Resolve F3** — covers: F3
  - [x] **R2.T1.1: Stop any still-sounding cue tail on hidden/reset/page-change/calm-change cancellation** even after visual settle has set `activeState=false`, preserving passive settle behavior and repeat cancellation; add unit and E2E coverage firing calm settle before hidden/reset/page/calm cancellation.
