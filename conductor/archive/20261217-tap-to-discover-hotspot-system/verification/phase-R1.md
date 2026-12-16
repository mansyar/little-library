# Phase R1 Verification — Review Fixes (F1, F2)

- **Track:** 20261217-tap-to-discover-hotspot-system — Build the tap-to-discover hotspot system with cues, idle hints, multi-sensory feedback, and accessibility
- **Phase:** R1 — Review Fixes (F1, F2)
- **Date:** Thu Dec 17 2026
- **Branch:** `feat/20261217-tap-to-discover-hotspot-system`
- **Base commit:** `5df151e181894fd67e2c6dc0136e7f5e3c3c04ba`
- **Head commit:** `bda1f10f759c6cf923b1bcb42b4b3005763b9e6d`
- **Result:** verified

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| Targeted unit | `pnpm exec vitest run tests/unit/hotspot-model.test.ts tests/unit/cue-audio.test.ts tests/unit/hotspot-ui.test.ts` | 0 | 3 files passed, 40 tests passed. |
| Format check | `pnpm format:check` | 0 (after formatting `tests/unit/cue-audio.test.ts`) | `oxfmt --check .` passed (184 files). |
| Lint | `pnpm lint` | 0 | `oxlint .` passed with existing warnings only; no errors. |
| Typecheck | `pnpm check` | 0 | `svelte-check` found 0 errors and 0 warnings. |
| Targeted E2E (R1 tests) | `node tests/e2e/run.ts tests/e2e/reader-hotspots.spec.ts --grep "plays the full gentle cue motif\|cancels cue and response on hidden tab\|cancels cleanly on visibility hide"` | 0 | 6 passed (Chromium + WebKit) after correcting the page-6 calm variant assertion to `hotspot-response--calm-held`. |
| Full verification | `pnpm verify:full` | 0 | Format (184 files), lint (0 errors), `svelte-check` (0 errors/0 warnings), unit+coverage (28 files / 456 tests; 95.5% statements, 89.98% branches, 98.22% functions, 95.56% lines), assets 8/8 OK, content 1 manifest validated, docs 27 files / 191 links / 0 issues, production build (JS `index-BacP4Xhf.js` 298.16 kB raw / 83.36 kB gzip; CSS `index-BOuTcq0Y.css` 30.80 kB raw / 5.97 kB gzip; 14-entry precache), E2E Chromium+WebKit 225 passed / 3 skipped (2.0m), visual Chromium 26 passed / 40 baselines (15.5s). |

The first targeted E2E run after implementation had the new calm cue test fail only because page 6 uses the `hotspot-response--calm-held` variant rather than `calm-static`; the assertion was corrected within the Touches, then the targeted test passed and the final `pnpm verify:full` exited 0 without edits afterward.

## Findings resolution

| Finding | Severity | Root cause fix | Tests added/updated | Status |
| --- | --- | --- | --- | --- |
| F1 — Calm settle timer truncates the Sound-on synthesized cue | Medium | Removed `this.stopCue()` from the `scheduleSettle` timer callback in `src/lib/reader/hotspot-controller.ts`, so the cue finishes through `CueAudioEngine`'s own cleanup timer/release schedule. Explicit cancellation remains on repeat, page/route change, Sound off, hidden, reset, calm toggle mid-response and dispose paths. | `tests/unit/hotspot-model.test.ts`: updated settle/sound/cancel expectations, added calm-settle no-stop test and calm-toggle-mid-response cancel test. `tests/unit/cue-audio.test.ts`: added integration test with real `CueAudioEngine` + `HotspotController` asserting the 370 ms motif cleanup stays pending after the 140 ms calm settle and completes via disconnect without cancel stops. `tests/e2e/reader-hotspots.spec.ts`: added reduced-motion + Sound-on page-6 test asserting cue starts, cancel stops stay unchanged after the 140 ms calm settle, the 630 ms cleanup timer remains live, then fires and disconnects without cancel stops. | resolved |
| F2 — Polite live status not cleared on visibility hidden | Low | `src/components/reader/StoryPageView.svelte` now uses `subscribeDocumentVisibility` from `src/lib/motion/index.ts` inside an effect that unsubscribes on cleanup, and calls `liveStatus.onVisibilityChange(hidden)` to clear `liveMessage` and invalidate the announcement token when hidden, without altering active/persisted preferences. Announcement state is encapsulated in exported `createStoryLiveStatus` for deterministic unit coverage; SSR-safe. | `tests/unit/hotspot-ui.test.ts`: updated source assertions and added `createStoryLiveStatus` unit tests covering hidden clearing the status, invalidating a pending microtask announcement, no replay on visible, clearing existing text, and later announcements after return. `tests/e2e/reader-hotspots.spec.ts`: extended both visibility-hidden E2E tests to assert `[data-story-tap-status]` shows the caption before hide, is empty after `visibilitychange` hidden, and stays empty after returning visible. | resolved |

## Paths

- `src/lib/reader/hotspot-controller.ts`
- `src/components/reader/StoryPageView.svelte`
- `tests/unit/cue-audio.test.ts`
- `tests/unit/hotspot-model.test.ts`
- `tests/unit/hotspot-ui.test.ts`
- `tests/e2e/reader-hotspots.spec.ts`
- `conductor/tracks/20261217-tap-to-discover-hotspot-system/verification/phase-R1.md` (this evidence file, left uncommitted for primary state commit)

`src/components/reader/TapHotspot.svelte` and `tests/e2e/reader-motion.spec.ts` were within Touches but required no edits. No docs, conductor state, package manifests, tokens, visual baselines, assets, storage keys or precache entries were changed.

## Deviations

- None outside the planned Touches. `StoryPageView.svelte` gained an exported module-script helper `createStoryLiveStatus` so the hidden-transition behavior is unit-testable in the existing Node SSR/unit test environment without adding a DOM test dependency or new files.
- No visual baselines were refreshed or modified; all 26 visual tests passed unchanged.

## Notes

- F1 cancellation paths retained and covered: rapid repeat, page/route change, Sound off, visibility hidden, reset/Read again, calm toggle mid-response, and dispose. Passive normal/calm visual settle now only clears visual response state.
- F2 visibility subscription is SSR-safe via the existing motion lifecycle helper and unsubscribes in effect cleanup; no new storage keys or persisted preference changes.
- Changed/new code coverage remains well above the 80% gate: `hotspot-controller.ts` 99.35% statements / 97.89% branches, `cue-audio.ts` 97.9% statements / 93.15% branches; overall 95.5% statements / 89.98% branches / 98.22% functions / 95.56% lines.
- Commit: `bda1f10` — `fix(reader): keep calm cues playing and clear hidden live status`.

## Primary verification

- **Verified by:** primary orchestrator on `2026-12-16T18:40:00Z`.
- **Guard:** `python C:/Users/Ansyar/.config/opencode/skills/conductor-implement/scripts/phase_guard.py --track 20261217-tap-to-discover-hotspot-system --phase R1 --reported-commits bda1f10` → `ok: true`, clean tree, no secret/state/outside-touch violations, `can_squash: true`, report commit `bda1f10`.
- **Command:** `pnpm verify:full`
- **Exit code:** 0
- **Result:** pass. Format 184 files; lint 0 errors; svelte-check 0/0; 28 unit files / 456 tests at 95.5% statements / 89.98% branches / 98.22% functions / 95.56% lines; assets 8/8; content 1 manifest; docs 27 files / 191 links / 0 issues; build JS 83.36 kB gzip / CSS 5.97 kB gzip; E2E 225 passed / 3 skipped (Chromium + WebKit, 2.0m); visual 26 passed / 40 baselines (Chromium, 15.5s). Log: `.conductor/evidence/phase-R1-primary-verify.log`.
- **Diff review:** `src/lib/reader/hotspot-controller.ts` settle callback no longer calls `stopCue()`, leaving its own cue cleanup and explicit cancellation paths intact; `src/components/reader/StoryPageView.svelte` uses `subscribeDocumentVisibility` with effect cleanup and a testable `createStoryLiveStatus` module helper that clears message/token on hidden. Unit and E2E regressions cover both F1 and F2. Accepted; review.md History will be updated after delta re-review.
