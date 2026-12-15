# Phase 3 Verification — Documentation, licences, and repo hygiene

- **Track:** `20261215-scaffold-pwa-foundation` — Scaffold the Vite + Svelte + TypeScript PWA foundation with pinned tooling, fonts, tokens, and verify scripts
- **Phase:** 3 — Documentation, licences, and repo hygiene
- **Date:** 2026-12-15
- **Branch:** `chore/20261215-scaffold-pwa-foundation`
- **Base commit:** `9b16a6bfd75e6dc6c9c4af3cb073c762500820d8`
- **Head commit (verified):** `6ad081cb4a81b19a7fb0fe0f6ffaaaeced976ed1`
- **Result:** verified

## Commands

All commands ran synchronously in the foreground on Windows with Node `v24.22.2` and pnpm `12.21.0`.

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| docs | `pnpm format:check` (before formatting) | 1 | Reported formatting issues in new `README.md` and `docs/dependency-licenses.md`. |
| docs | `pnpm format` | 0 | Formatted all 30 matched files (`oxfmt`); only the two new markdown files changed. |
| setup | `Remove-Item -Recurse -Force node_modules; pnpm install --frozen-lockfile` | 0 | Clean install from the committed lockfile; lockfile up to date, 395 packages linked from local store, all direct dependencies at exact pinned versions. |
| static | `pnpm format:check` | 0 | All matched files formatted (`oxfmt`, 30 files). |
| static | `pnpm lint` | 0 | `oxlint .` zero errors/warnings. |
| static | `pnpm check` | 0 | `svelte-check` 0 errors, 0 warnings. |
| unit | `pnpm test:coverage` | 0 | 2 files, 22 tests passed; statements 98.36% (180/183), branches 94.95% (113/119), functions 100% (22/22), lines 98.32% (176/179); 80% gate enforced. |
| asset | `pnpm validate:assets` | 0 | `Asset validation passed: 5/5 checks OK (tokens, manifest, icons, fonts, licenses).` |
| build | `pnpm build` | 0 | Production build emitted `manifest.webmanifest`, `sw.js`, `workbox-2fbc6a65.js`, `registerSW.js`, fonts and icons; JS 30.66 kB (`12.29 kB` gzip), CSS 5.19 kB (`1.64 kB` gzip), within NFR-1 budgets. |
| e2e / a11y | `pnpm test:e2e` | 0 | 16 passed, 2 Chromium-only service-worker checks skipped on WebKit; start-screen, axe, overflow, reduced-motion, third-party-request, licence and PWA checks passed. |
| visual | `pnpm test:visual` | 0 | 1 Chromium visual baseline test passed. |
| full gate | `pnpm verify:full` | 0 | `verify` → `test:e2e` → `test:visual` all passed from a clean install. |

## Acceptance Criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| FR-12 / AC-11 | `LICENSE` (MIT), `README.md`, `.editorconfig`, `.nvmrc`, `.gitattributes`, expanded `.gitignore`, and dependency-licence note exist; README commands are complete and accurate, including `pnpm exec playwright install chromium webkit`. | `LICENSE` (`Copyright (c) 2026 mansyar`, MIT); `README.md` includes prerequisites, install steps, all 15 scripts in a command table, verification tiers, structure, tokens, fonts, PWA notes and pre-alpha status; `docs/dependency-licenses.md` lists all direct dependencies and bundled OFL fonts; hygiene audit below. | met |
| NFR-7 / AC-6 | App code MIT; Andika/Fredoka under OFL 1.1 with licence texts included; testing/dev tools recorded; nothing GPL redistributed; bundled fonts same-origin only. | MIT `LICENSE`; font licence files `public/fonts/licenses/Andika-OFL.txt` and `Fredoka-OFL.txt` bundled and served; `docs/dependency-licenses.md` records MIT/Apache-2.0/MPL-2.0 dev/runtime tools; E2E confirmed zero third-party requests and same-origin font/licence serving. | met |
| NFR-5 / AC-12 | `pnpm format:check`, `pnpm lint`, `pnpm check` pass with zero errors; direct dependency versions exact; lockfile committed and in sync; clean install works on Windows. | `pnpm verify:full` exited 0 after clean `pnpm install --frozen-lockfile`; all `package.json` direct dependency versions have no `^`/`~`; `pnpm-lock.yaml` committed and up to date; JS 12.29 kB / CSS 1.64 kB gzip within budgets. | met |

## Requirements Mapping

- **P3.T1 (FR-12, AC-11):** Added `README.md` describing the pre-alpha scaffold, stack, Node 24 / pnpm 12 prerequisites, install and Playwright browser install, all 15 commands, verification tiers, project structure, design-token override pattern (`data-theme="dusk"`), self-hosted Andika/Fredoka fonts and OFL paths, PWA notes (manifest source, placeholder icons, production-only service worker, offline UX deferred to RM-16) and out-of-scope items.
- **P3.T2 (FR-12, NFR-7, AC-6, AC-11):** Added MIT `LICENSE` (`Copyright (c) 2026 mansyar`) and `docs/dependency-licenses.md` dated 2026-12-15, with licences verified from installed `node_modules/<package>/package.json` `license` fields plus bundled OFL 1.1 font paths.
- **P3.T3 (FR-12, NFR-5, AC-12):** Audited hygiene files and fixed the one gap (`.npmrc` lacked `engine-strict=true`).

## Hygiene Audit

| File | Audit result | Action |
| --- | --- | --- |
| `.editorconfig` | `root = true`, UTF-8, LF, 2-space indent, final newline, trailing-whitespace trim (disabled for Markdown). Matches repo. | No change. |
| `.nvmrc` | `24`, consistent with `engines.node` `>=24 <25`. | No change. |
| `.gitattributes` | `* text=auto eol=lf`; binary markers for `*.woff2`, `*.png`, `*.jpg`, `*.tgz`. | No change. |
| `.gitignore` | Ignores `.conductor/` (includes `.conductor/evidence/` and local runs), `node_modules/`, `dist/`, `coverage/`, `test-results/`, `playwright-report/`, `blob-report/`, `playwright/.cache/`, diff screenshots, OS/editor noise and env files. Evidence paths and local `pr.md` handling are consistent with the workflow (no tracked `.conductor` files; evidence remains under gitignored `.conductor/evidence/`). | No change. |
| `.npmrc` | Had `save-exact=true` but was missing `engine-strict=true`. | Added `engine-strict=true`. |
| Exact pins | Every direct dependency in `package.json` uses an exact version (no `^`/`~`); `packageManager` is `pnpm@12.21.0`; `engines.node` is `>=24 <25`. | No change. |
| Lockfile | `pnpm-lock.yaml` is committed and passed `pnpm install --frozen-lockfile` after removing `node_modules`. | No change. |

## Licence Verification Source

- Direct dependency licences read from each installed package's `node_modules/<name>/package.json` `license` field:
  - `svelte` 5.61.1 — MIT
  - `@axe-core/playwright` 4.14.1 — MPL-2.0
  - `@playwright/test` 1.66.0 — Apache-2.0
  - `@sveltejs/vite-plugin-svelte` 7.3.3 — MIT
  - `@types/node` 24.19.5 — MIT
  - `@vitest/coverage-v8` 5.1.2 — MIT
  - `oxfmt` 0.83.0 — MIT
  - `oxlint` 1.98.0 — MIT
  - `svelte-check` 4.8.0 — MIT
  - `typescript` 6.0.3 — Apache-2.0
  - `vite` 8.4.3 — MIT
  - `vite-plugin-pwa` 2.0.0 — MIT
  - `vitest` 5.1.2 — MIT
- Bundled fonts: `src/assets/fonts/andika-latin-{400,700}-normal.woff2` with `public/fonts/licenses/Andika-OFL.txt`; `src/assets/fonts/fredoka-latin-{500,600}-normal.woff2` with `public/fonts/licenses/Fredoka-OFL.txt`; both texts state SIL Open Font License 1.1.

## Evidence Paths

- Report: `conductor/tracks/20261215-scaffold-pwa-foundation/verification/phase-3.md`
- Documentation and licences: `README.md`, `LICENSE`, `docs/dependency-licenses.md`
- Hygiene files: `.editorconfig`, `.nvmrc`, `.gitattributes`, `.gitignore`, `.npmrc`, `package.json`, `pnpm-lock.yaml`
- Font licence texts: `public/fonts/licenses/Andika-OFL.txt`, `public/fonts/licenses/Fredoka-OFL.txt`

## Deviations

None. All changes are within the Phase 3 Touches.

## Notes

- **README outline:** pre-alpha status → what it is → stack → prerequisites → install → 15-command table → verification tiers → project structure → design tokens → fonts → PWA notes → pre-alpha caveats/out-of-scope → licence. Tone is calm and plain, with no CI, deployment or remote claims.
- **Licence verification:** direct dependency licences were verified from installed packages, not assumed; the notice is concise, dated 2026-12-15, and marks `@axe-core/playwright` as test-only (MPL-2.0).
- **Hygiene outcome:** only `.npmrc` required a fix (`engine-strict=true`); all other hygiene files and exact pins were already compliant. `pnpm install --frozen-lockfile` succeeded from a clean `node_modules` in 6s.
- **Full gate:** `pnpm verify:full` passed after the clean install with no code changes beyond documentation and `.npmrc`; E2E reports 2 intentionally skipped WebKit tests for Chromium-only service-worker checks.

## Primary verification

- **Command:** `pnpm verify:full`
- **Exit code:** 0
- **Result:** passed on 2026-12-15 - format:check (30 files), lint, svelte-check (0/0), test:coverage (22 tests, 98.36% statements / 94.95% branches / 100% functions / 98.32% lines), validate:assets (5/5), build (JS 12.29 kB gzip, CSS 1.64 kB gzip), 16 Chromium+WebKit E2E passed with 2 intentionally Chromium-only checks skipped on WebKit, and 1 Chromium visual baseline passed.
- **Accepted deviation:** none - README, LICENSE, dependency notice and the single `.npmrc` hygiene fix are all within Phase 3 Touches.
