## Summary

Hardens the Little Library reader for real-device edge cases: landscape-only orientation with a safe installed lock and a calm, state-preserving portrait rotate gate; responsive compact-landscape layouts; guarded post-gesture next-page prefetch; painted-art loading/retry states, a calm top-level error boundary, and silent bed/cue audio degradation. It also retires stale roadmap rows, reconciles archived metadata drift, and syncs active docs with delivered behavior while keeping human QA and listening gates explicitly pending.

## Track

- **ID:** `20261221-reader-edge-case-hardening`
- **Type:** `feature`
- **Spec:** [`conductor/archive/20261221-reader-edge-case-hardening/spec.md`](conductor/archive/20261221-reader-edge-case-hardening/spec.md)
- **Plan:** [`conductor/archive/20261221-reader-edge-case-hardening/plan.md`](conductor/archive/20261221-reader-edge-case-hardening/plan.md)
- **Review:** [`conductor/archive/20261221-reader-edge-case-hardening/review.md`](conductor/archive/20261221-reader-edge-case-hardening/review.md)

## What happened

| Phase | Goal | Result | Checkpoint | Notes |
| --- | --- | --- | --- | --- |
| 1: Landscape-only orientation and responsive layouts | Manifest declaration, safe lock, portrait gate, compact landscape layouts | verified | `dd2b41c` | Four E2E specs updated outside original Touches because portrait now shows the gate |
| 2: Next-page warm-up and performance discipline | Post-gesture next-page prefetch with guards and performance regression coverage | verified | `3a413dd` | No new pre-gesture requests; thresholds unchanged |
| 3: Failure recovery, error boundary, and silent audio degradation | Painted loading/retry, calm error boundary, audio rejection guards | verified | `678cdc8` | One-line `LibraryView.svelte` `decorative` prop deviation; two intentional visual baselines |
| 4: Roadmap, archived metadata, and documentation truth sync | Retire stale roadmap rows, reconcile metadata drift, sync docs | verified | `827f7a2` | RM-20 row retired in the completion commit; archived scaffold/audio metadata corrected per FR-10 |
| R1: Review fixes | Resolve review round 1 findings F1-F7 and L1-L4 | verified | `22313b6` | Notice layering, portrait history guards, prefetch cancellation fix, route-delay E2E, doc truth, cleanup |
| R2: Post-review rework (R2-F1) | Fix compact-landscape library card flow above painted-state notice and add clipping/overlap E2E assertions | verified | `5f6eea2` | Tower-directed rework after round 2; fresh `pnpm verify:full` exit 0; existing baselines unchanged |
| R2-F2: Post-review rework (layout + media) | Fix default and notice compact/short/phone-landscape library layout, extend cross-viewport E2E, refresh PR media | verified | `88b29ff` | Tower-directed rework after user cut-off report; fresh `pnpm verify:full` exit 0; screenshots recaptured from final build |

## Requirements

- [x] `FR-1` — Guarded next-page prefetch after first gesture, max one warm request per resource (test: `tests/unit/reader-prefetch.test.ts`, `tests/e2e/reader-prefetch.spec.ts`)
- [x] `FR-2` — Calm painted-art loading and Retry recovery states (test: `tests/e2e/reader-edge-hardening.spec.ts`)
- [x] `FR-3` — Top-level calm recoverable error boundary (test: `tests/unit/error-boundary.test.ts`)
- [x] `FR-4` — Landscape PWA manifest and safe installed orientation-lock attempt (test: `tests/unit/pwa-orientation-lock.test.ts`, `tests/e2e/pwa-install.spec.ts`)
- [x] `FR-5` — Accessible portrait rotate gate preserving reader state (test: `tests/e2e/reader-orientation.spec.ts`)
- [x] `FR-6` — Responsive landscape layouts across 667×375, 844×390, 1024×768, 1280×800 (test: `tests/e2e/reader-accessibility.spec.ts`)
- [x] `FR-7` — Preserved routes/not-found/delayed-interrupted route handling, offline deep links, and self-only CSP (test: `tests/e2e/reader-edge-hardening.spec.ts`)
- [x] `FR-8` — Narration failures stay retryable; beds/cues fail silently (test: `tests/unit/audio-mix.test.ts`, `tests/e2e/reader-edge-hardening.spec.ts`)
- [x] `FR-9` — Roadmap debt reconciliation (RM-13/RM-17/RM-18 removed, stale wording retitled)
- [x] `FR-10` — Archived metadata drift corrected honestly with additive direct-merge note
- [x] `FR-11` — Active docs and README synced with delivered behavior and pending human gates
- [x] `NFR-1` — Existing performance budgets and thresholds unchanged
- [x] `NFR-2` — Axe zero serious/critical, visible focus, ≥64 px targets, calm equivalence
- [x] `NFR-3` — No new dependencies, origins, storage keys, or telemetry
- [x] `NFR-4` — Defensive browser-API feature detection (orientation lock, `image.decode`)
- [x] `NFR-5` — Full verification gate passes with clean lint on touched files
- [x] `NFR-6` — Docs truthfully keep manual QA and listening approvals pending
- [x] `AC-1` through `AC-12` — Verified by the automated suite and documented in `verification/phase-R1.md`, `verification/integrated.md`, and `review.md`

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| Primary gate | `pnpm verify:full` | pass (exit 0) | `conductor/archive/20261221-reader-edge-case-hardening/verification/rework-R2F2.md`; `verification/integrated.md` |
| unit + coverage | `pnpm test:coverage` | pass (50 files / 669 tests; 91.09% statements) | `conductor/archive/20261221-reader-edge-case-hardening/verification/rework-R2F2.md` |
| lint | `pnpm lint` | pass (0 errors; zero new warnings in touched files) | `verification/rework-R2F2.md` |
| format + typecheck | `pnpm format:check`, `pnpm check` | pass | `verification/rework-R2F2.md` |
| assets + docs | `pnpm validate:assets`, `pnpm optimize:art:check`, `pnpm validate:content`, `pnpm check:docs` | pass (8/8 assets, 37 docs / 601 links / 0 issues) | `verification/rework-R2F2.md`; R2-F2 evidence doc sync `pnpm check:docs` |
| build | `pnpm build` | pass (70-entry precache / 5125.48 KiB; JS 102,400 / 102,400 bytes gzip budget; CSS 50.68 kB / 8.87 kB gzip; zero JS gzip headroom noted below) | `verification/rework-R2F2.md` |
| performance | `pnpm test:perf` | pass (5/5) | `verification/rework-R2F2.md` |
| e2e | `pnpm test:e2e` | pass (656 passed / 16 documented Chromium-only skips; Chromium/WebKit/Firefox) | `verification/rework-R2F2.md` |
| visual | `pnpm test:visual` | pass (30/30, 44 snapshots; existing baselines unchanged) | `verification/rework-R2F2.md` |

## Media

Captured from the final R2-F2 build at `88b29ff` (fresh layout, clean screenshots; no stale capture claim):

- Portrait rotate gate at `390×844` — calm heading, focused, underlying reader inert:

  ![Portrait rotate gate at 390x844](https://github.com/user-attachments/assets/2b543302-ae8c-46db-af59-95bb6f00e1b0)

- Compact landscape library at `844×390` — full `Little Library` heading and clean unclipped card/Open action:

  ![Compact landscape library at 844x390](https://github.com/user-attachments/assets/e2237fbd-5aee-4818-90ab-3a339c35a82c)

- Painted loading notice at `844×390` — clean End-view controls (`Read again`/`Back to library` and `Listen`/`Replay`/`Sound On`) with unoccluded loading notice:

  ![Calm painted loading notice at 844x390](https://github.com/user-attachments/assets/519fb487-1c38-44e9-acbf-e7da6e8a5e58)

## Review

- **Verdict:** `PASS WITH FINDINGS`
- **Rounds:** 2
- **Fixed:** 11 Round 1 findings (F1-F7, L1-L4); R2-L1-R2-L3 resolved in post-review doc/state sync; R2-F1 resolved in tower-directed rework `5f6eea2`; R2-F2 layout/media rework resolved in `88b29ff`
- **Accepted/deferred:** None open

## Deviations and risks

- Phase 1 updated four E2E specs outside its original Touches (`grown-ups`, `painted-cover`, `reader-hotspots`, `reader-painted-views`) because portrait now intentionally shows the rotate gate.
- Phase 3 changed `LibraryView.svelte` one line outside Touches to pass `decorative` to the embedded library-card `PaintedStage`.
- Phase R1's generic phase guard flagged `conductor/tech-stack.md` and `verification/phase-3.md`; both were explicitly listed in Phase R1 Touches and required by review findings F5/F7. No lifecycle state files were touched by subagents.
- Production JS gzip is exactly at budget (`102,400 / 102,400` bytes, 0 bytes headroom); any future JS addition needs trimming or an explicit budget review.
- Pending human gates remain unclaimed: real-device/AT manual QA, narration voice approval, SFX/music listening approval, and the documented scaffold no-PR direct-merge doctor drift.

## Follow-ups

- `R2-F1` (Medium, non-blocking) is resolved in rework commit `5f6eea2` with fresh `pnpm verify:full` exit 0; see `verification/rework-R2F1.md`.
- `R2-F2` (compact/short landscape library layout overlap/clipping found during tower media review) is resolved in rework commit `88b29ff` with cross-viewport E2E coverage, refreshed PR media, and fresh `pnpm verify:full` exit 0; see `verification/rework-R2F2.md`.
- Zero JS gzip headroom (102,400 / 102,400 bytes) — plan any additional reader JS with bundle trimming or explicit budget review.
- Human gates remain tracked in `docs/manual-qa.md` and `review.md` Debt.

## Rollback

```bash
# Merge commit
git revert --no-edit -m 1 <merge-commit>

# Squash commit
git revert --no-edit <squash-commit>
```

No migration or feature flag; this is a static PWA deploy. Reverting restores previous manifest orientation, reader behavior, docs, roadmap, and archived metadata.

