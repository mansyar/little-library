# Manual QA handoff — launch readiness hardening

**Track:** `20261221-launch-readiness-hardening` · **Phase:** 3 · **Date:** 2026-12-21
**Unified runbook:** [docs/manual-qa.md](../../../docs/manual-qa.md)

## Status

**All manual QA items are `pending — not yet executed`.** No manual check has been
executed by the automated phases of this track, and no item is marked passed. The
runbook is the single unified manual QA handoff replacing the scattered manual
checklists in `docs/accessibility.md` and `docs/deployment.md`.

## Pending manual item groups

- **QA-01 — iPad Safari (real device):** landscape tablet layout, touch/swipe, safe areas,
  PWA install/offline/update, audio unlock after gesture.
- **QA-02 — Android Chrome (real device):** layout, touch, PWA install/offline/update,
  audio gesture unlock.
- **QA-03–QA-06 — Real assistive technology:** VoiceOver (macOS/iOS), NVDA, JAWS and
  TalkBack — reading order, names/roles/states, live regions, narration/hotspot
  feedback, keyboard/screen-reader operation.
- **QA-07 — Keyboard / switch / touch navigation:** focus order, visible focus,
  arrows/Enter/Escape/Back/Next, switch activation, 64 px targets.
- **QA-08 — 200% and 400% zoom and OS/browser text size:** reflow, no clipping or
  horizontal scroll, text spacing (extends the automated checks in
  [docs/accessibility.md](../../../docs/accessibility.md)).
- **QA-09 — Hardware audio / pronunciation:** real speaker/headphones, gesture unlock,
  ducking under narration, tap sounds, pronunciation/voice listening.
- **QA-10 — Reduced motion / calm mode:** OS reduced-motion and in-app calm toggle
  freezing painted motion.

## Explicit human gate for PR / merge

These manual checks are a **human-only gate**. The track may complete and reach
`awaiting-merge` with the manual results still pending, **but the PR/merge note must
surface this gate explicitly and must not claim any manual check passed.** Do not mark
this handoff or any runbook item passed without a human tester recording date, tester,
device/OS/browser/AT version, result and notes/artifact link in
[docs/manual-qa.md](../../../docs/manual-qa.md) and the PR/merge record.

Separate pending human listening approvals remain unchanged: narration voice selection
([docs/audio/narration.md](../../../docs/audio/narration.md)) and SFX/music listening
([docs/audio/listening-review.md](../../../docs/audio/listening-review.md)). Final art
approval for all 11 painted views was granted by a human on 2026-12-21 (see
[the archived approval record](../../archive/20261220-painted-book-art-rework/verification/final-art-approval.md)).

## Automated evidence (for context, not a substitute)

- Phase 1: Firefox E2E + axe parity across Chromium/WebKit/Firefox; 8 Playwright
  service-worker/offline/update tests skipped on WebKit and Firefox, run on Chromium.
- Phase 2: runtime performance budgets and CI `performance` job; recorded baseline in
  [docs/performance.md](../../../docs/performance.md).
- `pnpm verify` passes; see [phase-3.md](./phase-3.md) for exact commands and exit codes.
