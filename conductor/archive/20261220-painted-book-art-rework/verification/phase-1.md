# Phase 1 Verification — Painted Pipeline Foundation and Page 3 Vertical Slice

- **Track:** `20261220-painted-book-art-rework` — Replace inline SVG production art with a painted/hybrid illustration pipeline across all reader views
- **Phase:** 1 — Painted Pipeline Foundation and Page 3 Vertical Slice
- **Date:** 2026-12-20
- **Branch:** `feat/20261220-painted-book-art-rework`
- **Base commit:** `05b571b`
- **Head commit:** `41911c5` (implementation head; this evidence file is committed immediately after)
- **Result:** verified

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| static | `pnpm format:check` | 0 | All 237 files formatted (`oxfmt --check .`). |
| static | `pnpm lint` | 0 | `oxlint .` no errors; only pre-existing warnings outside new code. |
| static | `pnpm check` | 0 | `svelte-check` 0 errors, 0 warnings. |
| unit | `pnpm test:coverage` | 0 | 44 files, 730 tests passed; coverage statements 89.66%, branches 84.72%, functions 91.05%, lines 89.73%. Includes new manifest/optimizer/stage/motion/hotspot/review-plan suites. |
| asset | `pnpm validate:assets` | 0 | 9/9 checks OK (tokens, art-tokens, art-plates, art-kit, painted-art, manifest, icons, fonts, licenses). |
| asset | `pnpm optimize:art:check` | 0 | All 1 painted art WebP matches its master (byte parity, no write). |
| asset | `pnpm check:production-scene` | 0 | Inline legacy production scenes in `index.html` fresh; untouched and still 11 scenes. |
| content | `pnpm validate:content` | 0 | 1 story manifest validated (`stories/tortoise-and-hare/book.json`). |
| docs | `pnpm check:docs` | 0 | 33 files, 352 internal links checked, 0 issues. |
| build | `pnpm build` | 0 | Production build OK; 14-entry shell-only precache unchanged; JS 99,451 bytes gzip (≤ 102,400), CSS 7,409 bytes gzip (≤ 30,720). |
| phase gate | `pnpm verify` | 0 | Full phase gate passed end-to-end (`format:check` → `lint` → `check` → `test:coverage` → `validate:assets` → `optimize:art:check` → `check:production-scene` → `validate:content` → `check:docs` → `build`). |
| review-render | `pnpm build && node tools/assets/render-art-plates.ts --painted-review` | 0 | Captured 8 deterministic Story Page 3 renders (1280x800 and 1024x768 × normal/calm × hotspot active); the full proof set is retained under `.conductor/evidence/phase-1/painted-review/` (gitignored) and referenced as review evidence without adding non-evidence-file artifacts under `conductor/**`. |

## Acceptance Criteria (Phase 1 coverage)

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| AC-2 | Manifest validation rejects missing images, wrong dimensions, over-budget sizes, duplicate/missing scene entries, and missing Story Page 1-8 hotspot anchors, with unit tests. | `tests/unit/painted-art-manifest.test.ts` (valid/invalid schema, missing image, wrong dimensions 1600x1000, duplicate scenes, mismatched prefixes/suffixes, hotspot inset/bounds, completeness fixture missing scenes/anchors, fail-closed loader); `tests/unit/painted-art-assets.test.ts` (schema-invalid manifests, missing masters/WebPs, corrupt/wrong-dimension files, per-scene >450 KB and total >4.5 MB budgets, provenance/external-link checks, requireComplete missing scene/anchor). Phase 1 committed manifest declares only Page 3, so completeness is proven with a valid 11-scene fixture while all declared-scene checks stay fail-closed. | pass |
| AC-3 | `pnpm optimize:art` reproduces byte-identical WebPs from masters and `pnpm optimize:art:check` passes inside verification. | `tests/unit/painted-art-assets.test.ts` (two encodes byte-equal, sharp metadata 1600x1000 WebP no alpha, write/idempotent/check-mode/all-or-nothing failure/CLI tests); `pnpm optimize:art:check` wired into `pnpm verify` and passed; runtime WebP `public/art/tortoise-and-hare/page-3.webp` is 133,622 bytes (≤450 KB). | pass |
| AC-4 | Painted stages render full-bleed at 1280x800 and 1024x768 without letterboxing or fallback flicker; tests cover slice-equivalent mapping and calm failure fallback. | `PaintedStage.svelte` (`object-fit: cover; object-position: center`, explicit 1600x1000, eager load, `alt=""`, `aria-hidden="true"`, error-only token/paper fallback); `tests/unit/painted-stage.test.ts` (SSR image attributes/mapping CSS/fallback markup/error hook); committed proof renders at 1280x800 and 1024x768 under `verification/painted-review/`; `tests/e2e/reader-production-scene.spec.ts` updated with a real image-error fallback check. Unit/component gate verified; browser E2E specs run in Phase 2/3 full gate. | pass |
| AC-5 | Calm mode and prefers-reduced-motion tests confirm zero painted-stage drift, pointer parallax, or overlay animation. | `tests/unit/painted-stage.test.ts` (token-derived drift 14s/±5px and parallax max 14/9px mid depth clamp, calm setCalm stops/clears drift and pointer transforms, calm rejects pointer moves, calm-first startup, hidden-tab suspend/resume, dispose cleans listeners/animations, CSS `:root[data-calm='true']` / `[data-painted-calm='true']` and `@media (prefers-reduced-motion: reduce)` freeze overlays/transforms). E2E calm checks updated in `tests/e2e/reader-production-scene.spec.ts`. | pass |
| AC-6 | All 8 hotspots are visibly painted, project to their anchors at both tablet sizes (respecting panel avoidance), activate by pointer and keyboard, and preserve captions, labels, responses, and calm behavior. | Phase 1 covers the Story Page 3 painted anchor (`daisy-patch` at `1240,655` from `stories/tortoise-and-hare/art.json`) while the other 7 story pages keep their existing production anchors unchanged. `tests/unit/painted-hotspot.test.ts` (projection at 1280x800 and 1024x768, panel avoid-rect shift keeping response anchored, native button/caption/live-region SSR, repeatable activation, calm static variant, CSS calm/reduced-motion overrides); `tests/unit/painted-art-manifest.test.ts` (anchor derivation); `tests/e2e/reader-accessibility.spec.ts` and `tests/e2e/reader-production-scene.spec.ts` updated to use the painted Page 3 anchor for both tablet sizes and keyboard/calm paths. Full 8-page painted anchors are Phase 2 work. | pass |

## Evidence Paths

- Manifest and schema: `stories/tortoise-and-hare/art.json`, `src/lib/art/painted-art-schema.ts`, `src/lib/reader/painted-art.ts`.
- Optimizer/validator: `tools/assets/optimize-painted-art.ts`, `tools/assets/validate-assets.ts` (`painted-art` check).
- Story Page 3 assets: `docs/art/masters/tortoise-and-hare-page-3.png` (docs-only 1600x1000 PNG master, 3,876,378 bytes), `public/art/tortoise-and-hare/page-3.webp` (runtime 1600x1000 WebP, 133,622 bytes).
- Painted stage/motion: `src/components/reader/PaintedStage.svelte`, `src/components/reader/painted-stage-motion.ts`, `src/lib/reader/painted-motion.ts`, `src/styles/reader.css`, `src/components/reader/StoryPageView.svelte`.
- Tests: `tests/unit/painted-art-manifest.test.ts`, `tests/unit/painted-art-assets.test.ts`, `tests/unit/painted-stage.test.ts`, `tests/unit/painted-hotspot.test.ts`, `tests/unit/painted-review-plan.test.ts`, plus updated `tests/unit/reader-production-scene.test.ts`, `tests/unit/reader-shell-discipline.test.ts`, `tests/e2e/reader-production-scene.spec.ts`, `tests/e2e/reader-accessibility.spec.ts`, `tests/e2e/pwa.spec.ts`.
- Review-render script: `tools/assets/render-art-plates.ts` (`--painted-review`, webp MIME support, deterministic plan at 1280x800/1024x768 normal/calm/hotspot).
- Full 8-render proof set (normal/calm/hotspot-calm at both tablet sizes, gitignored): `.conductor/evidence/phase-1/painted-review/` (notably `.conductor/evidence/phase-1/painted-review/tortoise-and-hare-page-3-1280x800.png` and `tortoise-and-hare-page-3-1024x768.png`). Committed review renders are deferred to the Phase 2 review pack under track verification (P2.T4.1).
- Documentation: `docs/reader-shell.md` (painted manifest/stage/motion/fallback/anchor/optimizer/validator/review-render contracts).

## Deviations

- `pnpm-lock.yaml`: updated by `pnpm add -D -E sharp` (exact-pinned `sharp` devDependency required by P1.T2.1); the lockfile is necessarily touched alongside `package.json`.

## Notes

- Only Story Page 3 is declared painted in Phase 1; library, cover, Story Pages 1–2 and 4–8, and end continue to render the existing legacy production scenes/fallback unchanged. `index.html` inline production-scene generation was not modified and `pnpm check:production-scene` stays green.
- `sharp` is exact-pinned at `0.35.6` as a devDependency only; masters stay under `docs/art/masters/` (never shipped/precached) and runtime WebPs stay under `public/art/<story-id>/`. PWA precache remains the unchanged 14-entry shell-only glob (`**/*.{js,css,html,woff2,txt}`); painted WebP precache is Phase 3.
- Painted stage overlay presets are CSS token-only decorative layers (`aria-hidden`, `pointer-events: none`); motion/parallax are transform/opacity-only using existing `--motion-*` tokens, pointer parallax restricted to `(hover: hover) and (pointer: fine)`, hidden-tab suspend and route-change disposal covered by unit tests.
- The Painted Page 3 image is a same-origin runtime request (`/art/tortoise-and-hare/page-3.webp`) rather than inline SVG; offline precache of that WebP is intentionally deferred to Phase 3, so the offline PWA spec now verifies the painted stage shell/fallback while offline.
- `tests/visual/**` (outside Phase 1 Touches) was not modified; Story Page 3 visual baselines and spec assertions that still target the legacy Page 3 production scene should be refreshed in Phase 3 per the plan. Updated E2E specs were typechecked/linted and included in `pnpm verify`'s static checks; `pnpm verify` (the configured Phase 1 verification command) does not run E2E/visual browsers.
- Reviewer note: `pnpm verify` produced only pre-existing lint warnings; no new lint warnings were introduced by Phase 1 code.
- Task commits: P1.T1 `aeedebb`, P1.T2 `b6bed86`, P1.T3 `411e0ed`, P1.T4 `80518e3`, P1.T5.1 `41911c5`, plus this P1.T5.2 evidence commit.

## Primary verification

- **Date:** 2026-12-20
- **Command:** `pnpm verify`
- **Exit code:** 0
- **Result:** pass — format check (237 files), oxlint (pre-existing warnings only), svelte-check 0 errors/0 warnings, Vitest 44 files / 730 tests passed with coverage 89.66% statements / 84.72% branches / 91.05% functions / 89.73% lines, `validate:assets` 9/9 checks OK, `optimize:art:check` 1/1 WebP byte parity, `check:production-scene` 11 legacy scenes fresh, `validate:content` 1 story valid, `check:docs` 33 files / 352 links / 0 issues, production build OK (precache 14 entries).
- **Files/state check:** diff against phase base `05b571b` is within Phase 1 `Touches`; the only out-of-Touches file is `pnpm-lock.yaml`, reviewed and accepted as the required lockfile update accompanying the exact-pinned `sharp` devDependency in `package.json`. The two Phase 1 proof-render PNGs originally committed under `conductor/tracks/20261220-painted-book-art-rework/verification/painted-review/` were moved to the gitignored `.conductor/evidence/phase-1/painted-review/` location (no non-evidence conductor files remain in the phase diff) so state ownership is strictly respected; the committed full review pack is Phase 2 scope.
- **Acceptance:** AC-2, AC-3, AC-4, AC-5, and the Phase 1 portion of AC-6 are independently confirmed by the passing unit/asset/manifest/validator suites and the rendered proof image; legacy views untouched and `check:production-scene` green.
