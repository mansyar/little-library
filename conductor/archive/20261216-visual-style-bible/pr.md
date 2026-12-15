## Summary

Establishes Little Library's visual style foundation: a reusable gouache picture-book + paper-cut visual system, a *The Sunny Meadow Race* art chapter with 10 page beat maps, a production fidelity checklist, modular SVG asset conventions, and a dedicated `--art-*` token layer wired into the existing design tokens. Adds five self-contained SVG reference plates with committed PNG previews, extends the asset validator and unit tests, adds Chromium + WebKit Playwright render checks, and syncs stale hosting/status docs while preserving history. No reader UI, audio, dependencies, or start-screen visual changes are introduced.

## Track

- **ID:** `20261216-visual-style-bible`
- **Type:** `chore`
- **Spec:** [`conductor/archive/20261216-visual-style-bible/spec.md`](conductor/archive/20261216-visual-style-bible/spec.md)
- **Plan:** [`conductor/archive/20261216-visual-style-bible/plan.md`](conductor/archive/20261216-visual-style-bible/plan.md)
- **Review:** [`conductor/archive/20261216-visual-style-bible/review.md`](conductor/archive/20261216-visual-style-bible/review.md)

## What happened

| Phase | Goal | Result | Checkpoint | Notes |
| --- | --- | --- | --- | --- |
| 1: Art Tokens and Visual System Documents | Add `--art-*` token layer and write style bible, fidelity checklist, asset conventions | verified | `c68ace5` | Five token groups; global system + story chapter with 10 beat maps; `tokens.css` imports `art-tokens.css` |
| 2: Reference Plates and Previews | Author five token-based SVG plates, previews, render script, and gallery embeds | verified | `b07f95a` | All five plates use 1600x1000; previews regenerated via `node tools/assets/render-art-plates.ts` |
| 3: Automated Validation and Render Checks | Extend validator/unit negative cases and add Playwright Chromium+WebKit plate tests | verified | `994f25f` | Validator 7/7 checks; 36 unit tests; plates/previews kept out of dist and PWA precache |
| 4: Docs Sync and Stale-Docs Debt Cleanup | Update README/product/workflow/deployment docs and verify links | verified | `7161aea` | Fixed three style-bible heading anchors outside Touches; archived PR snapshot links left untouched |
| R1: Review Fixes | Fix US English, plate guidance consistency, XML/Playwright hardening, shared constants, trailing line | verified | `e5bda66` | Historical out-of-Touches edits to evidence/review recorded as deviations; rule wording restored via review workflow |
| R2: Review Fixes (Round 2) | Finish US English cleanup and correct evidence/metadata drift | verified | `687add8` | Corrected residual spellings and bulk-replace typo; review record restored in `58d4de2` |

## Requirements

- [x] `FR-1` - Reusable global visual system in `docs/art/style-bible.md` (palette/light, line/shape/texture, typography, depth layers, motion/calm-mode, refinement loop) (`verification/phase-1.md`)
- [x] `FR-2` - *The Sunny Meadow Race* chapter with cast, landmarks/props, lighting arc, reusable scene system, and 10 page art beat maps (`docs/art/style-bible.md`, `verification/phase-1.md`)
- [x] `FR-3` - Five self-contained token-based SVG plates with previews and descriptive alt-text gallery (`docs/art/reference/`, `tools/assets/render-art-plates.ts`, `verification/phase-2.md`)
- [x] `FR-4` - Fidelity checklist with review dimensions, verdicts, evidence expectations, and revision loop (`docs/art/fidelity-checklist.md`, `verification/phase-1.md`)
- [x] `FR-5` - Modular SVG asset conventions: stage, safe zone/bleed, layer order/parallax, naming, authoring, tokens, validation, future folders (`docs/art/asset-conventions.md`, `verification/phase-1.md`)
- [x] `FR-6` - Art tokens in `src/styles/art-tokens.css`, imported by `src/styles/tokens.css`; existing theme tokens/start screen unchanged (`verification/phase-1.md`, `verification/integrated.md`)
- [x] `FR-7` - Validator/unit negative cases and Playwright render checks for tokens, contrast, plates, previews, fallbacks, dist/precache exclusion (`tools/assets/validate-assets.ts`, `tests/unit/validate-assets.test.ts`, `tests/e2e/art-plates.spec.ts`, `verification/phase-3.md`, `verification/phase-R1.md`)
- [x] `FR-8` - README and Conductor docs link art guides, update project/story/art status, and remove stale hosting wording while preserving history (`README.md`, `conductor/product.md`, `conductor/product-guidelines.md`, `conductor/tech-stack.md`, `conductor/workflow.md`, `docs/deployment.md`, `verification/phase-4.md`)
- [x] `NFR-1` - US English, skimmable headings/tables/checklists, real internal links (`verification/phase-4.md`, `verification/phase-R2.md`)
- [x] `NFR-2` - No new dependencies/services/credentials; plates docs-only; bundle/precache intact; start-screen baseline unchanged (`verification/integrated.md`)
- [x] `NFR-3` - `--art-*` CSS custom properties with verified fallbacks; dusk theme untouched (`verification/phase-1.md`, `verification/phase-3.md`)
- [x] `NFR-4` - Self-contained deterministic plates, no scripts/external resources/rasters; combined SVG ~83 KB (<1 MB target) (`verification/phase-2.md`, `verification/phase-3.md`)
- [x] `NFR-5` - Deterministic offline validation/render checks with actionable errors (`verification/phase-3.md`, `verification/phase-R1.md`)
- [x] `NFR-6` - Accessible art rules: WCAG contrast pairs, no color-only meaning, 64 px+ cues, calm-mode equivalents (`docs/art/`, validator contrast checks)
- [x] `NFR-7` - Global vs story-scoped taxonomy separated (`src/styles/art-tokens.css`, `docs/art/style-bible.md`, `docs/art/asset-conventions.md`)
- [x] `AC-1`..`AC-10` - All acceptance criteria verified in `verification/integrated.md`, phase evidence, and round-3 review PASS (`review.md`)

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| format / lint / typecheck | `pnpm verify:full` (`format:check`, `lint`, `check`) | pass - 41 files formatted, oxlint clean, svelte-check 0 errors/warnings | `conductor/archive/20261216-visual-style-bible/verification/integrated.md` |
| unit / coverage | `pnpm verify:full` (`test:coverage`) | pass - 2 files / 36 tests, 89.69% statements / 87.96% branches / 92.85% functions / 89.77% lines | `conductor/archive/20261216-visual-style-bible/verification/integrated.md` |
| asset validation | `pnpm validate:assets` | pass - 7/7 checks OK (tokens, art-tokens, art-plates, manifest, icons, fonts, licenses) | `conductor/archive/20261216-visual-style-bible/verification/integrated.md` |
| build | `pnpm verify:full` (`build`) | pass - CSS 7.06 kB, JS 30.66 kB; PWA precache 14 entries / 116.05 KiB | `conductor/archive/20261216-visual-style-bible/verification/integrated.md` |
| e2e / a11y / plate renders | `pnpm verify:full` (`test:e2e`) | pass - 32 passed / 2 skipped Chromium + WebKit; all five plates rendered with review screenshots; dist/precache exclusion passed | `conductor/archive/20261216-visual-style-bible/verification/integrated.md` |
| visual baseline | `pnpm verify:full` (`test:visual`) | pass - 1 passed (start screen unchanged) | `conductor/archive/20261216-visual-style-bible/verification/integrated.md` |
| links / spelling | one-off Node link scan + `rg` word-boundary scan | pass - 95 internal links, 0 broken paths/anchors; spelling scan clean after R2 | `conductor/archive/20261216-visual-style-bible/verification/phase-4.md`, `phase-R2.md` |

## Media

Reference plate renders captured from the verified branch at commit `ff94eba` (Playwright Chromium, 1600x1000):

![Sunny Meadow world style frame](https://github.com/user-attachments/assets/b77fe53e-edc4-4496-afc5-8a16e65c7eaf)

![Parallax depth-layer and motion-cue study](https://github.com/user-attachments/assets/301ab98c-8555-4319-bd54-33bd3eccc3e0)

## Review

- **Verdict:** `PASS`
- **Rounds:** 3 (initial + 2 delta re-reviews)
- **Fixed:** 11 findings (8 round-1 + 3 round-2; no accepted/deferred blockers)
- **Accepted/deferred:** 0

## Deviations and risks

- Phase 4 fixed three broken heading anchors in `docs/art/style-bible.md` outside the Phase 4 Touches list as the smallest change for FR-8/AC-8 link resolution.
- Round 1's spelling conversion also edited `verification/phase-2.md`, `verification/phase-3.md`, and `review.md` outside R1 Touches; the review record was restored through the review workflow in `58d4de2`, and the historical edits are recorded as deviations in `phase-R1.md`.
- Plate 5 uses the same `1600x1000` sheet layout as the other plates (documented in Phase 2 evidence); plate previews are docs-only and never bundled/precached.
- Pre-existing broken links inside archived `conductor/archive/*/pr.md` snapshots were left untouched; automated spelling/link checks are not wired into `pnpm verify` (recorded as debt in `review.md`).

## Follow-ups

- none

## Rollback

```bash
# Merge commit
git revert --no-edit -m 1 <merge-commit>

# Squash commit
git revert --no-edit <squash-commit>
```

No migrations or data changes; reverting restores prior docs, tokens, validator/tests, and removes the docs-only plates/previews.
