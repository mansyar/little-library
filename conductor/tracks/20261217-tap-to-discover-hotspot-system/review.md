# Review: Build the tap-to-discover hotspot system with cues, idle hints, multi-sensory feedback, and accessibility

- **Track:** `20261217-tap-to-discover-hotspot-system`
- **Type:** `feature`
- **Branch:** `feat/20261217-tap-to-discover-hotspot-system`
- **Range:** `90618d81d135aa4932a66c7618e572af32efee1f..8de2e51`
- **Date:** `2026-12-16T18:15:00Z`
- **Verdict:** `PASS WITH FINDINGS`

## Summary

Read-only round 1 reviewed the large track by phase checkpoint plus cross-phase integration: Phase 1 `16a6e01..1b599e4`, Phase 2 `cd6b69a..49ab9fe`, Phase 3 `d50c9e9..7bb88c2`, and integration `16a6e01..7bb88c2 -- . ':!conductor'` (53 changed files, +7424/-52 excluding conductor). The implementation satisfies FR-1..FR-9, NFR-1..NFR-7 and AC-1..AC-9 in structure, docs, tests and recorded verification, with no Critical or High findings. Two findings remain: one Medium edge-case bug where the calm-mode settle timer cancels the synthesized cue after 140 ms even with Sound on (`F1`), and one Low literal AC-8 cleanup gap where the polite live status is not cleared on visibility hidden (`F2`). Both are local, in scope and scheduled for the Review Fixes phase before a delta re-review.

## Verification

Freshness reuse applied: `integrated.md` (commit `8de2e51`) records a full `pnpm verify:full` pass on final code checkpoint `7bb88c2`, and `git diff --name-only 7bb88c2..HEAD -- . ':!conductor'` is empty. Reviewer accepted recorded results without rerunning the suite.

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| format | `pnpm format:check` | pass (184 files) | `conductor/tracks/20261217-tap-to-discover-hotspot-system/verification/integrated.md` |
| lint | `pnpm lint` | pass (0 errors) | `conductor/tracks/20261217-tap-to-discover-hotspot-system/verification/integrated.md` |
| typecheck | `pnpm check` | pass (0 errors / 0 warnings) | `conductor/tracks/20261217-tap-to-discover-hotspot-system/verification/integrated.md` |
| test + coverage | `pnpm test:coverage` | pass (28 files / 452 tests; 95.5% stmts / 89.98% branches / 98.22% funcs / 95.56% lines) | `conductor/tracks/20261217-tap-to-discover-hotspot-system/verification/integrated.md` |
| assets/content/docs | `pnpm validate:assets && pnpm validate:content && pnpm check:docs` | pass (assets 8/8; 1 manifest; docs 27 files / 191 links / 0 issues) | `conductor/tracks/20261217-tap-to-discover-hotspot-system/verification/integrated.md` |
| build | `pnpm build` | pass (JS 83.27 kB gzip / CSS 5.97 kB gzip; 14-entry precache 400.24 KiB) | `conductor/tracks/20261217-tap-to-discover-hotspot-system/verification/integrated.md` |
| e2e | `pnpm test:e2e` | pass (223 passed / 3 skipped, Chromium + WebKit) | `.conductor/evidence/phase-3/primary-verify.log` |
| visual | `pnpm test:visual` | pass (26 passed / 40 baselines, Chromium) | `.conductor/evidence/phase-3/primary-verify.log` |

## Requirements

| ID | Implemented by | Verified by | Status |
| --- | --- | --- | --- |
| FR-1 | P1.T1, P2.T1 | `tests/unit/hotspot-model.test.ts`, `tests/unit/hotspot-ui.test.ts`, `tests/e2e/reader-hotspots.spec.ts` | covered |
| FR-2 | P2.T1, P2.T2 | `tests/e2e/reader-hotspots.spec.ts`, `tests/e2e/reader-accessibility.spec.ts`, visual story baselines | covered |
| FR-3 | P1.T1, P2.T2, P2.T3 | `tests/unit/hotspot-model.test.ts`, `tests/e2e/reader-hotspots.spec.ts`, 40 visual baselines | covered |
| FR-4 | P2.T4, P3.T1 | `tests/unit/hotspot-ui.test.ts`, `tests/e2e/reader-hotspots.spec.ts`, `tests/e2e/reader-narration.spec.ts` | covered |
| FR-5 | P1.T1, P1.T3, P2.T2 | `tests/unit/hotspot-model.test.ts`, `tests/e2e/reader-motion.spec.ts`, `tests/e2e/reader-hotspots.spec.ts`, calm visual baselines | covered |
| FR-6 | P1.T2, P1.T3, P2.T5, P3.T2 | `tests/unit/cue-audio.test.ts`, `tests/e2e/reader-hotspots.spec.ts` (calm + Sound-on duration gap under F1) | partial |
| FR-7 | P1.T3, P2.T1 | `tests/unit/hotspot-controller` coverage, `tests/e2e/reader-hotspots.spec.ts` (hidden live-status clear gap under F2) | partial |
| FR-8 | P2.T1, P2.T6, P3.T1 | `tests/e2e/reader-hotspots.spec.ts`, `tests/e2e/reader-narration.spec.ts`, `tests/e2e/reader-motion.spec.ts` | covered |
| FR-9 | P3.T5 | `pnpm check:docs`, `pnpm validate:content`, `pnpm validate:assets`, docs diff | covered |
| NFR-1 | P2.T1, P2.T4, P3.T3 | axe Chromium+WebKit across views/states; accessibility spec focus/targets | covered |
| NFR-2 | P1.T2, P2.T5 | build budget (83.27 kB JS / 5.97 kB CSS gzip), 14-entry precache, asset/package diffs | covered |
| NFR-3 | P1.T2, P1.T3, P2.T5, P3.T2 | `tests/unit/cue-audio.test.ts`, controller tests, E2E failure/missing-API/offline checks | covered |
| NFR-4 | P1.T4, P2.T5, P2.T6, P3.T1–T3 | unit/coverage (95.5% statements), format/lint/svelte-check, E2E/visual | covered |
| NFR-5 | P2.T2, P2.T4, P2.T6 | `tests/unit/reader-shell-discipline.test.ts`, `tests/unit/reader-ui-strings.test.ts`, assets check | covered |
| NFR-6 | P3.T4, P3.T5 | `pnpm verify:full` green on `7bb88c2`; refreshed 40 baselines | covered |
| NFR-7 | P1.T1–T4, P3.T5 | exported model/controller/cue seams and docs | covered |
| AC-1 | P1.T1, P2.T1, P2.T4 | model/UI unit tests, E2E all-page walkthrough, cover/end zero hotspots | covered |
| AC-2 | P2.T1, P2.T4, P3.T3 | focus/keyboard/target/viewport/axe E2E normal+calm | covered |
| AC-3 | P2.T2, P3.T3 | cue animation/style assertions, calm toggle, calm visual baselines | covered |
| AC-4 | P1.T1, P2.T2, P2.T3 | E2E all 8 responses normal/calm, repeat restart, route/progress assertions, 40 baselines | covered |
| AC-5 | P2.T4, P3.T1 | E2E repeat status mutations, caption states, narration independence | covered |
| AC-6 | P1.T2, P2.T5, P3.T2 | Sound gating/unlock/cancel/failure/arrival/hidden E2E, audio unit tests, asset/storage/precache scans | covered |
| AC-7 | P2.T1, P2.T6, P3.T1 | narration independence E2E across Chromium+WebKit, arrow/swipe/hotspot-swipe tests | covered |
| AC-8 | P1.T3, P2.T1, P3.T2 | lifecycle E2E (hidden live-status clear gap under F2) | partial |
| AC-9 | P3.T5 | docs check, unchanged schemas/contracts, budgets, green suite | covered |

## Findings

### Critical

- none

### High

- none

### Medium

- **F1 — Calm settle timer truncates the Sound-on synthesized cue**
  - **File:** `src/lib/reader/hotspot-controller.ts:313`
  - **What:** The response settle timer always calls `this.stopCue()`, and in calm mode the settle timer is scheduled with the calm fade duration (140 ms). With reduced motion/calm and Sound on, activating a hotspot starts the page cue and then cancels it after 140 ms, truncating every ~160–570 ms motif before it can finish.
  - **Why:** The spec edge case requires reduced-motion + Sound on to keep visual motion static/held while the optional gentle cue audio still plays. FR-5 requires stopping active motion on calm, not the audio cue, on passive visual settle. Ending the synth voice early makes the calm-mode cue an abrupt blip and contradicts the full-length gentle motif contract.
  - **Fix:** Do not call `stopCue()` from the settle handler; let the audio cue finish via its own cleanup timer/release schedule (normal settle 720 ms already exceeds the longest motif, and calm should allow the motif to complete). Keep `audio.stop()` only for cancellation paths: rapid repeat, route/page change, Sound switched off, visibility hidden, reset/Read again, calm toggle mid-response and dispose.
  - **Requirement:** FR-5 / FR-6; spec Edge Cases (Reduced-motion + Sound on)
  - **Test gap:** Add a unit test asserting `HotspotController` does not call `audio.stop` when the calm settle timer fires, and an E2E test with `reducedMotion=reduce` and Sound on asserting the cue starts and its oscillator stop is not invoked at ~140 ms (motif remains active/cleanup timer not prematurely cleared).

### Low

- **F2 — Polite live status is not cleared when the document becomes hidden**
  - **File:** `src/components/reader/StoryPageView.svelte:58`
  - **What:** `liveMessage` is cleared only in the `$effect` on `page.id` change and on remount. When the document becomes hidden, `HotspotController`'s visibility handler cancels active response/audio/timers, but nothing tells `StoryPageView` to clear the polite live status (or invalidate a pending announcement token).
  - **Why:** AC-8 literally requires visibility hidden (and remount) to clean up response/audio/timers/live status and reset the baseline. The last caption text stays in `[data-story-tap-status]` while hidden; it is inert today because no callbacks remain, but the hidden-tab cleanup contract is incomplete and any future pending announcement path would not be invalidated by the controller's hidden cancel.
  - **Fix:** In `StoryPageView`, subscribe to the existing motion lifecycle visibility helper (or add an `onCancel`/`onHidden` hook from `HotspotController`/`TapHotspot`) and on hidden increment `announceToken` and set `liveMessage = ''` (without changing active/persisted preferences); unsubscribe in cleanup. Alternatively lift the live status clear into the effect that observes the controller's active snapshot.
  - **Requirement:** FR-7 / AC-8
  - **Test gap:** Extend the E2E hidden-tab test to assert `[data-story-tap-status]` text is empty after visibilitychange hidden (and remains cleared on return), and add a unit test that a hidden transition invalidates a pending microtask announcement.

## Overrides

- none

## Plan compliance

All phases P1, P2 and P3 are checked complete with Result/Checkpoint/Evidence, checkpoints match their ranges (`1b599e4`, `49ab9fe`, `7bb88c2`) and every task is implemented and verified. Changed files align with each phase's declared Touches, including the plan-authorized `conductor/tech-stack.md` dated note; `phase_guard.py`'s blanket conductor flag for that file is accepted. No task was dropped, no new runtime dependency/storage key/audio asset/precache change occurred, and all evidence logs are present. Working tree was clean and the branch matched metadata at review time.

## Out of scope

- Replacing placeholder hotspot visuals or synthesized cue motifs with production art/recorded audio (RM-12 and RM-14).
- Adding haptics, hint overlays, progress/discovery counting, or persistence of discoveries (RM-32).
- Auditing unchanged pre-existing reader-shell, narration, schema or art code beyond integration effects.
- Rerunning `pnpm verify:full` or modifying tests, docs, commits, issues or Conductor state (read-only review).

## Debt

- none

## Doc sync

`pending` — post-review sync will confirm whether F1/F2 change documented contract; initial review found Phase 3 docs already aligned with intent.

## History

| Round | Verdict | Critical | High | Medium | Low | Fixed |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | PASS WITH FINDINGS | 0 | 0 | 1 | 1 | 0 |
