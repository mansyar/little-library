# Phase 1 Verification — Motion Foundation & Calm Policy

- **Track:** 20261216-motion-parallax-calm-mode — Build parallax depth, page transitions, and the reduced-motion calm-mode motion system
- **Phase:** 1 — Motion Foundation & Calm Policy
- **Date:** 2026-12-16
- **Branch:** `feat/20261216-motion-parallax-calm-mode`
- **Base commit:** `a147ca0`
- **Head commit (task changes):** `c1132fe` (this report is committed on top)
- **Result:** verified

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| Dependency install | `pnpm add motion@15.0.3 --save-exact` | 0 | Added exact `motion@15.0.3` runtime dependency; lockfile updated; no `^`/`~` range. |
| Format | `pnpm format:check` (inside `pnpm verify`) | 0 | All 160 files formatted correctly. |
| Lint | `pnpm lint` (inside `pnpm verify`) | 0 | `oxlint .` clean. |
| Type check | `pnpm check` (inside `pnpm verify`) | 0 | `svelte-check`: 0 errors, 0 warnings. |
| Unit tests + coverage | `pnpm test:coverage` (inside `pnpm verify`) | 0 | 20 test files, 329 tests passed; motion tests: 48 tests across 4 files. |
| Asset validation | `pnpm validate:assets` (inside `pnpm verify`) | 0 | 8/8 checks OK (tokens, art-tokens, art-plates, art-kit, manifest, icons, fonts, licenses). |
| Content validation | `pnpm validate:content` (inside `pnpm verify`) | 0 | 1 story manifest validated. |
| Docs check | `pnpm check:docs` (inside `pnpm verify`) | 0 | 27 files, 188 links, 0 issues. |
| Production build | `pnpm build` (inside `pnpm verify`) | 0 | JS `188.80 kB` raw / `56.58 kB` gzip; CSS `17.94 kB` raw / `4.16 kB` gzip. |
| Isolated tree-shake probe | temporary Vite `build({ write: false })` probes via `.conductor/evidence/motion-bundle-evidence.json` | 0 | `import { animate } from 'motion'`: 82,130 B raw / 31,137 B gzip (154 modules); `motion/mini`: 8,591 B raw / 3,290 B gzip (38 modules). |
| Full verification | `pnpm verify` | 0 | Runs format:check, lint, check, test:coverage, validate:assets, validate:content, check:docs, build — all passed. |

## Motion dependency and bundle evidence

- `package.json` dependency: `"motion": "15.0.3"` (exact; runtime dependency).
- `node_modules/motion/package.json`: `name: "motion"`, `version: "15.0.3"`, `license: "MIT"`.
- `node_modules/motion/LICENSE.md`: MIT License, Copyright (c) 2024 Motion B.V.
- App source does **not** import `motion` in Phase 1 (no route/stage/ambient consumers exist yet; those are Phases 2/3), so the production JS bundle is unchanged: **188.80 kB raw / 56.58 kB gzip** (same as the `conductor/tech-stack.md` baseline). Motion is therefore tree-shaken out entirely today.
- CSS moved from **16.41 kB raw / 3.89 kB gzip** (tech-stack baseline) to **17.94 kB raw / 4.16 kB gzip**: **+1.53 kB raw / +0.27 kB gzip** for the motion token set and calm remapping rules.
- Budget headroom (JS ≤ 100 KB gzip, CSS ≤ 30 KB gzip): JS uses ~56.6% of budget, CSS ~13.9%.
- Tree-shakeability evidence (`.conductor/evidence/motion-bundle-evidence.json`, isolated Vite production probe):
  - Named `animate` import from `motion` bundles to 82,130 B raw / 31,137 B gzip and pulls 154 modules.
  - Named `animate` import from `motion/mini` bundles to 8,591 B raw / 3,290 B gzip and pulls 38 modules.
  - Importing only the needed primitives is tree-shakeable (React/Vue/SVG/other entry points are excluded), but a full-featured `motion` import is material (~31 KB gzip, ~30% of the JS gzip budget). Future phases should import narrowly and prefer `motion/mini` where its feature set suffices; bundle budgets should be re-measured when production code first imports it.
- Note: `conductor/tech-stack.md` and `docs/dependency-licenses.md` are outside Phase 1's Touches and are not edited here; MIT/version confirmation is recorded in this evidence and production build output, leaving the tech-stack record for the documentation phase.

## Acceptance criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| AC-1 | `motion@15.0.3` is exact-pinned with MIT licence recorded, and production builds remain within the JS/CSS gzip budgets. | `package.json` `"motion": "15.0.3"`; package metadata + `LICENSE.md` confirm MIT (Motion B.V.); `pnpm verify` build: JS 56.58 kB gzip ≤ 100 KB, CSS 4.16 kB gzip ≤ 30 KB; `src/styles/tokens.css` motion tokens pass `validate:assets`; isolated tree-shake evidence in `.conductor/evidence/motion-bundle-evidence.json`; app build unchanged. | pass |
| AC-2 | Unit tests cover motion presets/policy, depth clamping, calm detection/preference storage, media-query change handling, and SSR/module-evaluation safety. | `tests/unit/motion-tokens.test.ts`, `motion-presets.test.ts`, `motion-calm.test.ts`, `motion-lifecycle.test.ts` — 48 tests passed in `pnpm verify`; motion modules at 96.18% statements / 93.47% branches / 96.55% lines. | pass |

## Task commit map

| Task | Commit | Files |
| --- | --- | --- |
| P1.T1 | `8446ca4` | `package.json`, `pnpm-lock.yaml` |
| P1.T2 | `9c426ab` | `src/styles/tokens.css`, `src/styles/global.css`, `src/lib/motion/tokens.ts`, `src/lib/motion/presets.ts`, `src/lib/motion/parallax.ts` |
| P1.T3 | `84b8f3a` | `src/lib/motion/calm.ts` |
| P1.T4 | `2ef295b` | `src/lib/motion/lifecycle.ts`, `src/lib/motion/index.ts` |
| P1.T5 | `c1132fe` | `tests/unit/motion-tokens.test.ts`, `tests/unit/motion-presets.test.ts`, `tests/unit/motion-calm.test.ts`, `tests/unit/motion-lifecycle.test.ts` |

## Evidence paths

- `tests/unit/motion-tokens.test.ts` — token/CSS sync, parser strictness, calm CSS remapping.
- `tests/unit/motion-presets.test.ts` — page transition presets (normal/calm/immediate), parallax layer ranges, ambient drift, clamping and layer translation helpers.
- `tests/unit/motion-calm.test.ts` — preference parsing/storage fallbacks, versioned key separate from reader progress, live media-query subscription/legacy API/cleanup, controller state and SSR behavior.
- `tests/unit/motion-lifecycle.test.ts` — cleanup registry, hidden-document detection/subscription, suspend/resume lifecycle, SSR safety.
- `src/styles/tokens.css`, `src/styles/global.css` — `--motion-*` custom properties and calm remapping (`:root[data-calm='true']`, `prefers-reduced-motion: reduce`).
- `src/lib/motion/{tokens,presets,parallax,calm,lifecycle,index}.ts` — typed, SSR-safe motion foundation.
- `.conductor/evidence/motion-bundle-evidence.json` — isolated production bundle measurements (artifact under `.conductor/evidence/`, gitignored by `.gitignore`).

## Deviations

- None outside Touches. Within `src/styles/tokens.css`, the pre-existing `--motion-duration-fast` declaration was moved from the reader-shell block into the Motion block so all `--motion-*` tokens are grouped; its value (`160ms`) is unchanged.
- `.conductor/evidence/motion-bundle-evidence.json` is an allowed evidence artifact but is gitignored, so it exists on disk only (not in a commit).

## Notes

- Calm policy: effective calm = OS `prefers-reduced-motion: reduce` OR persisted in-app preference. The preference key is `little-library.motion.calm.v1` with payload `{ version: 1, calm: boolean }`, default off; corrupt/wrong-version/unavailable/throwing storage resolves to off. State exposes `forcedBySystem` so UI can indicate OS-enforced calm. Storage writes that fail still update in-memory state for the session.
- Calm presets: page transitions are opacity-only, 140 ms (`--motion-calm-fade-duration`) with zero translate, or 0 ms/no-fade when `immediatePageTransition` is requested; parallax depth/travel and ambient drift are disabled/zero; settling is 0 ms.
- Markup convention for Phase 2/3: `src/styles/global.css` remaps active motion tokens under `:root[data-calm='true']` and `@media (prefers-reduced-motion: reduce)`. Phase 2 should set `data-calm` on the root element from the effective calm state and consume `src/lib/motion/index.ts` for presets, policy, lifecycle and storage.
- Production CSS grew by 0.27 kB gzip; production JS is unchanged because Motion is not imported by app code in Phase 1. Existing e2e budget test (`tests/e2e/deploy-artifacts.spec.ts`) was not modified; budget compliance was confirmed by the production build output and measured totals.
- Initial `pnpm verify` attempts failed only on lint style rules in new motion files (spread in `for…of`, conditional `expect`, missing `toThrow` messages); those were fixed and the final `pnpm verify` passed with exit 0.

## Primary verification

- **Reviewer:** primary agent (independent re-run)
- **Date:** 2026-12-16
- **Command:** `pnpm verify` (format:check, lint, check, test:coverage, validate:assets, validate:content, check:docs, build)
- **Exit code:** 0
- **Result:** Passed - 20 test files / 329 tests passed; motion modules 96.18% statements / 93.47% branches / 96.55% lines; svelte-check 0 errors / 0 warnings; asset, content, and docs checks OK; production build JS 188.80 kB raw / 56.58 kB gzip, CSS 17.94 kB raw / 4.16 kB gzip. `phase_guard.py` confirms clean working tree except this evidence file, no state/secret violations, and no files outside Touches.
