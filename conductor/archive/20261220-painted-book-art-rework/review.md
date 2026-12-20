# Review: Replace inline SVG production art with a painted/hybrid illustration pipeline across all reader views

- **Track:** `20261220-painted-book-art-rework`
- **Type:** `feature`
- **Branch:** `feat/20261220-painted-book-art-rework`
- **Range:** `5cea3299f61e3b80085a67a75695722e5be87a09..HEAD`
- **Date:** `2026-12-20T23:25:50+11:00`
- **Verdict:** `PASS`

## Summary

The painted/hybrid illustration pipeline is complete, well-tested, and cleanly retires the legacy modular SVG production kit across all 11 reader views (`library`, `cover`, Story Pages 1–8, and `end`). Per the Large-diff volume strategy (`git diff --shortstat 5cea3299f61e3b80085a67a75695722e5be87a09..HEAD -- . ':!conductor'`), the review inspected each phase checkpoint diff plus cross-phase integration. Round 1 found no Critical/High defects and five findings (F1–F5: Medium fallback motion teardown and Page 4 hotspot anchor; Low contact-sheet escaping, duplicate wrapper attribute, and doc/ledger wording). Phase R1 resolved all five at root cause (`adfd93e`; independently verified `pnpm verify:full`). Round 2 delta re-review confirmed F1–F5 resolved and raised one new Medium test-only finding (F6: Playwright serializes `Animation` objects as `{}`, making the new F1 `playState` assertion vacuous). F6 was fixed via the trivial-fix fast path by mapping `playState` inside `page.evaluate(...)` and the full gate re-ran green on the final tree (36 files / 567 unit tests, 332 E2E passed / 4 expected WebKit skips, 28 visual). Build-time AI provenance (Antigravity image-generator / Nano Banana Gemini for approved Story Page 3 and Page 7 spike anchors; local Qwen-Image 2.1 GGUF via ComfyUI for the recomposed Cover and remaining 8 views; no runtime AI calls; zero external links) is accurately and consistently disclosed across `stories/tortoise-and-hare/art.json`, `src/lib/grown-ups/data.ts`, `docs/art/painted-art.md`, `docs/grown-ups.md`, `docs/dependency-licenses.md`, and Conductor docs. Human final-art approval (AC-12) was granted at the tower merge gate on 2026-12-21 (approver: `user`, PR #18 head `371d54a9`) with the 79-file deterministic review pack committed; see `verification/final-art-approval.md`. No open findings remain.

## Verification

All configured layers were last executed by the primary on the final R2 code tree (`verification/phase-R2.md`: `pnpm verify:full` exit 0; 36 files / 567 tests, coverage 90.6/85.38/90.37/90.7, `validate:assets` 8/8, `optimize:art:check` 11/11, `check:docs` 0 issues, build OK, E2E 332 passed / 4 expected WebKit skips / 0 failed including axe clean and non-vacuous fallback animation-state checks, visual 28/28). R1's independent full-gate run on `adfd93e` is in `verification/phase-R1.md`; earlier phases' freshness-reused results are recorded in `verification/integrated.md`. Reviewer additionally verified built WebP totals (`1,819,264` bytes across 11 files; max `189,494` bytes), 11 PNG masters, 79 review-pack files, and `dist/assets` gzip sizes read-only.

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| static (format, lint, typecheck) | `pnpm format:check && pnpm lint && pnpm check` (inside `pnpm verify`) | pass | Final R2 full gate in `verification/phase-R2.md`: 188 files formatted, oxlint 0 errors, `svelte-check` 0 errors / 0 warnings. |
| unit + coverage | `pnpm test:coverage` (inside `pnpm verify`) | pass | Final R2 full gate: 36 files, 567 tests passed; statements 90.6%, branches 85.38%, functions 90.37%, lines 90.7% (all >= 80%). |
| asset | `pnpm validate:assets && pnpm optimize:art:check` (inside `pnpm verify`) | pass | Final R2 full gate: 8/8 checks OK (`painted-art` with `requireComplete: true`); 11/11 painted WebPs byte-identical to PNG masters (`1,819,264` bytes total, max `189,494` bytes). |
| content | `pnpm validate:content` (inside `pnpm verify`) | pass | Final R2 full gate: 1 story manifest validated. |
| docs | `pnpm check:docs` (inside `pnpm verify`) | pass | Final R2 full gate: 33 Markdown files, 342 internal links/anchors, 0 issues. |
| build | `pnpm build` (inside `pnpm verify`) | pass | Final R2 full gate: `index.html` 0.66 kB (no inline scenes), JS `98.07` kB gzip (<= 100 KB), CSS `7.41` kB gzip (<= 30 KB), Workbox precache 25 entries (~2,243.83 KiB incl. all 11 painted WebPs). |
| e2e + a11y | `pnpm test:e2e` (Chromium + WebKit, axe-core) | pass | Final R2 full gate: 336 tests — 332 passed, 4 expected WebKit skips (Chromium-only SW/offline tests), 0 failed; axe 0 serious/critical across all reader + `/grown-ups` views and states; fallback zero-running-animations assertion now reads `playState` inside the browser. |
| visual | `pnpm test:visual` (Chromium) | pass | Final R2 full gate: 28/28 passed against 42 baselines (including 4 refreshed Page 4 baselines). |
| full gate | `pnpm verify:full` | pass | Final R2 full gate (`verification/phase-R2.md`); R1 full gate (`verification/phase-R1.md`); earlier phases (`verification/phase-3.md`, `verification/integrated.md`). |

## Requirements

| ID | Implemented by | Verified by | Status |
| --- | --- | --- | --- |
| FR-1 | P2.T1, P2.T2 | `tests/unit/painted-views.test.ts`, `tests/e2e/reader-painted-views.spec.ts`, `tests/e2e/grown-ups.spec.ts` | covered |
| FR-2 | P1.T1, P2.T2 | `tests/unit/painted-art-manifest.test.ts`, `tests/unit/painted-art-assets.test.ts`, `tools/assets/validate-assets.ts` | covered |
| FR-3 | P1.T2 | `tools/assets/optimize-painted-art.ts`, `tests/unit/painted-art-assets.test.ts`, `pnpm optimize:art:check` | covered |
| FR-4 | P1.T3, R1.T1, R2 | `tests/unit/painted-stage.test.ts`, `tests/e2e/reader-painted-views.spec.ts` (non-vacuous browser-side `playState` assertion), `verification/phase-R1.md`, `verification/phase-R2.md` | covered |
| FR-5 | P1.T3, P3.T1 | `tests/unit/painted-stage.test.ts`, `tests/e2e/reader-motion.spec.ts`, `tests/e2e/reader-painted-views.spec.ts`, `tests/e2e/reader-accessibility.spec.ts` | covered |
| FR-6 | P1.T4, P2.T2, R1.T2 | `tests/unit/painted-hotspot.test.ts`, `tests/unit/painted-views.test.ts`, `tests/unit/painted-art-manifest.test.ts`, `tests/e2e/reader-painted-views.spec.ts`, `tests/e2e/reader-accessibility.spec.ts` (primary-tablet anchor displacement guard) | covered |
| FR-7 | P2.T1, P2.T3 | `tests/e2e/painted-cover.spec.ts` (Chromium + WebKit), cover review renders | covered |
| FR-8 | P2.T2 | `tests/unit/painted-views.test.ts`, `tests/unit/reader-library-render.test.ts`, `tests/e2e/reader-painted-views.spec.ts`, `tests/e2e/reader-shell.spec.ts` | covered |
| FR-9 | P3.T1 | `tests/unit/reader-shell-discipline.test.ts`, `tests/e2e/deploy-artifacts.spec.ts`, `tests/e2e/reader-painted-views.spec.ts`, `tests/unit/check-docs.test.ts` | covered |
| FR-10 | P3.T2 | `vite.config.ts`, `tests/e2e/pwa.spec.ts`, `tests/e2e/deploy-artifacts.spec.ts` | covered |
| FR-11 | P2.T2, P3.T4, R1.T5 | `stories/tortoise-and-hare/art.json`, `tests/unit/grown-ups-data.test.ts`, `tests/unit/check-docs.test.ts`, `tests/e2e/grown-ups.spec.ts` | covered |
| FR-12 | P1.T5, P2.T4, P3.T1, R1.T3 | `tools/assets/render-painted-review.ts`, `tests/unit/painted-review-plan.test.ts`, committed review pack (`contact-sheet.html` escaped `&amp;&amp;`) | covered |
| FR-13 | P3.T3, P3.T4, P3.T5 | `verification/phase-3.md`, `verification/integrated.md` (`pnpm verify:full`, coverage >= 80%) | covered |
| NFR-1 | P1.T2, P2.T2, P3.T2 | `tools/assets/validate-assets.ts`, `tests/e2e/deploy-artifacts.spec.ts`, `tests/unit/painted-stage.test.ts` | covered |
| NFR-2 | P1.T3, P2.T3, P3.T3 | `tests/e2e/reader-accessibility.spec.ts`, `tests/e2e/painted-cover.spec.ts`, `tests/e2e/reader-painted-views.spec.ts` | covered |
| NFR-3 | P2.T3, P3.T3 | `pnpm test:e2e` across Chromium & WebKit at 1280x800, 1024x768, 768x1024, 390x844 | covered |
| NFR-4 | P1.T1, P1.T2, P3.T4 | `tests/unit/painted-art-assets.test.ts`, `pnpm optimize:art:check`, `tests/unit/reader-shell-discipline.test.ts`, `tests/e2e/reader-painted-views.spec.ts` | covered |
| NFR-5 | P3.T1, P3.T5 | `verification/integrated.md`, `tests/unit/reader-shell-discipline.test.ts`, `tests/unit/check-docs.test.ts` | covered |
| NFR-6 | P3.T4 | `tests/unit/grown-ups-data.test.ts`, `tests/e2e/grown-ups.spec.ts`, `tests/e2e/deploy-artifacts.spec.ts` | covered |
| AC-1 | P2.T1, P2.T2 | `tests/unit/painted-views.test.ts`, `tests/e2e/reader-painted-views.spec.ts` | covered |
| AC-2 | P1.T1, P1.T2 | `tests/unit/painted-art-manifest.test.ts`, `tests/unit/painted-art-assets.test.ts` | covered |
| AC-3 | P1.T2 | `tests/unit/painted-art-assets.test.ts`, `pnpm optimize:art:check` in `pnpm verify` | covered |
| AC-4 | P1.T3, R1.T1, R2 | `tests/unit/painted-stage.test.ts`, `tests/e2e/reader-painted-views.spec.ts` (browser-side `playState` states checked for zero running animations after error and after pointermove) | covered |
| AC-5 | P1.T3, P3.T3 | `tests/unit/painted-stage.test.ts`, `tests/e2e/reader-painted-views.spec.ts`, `tests/e2e/reader-motion.spec.ts`, `tests/e2e/reader-accessibility.spec.ts` | covered |
| AC-6 | P1.T4, P2.T2, R1.T2 | `tests/unit/painted-hotspot.test.ts`, `tests/e2e/reader-painted-views.spec.ts`, `tests/e2e/reader-accessibility.spec.ts` | covered |
| AC-7 | P2.T3 | `tests/e2e/painted-cover.spec.ts`, cover review renders (`1280x800` & `1024x768`) | covered |
| AC-8 | P2.T2 | `tests/unit/painted-views.test.ts`, `tests/unit/reader-library-render.test.ts`, `tests/e2e/reader-painted-views.spec.ts` | covered |
| AC-9 | P3.T1 | `index.html`, `tests/unit/reader-shell-discipline.test.ts`, `tests/e2e/deploy-artifacts.spec.ts`, `tests/unit/check-docs.test.ts` | covered |
| AC-10 | P3.T2 | `tests/e2e/pwa.spec.ts`, `tests/e2e/deploy-artifacts.spec.ts` | covered |
| AC-11 | P3.T4 | `tests/unit/grown-ups-data.test.ts`, `tests/unit/grown-ups-view.test.ts`, `tests/e2e/grown-ups.spec.ts` | covered |
| AC-12 | P2.T4, P3.T1 | `verification/review-renders/contact-sheet.png`, 76 WebPs + `manifest.json` + `verification/phase-2.md` + `verification/final-art-approval.md` | covered (pack generated + committed; human final-art approval granted 2026-12-21 by `user` at the tower merge gate for PR #18 head `371d54a9`) |
| AC-13 | P3.T3, P3.T5 | `verification/phase-3.md`, `verification/integrated.md` | covered |

## Findings

### Critical

- none

### High

- none

### Medium

- none open. **F1 resolved** in R1 (`adfd93e`): `PaintedStage.svelte` passes `calm: calm || failed` to the motion action and sets `data-painted-calm` from `calm || failed`, stopping drift/pointer animations and freezing overlays on image error; unit source assertions and E2E browser-side `playState` assertions cover it (F6 resolved in R2). **F2 resolved** in R1: Page 4 `oak-leaves-above-hare` anchor moved to `(1050, 230)` (manifest tests, primary-tablet displacement guard, refreshed Page 4 baselines/review renders confirm cue/response on the canopy above Hare). **F6 resolved** in R2: `tests/e2e/reader-painted-views.spec.ts` maps `animation.playState` inside `page.evaluate(...)` so the zero-running-animations assertion is non-vacuous; full gate green.

### Low

- none open. **F3 resolved** in R1 (`render-painted-review.ts` uses `replaceAll('&','&amp;')`, unit test added, regenerated `contact-sheet.html` contains `&amp;&amp;`). **F4 resolved** in R1 (`data-painted-stage` removed from `StoryPageView` `.reader-stage`; unit/E2E single-stage assertions updated). **F5 resolved** in R1 (`docs/dependency-licenses.md` duplicate "AI" wording fixed; `src/lib/grown-ups/data.ts` Zod summary now covers story, art and narration manifests).

## Overrides

- none

## Plan compliance

- **Phases and tasks:** All 3 phases (`Phase 1` @ `6c5f4b6`, `Phase 2` @ `2286c44`, `Phase 3` @ `8dd771e`) and Phase R1 (`adfd93e`) have `Result: verified`, checkpoints, and committed evidence files (`verification/phase-1.md`, `phase-2.md`, `phase-3.md`, `phase-R1.md`, `integrated.md`), plus R2 trivial-fix evidence `verification/phase-R2.md`. All 46/46 implementation tasks and all R1 review-fix tasks in `plan.md` are marked `[x]` and implemented. P2.T4.2 recorded human final-art approval as pending at the tower merge gate during implementation; the human approval was subsequently granted on 2026-12-21 for PR #18 head `371d54a9` and is recorded in `verification/final-art-approval.md` and `verification/phase-2.md`.
- **Documented deviations assessment:**
  - `pnpm-lock.yaml` (Phases 1 & 3): necessary lockfile updates for exact-pinned `sharp` `0.35.6` addition and `svgo` removal — acceptable, no defect.
  - `docs/reader-shell.md` & `src/lib/reader/painted-art.ts` (Phase 2): fixing the stale review-render link and switching the fail-closed loader to `{ requireComplete: true }` — minimal and necessary, no defect.
  - `.oxfmtrc.json` & `src/lib/motion/{index.ts,rig.ts}` (Phase 3): removing obsolete `docs/art/gallery/**` ignore and retiring legacy SVG rig motion wiring per P3.T1.1 — minimal and directly required, no defect.
  - `conductor/{product,product-guidelines,tech-stack,workflow}.md` and `verification/review-renders/**`: explicitly authorized by Phase 2/3 `Touches`, P2.T4.1, and P3.T4.1 — no defect.

## Out of scope

- **Human final-art review items for merge gate (AC-12) — resolved by approval:**
  - Story Page 2 (`1024x768`) and Story Page 6 (`1024x768`) 4:3 edge-crop observations already recorded in `verification/phase-2.md`.
  - Library card thumbnail (`verification/review-renders/tortoise-and-hare-library-1280x800.webp`): portrait `object-position: center` crop of the recomposed 16:10 cover centers Tortoise while partially cropping Hare at the card's right edge — art-direction preference for the human merge-gate reviewer (if desired later, `object-position` override on `.library-card__cover .painted-stage__image` can frame both characters).
  - Human final-art approval was granted by `user` on 2026-12-21 at the tower merge gate for PR #18 head `371d54a9`, accepting these observations as-is (`verification/final-art-approval.md`).
- Pre-existing inline style `style="position: relative; z-index: 1;"` on `.library-card__label` in `LibraryView.svelte:71` (untouched by this track's diff).
- Offline narration/ambience/music precaching (RM-16) and full WCAG 2.2 AA audit/remediation (RM-17).

## Debt

- none.

## Doc sync

`none` — no further product/spec/tech-stack/guideline documentation changes were required after review fixes; F5's licence/ledger wording fixes were already applied in R1 (`adfd93e`) and the post-review doc sync confirmed docs remain in sync.

## Merge-gate rework (2026-12-21)

- Tower human merge-gate decision requested two rework fixes before merge: archive review-render doc/tool paths and Page 7 daisy-basket hotspot alignment (`365, 920` anchor; new normal/calm Chromium+WebKit E2E regression check; refreshed Page 7 baselines and 79-file review pack). All art observations (Page 2/6 edge crops, library card crop, Pages 1/2/5 Tortoise/panel overlap) were accepted as-is; no masters/WebPs changed.
- Final `pnpm verify:full` on the rework tree: exit 0 (567 unit tests; 338 E2E tests: 334 passed, 4 expected WebKit skips; visual 28/28; axe clean; `check:docs` 0 issues). Details: `verification/merge-gate-rework.md`. Verdict remains **PASS**.
- Follow-up merge-gate rework (2026-12-21): added committed upstream generation method record `docs/art/painted-art-generation.md`, machine-readable prompts/settings/hash inventory `docs/art/painted-art-generation-prompts.json`, ComfyUI workflow examples and archive evidence `verification/art-generation-method.md`; cross-linked from `docs/art/painted-art.md`, README, fidelity checklist and asset conventions; added `tests/unit/painted-art-generation-record.test.ts` sync/hash guard. No masters, WebPs or accepted visuals changed; `pnpm check:docs` and `pnpm verify:full` pass.
- Human final-art approval (2026-12-21): approver `user` approved all 11 views at the tower merge gate for PR #18 head `371d54a9` (`371d54a93cbb15c97a004d999da7117596c3baf8`), accepting the noted Page 2/Page 6 edge crops and library card crop as-is. Recorded in `verification/final-art-approval.md`; AC-12 closed. Verdict remains **PASS**.

## History

| Round | Verdict | Critical | High | Medium | Low | Fixed |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | PASS WITH FINDINGS | 0 | 0 | 2 | 3 | 0 |
| 2 (delta) | PASS WITH FINDINGS | 0 | 0 | 1 | 0 | 5 |
| 2 (fix) | PASS | 0 | 0 | 0 | 0 | 1 |
