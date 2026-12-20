# Review: Replace inline SVG production art with a painted/hybrid illustration pipeline across all reader views

- **Track:** `20261220-painted-book-art-rework`
- **Type:** `feature`
- **Branch:** `feat/20261220-painted-book-art-rework`
- **Range:** `5cea3299f61e3b80085a67a75695722e5be87a09..3b54624`
- **Date:** `2026-12-20T22:51:21+11:00`
- **Verdict:** `PASS WITH FINDINGS`

## Summary

The painted/hybrid illustration pipeline is complete, well-tested, and cleanly retires the legacy modular SVG production kit across all 11 reader views (`library`, `cover`, Story Pages 1–8, and `end`). Per the Large-diff volume strategy (`git diff --shortstat 5cea3299f61e3b80085a67a75695722e5be87a09..HEAD -- . ':!conductor'`: **219 files changed, 7,389 insertions(+), 18,624 deletions(-)**), this review inspected each phase checkpoint diff (`05b571b..6c5f4b6`, `10912fc..2286c44`, `6f0b50b..8dd771e`) plus the cross-phase integration diff (`5cea329..HEAD`), excluding generated review-render binaries, visual baseline PNGs, lockfile noise, and binary masters/WebPs unless their source changed. Freshness reuse is valid: `verification/integrated.md` (commit `3b54624`, reusing Phase 3 primary verification at `8dd771e`) passed `pnpm verify:full` on the exact current non-`conductor/` tree (`git diff --name-only 8dd771e..HEAD -- . ':!conductor'` and `git diff --name-only 3b54624..HEAD -- . ':!conductor'` are both empty).

No Critical or High defects were found. Build-time AI provenance (Antigravity image-generator / Nano Banana Gemini for approved Story Page 3 and Page 7 spike anchors; local Qwen-Image 2.1 GGUF via ComfyUI for the recomposed Cover and remaining 8 views; no runtime AI calls; zero external links) is accurately and consistently disclosed across `stories/tortoise-and-hare/art.json`, `src/lib/grown-ups/data.ts`, `docs/art/painted-art.md`, `docs/grown-ups.md`, `docs/dependency-licenses.md`, and Conductor docs. Human final-art approval (AC-12) is intentionally left pending at the tower merge gate with the 79-file deterministic review pack committed. Two Medium findings (detached-node animation on painted image-error fallback; Story Page 4 hotspot anchor coordinates causing avoidance onto the grass instead of the oak canopy) and three Low findings (single-`&` HTML escaping in `contact-sheet.html`, duplicated `data-painted-stage` attribute semantics in `StoryPageView.svelte`, and minor doc/ledger wording nits) are reported below.

## Verification

All configured layers are freshness-reused from `verification/integrated.md` (`3b54624`) and `verification/phase-3.md` (`8dd771e`); zero non-`conductor/` files changed after `8dd771e`. Reviewer additionally verified built WebP totals (`1,819,264` bytes across 11 files; max `189,494` bytes), 11 PNG masters, 79 review-pack files, and `dist/assets` gzip sizes (`97,477` bytes JS / `7,395` bytes CSS) read-only.

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| static (format, lint, typecheck) | `pnpm format:check && pnpm lint && pnpm check` (inside `pnpm verify`) | pass | Freshness-reused @ `8dd771e` via `verification/integrated.md`: 188 files formatted, oxlint 0 errors, `svelte-check` 0 errors / 0 warnings. |
| unit + coverage | `pnpm test:coverage` (inside `pnpm verify`) | pass | Freshness-reused @ `8dd771e`: 36 files, 566 tests passed; statements 90.43%, branches 85.27%, functions 89.58%, lines 90.56% (all >= 80%). |
| asset | `pnpm validate:assets && pnpm optimize:art:check` (inside `pnpm verify`) | pass | Freshness-reused @ `8dd771e`: 8/8 checks OK (`painted-art` with `requireComplete: true`); 11/11 painted WebPs byte-identical to PNG masters (`1,819,264` bytes total, max `189,494` bytes). |
| content | `pnpm validate:content` (inside `pnpm verify`) | pass | Freshness-reused @ `8dd771e`: 1 story manifest validated. |
| docs | `pnpm check:docs` (inside `pnpm verify`) | pass | Freshness-reused @ `8dd771e`: 33 Markdown files, 342 internal links/anchors, 0 issues. |
| build | `pnpm build` (inside `pnpm verify`) | pass | Freshness-reused @ `8dd771e`: `index.html` 0.66 kB (no inline scenes), JS `97,477` B gzip (`95.19` KiB <= 100 KB), CSS `7,395` B gzip (`7.22` KiB <= 30 KB), Workbox precache 25 entries (~2,243.88 KiB incl. all 11 painted WebPs). |
| e2e + a11y | `pnpm test:e2e` (Chromium + WebKit, axe-core) | pass | Freshness-reused @ `8dd771e`: 336 tests — 332 passed, 4 expected WebKit skips (Chromium-only SW/offline tests), 0 failed; axe 0 serious/critical across all reader + `/grown-ups` views and states. |
| visual | `pnpm test:visual` (Chromium) | pass | Freshness-reused @ `8dd771e`: 28/28 passed against 42 refreshed Linux-canonical baselines. |
| full gate | `pnpm verify:full` | pass | Freshness-reused @ `8dd771e` (`verification/phase-3.md`, `verification/integrated.md`). |

## Requirements

| ID | Implemented by | Verified by | Status |
| --- | --- | --- | --- |
| FR-1 | P2.T1, P2.T2 | `tests/unit/painted-views.test.ts`, `tests/e2e/reader-painted-views.spec.ts`, `tests/e2e/grown-ups.spec.ts` | covered |
| FR-2 | P1.T1, P2.T2 | `tests/unit/painted-art-manifest.test.ts`, `tests/unit/painted-art-assets.test.ts`, `tools/assets/validate-assets.ts` | covered |
| FR-3 | P1.T2 | `tools/assets/optimize-painted-art.ts`, `tests/unit/painted-art-assets.test.ts`, `pnpm optimize:art:check` | covered |
| FR-4 | P1.T3 | `tests/unit/painted-stage.test.ts`, `tests/e2e/reader-painted-views.spec.ts` (see F1 on error-fallback motion teardown) | partial |
| FR-5 | P1.T3, P3.T1 | `tests/unit/painted-stage.test.ts`, `tests/e2e/reader-motion.spec.ts`, `tests/e2e/reader-painted-views.spec.ts`, `tests/e2e/reader-accessibility.spec.ts` | covered |
| FR-6 | P1.T4, P2.T2 | `tests/unit/painted-hotspot.test.ts`, `tests/unit/painted-views.test.ts`, `tests/e2e/reader-painted-views.spec.ts`, `tests/e2e/reader-accessibility.spec.ts` (see F2 on Page 4 anchor placement) | partial |
| FR-7 | P2.T1, P2.T3 | `tests/e2e/painted-cover.spec.ts` (Chromium + WebKit), cover review renders | covered |
| FR-8 | P2.T2 | `tests/unit/painted-views.test.ts`, `tests/unit/reader-library-render.test.ts`, `tests/e2e/reader-painted-views.spec.ts`, `tests/e2e/reader-shell.spec.ts` | covered |
| FR-9 | P3.T1 | `tests/unit/reader-shell-discipline.test.ts`, `tests/e2e/deploy-artifacts.spec.ts`, `tests/e2e/reader-painted-views.spec.ts`, `tests/unit/check-docs.test.ts` | covered |
| FR-10 | P3.T2 | `vite.config.ts`, `tests/e2e/pwa.spec.ts`, `tests/e2e/deploy-artifacts.spec.ts` | covered |
| FR-11 | P2.T2, P3.T4 | `stories/tortoise-and-hare/art.json`, `tests/unit/grown-ups-data.test.ts`, `tests/unit/check-docs.test.ts`, `tests/e2e/grown-ups.spec.ts` (minor copy nits F5) | covered |
| FR-12 | P1.T5, P2.T4, P3.T1 | `tools/assets/render-painted-review.ts`, `tests/unit/painted-review-plan.test.ts`, committed review pack (minor HTML escaping nit F3) | covered |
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
| AC-4 | P1.T3 | `tests/unit/painted-stage.test.ts`, `tests/e2e/reader-painted-views.spec.ts` (see F1) | partial |
| AC-5 | P1.T3, P3.T3 | `tests/unit/painted-stage.test.ts`, `tests/e2e/reader-painted-views.spec.ts`, `tests/e2e/reader-motion.spec.ts`, `tests/e2e/reader-accessibility.spec.ts` | covered |
| AC-6 | P1.T4, P2.T2 | `tests/unit/painted-hotspot.test.ts`, `tests/e2e/reader-painted-views.spec.ts`, `tests/e2e/reader-accessibility.spec.ts` (see F2) | partial |
| AC-7 | P2.T3 | `tests/e2e/painted-cover.spec.ts`, cover review renders (`1280x800` & `1024x768`) | covered |
| AC-8 | P2.T2 | `tests/unit/painted-views.test.ts`, `tests/unit/reader-library-render.test.ts`, `tests/e2e/reader-painted-views.spec.ts` | covered |
| AC-9 | P3.T1 | `index.html`, `tests/unit/reader-shell-discipline.test.ts`, `tests/e2e/deploy-artifacts.spec.ts`, `tests/unit/check-docs.test.ts` | covered |
| AC-10 | P3.T2 | `tests/e2e/pwa.spec.ts`, `tests/e2e/deploy-artifacts.spec.ts` | covered |
| AC-11 | P3.T4 | `tests/unit/grown-ups-data.test.ts`, `tests/unit/grown-ups-view.test.ts`, `tests/e2e/grown-ups.spec.ts` | covered |
| AC-12 | P2.T4, P3.T1 | `verification/review-renders/contact-sheet.png`, 76 WebPs + `manifest.json` + `verification/phase-2.md` | partial (pack generated + committed; human final-art approval intentionally pending at merge gate per `workflow.md` manual exception — not a code defect) |
| AC-13 | P3.T3, P3.T5 | `verification/phase-3.md`, `verification/integrated.md` | covered |

## Findings

### Critical

- none

### High

- none

### Medium

- **F1 — Painted motion controller keeps animating detached DOM nodes after image-error fallback**
  - **File:** `src/components/reader/PaintedStage.svelte:32`
  - **What:** `use:paintedStageMotion={{ calm }}` stays mounted on `.painted-stage` when `onerror` sets `failed = true` and Svelte unmounts `[data-painted-parallax]` / `[data-painted-drift]` in favor of `.painted-stage__fallback`. Because `failed` is not passed into the action, `createPaintedStageMotion` never stops its infinite WAAPI `driftControls` on the detached `driftTarget` and continues scheduling `requestAnimationFrame` + `animate()` calls on the detached `pointerTarget` on every `pointermove`.
  - **Why:** On a real image load failure, the calm token/paper fallback leaks an active infinite WAAPI animation and executes per-frame pointer animations against detached nodes until route unmount.
  - **Fix:** Pass `use:paintedStageMotion={{ calm: calm || failed }}` in `PaintedStage.svelte:32` (and optionally pause decorative overlays with `data-painted-calm={calm || failed ? 'true' : 'false'}` if fallback should be fully still) so entering the error fallback immediately stops drift, cancels pending frames, and clears pointer motion.
  - **Requirement:** FR-4, AC-4
  - **Test gap:** Add a unit or E2E assertion in `tests/e2e/reader-painted-views.spec.ts` (inside the image-error fallback test) verifying zero running animations on the stage after image error.

- **F2 — Story Page 4 hotspot anchor collides with topbar/panel clearance at both tablet viewports**
  - **File:** `stories/tortoise-and-hare/art.json:103`
  - **What:** The `oak-leaves-above-hare` hotspot anchor is set to `"x": 780, "y": 160`, which lies inside the 70 px avoidance clearance of `.reader-panel` and `.reader-topbar` at both `1280x800` and `1024x768`. Because `TapHotspot.svelte` places both the cue and response at the shifted `(cueStageX, cueStageY)` point, both the tap cue and the oak-leaves response are displaced all the way down onto the grass beside Tortoise's feet (visible in `verification/review-renders/tortoise-and-hare-page-4-1280x800-hotspot-activated.webp` and `...-page-4-1024x768.webp`), even though the painted oak canopy above Hare is unobstructed around `x: 1050, y: 230`.
  - **Why:** On both primary tablet sizes, the "Oak leaves above Hare" cue and oak-branch animation appear on the ground under the text panel rather than on the oak leaves above Hare.
  - **Fix:** Update `tortoise-and-hare-page-4`'s `hotspot` coordinates in `art.json:103-104` to an unobstructed canopy point above Hare (e.g., `x: 1050, y: 230`, clearing `.reader-panel` and `.reader-topbar` by >= 70 px at both `1280x800` and `1024x768`), update the expected coordinates in `tests/unit/painted-art-manifest.test.ts:139` and `:421`, and refresh Page 4 visual baselines and review renders.
  - **Requirement:** FR-6, AC-6
  - **Test gap:** `tests/e2e/reader-accessibility.spec.ts` asserts non-overlap with the panel/topbar but does not assert that primary tablet hotspot anchors avoid large displacement from their declared painted position.

### Low

- **F3 — Incomplete HTML escaping of `&&` in generated review contact sheet**
  - **File:** `tools/assets/render-painted-review.ts:304`
  - **What:** `PAINTED_REVIEW_COMMAND.replace('&', '&amp;')` replaces only the first `&` in `'pnpm build && pnpm review:art'`, emitting invalid HTML (`pnpm build &amp;& pnpm review:art`) in `verification/review-renders/contact-sheet.html:16`.
  - **Why:** Violates the HTML/CSS style guide validity requirement and leaves an unescaped ampersand in the committed HTML review sheet.
  - **Fix:** Replace `.replace('&', '&amp;')` with `.replaceAll('&', '&amp;')` (or a small HTML-escape helper) in `render-painted-review.ts:304` and regenerate `contact-sheet.html`.
  - **Requirement:** FR-12, AC-12
  - **Test gap:** `tests/unit/painted-review-plan.test.ts` does not test `buildPaintedReviewContactSheetHtml` escaping.

- **F4 — Overloaded `data-painted-stage` attribute on nested elements in `StoryPageView.svelte`**
  - **File:** `src/components/reader/StoryPageView.svelte:146`
  - **What:** `.reader-stage` sets `data-painted-stage={paintedScene !== null ? 'true' : 'false'}` while its child `<PaintedStage>` sets `data-painted-stage={scene.sceneKey}`. `LibraryView`, `CoverView`, and `EndView` do not put `data-painted-stage` on `.reader-stage`.
  - **Why:** Reusing the same attribute name with boolean vs. scene-key values on nested elements makes bare `[data-painted-stage]` queries match two elements on story pages and one on cover/end views.
  - **Fix:** Remove `data-painted-stage` from `.reader-stage` in `StoryPageView.svelte:146` (or rename it to `data-stage-painted`) and update the three wrapper assertions in `tests/unit/painted-stage.test.ts:616,635,647`.
  - **Requirement:** none
  - **Test gap:** none

- **F5 — Minor prose duplication in dependency licences doc and stale Zod provenance summary**
  - **File:** `docs/dependency-licenses.md:44`
  - **What:** `docs/dependency-licenses.md:44` reads `"AI-generated at build time with AI under human art direction"` (duplicated "AI"), and `src/lib/grown-ups/data.ts:119` still describes Zod as `'Used in the app to validate story and narration manifests'`, omitting painted art manifests (`art.json`).
  - **Why:** Minor accuracy/clarity nits in user-facing licence/provenance copy.
  - **Fix:** Change `"AI-generated at build time with AI"` to `"AI-generated at build time"` in `docs/dependency-licenses.md:44`, and update `src/lib/grown-ups/data.ts:119` to `'Used in the app to validate story, art and narration manifests'`.
  - **Requirement:** FR-11
  - **Test gap:** none

## Overrides

- none

## Plan compliance

- **Phases and tasks:** All 3 phases (`Phase 1` @ `6c5f4b6`, `Phase 2` @ `2286c44`, `Phase 3` @ `8dd771e`) have `Result: verified`, checkpoints, and committed evidence files (`verification/phase-1.md`, `phase-2.md`, `phase-3.md`), plus `verification/integrated.md` (`3b54624`). All 46/46 tasks in `plan.md` are marked `[x]` and implemented, with P2.T4.2 explicitly recording human final-art approval as pending at the tower merge gate rather than self-approving.
- **Documented deviations assessment:**
  - `pnpm-lock.yaml` (Phases 1 & 3): necessary lockfile updates for exact-pinned `sharp` `0.35.6` addition and `svgo` removal — acceptable, no defect.
  - `docs/reader-shell.md` & `src/lib/reader/painted-art.ts` (Phase 2): fixing the stale review-render link and switching the fail-closed loader to `{ requireComplete: true }` — minimal and necessary, no defect.
  - `.oxfmtrc.json` & `src/lib/motion/{index.ts,rig.ts}` (Phase 3): removing obsolete `docs/art/gallery/**` ignore and retiring legacy SVG rig motion wiring per P3.T1.1 — minimal and directly required, no defect.
  - `conductor/{product,product-guidelines,tech-stack,workflow}.md` and `verification/review-renders/**`: explicitly authorized by Phase 2/3 `Touches`, P2.T4.1, and P3.T4.1 — no defect.

## Out of scope

- **Human final-art review items for merge gate (AC-12):**
  - Story Page 2 (`1024x768`) and Story Page 6 (`1024x768`) 4:3 edge-crop observations already recorded in `verification/phase-2.md`.
  - Library card thumbnail (`verification/review-renders/tortoise-and-hare-library-1280x800.webp`): portrait `object-position: center` crop of the recomposed 16:10 cover centers Tortoise while partially cropping Hare at the card's right edge — art-direction preference for the human merge-gate reviewer (if desired later, `object-position` override on `.library-card__cover .painted-stage__image` can frame both characters).
- Pre-existing inline style `style="position: relative; z-index: 1;"` on `.library-card__label` in `LibraryView.svelte:71` (untouched by this track's diff).
- Offline narration/ambience/music precaching (RM-16) and full WCAG 2.2 AA audit/remediation (RM-17).

## Debt

- none (pending Review Lead disposition of F1–F5).

## Doc sync

`pending` — post-review documentation sync happens after review findings are resolved.

## History

| Round | Verdict | Critical | High | Medium | Low | Fixed |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | PASS WITH FINDINGS | 0 | 0 | 2 | 3 | 0 |
