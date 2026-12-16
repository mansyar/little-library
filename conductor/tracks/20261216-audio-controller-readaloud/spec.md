# Build the AudioController and read-along narration UI with word highlighting, pause/replay, and mute — Specification

> Requirements are stable. Once an `FR`, `NFR`, or `AC` ID is approved, do not
> renumber it. If a requirement is removed, mark it `Withdrawn` instead of
> deleting it.

## Overview

Wire the committed sentence narration manifest and 32 `af_heart` clips into the
reader through a typed `AudioController` and an accessible read-along UI. After a
first explicit tap unlocks audio, story pages play their sentences automatically
with timing-driven word highlighting and persistent Sound controls, while cover
and end pages play on explicit Listen. Playback stops cleanly on navigation,
hidden tabs, and failures. This is a feature track with no new runtime
dependency.

## Problem / Motivation

The reader shell already renders the book text, and the narration pipeline has
produced validated sentence clips, word timings, and loudness-normalised MP3s,
but nothing in the app plays them. Children who cannot yet read and grown-ups
reading together cannot use the read-aloud experience, and the existing
manifest would be dead data. If left unsolved, the core "read-to-me" promise of
the product is missing from the vertical slice.

## Goals & Success Metrics

- **Goal:** A child or grown-up can unlock narration once and then listen to
  story pages with synchronized word highlighting, pause/resume, replay the
  page, and mute/unmute with the preference remembered.
- **Metric:** All 32 committed sentences are playable through the UI; the
  AudioController state machine and highlight timing are covered by unit tests;
  Chromium and WebKit E2E exercise unlock, auto-play, pause, replay, mute
  persistence, navigation stop, and blocked-clip fallback; `pnpm verify:full`
  passes with axe zero serious/critical and unchanged bundle budgets.
- **Goal:** No narration ever plays before a user gesture, and no failure leaves
  the story unusable or the console noisy.
- **Metric:** E2E asserts no `play()` before the first tap and a calm fallback
  UI with zero uncaught page errors when playback fails.

## Scope

### In Scope

- Guarded build-time discovery and Zod validation of `stories/<id>/narration.json`
  alongside the existing `book.json` story manifests; missing or invalid
  narration simply hides narration controls for that story.
- A typed, injectable `AudioController` around a single reusable native
  `HTMLAudioElement` that sequences sentence clips for the current page,
  exposes playback state and current word timing, and supports unlock, play,
  pause, resume, replay-page, stop, and mute.
- First-tap audio unlock performed synchronously inside the user gesture
  (`Start story` or the first Listen control).
- Auto-play of story-page narration after unlock when Sound is on; explicit
  Listen on cover and end pages; no auto-advance to the next page when clips
  finish.
- Listen/Pause, Replay, and Sound toggle controls in the reader UI with copy
  from `UI_STRINGS`, persisted Sound preference, and 64px+ targets.
- Word-by-word highlighting derived from the manifest `words[]` timings and
  audio `currentTime`, including estimated timings.
- Lifecycle handling: stop and reset highlight on route/story/page changes,
  browser Back/Forward, and `Read again`; pause on hidden tab and stay paused
  when visible again; listener and resource cleanup.
- Calm failure handling for missing clips, 404/network errors, decode errors,
  and rejected `play()` promises, with retry through Listen and no uncaught
  errors or console noise.
- Documentation of the shipped playback behavior and the explicit decision to
  defer narration precaching/offline audio to RM-16.

### Out of Scope

- SFX, ambience, and music bed (RM-14).
- Parallax, page transitions, and the calm-mode motion system (RM-10).
- Tap-to-discover hotspots and idle hints (RM-11).
- Auto-advance to the next page after narration (RM-25).
- Tap-any-word pronunciation playback and word glossary (RM-26).
- Voice regeneration, voice audition approval, or swapping the provisional
  `af_heart` clips.
- PWA precache budget/offline audio for MP3s and service-worker updates
  (RM-16); RM-9 leaves `workbox.globPatterns` unchanged.
- New runtime dependencies or changes to the narration schema/validator.

## Functional Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | At build time, discover and validate `stories/<storyId>/narration.json` against the shared narration schema and map its sentences to story page IDs. A missing or invalid manifest must not break the reader or its book content; narration controls are omitted/disabled gracefully for that story. | must |
| FR-2 | Provide a typed `AudioController` wrapping a single reusable native `HTMLAudioElement` with injectable audio factory and clock/timer hooks. It sequences a page's sentence clips in order, exposes playback state (idle/loading/playing/paused/ended/error, unlocked, muted), and supports play, pause, resume, replay-page, stop, and mute. | must |
| FR-3 | Perform the first audio unlock synchronously inside a user gesture (`Start story` or the first Listen tap). No audio, clip request playback, or highlight may start before an explicit user gesture. | must |
| FR-4 | After audio is unlocked and Sound is on, entering a story page automatically plays that page's sentence narration from the first sentence. Cover and end page narration only start on an explicit Listen tap. Reaching the end of the last sentence stops playback, clears/leaves the ended state, and never auto-advances the page. Navigating to another page/story stops the old narration and resets highlighting. | must |
| FR-5 | Provide Pause/Resume and Replay controls. Pause toggles the current sentence; Resume continues from the paused position; Listen/Play starts an idle page or restarts an ended page; Replay restarts the current page's narration from its first sentence and resets highlighting. | must |
| FR-6 | Provide a Sound toggle that mutes/stops active narration and prevents auto-play while off. The preference is persisted locally with a versioned schema, defaults to on, survives reload, and tolerates unavailable, corrupt, or quota-failing storage silently. Turning Sound on enables future playback but does not itself start the current page. | must |
| FR-7 | Highlight the currently spoken word in the displayed read-aloud copy on story pages using the narration manifest's `words[]` start/end times and audio playback time. Highlighting must work with estimated timings, clamp at boundaries, keep the displayed copy and layout stable, use a visible non-color-only cue (e.g. background plus underline), retain the current word while paused, reset on stop/replay, and avoid noisy word-by-word screen-reader announcements. | must |
| FR-8 | On route/story/page changes, browser Back/Forward, `Read again`, or component teardown, stop playback, clear pending loads, and reset highlighting before the next view runs. On `visibilitychange` to hidden, pause playback; when visible again remain paused until the user resumes. Clean up all listeners and timers on unmount. | must |
| FR-9 | Handle playback errors calmly: missing/404 clips, network or decode failures, and rejected `play()` promises (such as `NotAllowedError`) stop the page sequence, show a non-technical status message, keep the story readable and navigable, allow retry via Listen, and produce no uncaught errors or console noise. | must |
| FR-10 | Render narration controls as real buttons with accessible names/state (`aria-pressed` for Sound), visible focus, 64px+ targets, sufficient contrast, centralised copy in `UI_STRINGS`, and responsive layout without overflow at 1280×800, 1024×768, and 390×844. | must |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | No new runtime dependency. Reuse one `HTMLAudioElement`, make no timers/rAF loops when idle or stopped, keep the build within the existing ≤100 KB gzip JS and ≤30 KB gzip CSS budgets, do not change PWA precache patterns, and make no third-party network requests; clips are fetched on demand from the story's public audio path. |
| NFR-2 | Meet WCAG 2.2 AA for the narration UI: keyboard operable native buttons, visible focus, 64px+ targets, accessible labels/states, non-color-only feedback, contrast, and zero serious/critical axe violations across reader views. |
| NFR-3 | Work in Chromium and WebKit (iPad Safari) with gesture-synchronous unlock semantics, responsive layouts at 1280×800, 1024×768, and 390×844, and no horizontal overflow. |
| NFR-4 | Remain reliable: safe storage fallbacks for every access path, invalid narration excluded rather than partially used, timing lookups clamped to valid word ranges, and existing narration/book validators left intact. |
| NFR-5 | Stay local-only and private: no secrets, PII, analytics, or remote services. Update `docs/reader-shell.md`, `docs/audio/narration.md`, `conductor/tech-stack.md`, and product open questions to match shipped behavior; `pnpm check:docs` must pass. |
| NFR-6 | Keep the AudioController and timing/persistence logic in typed, pure-as-possible modules under `src/lib/reader/` with unit-test coverage of at least 80% for changed/new code. |

## Acceptance Criteria

| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | Unit tests show valid narration is discovered and mapped to pages, while missing/invalid manifests disable narration gracefully without breaking book rendering. | FR-1, FR-9 |
| AC-2 | Unit tests with a fake audio element and fake timers cover sentence sequencing, play/pause/resume, replay-page, stop, mute, unlock, error handling, and word-highlight timing/clamping. | FR-2, FR-5, FR-7, FR-9, NFR-6 |
| AC-3 | E2E proves no playback before a user gesture, unlock via `Start story` or Listen, story-page auto-play after unlock with Sound on, explicit-only cover/end Listen, and no auto-advance at clip end. | FR-3, FR-4 |
| AC-4 | Deterministic E2E with a stubbed audio element shows word highlighting advancing, pausing/holding, replay restarting, Sound muting/stopping playback, and Sound preference persisting across reload without auto-starting on unmute. | FR-5, FR-6, FR-7 |
| AC-5 | E2E shows page/story navigation, Back/Forward, and `Read again` stop audio and reset highlighting; hiding the tab pauses playback and returning keeps it paused until resumed. | FR-8 |
| AC-6 | E2E simulates a missing/blocked clip and sees a calm status message, working retry via Listen, and zero uncaught/page errors or unexpected console errors. | FR-9 |
| AC-7 | Axe reports zero serious/critical violations in reader views with narration controls; controls have accessible names/state, visible focus, 64px+ targets, sufficient contrast, and no overflow at the three viewports. | FR-10, NFR-2, NFR-3 |
| AC-8 | `pnpm verify:full` passes, changed/new-code coverage is at least 80%, bundle budgets are within limits, no new runtime dependency is added, and PWA precache config is unchanged. | NFR-1, NFR-3, NFR-6 |
| AC-9 | Docs (`reader-shell`, `narration`, `tech-stack`, product assumptions) describe shipped playback, persistence, fallback, and the deferred RM-16 precache scope; `pnpm check:docs` passes. | NFR-5 |

## Edge Cases

- Story has no narration manifest, malformed JSON, schema-invalid manifest, or
  narration for a page with no sentences.
- Clip file 404s or network is offline/slow mid-sequence.
- `play()` rejects with `NotAllowedError` (autoplay policy), `NotSupportedError`,
  or `AbortError` caused by a rapid stop.
- Rapid Next/Back, browser Back/Forward, or `Read again` while a clip is
  loading or playing.
- Hidden tab or app backgrounding mid-sentence; returning to foreground stays
  paused.
- `localStorage` unavailable, throws on read/write, contains corrupt JSON, or
  holds an older schema version.
- Word timings have boundary gaps, non-integer rounding, or estimated timing
  drift relative to actual clip duration; highlight clamps to the current
  sentence and clears on end/stop.
- Sound is off when entering a page (no auto-play); toggling Sound on does not
  start playback unexpectedly.
- Cover/end Listen double-tap or Replay while the first clip is still loading.
- Smooth vocal change later (voice regeneration) with unchanged manifest shape.

## Dependencies

- **Tracks:** `20261216-book-schema-fixture-story`, `20261216-reader-shell`,
  `20261216-kokoro-narration-pipeline` (all complete and archived on `main`).
- **External:** Committed `stories/tortoise-and-hare/narration.json` and 32
  public clips using provisional `af_heart` (voice approval pending human
  listening); browser `HTMLAudioElement` APIs; no new packages or services.

## Open Questions & Assumptions

- **Question:** Final narration voice choice remains pending human audition
  approval; a later regeneration may change the 32 clips.
- **Assumption:** The committed `af_heart` clips and manifest are authoritative
  for this track and a voice swap requires no app code changes.
- **Assumption:** Narration precaching/offline audio is owned by RM-16; this
  track intentionally leaves MP3 clips out of the service-worker precache.
- **Assumption:** `Replay` restarts the current page from its first sentence
  (not only the current sentence), and muting stops active playback rather than
  playing silently.
- **Assumption:** After unlock, story-page narration auto-plays only while
  Sound is on; cover and end narration always require an explicit Listen tap.

## References

- [Roadmap RM-9](../roadmap.md)
- [Narration pipeline and manifest](../../../docs/audio/narration.md)
- [Reader shell implementation notes](../../../docs/reader-shell.md)
- [Book and narration content schema](../../../docs/content-schema.md)
- [Product definition](../../product.md)
- [Tech stack](../../tech-stack.md)
- [Workflow](../../workflow.md)
