## Summary

Adds the reader-shell motion system: exact-pinned Motion `15.0.3` token/preset foundation, transform-and-opacity route transitions that preserve focus/titles/history, clamped fine-pointer stage parallax with restrained ambient drift, an accessible persisted calm-mode toggle unified with `prefers-reduced-motion`, and lifecycle cleanup for hidden documents, rapid navigation, resize/orientation, and unmount. Ships documented motion vocabulary, E2E/axe/visual coverage in Chromium and WebKit, eight normal/calm baselines, and bundle budget verification.

## Track

- **ID:** `20261216-motion-parallax-calm-mode`
- **Type:** `feature`
- **Spec:** [`conductor/archive/20261216-motion-parallax-calm-mode/spec.md`](conductor/archive/20261216-motion-parallax-calm-mode/spec.md)
- **Plan:** [`conductor/archive/20261216-motion-parallax-calm-mode/plan.md`](conductor/archive/20261216-motion-parallax-calm-mode/plan.md)
- **Review:** [`conductor/archive/20261216-motion-parallax-calm-mode/review.md`](conductor/archive/20261216-motion-parallax-calm-mode/review.md)

## What happened

| Phase | Goal | Result | Checkpoint | Notes |
| --- | --- | --- | --- | --- |
| 1: Motion Foundation & Calm Policy | Exact-pinned Motion, token-driven presets, calm policy/storage, lifecycle and SSR-safe helpers | verified | `7ea001d` | `motion@15.0.3` exact (MIT, Motion B.V.); `motion/mini` runtime for tree-shakeable bundle impact; unit coverage 96.18% statements / 93.47% branches on `src/lib/motion` |
| 2: Transitions, Stage Parallax & Calm Toggle | Reader route transitions, layered stage parallax, accessible calm toggle, lifecycle hardening | verified | `cfd7e62` | Token-derived transition/parallax presets; fine-pointer-only clamped depth layers; `aria-pressed` persisted toggle with OS-forced indication and 64px+ target; skipped initial/deep-link entrance and suspended ambient drift in calm |
| 3: Browser Verification, Visuals & Docs | Chromium+WebKit E2E, axe/viewport checks, deterministic visual baselines, budgets, docs | verified | `fbaa5a0` | 160 E2E tests (157 passed, 3 intentionally skipped Chromium-only PWA checks on WebKit), 0 serious/critical axe findings across 5 views normal+calm, 8/8 visual baselines, docs synced; test timeout stabilization in `7a1d5c6`; 1-line accepted production deviation in `src/lib/ui-strings.ts` for WCAG 2.5.3 forced-calm accessible-name alignment |

## Requirements

- [x] `FR-1` — Motion is exact-pinned at `15.0.3` (MIT) with budget-verified tree-shakeable imports (`package.json`, `tests/e2e/deploy-artifacts.spec.ts`)
- [x] `FR-2` — Motion durations, easings, page-transition, parallax, and ambient-drift tokens with typed presets and pure clamped helpers (`src/lib/motion/**`, `tests/unit/motion-*.test.ts`)
- [x] `FR-3` — Route/page transitions use transform/opacity, commit navigation immediately, and preserve focus, titles, history, and links (`src/components/reader/motion-runtime.ts`, `tests/e2e/reader-motion.spec.ts`)
- [x] `FR-4` — Six stage layers plus LibraryNook layers respond to fine-pointer parallax with clamped depth and restrained ambient drift; text/controls and coarse/no-hover pointers excluded (`src/components/reader/stage-parallax.ts`, `ReaderStage.svelte`, `LibraryNook.svelte`)
- [x] `FR-5` — Effective calm = live OS `prefers-reduced-motion: reduce` OR versioned local-only in-app preference, with injecting media-query handling and safe storage fallbacks (`src/lib/motion/calm.ts`, `tests/unit/motion-calm.test.ts`)
- [x] `FR-6` — Accessible persisted calm toggle with `UI_STRINGS` labels, `aria-pressed`, OS-forced state indication, visible focus, 64px+ target, and unified calm behavior (`ReaderCalmToggle.svelte`, `tests/e2e/reader-accessibility.spec.ts`)
- [x] `FR-7` — Lifecycle cleanup on hidden documents, rapid navigation, resize/orientation, pointer capability, calm toggle, and unmount (`src/lib/motion/lifecycle.ts`, `motion-runtime.ts`, `tests/e2e/reader-motion.spec.ts`)
- [x] `FR-8` — Animation values come from tokens; calm equivalents disable decorative loops and reduce transitions/parallax (`src/styles/tokens.css`, `reader.css`, `tests/e2e/deploy-artifacts.spec.ts`)
- [x] `NFR-1` — JS 218,589 B raw / 65,502 B gzip (≤100 KB gzip); CSS 19,430 B raw / 4,316 B gzip (≤30 KB gzip); transform/opacity-only keyframes; no idle loops hidden/static
- [x] `NFR-2` — Keyboard/focus/target accessibility; axe 0 serious/critical across readings/modes
- [x] `NFR-3` — Chromium and WebKit E2E/axe coverage plus deterministic normal/calm visual baselines
- [x] `NFR-4` — Versioned local-only preference, safe storage fallbacks, SSR-safe helpers, hidden-document suspension
- [x] `NFR-5` — Typed motion modules and coverage gate passed (354 tests; overall 94.9% statements / 89.26% branches / 97.51% functions / 94.99% lines)
- [x] `NFR-6` — Docs synced: `docs/reader-shell.md`, `docs/art/style-bible.md`, `docs/art/asset-conventions.md`, `docs/dependency-licenses.md`, `conductor/tech-stack.md`, `conductor/product.md`, `conductor/product-guidelines.md`, `README.md`
- [x] `AC-1` — Build/environment/bundle checks pass at the exact Motion pin (`tests/e2e/deploy-artifacts.spec.ts`)
- [x] `AC-2` — Unit tests cover presets, clamping, calm detection/storage, lifecycle, SSR (`tests/unit/motion-*.test.ts`)
- [x] `AC-3` — Browser journeys verify transitions, focus/title/history/deep-link/rapid-nav integrity and console cleanliness
- [x] `AC-4` — Pointer parallax layers, clamped depth, text/control exclusion, and coarse-pointer disable verified
- [x] `AC-5` — Calm-mode journeys verify effective state, persistence, OS-forced indication, and calm equivalents
- [x] `AC-6` — Hidden-document suspension/resume and cleanup verified in browser and unit lifecycle tests
- [x] `AC-7` — Axe, toggle labels/states, target size, and three-viewport overflow checks pass
- [x] `AC-8` — Eight deterministic normal/calm visual baselines pass
- [x] `AC-9` — Docs check, coverage gate, and full gate `pnpm verify:full` pass

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| static | `pnpm format:check && pnpm lint && pnpm check && pnpm build` (via `pnpm verify:full`) | pass (165 files; lint 0 errors / 6 non-blocking warnings in test; svelte-check 0/0; 553 modules) | `conductor/archive/20261216-motion-parallax-calm-mode/verification/integrated.md` |
| unit | `pnpm test:coverage` (via `pnpm verify:full`) | pass (21 files / 354 tests; 94.9% stmts / 89.26% branches / 97.51% funcs / 94.99% lines) | `conductor/archive/20261216-motion-parallax-calm-mode/verification/integrated.md` |
| asset | `pnpm validate:assets` (via `pnpm verify:full`) | pass (8/8) | `conductor/archive/20261216-motion-parallax-calm-mode/verification/phase-3.md` |
| content | `pnpm validate:content` (via `pnpm verify:full`) | pass (1 story) | `conductor/archive/20261216-motion-parallax-calm-mode/verification/phase-3.md` |
| docs | `pnpm check:docs` (via `pnpm verify:full`) | pass (27 files, 190 links, 0 issues) | `conductor/archive/20261216-motion-parallax-calm-mode/verification/phase-3.md` |
| e2e | `pnpm test:e2e` (via `pnpm verify:full`) | pass (160 total, 157 passed, 3 intentionally skipped, 0 failed) | `conductor/archive/20261216-motion-parallax-calm-mode/verification/phase-3.md` |
| a11y | axe + target/viewport checks in `tests/e2e/reader-accessibility.spec.ts` | pass (0 serious/critical, 5 views × normal/calm × Chromium/WebKit) | `conductor/archive/20261216-motion-parallax-calm-mode/verification/phase-3.md` |
| visual | `pnpm test:visual` (via `pnpm verify:full`) | pass (8/8 normal + calm baselines) | `conductor/archive/20261216-motion-parallax-calm-mode/verification/phase-3.md` |
| **Integrated gate** | **`pnpm verify:full`** | **pass (exit 0)** | `conductor/archive/20261216-motion-parallax-calm-mode/verification/integrated.md` |

## Media

Story page 1 fine-pointer parallax in normal mode, then toggled to calm mode. Captured from the built app in Chromium via Playwright at commit `2398b7d` (800×512, 8 fps, 3.26 s, 383 KB):

![Story page 1 fine-pointer parallax in normal mode, then calm mode toggled on](https://github.com/user-attachments/assets/9546429d-de4e-4a43-bf26-09c7ae7cb072)

## Review

- **Verdict:** `PASS`
- **Rounds:** 1
- **Fixed:** 1 finding (`L-1`: add `motion@15.0.3` MIT runtime row to `docs/dependency-licenses.md`, verified 2026-12-17)
- **Accepted/deferred:** 0 (recorded Phase 3 `src/lib/ui-strings.ts` deviation accepted; six non-blocking oxlint test warnings noted as debt)

## Deviations and risks

- `src/lib/ui-strings.ts`: one-line forced-calm accessible-name alignment in Phase 3 to clear a WCAG 2.5.3 axe `label-content-name-mismatch` finding; recorded and accepted in `verification/phase-3.md` and `review.md`.
- Six non-blocking oxlint warnings remain in `tests/e2e/reader-motion.spec.ts` (lint exits 0); no runtime risk, noted as debt in `review.md`.
- Calm preference is stored locally only under `little-library.motion.calm.v1`; corrupt/wrong-version/unavailable storage falls back to OS/default behavior.

## Follow-ups

- None required; optional opportunistic cleanup of the six test-file lint warnings.

## Rollback

```bash
# Merge commit
git revert --no-edit -m 1 <merge-commit>

# Squash commit
git revert --no-edit <squash-commit>
```

No data migration or server state: `motion@15.0.3` is a build/runtime dependency, and the local calm preference is versioned and safely ignored when absent or invalid.
