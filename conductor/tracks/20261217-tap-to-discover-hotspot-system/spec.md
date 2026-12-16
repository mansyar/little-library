# Build the tap-to-discover hotspot system with cues, idle hints, multi-sensory feedback, and accessibility — Specification

> Requirements are stable. Once an `FR`, `NFR`, or `AC` ID is approved, do not
> renumber it. If a requirement is removed, mark it `Withdrawn` instead of
> deleting it.

## Overview

Deliver the manifest-driven tap-to-discover hotspot system for every story page on the existing reader shell and placeholder SVG stage. Each of the eight story pages gains one real HTML hotspot control over its token-driven `interactive` cue position, a persistent story-panel caption, a gentle baseline idle cue, a page-specific placeholder visual response with an artful calm-mode equivalent, and a short synthesized sound cue gated by the existing shared Sound preference. Cover and end pages have no hotspots.

## Problem / Motivation

The validated story manifests already carry one `tapMoment` per story page (`id`, `cue`, `response`, `caption`, `accessibleLabel`), and the style bible defines beat-map responses, calm equivalents, non-color-only cues and 64 px+ targets, but the reader renders only static placeholder art and no hotspot markup exists. Readers—especially children exploring independently—cannot yet tap the butterfly, bluebird, daisies, oak leaves, snail, bell flower, daisy basket or clover to discover a no-fail response, and the later vertical slice (RM-12) is blocked on this contract.

## Goals & Success Metrics

- **Goal:** Every story page exposes exactly one discoverable, accessible, no-fail hotspot driven directly by its manifest `tapMoment`; cover and end expose none.
  - **Metric:** 8/8 story pages render one native button whose accessible name equals `accessibleLabel` and whose persistent caption equals `caption`; 0 hotspots on cover/end; axe zero serious/critical violations.
- **Goal:** Tapping gives immediate multi-sensory, page-specific feedback in normal and calm modes without interrupting narration or navigation.
  - **Metric:** All 8 distinct placeholder response presets and synthesized cue motifs are covered by unit/E2E tests; Chromium visual baselines capture baseline/response/calm states; calm-mode and reduced-motion journeys remain static/held; rapid repeats restart cleanly with no overlap.
- **Goal:** Integrate without regressing reader, narration, motion or budget contracts.
  - **Metric:** `pnpm verify:full` passes (coverage ≥80% on new/changed code, JS ≤100 KB gzip, CSS ≤30 KB gzip, E2E/axe in Chromium + WebKit, visual baselines, offline/precache assertions); no new runtime dependency, audio asset or storage key.

## Scope

### In Scope

- Manifest-driven hotspot resolver/control for `page-1`..`page-8` using `tapMoment.accessibleLabel`, `caption`, `cue` and `response`; none on cover/end.
- Real HTML native button overlays over the placeholder stage's cue spot, token-SVG cue/response visuals, non-color-only cue treatment, 64 px+ targets, visible focus, and persistent story-panel caption plus polite live status.
- Full placeholder visual/motion responses for all 8 page beat maps with normal-motion idle shimmer and calm/static or held equivalents; runtime reaction to OS reduced-motion and in-app calm toggles.
- Small lazy Web Audio synthesized cue engine (per-page gentle motifs, no bundled audio files/new dependencies) gated by the existing shared Sound preference; direct tap is a gesture unlock; silent failure and cleanup on repeat/route/hidden/reset.
- Repeatable, no-fail lifecycle independent of narration, progress or auto-advance; keyboard/pointer/swipe integration.
- Unit/E2E/axe/visual coverage and documentation sync for the delivered behavior and future seams.

### Out of Scope

- Production kit art composition or final anchor tuning for hotspots/spreads (RM-12/RM-13); production kit import into the reader remains deferred.
- Produced SFX assets, music/ambience, audio ducking and offline audio caching (RM-14/RM-16); synthesized cues are provisional placeholders behind a replaceable adapter.
- Haptics and the extended idle “find it” hint layer (RM-32); device tilt (RM-27).
- Hotspots on cover or end pages; new manifest/content schema fields; narration/read-along behavior changes; progress/collection/sticker systems; persistent discovery counters; auto-advance.
- New runtime dependencies, precache glob changes, new storage keys, generated audio assets, or real-iPad QA (human-only exception).

## Functional Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | For every story page (`page-1`..`page-8`), render exactly one primary native HTML hotspot control derived from that page's `page.tapMoment`; expose `tapMoment.accessibleLabel` as the accessible name; render no hotspot on cover or end. | must |
| FR-2 | Show a visible discoverable non-color-only cue at the page's placeholder interactive cue spot from page open, with a token glow/ring plus shape or mark; in normal motion provide a gentle, slow, non-flashing idle shimmer; maintain a ≥64×64 px hit target and visible focus ring. | must |
| FR-3 | On activation, play the page-specific placeholder response corresponding to that page's beat-map expectation (butterfly flutter, bluebird bob/three notes, daisy sway/petals, oak leaf drift, snail peek/sparkles, bell-flower swing/rings, daisy-basket shower, clover glow/sparkles) using transform/opacity motion and settle back to baseline. | must |
| FR-4 | Render `tapMoment.caption` as persistent real HTML text in the story panel visible from page open in normal, calm and Sound-off states; associate it with the hotspot as description; on every activation (including repeats) announce the caption via a polite live status; never replace or alter read-aloud text/highlighting. | must |
| FR-5 | In calm mode (OS `prefers-reduced-motion: reduce` or persisted in-app calm), replace idle shimmer and response motion with artful static/held or gentle-fade equivalents while keeping cue and caption discoverable; respond live to calm changes and stop any active motion without auto-replaying the response. | must |
| FR-6 | When the existing shared Sound preference is on, a direct hotspot tap plays a short, gentle, page-specific synthesized Web Audio cue with no bundled audio asset or new dependency; a tap acts as its own gesture unlock; Sound off, missing API or runtime failure yields no sound and no uncaught error; never autoplay on load/arrival; cancel/cleanup on rapid repeat, route/page change, hidden tab or reset with no overlap/queue. | must |
| FR-7 | Hotspot activation is repeatable, no-fail and independent: it never navigates, writes progress, counts discoveries, persists state, pauses/ducks narration or auto-advances; rapid repeats restart cleanly; leaving/re-entering a page or Read again resets to the discoverable baseline; hidden tab cancels active response/audio; no stale callbacks affect other pages. | must |
| FR-8 | Integrate with reader input: the native button supports pointer/touch click and Enter/Space with one activation per gesture; existing arrow-key navigation, anchor controls and swipe page turning continue working; a swipe/drag starting on the hotspot is not treated as a page swipe; focus indicators remain visible. | must |
| FR-9 | Document delivered hotspot/cue/caption/audio/calm behavior and future extension seams (RM-12 art anchoring, RM-14 SFX/ducking, RM-32 hints/haptics) in `docs/reader-shell.md` and update affected repo status docs while leaving content, progress, Sound and narration schemas/contracts unchanged. | must |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | Accessibility to WCAG 2.2 AA baseline: native button semantics with programmatic name/description, visible non-color-only cues, visible focus (≥3 px outline), ≥64×64 px targets, readable caption/status contrast, polite live announcements, calm static equivalents, and zero axe serious/critical violations across all views/states in Chromium and WebKit. |
| NFR-2 | Performance/budgets: no new runtime dependency (reuse exact-pinned `motion` `15.0.3` and platform Web Audio API); build stays within JS ≤100 KB gzip and CSS ≤30 KB gzip; lazy audio graph only on activation; animations use transform/opacity only; no layout thrash, new precache glob, or MP3 precache; no new asset files. |
| NFR-3 | Reliability/SSR/offline: modules are SSR-safe and make no network/remote requests; unsupported, suspended or rejected audio and reduced-motion absence are handled silently; every timer, listener, animation and audio node is disposed; deterministic injectable seams allow fake timers/audio/visibility in tests. |
| NFR-4 | Quality/coverage: ≥80% coverage on new/changed code; strict typecheck/lint/format/build pass; no new console errors/warnings; unit tests cover all 8 mappings/presets/positions, lifecycle/repeat/cancel/calm/hidden paths, audio success/failure and SSR. |
| NFR-5 | Token/art discipline: reuse existing design, layout, motion and `--art-*` tokens; no raw palette hex or `<text>` in stage SVG, no `src/lib/art/**` imports in the reader shell, decorative SVG is `aria-hidden`/non-focusable, and player-facing hotspot copy is centralized in `UI_STRINGS` (story labels/captions remain manifest-driven). |
| NFR-6 | Verification: `pnpm verify:full` passes including docs/content/asset checks, E2E + axe in Chromium and WebKit, and deterministic Chromium visual baselines refreshed deliberately for hotspot cue, caption, response and calm states; existing narration/motion/progress suites remain green. |
| NFR-7 | Maintainability/seams: typed model, lifecycle controller and synthesized audio adapter are separated and exported for unit tests/UI reuse so RM-12 can re-anchor production art, RM-14 can replace synthesized cues and add ducking, and RM-32 can extend hints/haptics without changing the manifest schema or hotspot contract. |

## Acceptance Criteria

| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | Content walkthrough of `page-1`..`page-8` renders exactly one hotspot button per page with accessible name equal to manifest `accessibleLabel` and persistent caption equal to manifest `caption`; cover and end render zero hotspots; neither values comes from duplicated UI strings. | FR-1 |
| AC-2 | Every hotspot is keyboard reachable/focusable with a visible focus indicator, has a ≥64×64 px hit target at 1280×800, 1024×768 and 390×844, activates once per click/tap/Enter/Space, is described by the visible caption, and produces zero axe serious/critical violations on library, cover, story and end states in normal and calm modes. | FR-1, FR-2, FR-4, FR-8 |
| AC-3 | Every story page shows a visible glow/ring plus non-color-only shape cue from page open; normal mode shows gentle slow idle shimmer; calm mode (OS and in-app) shows a steady artful static cue with caption still visible; toggling calm during idle or response stops motion without console errors and without replaying a response. | FR-2, FR-5 |
| AC-4 | Activating each of pages 1–8 plays its distinct placeholder response and auto-settles to baseline; repeated activation cleanly restarts; calm mode shows its static/held equivalent with caption; deterministic captures exist for baseline, response and calm states; route and progress never change. | FR-3, FR-5, FR-7 |
| AC-5 | The persistent caption is visible in normal, calm and Sound-off states; each activation (including identical repeats) updates the polite live status with the manifest caption; read-aloud text and word highlighting are unchanged. | FR-4 |
| AC-6 | With Sound on, a direct hotspot tap invokes the injected cue engine once for that page with no bundled audio asset/new storage key; page arrival emits no cue; Sound off or a missing/failing Web Audio path produces no sound and no uncaught error while the visual response still runs; rapid taps cancel the previous cue; route/page/hidden/reset cancels the cue. | FR-6, FR-7 |
| AC-7 | Activating a hotspot while narration is playing, loading, paused, ended or in error never pauses/restarts/ducks narration or writes Sound preference; narration/read-along tests stay green; arrow-key and swipe navigation plus controls still work; a swipe starting on the hotspot does not turn the page. | FR-7, FR-8 |
| AC-8 | Navigating away/back, Read again, history changes, visibility hidden or remount cleans up response/audio/timers/live status and resets the baseline; no stale callback updates a later page and no listener/timer leaks; Sound and progress storage schemas are unchanged. | FR-7 |
| AC-9 | `docs/reader-shell.md` and affected status docs describe the delivered hotspot/cue/caption/audio/calm behavior and future seams; content schema and contracts remain unchanged; `pnpm verify:full` passes with coverage ≥80% new code, JS/CSS within budget, Chromium + WebKit E2E/axe and Chromium visual baselines green, no new runtime dependencies. | FR-9 |

## Edge Cases

- Direct deep link to a story page with Sound on: no cue or response motion before a gesture; first hotspot tap is a valid gesture unlock and plays only its own cue if Sound is on; narration remains idle unless separately unlocked.
- Sound off, corrupted/missing Sound storage, or narration error state: hotspot visual/caption/live feedback still works; no sound is emitted and no storage error surfaces.
- Missing `AudioContext`, suspended context that fails to resume, or rejected promise: degrade silently to visual-only response with no unhandled rejection, console error or broken repeat.
- Rapid taps, double-click, touch ghost click or keyboard auto-repeat: one active response at a time; previous cue/motion/timers cancel and restart cleanly; live status still announces the caption consistently with no queue/overlap.
- Calm preference changes (OS `prefers-reduced-motion` or in-app toggle) while idle or mid-response: active motion cancels and the corresponding static/held state shows; toggling back resumes baseline idle cue only, never auto-replays a response, and caption remains visible.
- Page hidden (`visibilitychange`), window blur/pagehide, or component teardown mid-response: cancel audio/motion/timers and clear transient active state; returning shows baseline without resuming the interrupted response.
- Navigation via Back/Next, arrow keys, swipe, browser history, Read again or return to the same page: all transient response/audio/live status resets, no progress write occurs on tap, and no stale callback touches a new page.
- Swipe/drag begins on the hotspot or caption/panel: treated as control interaction, never as a page-turn gesture; native button does not intercept arrow-key page navigation or block tabbing to nearby controls.
- Narration in loading/playing/paused/ended/error or Sound toggled while response active: narration state and preference writes untouched by hotspot activation; active cue stops when Sound is switched off.
- Reduced-motion + Sound on: visual motion is static/held while optional gentle cue audio still plays if Sound is on; reduced-motion + Sound off is fully silent/static.
- Responsive layouts (1280×800, 1024×768, 390×844): hotspot aligns to the cropped placeholder stage viewBox using matching slice projection, target stays ≥64×64 px, caption wraps without overlap/overflow and remains linked to the button.
- Malformed or absent `tapMoment`: content validation rejects invalid manifests; rendering defensively omits the hotspot instead of throwing, while page read-aloud/controls still render.
- Multiple rapid page transitions/unmount: old component's ResizeObserver/listeners/timers/animation cleanup run before new page setup; no duplicated hotspots or stacking contexts.

## Dependencies

- **Tracks:** `20261216-book-schema-fixture-story` (strict `tapMoment` schema/manifest), `20261216-reader-shell` (story page view, placeholder stage, navigation/swipe/calm shell), `20261216-audio-controller-readaloud` (shared Sound preference, gesture-unlock conventions, narration independence).
- **External:** none; uses only platform Web Audio API, existing `motion` `15.0.3` and repository tokens/validation tooling.

## Open Questions & Assumptions

- **Assumption:** Placeholder cue coordinates/token-SVG shapes and synthesized cue motifs are intentionally interim; RM-12 re-anchors/replaces stage art while preserving manifest-driven controls/captions/accessibility, and RM-14 replaces synthesized cues and adds ducking/music. No art/voice approval is implied by this track.
- **Assumption:** Haptics and the extended idle “find it” hint layer belong to RM-32; RM-11 provides only the visible baseline cue/idle shimmer and the standard tap interaction.
- **Assumption:** Exact synthesized timbres/note sequences are implementation discretion within the guardrails of short, gentle, quiet, non-startling cues and a calm-equivalent visual language; they need not match final RM-14 SFX.
- **Question:** None blocking; any future tuning of placeholder cues/response timings is visual/art-direction refinement within the approved contract.

## References

- [Refined roadmap](../../../conductor/roadmap.md)
- [Content schema](../../../docs/content-schema.md)
- [Reader shell reference](../../../docs/reader-shell.md)
- [Visual style bible](../../../docs/art/style-bible.md)
- [Story manifest](../../../stories/tortoise-and-hare/book.json)
- [Tech stack](../../../conductor/tech-stack.md)
- [Project workflow](../../../conductor/workflow.md)
