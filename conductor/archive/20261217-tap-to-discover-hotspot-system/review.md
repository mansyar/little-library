# Review: Build the tap-to-discover hotspot system with cues, idle hints, multi-sensory feedback, and accessibility

- **Track:** `20261217-tap-to-discover-hotspot-system`
- **Type:** `feature`
- **Branch:** `feat/20261217-tap-to-discover-hotspot-system`
- **Range:** `90618d81d135aa4932a66c7618e572af32efee1f..0658287` (final code checkpoint)
- **Date:** `2026-12-16T19:20:00Z`
- **Verdict:** `PASS`

## Summary

Round 1 read-only review covered the large track by phase checkpoint plus cross-phase integration: Phase 1 `16a6e01..1b599e4`, Phase 2 `cd6b69a..49ab9fe`, Phase 3 `d50c9e9..7bb88c2`, and integration `16a6e01..7bb88c2 -- . ':!conductor'` (53 changed files, +7424/-52 excluding conductor). It found no Critical/High issues and raised Medium `F1` (calm settle truncated the Sound-on cue at 140 ms) and Low `F2` (polite live status not cleared on hidden). Phase R1 fixed both (`bda1f10`) with unit/E2E coverage and a fresh green `pnpm verify:full`; round 2 delta review confirmed both fixed and raised one new Medium regression `F3` (post-settle calm cue tail not stopped on hidden/reset/page/calm cancellation). Phase R2 fixed `F3` (`0658287`) by tracking `cueActive` and stopping still-sounding cue tails on cancellation paths while preserving passive settle behavior, with unit, engine-integration and E2E tests. Round 3 delta review confirmed `F1`, `F2` and `F3` fixed, FR-6/FR-7/AC-8 fully covered, and no new findings of any severity; verdict `PASS`. There are no Critical/High findings and no unresolved fix rounds.

## Verification

Freshness reuse applied: independent primary `pnpm verify:full` ran on final code checkpoint `0658287` (`git diff --name-only 0658287..HEAD -- . ':!conductor'` is empty; subsequent commits change only documentation and Conductor state) and exited 0. Round 3 reviewer accepted recorded results without rerunning the suite.

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| format | `pnpm format:check` | pass (184 files) | `conductor/tracks/20261217-tap-to-discover-hotspot-system/verification/phase-R2.md`; `.conductor/evidence/phase-R2-primary-verify.log` |
| lint | `pnpm lint` | pass (0 errors) | `phase-R2.md` |
| typecheck | `pnpm check` | pass (0 errors / 0 warnings) | `phase-R2.md` |
| test + coverage | `pnpm test:coverage` | pass (28 files / 462 tests; 95.51% stmts / 90.01% branches / 98.22% funcs / 95.57% lines) | `phase-R2.md` |
| assets/content/docs | `pnpm validate:assets && pnpm validate:content && pnpm check:docs` | pass (assets 8/8; 1 manifest; docs 27 files / 191 links / 0 issues) | `phase-R2.md` |
| build | `pnpm build` | pass (JS `index-CVMQ3CzZ.js` 298.40 kB raw / 83.41 kB gzip; CSS `index-BOuTcq0Y.css` 30.80 kB raw / 5.97 kB gzip; 14-entry precache 400.70 KiB) | `phase-R2.md` |
| e2e | `pnpm test:e2e` | pass (229 passed / 3 skipped, Chromium + WebKit) | `.conductor/evidence/phase-R2-primary-verify.log` |
| visual | `pnpm test:visual` | pass (26 passed / 40 baselines, Chromium) | `.conductor/evidence/phase-R2-primary-verify.log` |

## Requirements

| ID | Implemented by | Verified by | Status |
| --- | --- | --- | --- |
| FR-1 | P1.T1, P2.T1 | `tests/unit/hotspot-model.test.ts`, `tests/unit/hotspot-ui.test.ts`, `tests/e2e/reader-hotspots.spec.ts` | covered |
| FR-2 | P2.T1, P2.T2 | `tests/e2e/reader-hotspots.spec.ts`, `tests/e2e/reader-accessibility.spec.ts`, visual story baselines | covered |
| FR-3 | P1.T1, P2.T2, P2.T3 | `tests/unit/hotspot-model.test.ts`, `tests/e2e/reader-hotspots.spec.ts`, 40 visual baselines | covered |
| FR-4 | P2.T4, P3.T1 | `tests/unit/hotspot-ui.test.ts`, `tests/e2e/reader-hotspots.spec.ts`, `tests/e2e/reader-narration.spec.ts` | covered |
| FR-5 | P1.T1, P1.T3, P2.T2 | `tests/unit/hotspot-model.test.ts`, `tests/e2e/reader-motion.spec.ts`, `tests/e2e/reader-hotspots.spec.ts`, calm visual baselines | covered |
| FR-6 | P1.T2, P1.T3, P2.T5, P3.T2, R1/R2 fixes | `tests/unit/cue-audio.test.ts` (full calm motif, tail cancellation/cleanup), `tests/unit/hotspot-model.test.ts` (hidden/reset/page/calm/Sound-off/dispose/repeat tail cancellation), `tests/e2e/reader-hotspots.spec.ts` (full calm motif + tail cancel/repeat/route/calm/hidden) | covered |
| FR-7 | P1.T3, P2.T1, R1/R2 fixes | `tests/unit/hotspot-model.test.ts`, `tests/unit/hotspot-ui.test.ts`, `tests/e2e/reader-hotspots.spec.ts` (hidden live-status clear + tail cancellation, repeat/route/reset cleanup, no stale callbacks) | covered |
| FR-8 | P2.T1, P2.T6, P3.T1 | `tests/e2e/reader-hotspots.spec.ts`, `tests/e2e/reader-narration.spec.ts`, `tests/e2e/reader-motion.spec.ts` | covered |
| FR-9 | P3.T5 | `pnpm check:docs`, `pnpm validate:content`, `pnpm validate:assets`, docs diff | covered |
| NFR-1 | P2.T1, P2.T4, P3.T3 | axe Chromium+WebKit across views/states; accessibility spec focus/targets | covered |
| NFR-2 | P1.T2, P2.T5 | build budget (83.41 kB JS / 5.97 kB CSS gzip), 14-entry precache, asset/package diffs | covered |
| NFR-3 | P1.T2, P1.T3, P2.T5, P3.T2 | `tests/unit/cue-audio.test.ts`, controller tests, E2E failure/missing-API/offline checks | covered |
| NFR-4 | P1.T4, P2.T5, P2.T6, P3.T1–T3 | unit/coverage (95.51% statements, 462 tests), format/lint/svelte-check, E2E/visual | covered |
| NFR-5 | P2.T2, P2.T4, P2.T6 | `tests/unit/reader-shell-discipline.test.ts`, `tests/unit/reader-ui-strings.test.ts`, assets check | covered |
| NFR-6 | P3.T4, P3.T5 | `pnpm verify:full` green on final code `0658287`; refreshed 40 baselines | covered |
| NFR-7 | P1.T1–T4, P3.T5 | exported model/controller/cue seams and docs | covered |
| AC-1 | P1.T1, P2.T1, P2.T4 | model/UI unit tests, E2E all-page walkthrough, cover/end zero hotspots | covered |
| AC-2 | P2.T1, P2.T4, P3.T3 | focus/keyboard/target/viewport/axe E2E normal+calm | covered |
| AC-3 | P2.T2, P3.T3 | cue animation/style assertions, calm toggle, calm visual baselines | covered |
| AC-4 | P1.T1, P2.T2, P2.T3 | E2E all 8 responses normal/calm, repeat restart, route/progress assertions, 40 baselines | covered |
| AC-5 | P2.T4, P3.T1 | E2E repeat status mutations, caption states, narration independence | covered |
| AC-6 | P1.T2, P2.T5, P3.T2, R1/R2 fixes | Sound gating/unlock/cancel/failure/arrival/hidden/tail-cancel E2E, audio unit tests, asset/storage/precache scans | covered |
| AC-7 | P2.T1, P2.T6, P3.T1 | narration independence E2E across Chromium+WebKit, arrow/swipe/hotspot-swipe tests | covered |
| AC-8 | P1.T3, P2.T1, P3.T2, R1/R2 fixes | lifecycle E2E (hidden live-status clear + full calm cue tail cleanup/reset/remount) including Chromium+WebKit hidden tail timer 630 ms check | covered |
| AC-9 | P3.T5 | docs check, unchanged schemas/contracts, budgets, green suite | covered |

## Findings

### Critical

- none

### High

- none

### Medium

- **F1 — Calm settle timer truncates the Sound-on synthesized cue** — *fixed in round 2 (`bda1f10`), regression tests added; confirmed in round 3*
  - **File:** `src/lib/reader/hotspot-controller.ts:313`
  - **What:** The response settle timer always calls `this.stopCue()`, and in calm mode the settle timer is scheduled with the calm fade duration (140 ms). With reduced motion/calm and Sound on, activating a hotspot starts the page cue and then cancels it after 140 ms, truncating every ~160–570 ms motif before it can finish.
  - **Why:** The spec edge case requires reduced-motion + Sound on to keep visual motion static/held while the optional gentle cue audio still plays. FR-5 requires stopping active motion on calm, not the audio cue, on passive visual settle. Ending the synth voice early makes the calm-mode cue an abrupt blip and contradicts the full-length gentle motif contract.
  - **Fix:** Do not call `stopCue()` from the settle handler; let the audio cue finish via its own cleanup timer/release schedule. Keep `audio.stop()` only for cancellation paths: rapid repeat, route/page change, Sound switched off, visibility hidden, reset/Read again, calm toggle and dispose.
  - **Requirement:** FR-5 / FR-6; spec Edge Cases (Reduced-motion + Sound on)
  - **Test gap:** Add a unit test asserting `HotspotController` does not call `audio.stop` when the calm settle timer fires, and an E2E test with `reducedMotion=reduce` and Sound on asserting the cue starts and its oscillator stop is not invoked at ~140 ms (motif remains active/cleanup timer not prematurely cleared).
- **F3 — Post-settle calm cue tail is not stopped on hidden/reset/page/calm cancellation** — *fixed in round 3 (`0658287`), regression tests added*
  - **File:** `src/lib/reader/hotspot-controller.ts:278`
  - **What:** After the F1 fix, the calm settle timer (140 ms) sets `activeState=false` while the synthesized cue keeps playing until its own cleanup timer (370–630 ms depending on page). The visibility-hidden handler and `reset()`/`setPage()`/`setCalm()` cancel via `cancelActive()`, which returned immediately when `!activeState` before reaching `stopCue()`, leaving the cue playing on hidden/reset/calm change during the 140–630 ms calm tail.
  - **Why:** FR-6 requires cancel/cleanup of the cue on route/page change, hidden tab, reset and calm change; AC-6 requires route/page/hidden/reset to cancel the cue; AC-8 requires visibility hidden to clean up audio. This narrow regression was introduced by removing `stopCue()` from the settle handler, specifically where the cue outlives the active response in calm mode.
  - **Fix:** Track `cueActive` (set only after `audio.play()` succeeds, cleared by `stopCue`/`disposeCue` including throwing cleanup and failed/null audio); `cancelActive()` stops any active cue on hidden/reset/setPage/setCalm/Sound-off even when `activeState` is false without emitting a redundant snapshot; `activate()` cancels when either visual or cue is active; dispose keeps `disposeCue()`. Add unit, engine-integration and E2E tests for hidden/reset/setPage/setCalm/Sound-off/dispose/repeat during the calm cue tail while preserving passive settle F1 behavior.
  - **Requirement:** FR-6, FR-7, AC-6, AC-8
  - **Test gap:** Prior hidden-cancel tests triggered hidden immediately after activation before the 140 ms calm settle; now covered after settle in both unit/E2E, including cleanup-timer clearing, voice cancel/disconnect, throwing `audio.stop`, and repeat restart without overlap/stale callbacks.

### Low

- **F2 — Polite live status is not cleared when the document becomes hidden** — *fixed in round 2 (`bda1f10`), unit/E2E tests added; confirmed in round 3*
  - **File:** `src/components/reader/StoryPageView.svelte:58`
  - **What:** `liveMessage` is cleared only in the `$effect` on `page.id` change and on remount. When the document becomes hidden, `HotspotController`'s visibility handler cancels active response/audio/timers, but nothing tells `StoryPageView` to clear the polite live status (or invalidate a pending announcement token).
  - **Why:** AC-8 literally requires visibility hidden (and remount) to clean up response/audio/timers/live status and reset the baseline. The last caption text stays in `[data-story-tap-status]` while hidden; it is inert today because no callbacks remain, but the hidden-tab cleanup contract is incomplete and any future pending announcement path would not be invalidated by the controller's hidden cancel.
  - **Fix:** Export a testable `createStoryLiveStatus` helper and subscribe to document visibility via the SSR-safe helper inside an `$effect`, clearing `liveMessage`/invalidating `announceToken` on hidden and unsubscribing on cleanup (no preference writes; page change resets through the helper).
  - **Requirement:** FR-7 / AC-8
  - **Test gap:** Extend E2E hidden-tab test to assert `[data-story-tap-status]` is empty after hidden and remains cleared on return, and add a unit test that hidden invalidates a pending microtask announcement; both added and green.

## Overrides

- none

## Plan compliance

All phases P1, P2, P3 and review fixes R1/R2 are checked complete with Result/Checkpoint/Evidence, and every task is implemented and verified. Checkpoints match their ranges (`1b599e4`, `49ab9fe`, `7bb88c2`, `bda1f10`, `0658287`). Changed files align with each phase's declared Touches, including the plan-authorized `conductor/tech-stack.md` dated note; `phase_guard.py`'s blanket conductor flag for that file is accepted. No task was dropped, no new runtime dependency/storage key/audio asset/precache change occurred, and all evidence logs are present. Round 3 confirmed final non-conductor diff from `0658287` is empty, working tree clean, branch matching metadata.

## Out of scope

- Replacing placeholder hotspot visuals or synthesized cue motifs with production art/recorded audio (RM-12 and RM-14).
- Adding haptics, hint overlays, progress/discovery counting, or persistence of discoveries (RM-32).
- Auditing unchanged pre-existing reader-shell, narration, schema or art code beyond integration effects.
- Rerunning `pnpm verify:full` or modifying tests, docs, commits, issues or Conductor state (read-only review).

## Debt

- none

## Doc sync

`updated` — post-review sync refreshed the final merged build figures/precache size in `docs/reader-shell.md` and `conductor/tech-stack.md` (JS `index-CVMQ3CzZ.js` 298.40 kB raw / 83.41 kB gzip, 14-entry precache 400.70 KiB) and recorded the final-code verification note in `verification/integrated.md`; no contract change was needed, review fixes preserved documented behavior.

## History

| Round | Verdict | Critical | High | Medium | Low | Fixed |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | PASS WITH FINDINGS | 0 | 0 | 1 (F1) | 1 (F2) | 0 |
| 2 | PASS WITH FINDINGS | 0 | 0 | 1 (F3, new) | 0 | F1, F2 |
| 3 | PASS | 0 | 0 | 0 | 0 | F3 |
