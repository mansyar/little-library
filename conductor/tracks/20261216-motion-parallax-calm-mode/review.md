# Review: Build parallax depth, page transitions, and the reduced-motion calm-mode motion system

- **Track:** `20261216-motion-parallax-calm-mode`
- **Type:** `feature`
- **Branch:** `feat/20261216-motion-parallax-calm-mode`
- **Range:** `311a9bbeb86e20bad39c03740c31a3d2deab022a..1df655a` (`conductor/`, `pnpm-lock.yaml`, and PNG baselines excluded from code volume)
- **Date:** `2026-12-17T01:40:00.000Z`
- **Verdict:** `PASS`

## Summary

Independent read-only review of the full track diff (45 non-conductor files, 6199 insertions / 362 deletions; reviewed per phase checkpoint `7ea001d`, `cfd7e62`, `fbaa5a0` plus the cross-phase integration pass) found the implementation, tests, and recorded verification aligned with FR-1..FR-8, NFR-1..NFR-6, and AC-1..AC-9. No Critical, High, or Medium correctness, accessibility, or scope defects were found: the calm-mode policy, Motion 15.0.3 `motion/mini` integration, commit-before-transition navigation, clamped pointer parallax, ambient drift, lifecycle suspension/cleanup, accessible calm toggle, and budget/discipline checks are backed by code, unit tests, E2E/axe, and eight visual baselines. One Low documentation-accuracy finding remained (`L-1`: `docs/dependency-licenses.md` omitted the new direct runtime dependency `motion@15.0.3`); it was resolved in review-fix round 1 (trivial-fix fast path, `verification/phase-R1.md`), leaving zero open findings. The recorded Phase 3 deviation in `src/lib/ui-strings.ts` is minimal, verified, and accepted.

## Verification

Freshness reuse from `verification/integrated.md` (commit `80f1494`); no non-conductor source or test changes since (`git diff --name-only 80f1494..HEAD -- . ':!conductor'` is empty).

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| format | `pnpm format:check` | pass (165 files) | `verification/phase-3.md`, `verification/integrated.md` |
| lint | `pnpm lint` | pass (0 errors, 6 non-blocking test warnings) | `verification/phase-3.md`, `verification/integrated.md` |
| typecheck | `pnpm check` | pass (0 errors, 0 warnings) | `verification/phase-3.md`, `verification/integrated.md` |
| test | `pnpm test:coverage` | pass (21 files / 354 tests; 94.9% stmts, 89.26% branches, 97.51% funcs, 94.99% lines) | `verification/phase-3.md` |
| assets | `pnpm validate:assets` | pass (8/8) | `verification/phase-3.md` |
| content | `pnpm validate:content` | pass (1 story) | `verification/phase-3.md` |
| docs | `pnpm check:docs` | pass (27 files, 190 links, 0 issues) | `verification/phase-3.md`; `1df655a` |
| build | `pnpm build` | pass (553 modules; JS 218,589 B raw / 65,502 B gzip; CSS 19,430 B raw / 4,316 B gzip) | `verification/phase-3.md`, `verification/integrated.md` |
| e2e | `pnpm test:e2e` | pass (160 total, 157 passed, 3 intentionally skipped, 0 failed) | `verification/phase-3.md` |
| a11y | axe inside `tests/e2e/reader-accessibility.spec.ts` | pass (0 serious/critical across 5 views, normal + calm, Chromium + WebKit) | `verification/phase-3.md` |
| visual | `pnpm test:visual` | pass (8/8 normal + calm baselines) | `verification/phase-3.md` |

## Requirements

| ID | Implemented by | Verified by | Status |
| --- | --- | --- | --- |
| FR-1 | P1.T1, P3.T4 | `package.json` exact `motion@15.0.3`; `tests/e2e/deploy-artifacts.spec.ts`; `conductor/tech-stack.md` | covered |
| FR-2 | P1.T2, P1.T5 | `src/lib/motion/{tokens,presets,parallax}.ts`; `tests/unit/motion-{tokens,presets}.test.ts` | covered |
| FR-3 | P2.T1, P2.T4, P3.T1 | `src/components/reader/motion-runtime.ts`, `src/App.svelte`; `tests/e2e/reader-motion.spec.ts` | covered |
| FR-4 | P2.T2, P3.T1 | `src/components/reader/stage-parallax.ts`, `ReaderStage.svelte`, `LibraryNook.svelte`; `tests/e2e/reader-motion.spec.ts` | covered |
| FR-5 | P1.T3, P2.T3, P3.T1 | `src/lib/motion/calm.ts`, `ReaderCalmToggle.svelte`; `tests/unit/motion-calm.test.ts`; `tests/e2e/reader-motion.spec.ts` | covered |
| FR-6 | P2.T3, P3.T2 | `ReaderCalmToggle.svelte`, `src/lib/ui-strings.ts`, `src/styles/reader.css`; `tests/unit/motion-ui.test.ts`; `tests/e2e/reader-accessibility.spec.ts` | covered |
| FR-7 | P1.T4, P2.T4, P3.T1 | `src/lib/motion/lifecycle.ts`, `motion-runtime.ts`; `tests/unit/motion-lifecycle.test.ts`; `tests/e2e/reader-motion.spec.ts` | covered |
| FR-8 | P1.T2, P2.T3, P3.T4 | token-driven presets/CSS; `tests/e2e/deploy-artifacts.spec.ts`; `docs/art/style-bible.md`, `docs/reader-shell.md` | covered |
| NFR-1 | P3.T4 | deploy-artifacts budgets + keyframe properties; `tests/e2e/reader-motion.spec.ts`; build measurements | covered |
| NFR-2 | P2.T3, P3.T2 | axe, keyboard/focus/target checks; unit tests | covered |
| NFR-3 | P3.T1, P3.T2, P3.T3 | Chromium + WebKit E2E/axe; 8 visual baselines | covered |
| NFR-4 | P1.T3, P1.T4, P3.T1 | `tests/unit/motion-{calm,lifecycle}.test.ts`; `tests/e2e/reader-motion.spec.ts`; local-only versioned storage | covered |
| NFR-5 | P1.T2, P1.T5, P2, P3 | typed modules; 354-test coverage; exact pin | covered |
| NFR-6 | P3.T5 | `docs/reader-shell.md`, `docs/art/{style-bible,asset-conventions}.md`, `conductor/tech-stack.md`, `README.md`, `conductor/product-guidelines.md`; `docs/dependency-licenses.md` (L-1 resolved in round 1) | covered |
| AC-1 | P1.T1, P3.T4 | `tests/e2e/deploy-artifacts.spec.ts`; build measurements | covered |
| AC-2 | P1.T5 | `tests/unit/motion-*.test.ts` | covered |
| AC-3 | P2.T1, P2.T4, P3.T1 | `tests/e2e/reader-motion.spec.ts` | covered |
| AC-4 | P2.T2, P3.T1 | `tests/e2e/reader-motion.spec.ts` | covered |
| AC-5 | P1.T3, P2.T3, P3.T1, P3.T2 | `tests/e2e/reader-motion.spec.ts`; `tests/e2e/reader-accessibility.spec.ts` | covered |
| AC-6 | P1.T4, P2.T4, P3.T1 | `tests/e2e/reader-motion.spec.ts`; `tests/unit/motion-lifecycle.test.ts` | covered |
| AC-7 | P3.T2 | `tests/e2e/reader-accessibility.spec.ts` | covered |
| AC-8 | P3.T3 | `tests/visual/reader-shell.spec.ts` + 8 PNG baselines | covered |
| AC-9 | P3.T5 | docs, `check:docs`, coverage gate, `verify:full`; L-1 resolved in round 1 | covered |

## Findings

### Critical

- none

### High

- none

### Medium

- none

### Low

- **L-1 — Motion runtime dependency is missing from the dependency licence record** — *resolved in review-fix round 1 (`verification/phase-R1.md`)*
  - **File:** `docs/dependency-licenses.md:3`
  - **What:** The Direct dependencies table (lines 7-24) lists only `svelte` and `zod` as runtime dependencies; the track adds `motion@15.0.3` (MIT) in `package.json`. The header still says `Last verified: 2026-12-16`, while `README.md` states dependency licences are recorded in `docs/dependency-licenses.md`.
  - **Why:** The canonical dependency-licence record and README's completeness claim are stale after adding a direct runtime dependency.
  - **Fix:** Add `| \`motion\` | 15.0.3 | runtime | MIT |` to the Direct dependencies table, update the verification date, and note MIT (Motion B.V.) from installed metadata.
  - **Requirement:** FR-1, NFR-6, AC-9 (documentation accuracy)
  - **Test gap:** No automated test cross-checks `package.json` direct dependencies against `docs/dependency-licenses.md`; `check:docs` only checks internal links.

## Overrides

- none

## Plan compliance

All three phases (`7ea001d`, `cfd7e62`, `fbaa5a0`) and all 15 tasks P1.T1–P1.T5, P2.T1–P2.T5, P3.T1–P3.T5 are verified and checked. Integrated verification was recorded at `80f1494` on the final code tree; pre-review doc sync at `1df655a` is `conductor/product-guidelines.md` only. Production changes stay within the union of phase Touches except for the accepted one-line `src/lib/ui-strings.ts` Phase 3 deviation (WCAG 2.5.3 forced-calm accessible-name alignment) and test timeout/tab-order adjustments inside Phase 3 Touches. No task was silently dropped.

## Out of scope

None observed. Production kit scene/motion wiring, narration playback, hotspots, themes, tilt/gyroscope, and multi-book catalog remain outside this track.

## Debt

- `tests/e2e/reader-motion.spec.ts` has 6 non-blocking oxlint warnings recorded in `verification/phase-3.md` and `verification/integrated.md` (lines 81, 178 `no-underscore-dangle` for `__motionProbe`; lines 262, 1082, 1086 `consistent-function-scoping`; line 283 `no-unmodified-loop-condition`). Lint exits 0; clean up opportunistically later.
- L-1 is resolved in review-fix round 1 (row `motion@15.0.3` MIT added to `docs/dependency-licenses.md`, `verification/phase-R1.md`); no deferred findings remain.

## Doc sync

`updated` — post-review sync updated `docs/dependency-licenses.md` (new `motion@15.0.3` MIT runtime row, verified 2026-12-17) during review-fix round 1; pre-review sync updated `conductor/product-guidelines.md` for shipped RM-10 motion/calm behavior. No further spec/tech-stack/product contract changes were needed after review.

## History

| Round | Verdict | Critical | High | Medium | Low | Fixed |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | PASS WITH FINDINGS | 0 | 0 | 0 | 1 | 0 |
| 1 (fix round 1) | PASS | 0 | 0 | 0 | 0 | 1 |
