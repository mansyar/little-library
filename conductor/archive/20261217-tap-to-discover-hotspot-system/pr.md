## Summary

Delivers the manifest-driven tap-to-discover hotspot system for story pages `page-1`..`page-8`: one native accessible button per page with an always-visible placeholder cue and idle shimmer, caption and polite live status tied to the button description, eight page-specific no-fail placeholder responses with calm static/held equivalents, and an optional lazy synthesized Web Audio cue gated by the shared Sound preference. Hotspot activation never navigates, pauses or ducks narration, writes Sound/progress/history, or auto-advances; repeat taps cancel/restart cleanly and route/calm/visibility/teardown cleanup leaves no stale callbacks or timers. Cross-browser E2E, axe, responsive and visual coverage verify Chromium and WebKit behavior plus 40 deterministic visual baselines.

## Track

- **ID:** `20261217-tap-to-discover-hotspot-system`
- **Type:** `feature`
- **Spec:** [`conductor/archive/20261217-tap-to-discover-hotspot-system/spec.md`](conductor/archive/20261217-tap-to-discover-hotspot-system/spec.md)
- **Plan:** [`conductor/archive/20261217-tap-to-discover-hotspot-system/plan.md`](conductor/archive/20261217-tap-to-discover-hotspot-system/plan.md)
- **Review:** [`conductor/archive/20261217-tap-to-discover-hotspot-system/review.md`](conductor/archive/20261217-tap-to-discover-hotspot-system/review.md)

## What happened

| Phase | Goal | Result | Checkpoint | Notes |
| --- | --- | --- | --- | --- |
| 1: Hotspot Model, Response Presets & Cue Audio Engine | Manifest-driven presets, lazy synthesized cue adapter, repeat/cancel lifecycle controller and unit coverage | verified | `1b599e4` | All 8 page presets/cue motifs exported from `src/lib/reader/`; no audio assets or new dependencies |
| 2: Reader Hotspot UI, Placeholder Responses, Caption & Sound Wiring | Native hotspot/cue/caption/live status UI, calm equivalents, Sound-gated cue wiring, E2E/axe/visual coverage | verified | `49ab9fe` | Safe-zone placement outside topbar/panel/caption; narration and swipe/navigation independence preserved |
| 3: Cross-Browser Hardening, Documentation & Visual Review | Narration-independence/gesture/lifecycle E2E, axe/responsive hardening, all-8-page visual review and docs sync | verified | `7bb88c2` | 28 new visual baselines (40 total); docs updated for RM-11 and RM-12/RM-14/RM-32 seams |
| R1: Review Fixes | Preserve full Sound-on calm cue duration; clear hidden polite live status | verified | `bda1f10` | Fixed review findings F1 and F2 with unit/E2E regression tests |
| R2: Review Fixes | Cancel still-sounding calm cue tail on hidden/reset/page/calm/Sound-off/repeat/dispose | verified | `0658287` | Fixed review finding F3; preserved passive calm settle cue playback |

## Requirements

- [x] `FR-1` — One native labelled hotspot on story pages `page-1`..`page-8` from manifest `tapMoment`; none on cover/end or malformed pages
- [x] `FR-2` — Always-visible non-colour-only placeholder cue with gentle idle shimmer, ≥64 px target and visible focus ring
- [x] `FR-3` — Eight page-specific placeholder visual responses, transform/opacity only, settling back to baseline
- [x] `FR-4` — Persistent manifest caption tied as description with polite live announcement on every activation, never altering read-aloud text/highlight
- [x] `FR-5` — Calm mode (OS or in-app) replaces idle/response motion with artful static/held or gentle-fade equivalents; live calm changes cancel active motion without auto-replay
- [x] `FR-6` — Sound-on direct tap plays short page-specific synthesized Web Audio cue (no assets/network/deps); silent safe fallbacks when off/unavailable/failing; no autoplay on arrival; cleanup on repeat/page/route/hidden/reset
- [x] `FR-7` — Repeatable, no-fail, independent activation; never navigates, writes progress, counts discoveries, pauses/ducks narration or auto-advances; clean reset/remount/hidden/stale-callback behavior
- [x] `FR-8` — Native pointer/touch/Enter/Space activation, arrow navigation and swipe independence, swipe starting on hotspot ignored, visible focus
- [x] `FR-9` — Reader-shell/README/tech-stack documentation updated; content schemas and runtime contracts unchanged
- [x] `NFR-1` — WCAG 2.2 AA; axe zero serious/critical in Chromium and WebKit across views/states; 64 px targets and visible focus
- [x] `NFR-2` — JS ≤100 KB gzip (83.41 kB) and CSS ≤30 KB gzip (5.97 kB); no new runtime dependency, asset, storage key or precache glob; lazy audio graph; transform/opacity-only motion
- [x] `NFR-3` — SSR-safe modules, no network calls, silent failures, complete disposal, deterministic injectable seams
- [x] `NFR-4` — ≥80% coverage on new/changed code (final: 95.51% statements / 90.01% branches; 462 tests), strict lint/format/typecheck, no new console errors/warnings
- [x] `NFR-5` — Token/art discipline: existing `--art-*`/`--motion-*` tokens only, no raw colours or `<text>` in stage SVG, no `src/lib/art/**` imports in reader shell, centralised UI strings, manifest-driven story copy
- [x] `NFR-6` — `pnpm verify:full` green including Chromium+WebKit E2E/axe and deliberate Chromium visual baselines (40)
- [x] `NFR-7` — Seams preserved for RM-12 art re-anchoring, RM-14 SFX/ducking and RM-32 hints/haptics
- [x] `AC-1` — All 8 pages expose exactly one hotspot from manifest copy; cover/end/malformed omit without crashing
- [x] `AC-2` — Cue visible from page open, ≥64 px target, visible focus, keyboard activation and axe clean normal/calm across responsive sizes
- [x] `AC-3` — Each page response matches its map and settles to baseline; calm uses static/held or gentle fade and never colour-only/flashing
- [x] `AC-4` — Caption persists in normal/calm/Sound-off and repeat activation announces via polite live status without touching narration text/highlight
- [x] `AC-5` — Sound on plays full gentle motif on direct tap including reduced-motion+Sound-on; Sound off/missing/failing audio silent with no uncaught errors; no arrival autoplay
- [x] `AC-6` — Rapid repeats restart cleanly with one active response/voice; cancellation on page/route/hidden/reset/Sound-off/calm tail leaves no overlap, queue or stale callbacks
- [x] `AC-7` — Activation never changes route, progress, history, Sound preference, discovery state or narration playback; arrows/swipe/hotspot-start swipe behave correctly
- [x] `AC-8` — Visibility hidden and remount/navigation reset clean up response, cue/audio (including post-settle calm tail), timers and polite live status with no stale callbacks
- [x] `AC-9` — Docs describe delivered hotspot/caption/cue/calm behavior and future seams; schemas/contracts/budgets/precache checks unchanged and `pnpm verify:full` passes

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| format | `pnpm format:check` | pass (184 files) | `conductor/archive/20261217-tap-to-discover-hotspot-system/verification/phase-R2.md` |
| lint | `pnpm lint` | pass (0 errors) | `conductor/archive/20261217-tap-to-discover-hotspot-system/verification/phase-R2.md` |
| typecheck | `pnpm check` | pass (0 errors / 0 warnings) | `conductor/archive/20261217-tap-to-discover-hotspot-system/verification/phase-R2.md` |
| unit + coverage | `pnpm test:coverage` | pass (28 files / 462 tests; 95.51% stmts / 90.01% branches / 98.22% funcs / 95.57% lines) | `conductor/archive/20261217-tap-to-discover-hotspot-system/verification/phase-R2.md` |
| assets/content/docs | `pnpm validate:assets && pnpm validate:content && pnpm check:docs` | pass (assets 8/8; 1 manifest; docs 27 files / 191 links / 0 issues) | `conductor/archive/20261217-tap-to-discover-hotspot-system/verification/phase-R2.md` |
| build | `pnpm build` | pass (JS `index-CVMQ3CzZ.js` 298.40 kB raw / 83.41 kB gzip; CSS `index-BOuTcq0Y.css` 30.80 kB raw / 5.97 kB gzip; 14-entry precache 400.70 KiB) | `conductor/archive/20261217-tap-to-discover-hotspot-system/verification/phase-R2.md` |
| e2e | `pnpm test:e2e` | pass (229 passed / 3 skipped, Chromium + WebKit) | `.conductor/evidence/phase-R2-primary-verify.log` |
| visual | `pnpm test:visual` | pass (26 passed / 40 baselines, Chromium) | `.conductor/evidence/phase-R2-primary-verify.log` |
| full gate | `pnpm verify:full` | pass (exit 0) | `conductor/archive/20261217-tap-to-discover-hotspot-system/verification/integrated.md` |

## Media

Story page 1 with the butterfly hotspot: idle cue/caption, tap activation, visual response and polite live-status update, captured from the production build against branch commit `4c32407` (application code identical to final code checkpoint `0658287`).

![Tap-to-discover butterfly hotspot idle and activated response](.conductor/media/20261217-tap-to-discover-hotspot-system/hotspot-demo.gif)

## Review

- **Verdict:** `PASS`
- **Rounds:** 3
- **Fixed:** 3 findings (F1 Medium, F2 Low, F3 Medium)
- **Accepted/deferred:** 0 (see `review.md`)

## Deviations and risks

- Hotspot cue/response drawing and synthesized cue motifs are intentional placeholder implementations for this track; production art/motion wiring and richer SFX/ducking remain planned tracks RM-12/RM-14.
- Projection keeps its original two-argument clamp contract and applies optional cue-radius horizontal clamping only when avoid rectangles are supplied; responsive checks cover 1280×800, 1024×768 and 390×844.
- On phone widths the calm-toggle OS-forced metadata line is visually compacted while its accessible label retains the forced-by-OS state, preserving the clear hotspot safe band.
- The new E2E calm-tail tests use a test-only cleanup-timer extension under parallel WebKit load; existing unextended tests still verify natural motif completion timing.
- No runtime dependencies, storage keys, audio assets, precache entries or content schema changes were introduced; JS/CSS remain well within gzip budgets.

## Follow-ups

- None. Future production art, richer SFX/ducking and hints/haptics are existing roadmap tracks RM-12, RM-14 and RM-32, with seams documented in `docs/reader-shell.md`.

## Rollback

```bash
# Merge commit
git revert --no-edit -m 1 <merge-commit>

# Squash commit
git revert --no-edit <squash-commit>
```

No data migration or feature flag is required. Reverting removes the hotspot/controller/cue layer and restores the previous reader-shell docs/budget figures; progress, Sound and calm storage keys are unchanged.

<!-- Orchestrator: replace <merge-commit>/<squash-commit> with the actual commit after merge if needed. -->
