# Integrated Verification — Painted/Hybrid Book Art Rework

- **Track:** `20261220-painted-book-art-rework` — Replace inline SVG production art with a painted/hybrid illustration pipeline across all reader views
- **Date:** 2026-12-20
- **Branch:** `feat/20261220-painted-book-art-rework`
- **Final phase checkpoint:** `8dd771e` (Phase 3 squashed commit; Phase 3 primary verification ran on this exact code tree)
- **Integrated verification commit:** this file
- **Result:** pass

## Freshness reuse

Per `conductor-implement` §5, the Phase 3 primary verification (`pnpm verify:full`) passed on the exact same non-`conductor/` code tree as the final phase checkpoint `8dd771e`; after the Phase 3 plan/metadata state commit, `git diff --name-only 8dd771e..HEAD -- . ':!conductor'` is empty. All configured Verification Strategy layers were therefore reused from Phase 3's primary verification (`verification/phase-3.md#primary-verification`) without duplicating the full-suite run.

| Layer | Command | Reused from | Exit | Summary |
| --- | --- | --- | --- | --- |
| static | `pnpm verify` (`format:check`, `lint`, `check`, `build`) | Phase 3 primary @ `8dd771e` | 0 | format 188 files; oxlint pre-existing warnings only; svelte-check 0 errors/0 warnings; build OK — `index.html` 0.66 kB (no inline production scenes), JS 98.08 kB gzip, CSS 7.41 kB gzip, Workbox precache 25 entries / 2,243.88 KiB including all 11 painted WebPs. |
| unit | `pnpm test:coverage` (inside `pnpm verify`) | Phase 3 primary @ `8dd771e` | 0 | 36 files, 566 tests passed; coverage 90.43% statements / 85.27% branches / 89.58% functions / 90.56% lines (≥ 80% gate). |
| asset | `pnpm validate:assets` + `pnpm optimize:art:check` | Phase 3 primary @ `8dd771e` | 0 | 8/8 checks OK (tokens, art-tokens, art-plates static docs, painted-art complete 11 scenes + anchors + budgets, manifest, icons, fonts, licenses); 11/11 painted WebPs byte-identical to masters (1,819,264 bytes total, largest 189,494 ≤ 450 KB, total ≤ 4.5 MB). |
| content | `pnpm validate:content` | Phase 3 primary @ `8dd771e` | 0 | 1 story manifest validated. |
| docs | `pnpm check:docs` | Phase 3 primary @ `8dd771e` | 0 | 33 Markdown files, 342 internal links/anchors, 0 issues. |
| e2e + a11y | `pnpm test:e2e` (Playwright Chromium + WebKit, axe-core) | Phase 3 primary @ `8dd771e` | 0 | 336 tests: 332 passed, 4 expected Chromium-only WebKit skips, 0 failed. All 11 painted views render from WebPs with no legacy SVG production markup/external requests; hotspot pointer/keyboard/calm/fallback journeys pass; offline deep links for all 11 views render from precache with network disabled; axe zero critical/serious across reader and grown-ups views in normal/calm/hotspot/narration states; 1280×800, 1024×768 and 390×844 layouts overflow-free with 64 px targets; deploy budgets and audio precache deferred (RM-16) asserted. |
| visual | `pnpm test:visual` (Playwright Chromium) | Phase 3 primary @ `8dd771e` | 0 | 28/28 visual tests passed against 42 deliberately regenerated Linux-canonical painted baselines (library, cover, Story Pages 1–8 rest/hotspot/highlight/Sound-off normal+calm, end, grown-ups). |
| full gate | `pnpm verify:full` | Phase 3 primary @ `8dd771e` | 0 | End-to-end pass of all configured layers. |

## Acceptance / Definition of Done summary

- All three phases are `verified` with checkpoints `6c5f4b6`, `2286c44`, `8dd771e` and committed evidence files.
- Integrated verification on the track branch passes (`pnpm verify:full` exit 0); every configured layer was executed on the final code tree.
- All FR-1..FR-13, NFR-1..NFR-6 and AC-1..AC-13 criteria are covered in the phase evidence; the sole human-only gate is **final-art approval**, recorded as pending human approval at the tower merge gate (contact sheet + 76 review renders committed under `verification/review-renders/`, preview steps in `verification/phase-2.md`), consistent with the RM-13 precedent.
- Legacy SVG production kit/scenes/rigs/inline templates/tools/tests/docs fully retired with no dead references; painted WebPs are built and precached offline; docs, provenance and `/grown-ups` licence ledger are synchronized with zero external links.

## Notes

- Freshness reuse validated by `git diff --name-only 8dd771e..HEAD -- . ':!conductor'` returning empty after the Phase 3 state commit.
- Independent primary execution of `pnpm verify:full` (exit 0) confirmed the Phase 3 report's numbers before acceptance.

## Review-fix addendum (R1 / R2)

- **Phase R1 (`adfd93e`)**: resolved Review Round 1 findings F1–F5 (painted error-fallback motion teardown, Story Page 4 anchor on the oak canopy + displacement guard, contact-sheet `&&` escaping, single `data-painted-stage` element, dependency-licence/Zod wording) with refreshed Page 4 baselines and regenerated 79-artifact review pack. Independent primary `pnpm verify:full` passed on `adfd93e` (36 files / 567 tests, coverage 90.6 / 85.38 / 90.37 / 90.7, 11/11 WebP parity, 332 E2E passed / 4 expected WebKit skips / 0 failed, 28/28 visual); see `verification/phase-R1.md`.
- **Delta re-review Round 2** confirmed F1–F5 resolved and raised one new Medium test-only finding **F6** (Playwright serializes DOM `Animation` objects as `{}`, making the new `playState` assertion vacuous). Fixed via the trivial-fix fast path in `tests/e2e/reader-painted-views.spec.ts` by mapping `playState` inside `page.evaluate(...)`.
- **Final R2 full gate (primary, on the final tree):** `pnpm verify:full` exit 0 — format 188 files; oxlint 0 errors (pre-existing warnings only); svelte-check 0/0; Vitest 36 files / 567 tests passed with coverage 90.6% statements / 85.38% branches / 90.37% functions / 90.7% lines; `validate:assets` 8/8; `optimize:art:check` 11/11; `validate:content`; `check:docs` 33 files / 342 links / 0 issues; build OK (`index.html` 0.66 kB, JS 98.07 kB gzip, CSS 7.41 kB gzip, Workbox precache 25 entries / 2,243.83 KiB); E2E Chromium + WebKit 332 passed / 4 expected WebKit skips / 0 failed including axe zero serious/critical and non-vacuous fallback animation-state checks; visual 28/28 passed. Evidence: `verification/phase-R2.md`. Final review verdict: **PASS** (`review.md`).

## Merge-gate rework addendum (2026-12-21)

- After human merge-gate review, the tower issued a rework decision: (1) fix stale review-render doc links to the archived review pack and review-tool output path, (2) fix Story Page 7 hotspot positioning so cue/response land on the painted daisy basket at 1280×800 and 1024×768 in normal and calm modes with an automated regression check and refreshed baselines/review pack; other art observations accepted as-is.
- Fixes: archive-path doc links updated across README/docs/tech-stack; `PAINTED_REVIEW_DIR` moved to the archived review-renders folder; `tests/unit/check-docs.test.ts` now guards against stale track paths and `tests/unit/painted-review-plan.test.ts` expects the archived path; Page 7 anchor changed from `(375, 840)` to `(365, 920)` inside the painted basket bounds and clear of calm-mode panel avoidance; unit manifest expectations, a new Chromium+WebKit E2E regression test (both tablet sizes, normal + calm), four Page 7 visual baselines and the 79-file review pack were updated/regenerated. No masters/WebPs changed.
- **Final merge-gate rework full gate (primary, on final tree):** `pnpm verify:full` exit 0 — format 188 files; oxlint 0 errors (pre-existing warnings only); svelte-check 0/0; Vitest 36 files / 567 tests passed with coverage 90.6 / 85.38 / 90.37 / 90.7; `validate:assets` 8/8; `optimize:art:check` 11/11; `validate:content`; `check:docs` 33 files / 342 links / 0 issues; build OK (`index.html` 0.66 kB, JS 98.07 kB gzip, CSS 7.41 kB gzip, Workbox precache 25 entries / 2,243.83 KiB); E2E Chromium + WebKit 338 tests: 334 passed, 4 expected WebKit skips, 0 failed including axe zero serious/critical and the new Page 7 daisy-basket regression check; visual 28/28 passed. Evidence: `verification/merge-gate-rework.md`.
