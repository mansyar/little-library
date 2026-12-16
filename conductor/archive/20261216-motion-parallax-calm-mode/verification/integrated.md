# Integrated Verification Report - Track 20261216-motion-parallax-calm-mode

- **Track:** `20261216-motion-parallax-calm-mode` - Build parallax depth, page transitions, and the reduced-motion calm-mode motion system
- **Date:** 2026-12-17
- **Branch:** `feat/20261216-motion-parallax-calm-mode`
- **Base:** `main` @ `311a9bbeb86e20bad39c03740c31a3d2deab022a`
- **Final phase checkpoint:** `fbaa5a0` (Phase 3 squashed commit; state commit `9ecf185`)
- **Result:** `pass`

## Freshness and reuse

- `git diff --name-only fbaa5a0..HEAD -- . ':!conductor'` is empty: no non-conductor file changed after the final phase checkpoint. The only later commit is the Phase 3 conductor state update (`9ecf185`).
- The Phase 3 primary verification ran the configured full track gate `pnpm verify:full` on the identical code tree (`e131c11` plus the phase-3 evidence file before squash to `fbaa5a0`) and appended its `## Primary verification` section to `conductor/tracks/20261216-motion-parallax-calm-mode/verification/phase-3.md`.
- All configured `verification.layers` (`static`, `unit`, `asset`, `content`, `docs`, `e2e`, `a11y`, `visual`) were proven by that run, so no layer that adds new signal remains to re-run; layers are cited from `phase-3.md` at checkpoint `fbaa5a0`.

## Commands

| Layer | Command | Source | Exit | Summary |
| --- | --- | --- | --- | --- |
| static | `pnpm format:check && pnpm lint && pnpm check && pnpm build` (via `pnpm verify:full`) | Phase 3 primary, checkpoint `fbaa5a0`, `verification/phase-3.md` | 0 | 165 files formatted; oxlint 0 errors / 6 non-blocking warnings in `tests/e2e/reader-motion.spec.ts`; svelte-check 0 errors / 0 warnings; Vite build 553 modules, PWA precache 14 entries (311.65 KiB) |
| unit | `pnpm test:coverage` (via `pnpm verify:full`) | Phase 3 primary, checkpoint `fbaa5a0`, `verification/phase-3.md` | 0 | 21 test files, 354 tests passed; coverage 94.9% statements / 89.26% branches / 97.51% functions / 94.99% lines; `src/lib/motion` 96.18% statements / 93.47% branches / 96.55% lines |
| asset | `pnpm validate:assets` (via `pnpm verify:full`) | Phase 3 primary, checkpoint `fbaa5a0`, `verification/phase-3.md` | 0 | 8/8 checks OK |
| content | `pnpm validate:content` (via `pnpm verify:full`) | Phase 3 primary, checkpoint `fbaa5a0`, `verification/phase-3.md` | 0 | 1 story manifest validated |
| docs | `pnpm check:docs` (via `pnpm verify:full`) | Phase 3 primary, checkpoint `fbaa5a0`, `verification/phase-3.md` | 0 | 27 files checked, 190 links checked, 0 issues |
| e2e | `pnpm test:e2e` (via `pnpm verify:full`) | Phase 3 primary, checkpoint `fbaa5a0`, `verification/phase-3.md` | 0 | Playwright Chromium 160.0.8195.19 + WebKit 27.2: 160 tests, 157 passed, 3 intentionally skipped (Chromium-only PWA checks), 0 failed |
| a11y | axe checks inside `tests/e2e/reader-accessibility.spec.ts` (via `pnpm verify:full`) | Phase 3 primary, checkpoint `fbaa5a0`, `verification/phase-3.md` | 0 | 0 serious / 0 critical violations across 5 reader views in normal and calm modes, both engines; toggle label/state/focus/64px target and 1280x800, 1024x768, 390x844 overflow checks passed |
| visual | `pnpm test:visual` (via `pnpm verify:full`) | Phase 3 primary, checkpoint `fbaa5a0`, `verification/phase-3.md` | 0 | 8/8 deterministic Chromium baselines passed (4 normal + 4 calm) |
| **Integrated gate** | **`pnpm verify:full`** | **Phase 3 primary reused** | **0** | **All layers passed on the final tree** |

## Acceptance criteria

All spec acceptance criteria (AC-1 through AC-9) are mapped to passing tests or documented evidence in `verification/phase-1.md`, `verification/phase-2.md`, `verification/phase-3.md`, and the final `AC-1`/`AC-3`..`AC-9` table in `verification/phase-3.md`. The pre-existing `AC-2` unit/calm-policy evidence from Phase 1 remains covered by the same 354-test unit suite and coverage above.

## Budgets and dependency pin

- `motion` is exact-pinned at `15.0.3` (MIT, Motion B.V.); build JS is `218,589 B` raw / `65,502 B` gzip (≤100 KB gzip budget) and CSS is `19,430 B` raw / `4,316 B` gzip (≤30 KB gzip budget).
- Animation discipline is verified by `tests/e2e/deploy-artifacts.spec.ts` (opacity/transform-only keyframes, exact pin, license) and `tests/e2e/reader-motion.spec.ts` (WAAPI properties, hidden-document suspension, lifecycle cleanup).

## Notes

- Phase 3 accepted production deviation: `src/lib/ui-strings.ts` forced-calm accessible-name alignment (1 line) to clear a WCAG 2.5.3 axe finding; recorded in `verification/phase-3.md`.
- No manual exceptions from `workflow.md` gate this track's automated browser/visual verification.
