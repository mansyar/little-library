## Summary

Adds the complete modular `tortoise-and-hare` Sunny Meadow SVG art kit: a strict pure-TS catalog schema, 32 hand-authored token-only SVG masters with rig pivots/ground/expressions and three lighting states, a preservation-safe SVGO canonicalizer, an extended `art-kit` asset validator, a deterministic offline docs-only gallery, Chromium + WebKit browser render tests, and synced art/Conductor documentation. The kit and gallery remain docs-only and are not imported by the app; the start screen, app bundle, and PWA precache are unchanged.

## Track

- **ID:** `20261216-modular-svg-art-kit`
- **Type:** `feature`
- **Spec:** [`conductor/archive/20261216-modular-svg-art-kit/spec.md`](conductor/archive/20261216-modular-svg-art-kit/spec.md)
- **Plan:** [`conductor/archive/20261216-modular-svg-art-kit/plan.md`](conductor/archive/20261216-modular-svg-art-kit/plan.md)
- **Review:** [`conductor/archive/20261216-modular-svg-art-kit/review.md`](conductor/archive/20261216-modular-svg-art-kit/review.md)

## What happened

| Phase | Goal | Result | Checkpoint | Notes |
| --- | --- | --- | --- | --- |
| 1: Kit Catalog Schema and Fixture Tests | Strict pure-TS Zod `KitManifest` schema + fixture tests | verified | `c3aecc9` | Schema constant/type module independent of Node/browser globals |
| 2: Modular Sunny Meadow Kit SVG Masters and Catalog | 32-part catalog + token-only SVG masters with rig/expression/layer metadata | verified | `45fd633` | Render → critique → refine pass in Chromium + WebKit; screenshots under `.conductor/evidence/art-kit/` (uncommitted) |
| 3: Safe SVG Optimizer CLI and Canonical Kit | Exact-pinned `svgo@4.1.0`, preservation-safe optimizer CLI, canonical kit | verified | `0b0d715` | Write/check modes, all-or-nothing writes, deterministic LF, idempotent |
| 4: Kit Validator, Generated Gallery, and Browser Render Verification | `art-kit` validator checks, generated docs gallery, Playwright coverage | verified | `ea64020` | `.oxfmtrc.json` ignores generated `docs/art/gallery/**`; non-shipping assertions scope kit/gallery names |
| 5: Documentation Sync and Integrated Verification | Art conventions, style-bible links, kit usage guide, README/licence/Conductor docs sync | verified | `8932576` | Link check covers all non-archived Markdown |
| R1: Review Fixes | Resolve review findings ART-1/2/3 | verified | `6060605` | Unique prefixed SVG IDs, named-color/pure-black validator hardening, spec links corrected; round 2 review PASS |

## Requirements

- [x] `FR-1` - Strict `KitManifest` schema with exported TS types in pure TS under `src/lib/art/` (test: `tests/unit/art-kit-schema.test.ts`)
- [x] `FR-2` - Exact 32-part `tortoise-and-hare` kit catalog and SVG masters (`characters/char-*.svg`, `props/prop-*.svg`, `layers/layer-*.svg`) with pivots, ground, lead expressions, lighting, parallax and bleed layers (test: `tests/unit/validate-assets.test.ts`, `tests/e2e/art-kit.spec.ts`)
- [x] `FR-3` - Valid, self-contained, safe SVGs; exact `var(--art-*, #fallback)` tokens only; no raw/named/pure-black colors; budgets and safe filter rules (test: `tests/unit/validate-assets.test.ts`)
- [x] `FR-4` - Extended `tools/assets/validate-assets.ts` with catalog/inventory/safety/token/rig/layer/canonical/gallery-freshness checks aggregated into `pnpm validate:assets` (test: `tests/unit/validate-assets.test.ts`)
- [x] `FR-5` - Exact-pinned `svgo`, `tools/assets/optimize-svg.ts`, `pnpm optimize:assets` / `--check`, preservation-safe deterministic canonical output (test: `tests/unit/optimize-svg.test.ts`)
- [x] `FR-6` - Deterministic offline `file://` docs gallery generator `tools/assets/build-kit-gallery.ts` + `pnpm gallery:assets` + `docs/art/gallery/{index.html,gallery.css}` (test: `tests/unit/art-kit-gallery.test.ts`, `tests/e2e/art-kit.spec.ts`)
- [x] `FR-7` - Docs sync: `docs/art/asset-conventions.md`, `docs/art/style-bible.md`, `docs/art/art-kit.md`, `README.md`, `docs/dependency-licenses.md`, `conductor/{tech-stack,workflow,product}.md`; all links resolve
- [x] `FR-8` - Unit coverage ≥80% new code and Chromium + WebKit Playwright rendering every SVG + gallery, interactions, and non-shipping assertions (test: `tests/unit/**`, `tests/e2e/art-kit.spec.ts`)
- [x] `NFR-1` - Deterministic, offline, LF, Windows + Linux tooling and outputs
- [x] `NFR-2` - Kit budgets: each SVG ≤200 KB / ≤800 elements, combined source ≤2 MB, ≤2 lightweight filters per part, no embedded rasters/heavy filters
- [x] `NFR-3` - No runtime dependency; kit/gallery not imported by `src/main.ts`/start screen and absent from `dist/` and `sw.js`; `svgo@4.1.0` exact devDependency MIT recorded in `docs/dependency-licenses.md`
- [x] `NFR-4` - Accessible gallery landmarks/headings, native controls, visible focus, token contrast, non-color-only meaning, accessible summary labels
- [x] `NFR-5` - Strict TypeScript, oxlint/oxfmt clean, ≥80% new-code coverage, pure schema separate from Node tooling
- [x] `NFR-6` - Single source of truth `kit.json`; fail-closed actionable errors; HTML escaping; no app/font/bundle regression
- [x] `NFR-7` - Deterministic generation, fail-closed validation/optimization, unique prefixed internal SVG IDs (verified across all 32 SVGs and gallery)
- [x] `AC-1` - JSON catalog schema with valid/invalid fixtures and path-aware errors
- [x] `AC-2` - Exact 32-part catalog and SVG masters validated with no missing/extra/orphan files
- [x] `AC-3` - SVG safety/token/budget contract enforced by validator and Chromium/WebKit render checks
- [x] `AC-4` - Validator integrated into `pnpm validate:assets` / `pnpm verify` with aggregated errors and negative tests
- [x] `AC-5` - Optimizer write/check modes, preservation, idempotence, all-or-nothing writes, canonical kit
- [x] `AC-6` - Deterministic docs-only gallery works offline from `file://` in Chromium and WebKit with expression toggles and keyboard search/filters
- [x] `AC-7` - Documentation synced and modified Markdown links verified
- [x] `AC-8` - Unit + E2E coverage, non-shipping proof, start screen and existing Chromium visual baseline unchanged

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| static format/lint/typecheck | `pnpm format:check`, `pnpm lint`, `pnpm check` | pass | `conductor/archive/20261216-modular-svg-art-kit/verification/integrated.md` |
| unit + coverage | `pnpm test:coverage` | pass — 7 files / 176 tests; 93.98% stmts / 87.94% branches / 98.5% funcs / 94.07% lines | `conductor/archive/20261216-modular-svg-art-kit/verification/integrated.md` |
| assets | `pnpm validate:assets` | pass — 8/8 checks OK; `pnpm optimize:assets:check` all 32 canonical | `conductor/archive/20261216-modular-svg-art-kit/verification/phase-R1.md` |
| content | `pnpm validate:content` | pass — 1 story | `conductor/archive/20261216-modular-svg-art-kit/verification/integrated.md` |
| build | `pnpm build` | pass — unchanged bundle (JS 12.29 kB gzip, CSS 2.26 kB gzip); precache 14 entries / 116.05 KiB | `conductor/archive/20261216-modular-svg-art-kit/verification/phase-5.md` |
| e2e | `pnpm test:e2e` | pass — 102 passed / 2 skipped, Chromium + WebKit (70 art-kit tests) | `conductor/archive/20261216-modular-svg-art-kit/verification/phase-4.md` |
| visual | `pnpm test:visual` | pass — 1 passed; existing Chromium baseline untouched | `conductor/archive/20261216-modular-svg-art-kit/verification/integrated.md` |
| full gate | `pnpm verify:full` | pass at `6060605` | `conductor/archive/20261216-modular-svg-art-kit/verification/phase-R1.md` |
| markdown links | `.conductor/evidence/link-check.mjs` | pass — 181 relative links in 35 non-archived Markdown files, 0 broken | `conductor/archive/20261216-modular-svg-art-kit/verification/phase-R1.md` |

## Media

Generated kit gallery captured in Chromium at `6060605` (1280×800):

![Generated kit gallery rendered in Chromium](https://github.com/user-attachments/assets/c7c17eea-a627-4f67-811d-9e5e8817b632)

Generated kit gallery captured in WebKit at `6060605` (1280×800):

![Generated kit gallery rendered in WebKit](https://github.com/user-attachments/assets/bcba855a-2226-493b-b991-acf7eb085c56)

## Review

- **Verdict:** `PASS`
- **Rounds:** 2 (round 1 review `PASS WITH FINDINGS`, Phase R1 fixes, round 2 delta re-review `PASS`)
- **Fixed:** 3 findings (ART-1 Medium, ART-2 Medium, ART-3 Low)
- **Accepted/deferred:** 0 (see `review.md`)

## Deviations and risks

- `.oxfmtrc.json` adds `docs/art/gallery/**` to `ignorePatterns` because the gallery is deterministically generated; oxfmt must not reformat it. This file was outside the Phase 4 `Touches` list and is reported in `verification/phase-4.md`.
- Non-shipping E2E assertions use part-ID boundary matching because the existing app legitimately ships narration under `dist/audio/tortoise-and-hare/` and CSS art custom properties such as `--art-char-tortoise-skin`; the kit SVGs/catalog/source names and generated gallery are absent from `dist/` and `sw.js`.
- The Markdown link check excludes `conductor/archive/**` because archived historical tracks contain pre-existing moved-path links unrelated to this track; all 35 non-archived Markdown files including this track's spec, plan and docs were checked (0 broken).
- Final art approval remains a human merge-gate decision (configured manual exception); no local block.
- Risk: the kit has no runtime scene/reader wiring yet by design (out of scope); future reader/motion tracks consume the catalog/SVGs.

## Follow-ups

- None created. Final art approval is the merge gate; reader/runtime scene and motion wiring remain future roadmap work.

## Rollback

```bash
# Merge commit
git revert --no-edit -m 1 <merge-commit>

# Squash commit
git revert --no-edit <squash-commit>
```

No data migration; rollback removes docs-only art kit/gallery/tooling/tests and restores prior docs. App runtime, start screen, bundle and PWA precache behavior are unchanged either way.
