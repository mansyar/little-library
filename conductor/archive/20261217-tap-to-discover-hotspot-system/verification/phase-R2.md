# Phase R2 Verification — Review Fix (F3)

- **Track:** 20261217-tap-to-discover-hotspot-system — Build the tap-to-discover hotspot system with cues, idle hints, multi-sensory feedback, and accessibility
- **Phase:** R2 — Review Fix (F3)
- **Date:** Thu Dec 17 2026
- **Branch:** `feat/20261217-tap-to-discover-hotspot-system`
- **Base commit:** `30f9a3cb3bc7170efce54a4bb09d38858b216a49`
- **Head commit:** `9e494475735dc96cb755b28a1db08bab254e9f90`
- **Result:** verified

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| Targeted unit | `pnpm test --run tests/unit/hotspot-model.test.ts tests/unit/cue-audio.test.ts` | 0 | 2 files passed, 39 tests passed. |
| Format check (targeted) | `pnpm exec oxfmt --check tests/e2e/reader-hotspots.spec.ts` | 0 | Passed after formatting the new E2E test file. |
| Targeted E2E | `pnpm test:e2e tests/e2e/reader-hotspots.spec.ts -g "calm cue tail"` | 0 | 4 passed (Chromium + WebKit) after deterministic cleanup-timer accommodation. |
| Full verification (first attempt) | `pnpm verify:full` | 1 | Format, lint, typecheck passed; unit coverage failed in `reader-library-render.test.ts` with a transient Vite stale pre-bundle error (`new version of the pre-bundle ...`). No source changes were made afterward; rerun succeeded. |
| Full verification (final) | `pnpm verify:full` | 0 | Format (184 files), lint (0 errors, existing warnings only), `svelte-check` (0 errors/0 warnings), unit+coverage (28 files / 462 tests; 95.51% statements, 90.01% branches, 98.22% functions, 95.57% lines), assets 8/8 OK, content 1 manifest validated, docs 27 files / 191 links / 0 issues, production build (JS `index-CVMQ3CzZ.js` 298.40 kB raw / 83.41 kB gzip; CSS `index-BOuTcq0Y.css` 30.80 kB raw / 5.97 kB gzip; 14-entry precache), E2E Chromium+WebKit 229 passed / 3 skipped (2.1m), visual Chromium 26 passed (15.4s). Log: `.conductor/evidence/phase-R2-primary-verify.log`. |

## Finding resolution

| Finding | Severity | Root cause fix | Tests added/updated | Status |
| --- | --- | --- | --- | --- |
| F3 — Calm cue tail keeps sounding after visual settle is cancelled | Medium | `HotspotController` now tracks whether a cue is still active with `cueActive`, set only after `audio.play()` succeeds and cleared by `stopCue()`/`disposeCue()` (including throwing cleanup) and on failed/null audio play. `activate()` cancels a prior cue when either the visual response or the cue is active, so repeat activation stops the old cue before restarting. `cancelActive()` in the no-active-response (post-calm-settle) state now stops an active cue for hidden/reset/setPage/setCalm/disable while returning `false` without emitting a redundant snapshot; dispose continues to use `disposeCue()`. Active-response cancellation remains unchanged. The passive 140 ms calm settle still does not stop the cue, preserving F1. | `tests/unit/hotspot-model.test.ts`: updated calm metadata/toggle expectations; added tests for calm toggle after settle without replay, hidden after settle without extra snapshot, reset and `setPage` same/different page after settle, repeat activation cancellation/restart, Sound off and dispose during tail, and swallowing throwing `audio.stop`. `tests/unit/cue-audio.test.ts`: added integration test with real `CueAudioEngine` + `HotspotController` verifying that after the 140 ms settle, hidden/reset/page/calm/repeat cancellations clear the pending cleanup timer, cancel/disconnect voices, and restart without overlap or stale cleanup timers. `tests/e2e/reader-hotspots.spec.ts`: added reduced-motion page-6 hidden-tail test asserting the 630 ms cleanup timer is live after settle, hidden cancels/disconnects and clears the callback with no restart on return; added page-3/page-4 test covering in-app calm toggle, Next route change, and repeat activation cancelling the still-sounding tail and restarting cleanly. | resolved |

## Paths

- `src/lib/reader/hotspot-controller.ts`
- `tests/unit/hotspot-model.test.ts`
- `tests/unit/cue-audio.test.ts`
- `tests/e2e/reader-hotspots.spec.ts`
- `conductor/tracks/20261217-tap-to-discover-hotspot-system/verification/phase-R2.md` (this evidence file, left uncommitted for primary state commit)
- `.conductor/evidence/phase-R2-primary-verify.log` (full verification output, uncommitted)

No opportunistic refactors were made. No docs, conductor state, package manifests, tokens, visual baselines, assets, storage keys or precache entries were changed.

## Deviations

- In `tests/e2e/reader-hotspots.spec.ts`, the new E2E tests use a test-only `extendCueCleanupTimers` init-script helper that adds 5000 ms to the tracked cleanup delays while the timer probe still records the original delays. This prevents slower parallel WebKit workers from letting the real cleanup timer fire between the 140 ms settle assertion and the cancellation action; production timing and behavior are unchanged.
- No visual baselines were refreshed or modified; all 26 visual tests passed unchanged.

## Notes

- F3 cancellation paths covered: visibility hidden, reset/Read again, `setPage` (including page change), `setCalm` toggle, `setSoundEnabled(false)`, `dispose`, and repeat activation during the calm tail. Passive calm settle behavior from F1 remains intact.
- `HotspotController` has no engine completion callback, so `cueActive` remains true after the engine's natural cleanup until the next controller stop/dispose; a later stop on an already-cleaned engine is harmless and timer-safe.
- Coverage remains above the 80% gate: `hotspot-controller.ts` 99.39% statements / 98.01% branches, `cue-audio.ts` 97.9% statements / 93.15% branches; overall 95.51% statements / 90.01% branches / 98.22% functions / 95.57% lines.
- First `pnpm verify:full` attempt failed before any source change with a transient Vite pre-bundle version error in the unit coverage stage; the immediate rerun exited 0 and is the recorded verification log.
- Commit: `9e49447` — `fix(reader): stop calm cue tail on cancellation`.

## Primary verification

- **Verifier:** Implementation primary (independent of phase delegate).
- **Guard:** `python scripts/phase_guard.py --track 20261217-tap-to-discover-hotspot-system --phase R2 --reported-commits 9e494475735dc96cb755b28a1db08bab254e9f90` returned `ok: true`, working tree clean, all 4 changed files within Phase R2 Touches, no state/secret/outside-touch violations, `squash_guard.can_squash: true`, 3/3 phases and 47/47 tasks verified.
- **Command:** `pnpm verify:full`
- **Exit code:** 0
- **Result:** Pass — format/lint/svelte-check green; 28 unit files / 462 tests with coverage 95.51% statements / 90.01% branches / 98.22% functions / 95.57% lines (hotspot-controller 99.39% statements / 98.01% branches; cue-audio 97.9% statements / 93.15% branches); assets 8/8; content 1 manifest; docs 27 files/191 links/0 issues; build JS 298.40 kB raw / 83.41 kB gzip, CSS 30.80 kB raw / 5.97 kB gzip, 14-entry precache; E2E 229 passed / 3 skipped Chromium+WebKit; visual 26 passed / 40 baselines Chromium. Full log: `.conductor/evidence/phase-R2-primary-verify.log`.
- **Review of root cause:** Diff adds `cueActive` only after successful `audio.play()`, clears it in `stopCue`/`disposeCue` including throwing cleanup, stops active cue tails in `cancelActive` when no visual response is active (excluding dispose), and cancels the old cue on repeat activation when either visual or cue is active; passive calm settle still does not stop the cue. Unit and E2E tests cover hidden/reset/setPage/setCalm/Sound-off/dispose/repeat during the cue tail while preserving F1 behavior. No deviations beyond the recorded test-only E2E cleanup-timer accommodation.
