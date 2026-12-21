# Review: Enforce performance budgets, cross-browser checks, and real iPad/Android QA

- **Track:** `20261221-launch-readiness-hardening`
- **Type:** `chore`
- **Branch:** `chore/20261221-launch-readiness-hardening`
- **Range:** `146b7db4f098e73c053ab9c6400e8673c0e2329a..a6ad84f`
- **Date:** `2026-12-21`
- **Verdict:** `BLOCK`

## Summary

Phase 1 Firefox E2E/axe parity, Phase 2 performance budgets/CI wiring, and Phase 3 manual QA/performance/truth-sync docs are largely solid and integrated verification passes, but two High issues block: (F1) `navigateToCoverAndPaint` in `tests/performance/performance.spec.ts` exits its wait loop synchronously after `pushState` before Svelte 5 mounts `.cover-view`, so `image.decode()` is never awaited during route-paint measurement; and (F2) five live Markdown links in four active docs point into `conductor/tracks/20261221-launch-readiness-hardening/verification/` (with a duplicate link in `docs/manual-qa.md:15-16`), which will break `pnpm check:docs` once the track is archived. Medium findings cover CI E2E timeout headroom (F3) and external-origin request coverage only in one of four performance tests (F4); Low findings cover residual two-engine wording (F5), README project tree omission (F6), new lint warnings (F7), and reusable checklist checkbox state (F8). Volume strategy: Large diff — per-phase checkpoint diffs (Phase 1 `5815937..a906ac2`, Phase 2 `17c5119..7e209ac`, Phase 3 `2eb5e69..4298feb`) plus cross-phase integration reviewed.

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| static | `pnpm verify` (inside `pnpm verify:full`) | pass | `verification/integrated.md` @ `a6ad84f`; `.conductor/evidence/integrated-verify-full.log` |
| test | Vitest 45 files / 617 tests | pass | `verification/integrated.md` |
| coverage | `pnpm test:coverage` (inside `verify`) | pass | `verification/integrated.md` |
| lint | `pnpm lint` | pass (0 errors; warnings only) | `verification/integrated.md` |
| typecheck | `pnpm check` | pass (0/0) | `verification/integrated.md` |
| build | `pnpm build` | pass (70 precache entries) | `verification/integrated.md` |
| e2e + a11y | `pnpm test:e2e` | pass (548 passed / 16 skipped across chromium/webkit/firefox) | `verification/integrated.md` |
| performance | `pnpm test:perf` | pass (4/4) | `verification/integrated.md`; `verification/phase-2.md` |
| visual | `pnpm test:visual` | pass (28) | `verification/integrated.md` |

## Requirements

| ID | Implemented by | Verified by | Status |
| --- | --- | --- | --- |
| FR-1 | P1.T1 | `playwright.config.ts`; E2E counts | covered |
| FR-2 | P1.T2 | `src/App.svelte`; `tests/e2e/reader-shell.spec.ts`; skip inventory | covered |
| FR-3 | P2.T1, P2.T2 | `tests/performance/**` | partial (F1, F4) |
| FR-4 | P2.T3 | `package.json`, `.github/workflows/ci.yml` | covered (F3 risk) |
| FR-5 | P3.T1 | `docs/performance.md`, updated docs | covered (F2, F6) |
| FR-6 | P3.T2 | `docs/manual-qa.md`, `verification/manual-qa-handoff.md` | covered (F2) |
| FR-7 | P3.T3 | audited table in `phase-3.md`; `check:docs`; empty archive diff | covered (F2, F5, F8) |
| NFR-1 | P1–P2 | `package.json`, lockfile untouched, static budgets passing | covered |
| NFR-2 | P2.T1, P2.T2 | `playwright.performance.config.ts`, `performance.spec.ts` | partial (F1, F7) |
| NFR-3 | P1 | three-engine axe E2E run; calm/64px tests | covered |
| NFR-4 | P2–P3 | evidence, handoff, archive diff empty, `check:docs` | partial (F2, F4) |
| AC-1 | P1.T1 | `playwright.config.ts`; E2E/visual results | covered |
| AC-2 | P1.T2 | `phase-1.md` triage/skip inventory; regression test | covered |
| AC-3 | P2.T1, P2.T2 | `budgets.ts`, `performance.spec.ts`, `phase-2.md` | partial (F1) |
| AC-4 | P2.T3 | `ci.yml`, `package.json`, `integrated.md` | covered (F3 risk) |
| AC-5 | P3.T1 | `docs/performance.md`, README/workflow/tech-stack refs | covered (F2, F6) |
| AC-6 | P3.T2 | `docs/manual-qa.md`, req docs links, handoff | covered (F2) |
| AC-7 | P3.T3 | `phase-3.md` audit table, docs diff, `check:docs` | partial (F2) |

## Findings

### Critical

- None.

### High

- **F1 — Route-paint measurement does not await Svelte mount or painted image decode**
  - **File:** `tests/performance/performance.spec.ts:276`
  - **What:** `navigateToCoverAndPaint` waits only while `window.location.pathname !== destination`. `App.svelte` calls `pushRoute` synchronously while Svelte 5 flushes the route update asynchronously, so the loop runs zero iterations; `.cover-view .painted-stage__image` is not yet mounted, `image.decode()` is skipped (and its catch swallows errors), and `probe.endNavigation()` fires after two rAF ticks without waiting for the cover view/painted image to mount and decode.
  - **Why:** Deterministic correctness bug and broken measurement contract for FR-3 / AC-3 / NFR-2: a regression that slows or breaks cover mounting/decoding would bypass `LCP_BUDGET_MS`.
  - **Fix:** Wait inside the bounded loop until both pathname matches and `.cover-view .painted-stage__image` is an `HTMLImageElement` (throw on timeout); await `image.decode()` without swallowing errors; assert `image.complete && image.naturalWidth > 0` before the two rAF ticks and `probe.endNavigation()`. Update `docs/performance.md` recorded baseline with fresh 3-run values if route paint values change.
  - **Requirement:** FR-3 / AC-3 / NFR-2
  - **Test gap:** the navigation test itself must fail if the cover image does not mount or decode cleanly.

- **F2 — Active-doc links into `conductor/tracks/` will break on archival**
  - **File:** `docs/manual-qa.md:15` (also `:16`, `docs/performance.md:71`, `docs/accessibility.md:510`, `conductor/workflow.md:264`)
  - **What:** Five live Markdown hyperlinks in four active docs point to `conductor/tracks/20261221-launch-readiness-hardening/verification/...`, including a duplicate handoff link on `docs/manual-qa.md:15-16`. `tools/docs/check-docs.ts` validates every internal Markdown link in active docs against the filesystem, so archiving the track will break all of them and fail `pnpm check:docs` / `pnpm verify` / CI.
  - **Why:** Violates NFR-4 / AC-7 at archive time.
  - **Fix:** Remove the duplicate link and replace all live links to this track's verification files in active docs with backticked path references (e.g. future archive path `conductor/archive/20261221-launch-readiness-hardening/verification/...`) or update links in the archival commit. Audit with `rg` in active docs for any other `conductor/tracks/20261221-launch-readiness-hardening` live links.
  - **Requirement:** NFR-4 / AC-7
  - **Test gap:** none.

### Medium

- **F3 — E2E CI job timeout may be tight after adding Firefox**
  - **File:** `.github/workflows/ci.yml:44`
  - **What:** `e2e` keeps `timeout-minutes: 15` after adding Desktop Firefox (~50% more tests plus Firefox install), while local runs took 11.7–18.2 min and the performance job got 20 minutes.
  - **Why:** Risk of flaky required-check failures on busy runners (FR-4 / AC-4 / NFR-2).
  - **Fix:** Raise `jobs.e2e.timeout-minutes` to 25 or 30 and update `docs/deployment.md:68` accordingly.
  - **Requirement:** FR-4 / AC-4 / NFR-2
  - **Test gap:** none.

- **F4 — External-origin tracking covers only one of four performance tests**
  - **File:** `tests/performance/performance.spec.ts:299`
  - **What:** `page.on('request', ...)` external-origin tracking exists only in the initial-library-view test — not in cold load, cover navigation, or painted-motion tests — while `docs/performance.md:38` claims zero external-origin requests during any measurement.
  - **Why:** Doc-vs-test mismatch (FR-3 / FR-5 / NFR-4); external calls on Cover or Story Page 3 would escape.
  - **Fix:** Extract a shared external-origin request tracker attached across all four tests and assert zero external requests in each (or narrow the doc claim explicitly).
  - **Requirement:** FR-3 / FR-5 / NFR-4
  - **Test gap:** assert zero external-origin requests in cold-load, navigation, and painted-motion tests.

### Low

- **F5 — Residual two-engine wording in active docs**
  - **File:** `conductor/tech-stack.md:56` (also `docs/art/fidelity-checklist.md:15`, `docs/art/style-bible.md:118,121`)
  - **What:** Four lines still say Chromium/WebKit or "both engines".
  - **Fix:** Update to Chromium, WebKit and Firefox / all three engines.
  - **Requirement:** FR-7 / AC-7
  - **Test gap:** none.

- **F6 — README project tree omits performance assets**
  - **File:** `README.md:179`
  - **What:** Project structure tree omits `tests/performance/` and `playwright.performance.config.ts`.
  - **Fix:** Add `performance/` under tests and `playwright.performance.config.ts` in the tree.
  - **Requirement:** FR-5 / AC-5
  - **Test gap:** none.

- **F7 — New performance spec adds oxlint warnings**
  - **File:** `tests/performance/performance.spec.ts:155`
  - **What:** `unicorn(consistent-function-scoping)` on `observe` and `eslint(no-underscore-dangle)` on `__perfProbe` (lines 229, 247, 263), conflicting with `conductor/code_styleguides/typescript.md:47`.
  - **Fix:** Rename `__perfProbe` to `perfProbe` (or similar) and fix the `observe` helper scoping.
  - **Requirement:** NFR-2
  - **Test gap:** none.

- **F8 — Reusable fidelity checklist has checked items**
  - **File:** `docs/art/fidelity-checklist.md:185`
  - **What:** Lines 185 and 210 are `[x]` inside an otherwise unchecked reusable template checklist while §1 already records the 2026-12-21 approval status in prose.
  - **Fix:** Restore `[ ]` on lines 185 and 210 while keeping the parenthetical note that the current 11 views were approved on 2026-12-21.
  - **Requirement:** FR-7 / AC-7
  - **Test gap:** none.

## Overrides

- None.

## Plan compliance

All 3 phases are marked verified with checkpoints (`a906ac2`, `7e209ac`, `4298feb`), all 31 plan checkboxes are `[x]` and match `metadata.json`; integrated verification passed on an identical non-conductor tree (`f856a6c` → `a6ad84f`). Recorded deviations — Phase 1's 5-line stale-swipe reset in `src/App.svelte` and Phase 3's ledger/test sync in `src/lib/grown-ups/data.ts`, `tests/unit/grown-ups-data.test.ts`, and `tests/unit/check-docs.test.ts` — are minimal, documented in phase evidence, and acceptable.

## Out of scope

- `tools/assets/render-painted-review.ts:304` still emits a historical pending-approval phrase when regenerating contact-sheet HTML (outside Phase 3 Touches; noted in `phase-3.md`).
- `conductor/roadmap.md` retains older modular-SVG wording (Conductor state file outside track Touches; noted in `phase-3.md`).
- `tools/assets/validate-assets.ts:1107` comment and `tests/e2e/pwa.spec.ts:339` test title still say placeholder icons (code/test names only).

## Debt

- Follow up to update `tools/assets/render-painted-review.ts:304` if the painted review pack is regenerated.
- Follow up to refresh stale modular-SVG wording in `conductor/roadmap.md` via conductor-roadmap.
- Consider adding the new CI `performance` job to main branch-protection required checks after it passes on a PR (`docs/deployment.md` notes branch protection unchanged).

## Doc sync

`pending`

## History

| Round | Verdict | Critical | High | Medium | Low | Fixed |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | BLOCK | 0 | 2 | 2 | 4 | 0 |
