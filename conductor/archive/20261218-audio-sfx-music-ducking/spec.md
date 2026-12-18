# Produce and integrate SFX, ambience, and a gentle music bed with ducking and quiet handling — Specification

> Requirements are stable. Once an `FR`, `NFR`, or `AC` ID is approved, do not
> renumber it. If a requirement is removed, mark it `Withdrawn` instead of
> deleting it.

## Overview

Deliver the storybook's complete quiet audio layer: deterministic, locally
generated and committed ambience/music loops plus richer procedural Web Audio
SFX for tap-to-discover responses, all orchestrated beneath the existing single
Sound control and narration playback. Audio starts only after a user gesture,
never competes with the narrator, ducks gently under speech, pauses on hidden
tabs, stops cleanly on Sound off/navigation/Read again, and degrades silently
when playback is unavailable. Human listening approval of a generated review
pack is required before merge.

## Problem / Motivation

The reader already delivers gesture-unlocked narration, read-along highlighting,
Sound persistence, and eight synthesized hotspot motifs, while production art
and hotspots are complete. The approved manuscript specifies a broader sound
world for every view — soft meadow ambience, a gentle morning melody, hushed
oak/evening variations, and optional tap-response sounds — but only narration
and tiny hotspot tones exist today. Without RM-14 the story feels visually
complete but musically bare, and adding audio carelessly risks masking
narration, autoplaying before a gesture, breaking Sound-off behavior, adding
runtime dependencies/network calls, or disturbing the PWA shell budget.

The user selected a **local deterministic synth + Web Audio SFX** approach after
confirming Antigravity/Gemini API do not provide a suitable free, reproducible,
permissively licensed music/SFX generator for this project. Committed loops will
kept self-authored and reproducible; short SFX remain runtime Web Audio.

## Goals & Success Metrics

- **Goal:** Give every story view and hotspot response a gentle, story-matched
  soundscape governed by one Sound control without ever outranking narration.
- **Metric:** Ambience/music loops and SFX pass deterministic manifest/asset
  validation, E2E unlock/Sound-off/ducking/visibility/navigation journeys in
  Chromium and WebKit, axe checks, and unchanged JS/CSS/PWA precache budgets;
  the human listening review pack receives explicit approval before merge.
- **Goal:** Keep the solution reproducible and licence-clean.
- **Metric:** Generator recipes + assets + manifest are committed; rebuilding
  from recipes requires only the existing local Python/NumPy/ffmpeg toolchain;
  no new runtime dependency, credential, network request, storage key, or
  third-party sample is introduced.

## Scope

### In Scope

- A local deterministic audio generation tool under `tools/audio/` using the
  existing local Python + NumPy + `ffmpeg` toolchain for committed ambience and
  music loops, plus committed recipes, generated manifest, provenance and
  validation checks.
- Story-driven ambience and music profiles for cover, Story Pages 1–8 and end,
  matching the manuscript's `Narration & sound` notes (morning meadow, playful
  pages, hushed oak/sleepy rest, fuller cheerful finish, relaxed resolution and
  quiet ending).
- Richer procedural Web Audio SFX for the eight hotspot tap responses
  (butterfly wing-flick, bluebird three-note tweet, daisy/leaf rustles, snail
  chime, bell-flower ding, daisy-basket cheer chime, clover bell-like chime).
- A shared audio mix/orchestration layer integrated with the existing
  `AudioController`, `HotspotController`/`CueAudioEngine`, `App.svelte`,
  `NarrationControls`, and shared `little-library.reader.sound` preference.
- Narration-priority ducking and gentle transitions, hidden-tab pause, Sound-off
  / route / `Read again` / teardown cleanup, and graceful failure handling.
- A deterministic docs-only listening review pack (sample assets/summary) and
  explicit human listening approval before merge.
- Unit tests, Chromium + WebKit E2E/axe coverage, visual regression checks and
  documentation/licence updates.

### Out of Scope

- Precache changes, offline audio caching, install hints, CSP headers, or other
  PWA work owned by RM-16; the existing shell-only precache glob is unchanged.
- Recording, replacing or selecting the narration voice; `af_heart` remains the
  provisional narration voice pending separate human voice approval.
- External generation services, API keys/billing, third-party recordings,
  SoundFonts, or new runtime/build dependencies.
- Loudness/volume sliders, extra audio settings, new storage keys, grown-ups
  panel content (RM-15), device tilt, haptics/hints (RM-32), or post-RM-14
  accessibility/performance audit tracks.
- Changing motion/calm visuals or story text/manifests; audio and calm mode are
  independent except that calm remains fully understandable with sound off.

## Functional Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | Provide a reproducible local generator under `tools/audio/` that writes compact committed ambience/music assets, deterministic recipes and a typed story audio manifest with provenance (generator/tool versions, licence, durations, loop intent and page/story mapping). Generated files and manifest are committed; the app build does not require Python/ffmpeg or network access, and repo validation verifies manifest/asset consistency, existence, non-empty files, format/duration and allowed paths. | must |
| FR-2 | Define and play a story-driven audio map matching the manuscript's `Narration & sound` notes for cover, Story Pages 1–8 and end: soft meadow breeze/birds and warm morning melody on the cover/story opening, gentle playful/steady/cheerful variations through the race, hushed oak/sleepy rest on Pages 4–5, bright relaxed celebration on Page 7, a slowing morning melody and soft breeze/single distant bird on Page 8, and an evening breeze with a calm lingering chord fading to quiet on the end page. Cover is silent until the child taps `Start story`/Listen; end resolves and fades to quiet. | must |
| FR-3 | Extend procedural Web Audio SFX for the eight hotspot responses so each page's optional tap sound matches the manuscript: Page 1 soft wing-flick, Page 2 three-note bluebird tweet, Page 3 daisy rustle, Page 4 soft leaf-rustle, Page 5 soft chime, Page 6 gentle ding, Page 7 warm three-note cheer chime, Page 8 gentle bell-like chime. SFX use no files, network requests, storage keys, runtime dependencies or narration modifications; rapid repeats cancel/restart cleanly, Sound off silences them, and unavailable/throwing Web Audio stays silent without uncaught errors. | must |
| FR-4 | Integrate one mix/orchestration controller with the existing reader/audio lifecycle. The single `Sound` toggle and shared `little-library.reader.sound` preference govern narration, ambience, music and SFX. Nothing plays before the first valid user gesture unlock; with Sound on and unlocked, story pages auto-start their bed with existing RM-9 narration behavior while cover/end narration remains explicit-Listen-only. Sound off stops/mutes all active audio immediately and unmute/reload never auto-starts; hidden tabs pause/suspend all active audio; navigation/history/`Read again`/teardown stop old audio and cancel timers/voices before any new route audio starts. | must |
| FR-5 | Keep narration primary: ambience and music duck smoothly while narration is playing/loading speech and restore gently when narration pauses, ends or stops, without audible jumps or clicks. Hotspot SFX play quietly without pausing, restarting, seeking or ducking narration and never obscure speech; narration ducking state follows the actual `AudioController` lifecycle. | must |
| FR-6 | Use gentle transitions and quiet handling throughout: ambience/music fade in/out or crossfade on route/page/story changes, loop seamlessly without clicks, end-page music resolves and fades to quiet, and levels avoid startling/fanfare/racing or ticking effects. Playback/decode/autoplay rejections or missing/unavailable assets fail silently for beds/SFX while existing narration error/retry status and all visual/hotspot/caption behavior continue unaffected. | must |
| FR-7 | Produce a deterministic docs-only listening review pack for the generated loops and representative story mixes, with a concise summary of asset inventory, duration/size/loudness, page mapping, ducking/transition behavior and generator provenance. Explicit human listening approval is required before merge; the pack is not shipped in `dist/` and does not change runtime precache. | must |
| FR-8 | Preserve existing reader contracts and accessibility: keep the single accessible `Sound` control (`Sound On`/`Sound Off`, `aria-pressed`, ≥64 px target, visible focus), keep captions/live status/hotspot visuals and narration controls unchanged in semantics, add no new storage keys, runtime dependencies, network calls, or required UI controls, and keep calm mode/OS reduced-motion fully usable with sound off. All new code uses existing token/style conventions and does not regress current visual baselines except intentional deterministic UI changes documented in review. | must |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | **Determinism & reproducibility:** Generator output (manifest, ids, durations, profiles) is deterministic for pinned recipes and tool versions; recipes and provenance are committed; generated assets are validated in CI-capable repo checks without requiring Python/ffmpeg at runtime or in `pnpm verify`. |
| NFR-2 | **Budgets & offline boundary:** No new runtime dependency and no bundle-budget regression beyond existing limits (JS ≤100 KB gzip, CSS ≤30 KB gzip). Total committed ambience/music audio size and per-asset sizes are documented and kept compact (target ≤2.5 MiB total for new audio assets); the existing 14-entry PWA shell precache glob/entries remain unchanged and no new audio is precached until RM-16. |
| NFR-3 | **Mix quality & safety:** Generated beds/tracks are non-clipping with documented loudness/peak measurements (using existing local `ffmpeg` `ebur128`/limiter workflow), sit clearly below narration, and crossfade/loop without clicks. No loud sudden starts, high-frequency harshness, ticking/racing rhythms, or audio-only cues. |
| NFR-4 | **Reliability & performance:** Audio context and asset decoding are lazy and gesture-gated; route changes, rapid repeats, hidden tabs and Sound toggles release voices/timers cleanly; no uncaught errors or page errors in unsupported/blocked/missing-asset environments; playback must not block navigation or interaction. |
| NFR-5 | **Accessibility:** Zero serious/critical axe violations on affected views/states in Chromium and WebKit; Sound toggle remains keyboard/switch/screen-reader operable with visible focus and ≥64 px target; Sound off fully silences narration, beds and SFX; existing captions/live status remain the non-audio feedback path. |
| NFR-6 | **Test & review gate:** Unit coverage of generator manifest/schema, mix/ducking/lifecycle logic and cue SFX meets ≥80% new-code coverage; E2E tests cover unlock, Sound off, ducking, hidden-tab pause, navigation/`Read again`, rapid hotspot repeats and graceful failure in Chromium and WebKit; visual regression and `pnpm verify:full` pass; human listening approval recorded before merge. |
| NFR-7 | **Licensing, privacy & docs:** Assets are self-authored deterministic synthesis with clean project redistribution provenance (MIT-compatible; no third-party samples/models; local ffmpeg/numpy tooling documented as local-only and not redistributed). Update docs/licence records (`docs/audio/`, `README.md`, `docs/reader-shell.md`, `docs/dependency-licenses.md`, `conductor/tech-stack.md`, product/guidelines as affected) without adding secrets, accounts, analytics or third-party runtime calls. |

## Acceptance Criteria

| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | Generator/portfolio checks confirm committed recipes + manifest + assets reproduce the documented inventory, with valid format/duration/paths, deterministic metadata and no app-build/runtime dependency on Python/ffmpeg; asset sizes and precache entries stay within budget. | FR-1, NFR-1, NFR-2 |
| AC-2 | Audio-map tests and browser checks confirm each view/page has the expected ambience/music profile from the manuscript, cover stays silent until Start/Listen, page transitions fade/crossfade cleanly, and end resolves/fades to quiet without clicks. | FR-2, FR-6, NFR-3 |
| AC-3 | Hotspot SFX tests/checks cover all eight pages' distinct motifs, repeated activation cancellation, Sound-off silence, narration non-interference and Web Audio failure fallback in Chromium and WebKit. | FR-3, FR-5, NFR-4 |
| AC-4 | Browser journeys confirm gesture unlock, Sound persistence/mute/unmute-no-autostart, hidden-tab pause, route/history/`Read again`/teardown cleanup, and one Sound control governing all audio with no new storage keys. | FR-4, FR-8, NFR-5 |
| AC-5 | Mix/ducking tests confirm ambience/music attenuate smoothly while narration speaks and restore gently after pause/end/stop, and hotspot SFX never pause/restart/seek/duck narration. | FR-5, NFR-3 |
| AC-6 | Failure-mode checks confirm missing/corrupt/blocked assets, denied autoplay/Web Audio and offline conditions stay silent for beds/SFX with zero uncaught errors while narration status/controls and all visual/caption/hotspot behavior still work. | FR-6, NFR-4 |
| AC-7 | Review-pack checks confirm deterministic docs-only samples/summary exist outside `dist/`, document provenance/loudness/sizes/ducking, and human listening approval is recorded as a merge gate. | FR-7, NFR-6, NFR-7 |
| AC-8 | Full gate passes: `pnpm verify:full` (unit coverage ≥80% new code, Chromium + WebKit E2E/axe, visual regressions, content/asset/docs checks, build within JS/CSS budgets unchanged precache), with docs/licence records updated. | FR-1–FR-8, NFR-1–NFR-7 |

## Edge Cases

- First visit/deep link on a story page with Sound on but no gesture yet: stays silent until a valid gesture unlocks audio; narration/bed start rules follow existing RM-9 gesture semantics.
- Sound persisted off across reload: no narration, beds or SFX start; unmuting never auto-starts existing narration/beds; Sound control still announces state.
- Toggling Sound off while narration is mid-sentence, ducking is ramping, a music loop is fading, or a hotspot SFX is active: all stop/mute cleanly; no stale timer/voice fires afterwards.
- Hidden tab while ducked/looping: pauses/suspends all active audio; returning does not unexpectedly restart narration/beds beyond existing RM-9 resume rules.
- Rapid route navigation, browser Back/Forward, `Read again`, cover↔page↔end, and rapid repeat hotspot taps: old audio cancels/settles, new route audio starts from clean baseline, no overlapping loops or queued SFX.
- Audio context suspended/rejected, Web Audio unsupported, asset fetch/decode fails, storage unavailable/corrupt, or offline with uncached audio: beds/SFX fail silently; narration retry status and visual/text feedback remain intact.
- Calm mode toggled or OS reduced-motion active: motion changes apply independently, audio still respects Sound; captions/visuals remain sufficient with sound off.
- End-page resolution and loop seam boundaries: fade to quiet and restart never click or snap; long-running loops remain bounded and clean up on unmount.
- Reduced-motion/E2E deterministic stubs must prevent nondeterministic audio timing or visual flake.

## Dependencies

- **Tracks:** `20261216-kokoro-narration-pipeline` (RM-8), `20261216-audio-controller-readaloud` (RM-9), `20261217-vertical-slice-production-spread` (RM-12), `20261218-production-book-art` (RM-13) — all complete and merged.
- **External:** None required at runtime. Local build-time audio generation may use the already-documented Python/NumPy/`ffmpeg` local-only toolchain; no API keys, paid services, accounts or new runtime dependencies.

## Open Questions & Assumptions

- **Question:** None blocking; exact generated loop lengths, loudness targets, fade/duck ramps and SFX timbres are implementation/design tuning details to be documented in the manifest and listening review pack and approved by the human listener before merge.
- **Assumption:** Calm mode remains a motion/visual setting; audio remains governed solely by the single Sound control (no separate calm-audio mode or volume slider).
- **Assumption:** Committed assets are Web-Audio-decodable compact files (for example 44.1 kHz MP3/loop clips matching the existing local ffmpeg toolchain) played via a lazy Web Audio mix layer; short SFX stay procedural in `CueAudioEngine` without committed SFX files.
- **Assumption:** Cover/end remain explicit-Listen-only for audio start; Story Pages 1–8 start their beds on route entry after unlock with Sound on, consistent with RM-9 auto-play behavior, and story navigation stops the previous route's mix before starting the next.
- **Assumption:** Narration clips/manifest are untouched; final narration voice approval (`af_heart` provisional) remains a separate human decision and is not claimed by this track.
- **Assumption:** The listening review pack lives under docs-only audio review artifacts, not under `public/`/`dist/` or precache, and does not add runtime UI.

## References

- `conductor/roadmap.md` (RM-14; RM-16 PWA/precache boundary)
- `stories/tortoise-and-hare/manuscript.md` (`Narration & sound` and `Tap moment` notes for all pages)
- `docs/audio/narration.md` (existing narration/runtime/local-tool delivery and approval pattern)
- `docs/reader-shell.md` (narration, Sound preference, hotspot cue audio and lifecycle contracts)
- `docs/dependency-licenses.md` and `conductor/tech-stack.md` (constraints, precache/bundle budgets, licenses)
- `conductor/product.md` and `conductor/product-guidelines.md` (calm, accessibility, privacy, single Sound control)
- `src/lib/reader/audio.ts`, `src/lib/reader/cue-audio.ts`, `src/lib/reader/hotspot-controller.ts`, `src/App.svelte`, `src/components/reader/NarrationControls.svelte`
- `tools/narrate/` (existing local Python/ffmpeg generation, validation and provenance pattern)
- `conductor/workflow.md` (verification tiers and definition of done)
