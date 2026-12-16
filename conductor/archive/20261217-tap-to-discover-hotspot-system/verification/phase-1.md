# Phase 1 Verification — Tap-to-Discover Hotspot System

- **Track:** `20261217-tap-to-discover-hotspot-system`
- **Phase:** `1` (typed hotspot model, presets, cue-audio adapter, lifecycle controller, unit coverage)
- **Date:** 2026-12-17
- **Branch:** `feat/20261217-tap-to-discover-hotspot-system`
- **Base commit:** `16a6e0182d57ee48923e547e5cf0f1a476242225`
- **Head commit:** `0497192bd0cc0bd8449b8e1fea3c2e02c9674693`
- **Result:** verified

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| Format | `pnpm format:check` | 0 | All 181 files match `oxfmt` formatting. |
| Lint | `pnpm lint` | 0 | `oxlint` passed; only pre-existing warnings remain in `tests/e2e/*`. |
| Types / Svelte | `pnpm check` | 0 | `svelte-check` found 0 errors and 0 warnings. |
| Unit + coverage | `pnpm test:coverage` | 0 | 27 test files, 445 tests passed; statements 95.5%, branches 89.98%, functions 98.22%, lines 95.56%. New `cue-audio.ts` 97.9% lines, `hotspot-controller.ts` 99.35% lines. |
| Assets | `pnpm validate:assets` | 0 | 8/8 asset checks passed. |
| Content | `pnpm validate:content` | 0 | 1 story manifest validated. |
| Docs | `pnpm check:docs` | 0 | 27 files, 191 links, 0 issues. |
| Build | `pnpm build` | 0 | Vite production build and PWA precache succeeded. |
| Phase gate | `pnpm verify` | 0 | Full chain above completed synchronously. |

## Acceptance Criteria (Phase 1 scope)

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| AC-1 | Manifest-driven mapping resolves exactly one hotspot for each `page-1`..`page-8` with `id`, `accessibleLabel`, `caption`, `cue`, and `response` copied from `page.tapMoment`; `cover` and `end` resolve to none; malformed/absent input returns null without throwing. | `src/lib/reader/hotspots.ts`; `tests/unit/hotspot-model.test.ts` manifest resolution suite. | verified |
| AC-4 | Placeholder presets define distinct per-page visual keys, 1600×1000 safe-bound placements, response/settle durations and calm static/held variants; controller restarts on repeat, auto-settles at preset duration, and cancels active motion when calm changes without auto-replay. | `src/lib/reader/hotspots.ts`; `src/lib/reader/hotspot-controller.ts`; `tests/unit/hotspot-model.test.ts` preset and controller suites. | verified |
| AC-6 | Sound-enabled activation invokes injected cue engine once for that page; engine is lazy, synthesized per-page motifs only, no audio assets/storage/network/new dependency; missing/failing/suspended/rejected Web Audio is silent; rapid repeat/stop/dispose cancels sources and timers; sound-off skips audio while visual response runs. | `src/lib/reader/cue-audio.ts`; `tests/unit/cue-audio.test.ts`; controller sound-gating and repeat tests. | verified |
| AC-8 | Page changes, reset, visibility hidden, calm changes, repeat and dispose cancel active response/audio/timers, remove visibility listener and ignore stale callbacks; SSR/no-window creation and import are safe; no storage schema changed. | `src/lib/reader/hotspot-controller.ts`; `tests/unit/hotspot-model.test.ts` lifecycle suite; `src/lib/reader/index.ts` exports. | verified |

## Evidence Paths

- `src/lib/reader/hotspots.ts`
- `src/lib/reader/cue-audio.ts`
- `src/lib/reader/hotspot-controller.ts`
- `src/lib/reader/index.ts`
- `tests/unit/hotspot-model.test.ts`
- `tests/unit/cue-audio.test.ts`

## Deviations

- None.

## Notes

- Commits: `ebdf186` (P1.T1 hotspot model/presets), `07c03f5` (P1.T2 cue-audio adapter), `ee7dd16` (P1.T3 lifecycle controller), `0497192` (P1.T4 exports/unit coverage). This evidence file is committed as a follow-up state commit.
- Phase 1 is a pure library + unit-test change: no Svelte components, CSS, UI strings, docs, plan/spec/metadata, dependencies, assets, or storage keys were modified.
- Lint warnings listed by `pnpm lint` are pre-existing in `tests/e2e/reader-motion.spec.ts` and `tests/e2e/audio-fixtures.ts`; the new Phase 1 files introduce none.

## Primary verification

- **Verified by:** Primary orchestrator
- **Date:** 2026-12-17
- **Working tree:** clean; changed files are within Phase 1 Touches plus this evidence file; no state or secret violations.
- **Independent phase guard:** `ok: true`, `can_squash: true`, no blockers.
- **Command:** `pnpm verify` — exit code `0` (format, lint, typecheck, unit + coverage, assets, content, docs, build all passed; build emitted 75.35 kB gzip JS, 4.59 kB gzip CSS, 14 precache entries).
- **Review:** Read `hotspots.ts`, `cue-audio.ts`, `hotspot-controller.ts`, tests and evidence; AC-1, AC-4, AC-6, AC-8 are each backed by tests/evidence.
- **Result:** verified. Phase commits squashed to `1b599e4`.
