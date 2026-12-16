## Summary

Adds the typed `AudioController`, guarded narration discovery, and accessible read-along controls so readers can unlock audio once and then follow story pages with timing-driven word highlighting, pause/resume, page replay, and a persisted Sound preference. The reader stops cleanly on navigation, tab hiding, and playback failures while keeping every story readable and within the existing bundle, PWA, and accessibility constraints.

## Track

- **ID:** `20261216-audio-controller-readaloud`
- **Type:** `feature`
- **Spec:** [`conductor/archive/20261216-audio-controller-readaloud/spec.md`](conductor/archive/20261216-audio-controller-readaloud/spec.md)
- **Plan:** [`conductor/archive/20261216-audio-controller-readaloud/plan.md`](conductor/archive/20261216-audio-controller-readaloud/plan.md)
- **Review:** [`conductor/archive/20261216-audio-controller-readaloud/review.md`](conductor/archive/20261216-audio-controller-readaloud/review.md)

## What happened

| Phase | Goal | Result | Checkpoint | Notes |
| --- | --- | --- | --- | --- |
| 1: Narration Data & AudioController Core | Discover and validate narration manifests, build the injectable audio state machine and highlight timing, and persist the versioned Sound preference | verified | `200732c` | Unit coverage of narration discovery, controller transitions/errors, highlight clamping, and storage fallbacks |
| 2: Reader Integration & Read-Along UI | Wire gesture-synchronous unlock, auto-play, controls, highlighting, styling, and lifecycle behavior into the Svelte reader | verified | `a925faa` | Reported deviation: added pure `src/lib/reader/narration-ui.ts` helper and barrel export |
| 3: Browser Verification & Docs | Add deterministic Chromium/WebKit E2E, accessibility and responsive checks, visual baselines, docs sync, and full-gate evidence | verified | `e54c973` | Approved deviation: aligned Sound button accessible name with visible `Sound On`/`Sound Off` copy to clear an axe serious finding; post-review Low docs fixes in round 1 |

## Requirements

- [x] `FR-1` - Build-time narration discovery and validation with graceful omission when missing/invalid.
- [x] `FR-2` - Typed injectable `AudioController` over one reusable native audio element with full playback state/actions.
- [x] `FR-3` - Gesture-synchronous first unlock; no playback or highlight before a user gesture.
- [x] `FR-4` - Auto-play unlocked story pages with Sound on; explicit-only cover/end Listen; stop at sentence end with no auto-advance; stop on navigation.
- [x] `FR-5` - Pause/Resume, Listen/Play, and page Replay controls with reset/hold behavior.
- [x] `FR-6` - Persisted versioned Sound toggle that stops active narration, prevents auto-play, survives reload, and tolerates storage failures.
- [x] `FR-7` - Timing-driven word highlighting with stable copy/layout, non-color-only cue, boundary clamping, pause retention, and reset on stop/replay.
- [x] `FR-8` - Stop/reset on route, page, Back/Forward, `Read again`, teardown; pause on hidden tab and remain paused on return; listener/timer cleanup.
- [x] `FR-9` - Calm missing/404/network/decode/play-rejection fallback with readable story, retry via Listen, and no noisy errors.
- [x] `FR-10` - Native accessible controls, visible focus, 64px+ targets, contrast, centralized copy, and overflow-free responsive layout.
- [x] `NFR-1` - No new runtime dependency, no idle timers, within JS/CSS gzip budgets, unchanged PWA precache patterns, on-demand clips only.
- [x] `NFR-2` - WCAG 2.2 AA narration controls and zero serious/critical axe violations across reader views.
- [x] `NFR-3` - Chromium and WebKit behavior across 1280x800, 1024x768, and 390x844 without horizontal overflow.
- [x] `NFR-4` - Reliable storage fallbacks, manifest exclusion, timing bounds, and unchanged existing validators.
- [x] `NFR-5` - Local-only/private implementation with synchronized reader, narration, tech-stack, and product documentation.
- [x] `NFR-6` - Typed readable modules with 95.04% statements / 89.11% branches / 99.21% functions / 95.07% lines overall coverage and key new files above 80%.
- [x] `AC-1` - Narration discovery and graceful disabled behavior covered by unit tests.
- [x] `AC-2` - Fake audio/timer state-machine and highlight boundary tests.
- [x] `AC-3` - E2E no-pre-gesture playback, unlock, auto-play, explicit cover/end Listen, and no auto-advance.
- [x] `AC-4` - Deterministic E2E highlighting, hold, replay, mute, and persisted Sound without unmute auto-start.
- [x] `AC-5` - E2E navigation/Back/Forward/`Read again` reset and hidden-tab pause/remain-paused behavior.
- [x] `AC-6` - E2E missing/blocked clip fallback, retry, and clean console/page errors.
- [x] `AC-7` - Axe clean reader views, accessible states, focus, 64px+ targets, contrast, and responsive no-overflow checks.
- [x] `AC-8` - `pnpm verify:full` pass, coverage gate pass, bundle budgets pass, no new runtime dependency, unchanged precache config.
- [x] `AC-9` - Shipped behavior and RM-16 precache deferral documented; docs check passes.

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| full gate (format, lint, typecheck, coverage, assets, content, docs, build, E2E, visual) | `pnpm verify:full` | pass (exit 0), reused for integrated verification at fresh checkpoint `e54c973` | `verification/phase-3.md`, `verification/integrated.md` |
| unit/coverage | `pnpm test:coverage` | pass; 20 files / 342 tests; 95.04% statements, 89.11% branches, 99.21% functions, 95.07% lines | `verification/phase-3.md`, `verification/integrated.md` |
| assets/content | `pnpm validate:assets`, `pnpm validate:content` | pass; 8/8 assets, 1 story | `verification/phase-3.md` |
| docs | `pnpm check:docs` | pass; 39 files, 188 links, 0 issues at integrated run; 27 files, 188 links, 0 issues after doc sync | `verification/integrated.md`, doc-sync commit `d259eec` |
| build/PWA budgets | `pnpm build` | pass; 14 precache entries / 327.08 KiB with no narration MP3s; JS 65,630 B gzip, CSS 4,122 B gzip | `verification/phase-3.md`, `verification/integrated.md` |
| E2E (Chromium + WebKit, axe) | `pnpm test:e2e` | pass; 158 total, 155 passed, 3 Chromium-only skipped in WebKit | `verification/phase-3.md`, `verification/integrated.md` |
| visual | `pnpm test:visual` | pass; 6/6 baselines | `verification/phase-3.md`, `verification/integrated.md` |
| post-review affected layers | `pnpm verify` | pass after review-fix comment/docs changes; full E2E/visual result at `e54c973` remains current | `verification/phase-R1.md`, `verification/integrated.md` |

## Media

Captured against the branch production build at HEAD `9d6a5f3`: clicking `Start story` unlocks audio and shows page-1 narration playing with synchronized word highlighting and the Pause/Replay/Sound controls.

![Animated read-along demo showing narration playback and word highlighting](https://github.com/user-attachments/assets/0ef7bb25-f328-4abb-9fdc-13e501763fb4)

## Review

- **Verdict:** `PASS` with findings
- **Rounds:** 1
- **Fixed:** 2 findings (`F1` highlight-resolver comment, `F2` deployment baseline documentation)
- **Accepted/deferred:** 0 (see `review.md`)

## Deviations and risks

- Phase 2 added `src/lib/reader/narration-ui.ts` (pure read-along token/action helpers and shared view types, exported via the reader barrel) as a reported deviation to keep UI behavior unit-testable.
- Phase 3 removed the conflicting Sound button `aria-label` in `NarrationControls.svelte`, updated `ui-strings.ts` and `audio-ui.test.ts` to align the accessible name with visible `Sound On`/`Sound Off`, clearing an axe serious `label-content-name-mismatch` finding.
- Narration MP3 precaching/offline audio remains intentionally deferred to RM-16; clips load on demand from the story's public audio path and the service-worker precache config is unchanged.
- The provisional `af_heart` voice clips remain committed data; final voice audition/regeneration is a manual human gate outside this track.

## Follow-ups

- none (existing roadmap RM-16 covers narration precaching/offline audio; final voice audition remains manual)

## Rollback

```bash
# Merge commit
git revert --no-edit -m 1 <merge-commit>

# Squash commit
git revert --no-edit <squash-commit>
```

No data migration is involved. Reverting removes playback controls/behavior and the `little-library.reader.sound` storage key usage; a stale browser preference is harmless and can be cleared.
