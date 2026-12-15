# Phase 1 Verification — Foundation, tokens, fonts, start screen, and command contract

- **Track:** `20261215-scaffold-pwa-foundation` — Scaffold the Vite + Svelte + TypeScript PWA foundation with pinned tooling, fonts, tokens, and verify scripts
- **Phase:** 1 — Foundation, tokens, fonts, start screen, and command contract
- **Date:** 2026-12-15
- **Branch:** `chore/20261215-scaffold-pwa-foundation`
- **Base commit:** `9ec89fb0668da5bf887641cd89b108e1e6308d58`
- **Head commit (verified):** `e836cb918260274cf2a6fa9210876589654e557f`
- **Result:** verified

## Commands

All commands ran synchronously in the foreground on Windows with Node `v24.22.2` and pnpm `12.21.0`.

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| setup | `pnpm install` | 0 | Installed 85 packages with exact pins; committed `pnpm-lock.yaml`. WebKit 2405 downloaded via `pnpm exec playwright install chromium webkit` because Playwright 1.66 needed a newer WebKit revision. |
| setup | `pnpm install --frozen-lockfile` | 0 | Lockfile up to date; frozen install succeeds. |
| static | `pnpm format:check` | 0 | All 26 matched files formatted (`oxfmt --check .`). |
| static | `pnpm lint` | 0 | `oxlint .` zero errors/warnings. |
| static | `pnpm check` | 0 | `svelte-check` 0 errors, 0 warnings. |
| unit | `pnpm test:coverage` | 0 | 2 files, 14 tests passed. Statements 96.8% (91/94), branches 88.63% (39/44), functions 100% (15/15), lines 96.66% (87/90); thresholds set to 80% across all four metrics. |
| asset | `pnpm validate:assets` | 0 | `Asset validation passed: 3/3 checks OK (tokens, fonts, licenses).` |
| build | `pnpm build` | 0 | Production build emitted hashed WOFF2 fonts, CSS and JS; JS `30.66 kB` (`12.29 kB` gzip), CSS `5.19 kB` (`1.64 kB` gzip), within NFR-1 budgets. |
| e2e / a11y | `pnpm test:e2e` | 0 | 10 tests passed: 5 on Chromium + 5 on WebKit, including clean console/page errors, zero third-party requests, axe zero serious/critical, reduced motion, overflow at 1280×800 and 390×844, token theme override. |
| visual | `pnpm test:visual -- -u` | 0 | Generated/updated committed Chromium baseline for 1280×800 @ DPR 1 with fonts loaded and animations disabled. |
| visual | `pnpm test:visual` (two consecutive runs) | 0 | Baseline matched on both consecutive runs (1 test each). |
| phase gate | `pnpm verify` | 0 | Runs `format:check → lint → check → test:coverage → validate:assets → build` in the specified order. |
| full gate | `pnpm verify:full` | 0 | `verify → test:e2e → test:visual` all passed; no listeners remained on ports 4173/4174 after completion. |
| dev smoke | `node .conductor/evidence/phase-1/check-dev.mjs` | 0 | Dev server served `index.html` with `Little Library` title; Vite process terminated and no listener remained on port 5175. |

## Acceptance Criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| AC-1 | After `pnpm install`, `pnpm dev` serves the branded start screen styled by tokens with bundled Andika + Fredoka. | Dev smoke served the start screen; E2E observes loaded `Fredoka`/`Andika` from same-origin bundled WOFF2; built fonts and OFL files present in `dist/`; visual baseline shows branded screen. | met |
| AC-2 | `package.json` contains all 15 required scripts; `pnpm verify` runs the six layers in order and exits 0. | `package.json` scripts; `pnpm verify` inside `pnpm verify:full` exited 0 with logs showing exact order. | met |
| AC-3 | From clean checkout after install, `pnpm verify:full` exits 0 including Chromium + WebKit E2E and visual, with no leftover server. | `pnpm install --frozen-lockfile` + `pnpm verify:full` exit 0; 10 E2E + 1 visual passed; port check showed no listeners on 4173/4174. | met |
| AC-4 | `pnpm validate:assets` passes valid starter assets and exits non-zero with clear messages when token group/font/licence missing or invalid; unit tests cover pass/fail. | `pnpm validate:assets` passed 3/3; unit tests cover missing token source/group, missing font stylesheet, missing swap/unreferenced font, missing/corrupt WOFF2, directory masquerading, missing/invalid licence, custom Phase 2 checks and CLI exit codes. | met |
| AC-5 | Start screen references tokens via `var(--...)`; runtime theme override changes computed colour without component edits. | `src/App.svelte` contains no raw colours; unit test verifies every `var(--token)` is defined in `tokens.css`; E2E sets `data-theme="dusk"` and asserts computed background/colour change while font stays the same. | met |
| AC-9 | `pnpm test:visual` passes on two consecutive runs and fails when screen changes; baseline update via `pnpm test:visual -- -u` works. | Consecutive visual runs passed against committed baseline; exact update command regenerated baseline successfully with `maxDiffPixels: 0`. | met |
| AC-10 | `pnpm test:coverage` passes at ≥ 80% and is configured to fail below threshold; output clear. | `vitest.config.ts` enforces 80% thresholds for statements/branches/functions/lines; run reported 96.8% / 88.63% / 100% / 96.66%. | met |

## Evidence Paths

- Committed visual baseline: `tests/visual/__screenshots__/start-screen.spec.ts/start-screen.png`
- Evidence copy of baseline screenshot: `.conductor/evidence/phase-1/start-screen-baseline.png` (gitignored)
- Production bundle file list: `.conductor/evidence/phase-1/dist-files.txt` (gitignored)
- Dev server smoke script: `.conductor/evidence/phase-1/check-dev.mjs` (gitignored)
- Report: `conductor/tracks/20261215-scaffold-pwa-foundation/verification/phase-1.md`

## Deviations

- `pnpm-workspace.yaml` added outside `Touches`: pnpm 12.21.0 automatically created it to record `minimumReleaseAgeExclude` entries for the freshly pinned exact versions (`oxfmt`, `oxlint`, `svelte`, `vite`). Keeping it preserves reproducible installs and supply-chain policy checks; no extra dependencies were added.

## Notes

- **NFR-1 measurements:** production JS `30.66 kB` / `12.29 kB` gzip (budget 100 kB gzip); CSS `5.19 kB` / `1.64 kB` gzip (budget 30 kB gzip). Fonts `16.24–19.47 kB` each bundled same-origin.
- **Contrast measurements:** light theme body ink/paper `14.28:1`, soft ink/paper `8.25:1`; dusk override ink/paper `13.50:1`, soft ink/paper `9.67:1` — all above WCAG 2.2 AA 4.5:1. axe reported zero serious/critical violations on both browser engines.
- **Fonts/licences:** Andika 400/700 and Fredoka 500/600 latin WOFF2 vendored from Fontsource 5.3.1 under `src/assets/fonts/`; OFL 1.1 texts in `public/fonts/licenses/` and copied into `dist/fonts/licenses/`. `font-display: swap` declared for all faces. Display face is selected through the single `--type-display-family` token.
- **Validator extensibility:** `tools/assets/validate-assets.ts` exports `AssetCheck`, `DEFAULT_CHECKS` and `runValidation(root, checks)`; Phase 2 can append manifest/icon checks without changing CLI behaviour. It is pure Node (native TypeScript type stripping), no Python.
- **Tooling notes:** `src/svelte-modules.d.ts` provides an explicit `*.svelte` module declaration because `svelte-check` did not pick up Svelte's ambient wildcard declaration; `typescript` pinned to `6.0.3` (current 6.x) to satisfy `svelte-check@4.8.0` peer range (`^5 || ^6 || ^7.1`) while latest `7.0.2` was outside it. `tests/e2e/run.ts` and `tests/visual/run.ts` strip the literal `--` that pnpm 12 forwards so exact invocations `pnpm test:visual -- -u` and `pnpm test:e2e -- --project=...` reach Playwright correctly. Playwright `serviceWorkers: 'block'` isolates contexts for Phase 2.
- **Out of scope left untouched:** no manifest/icons/service worker/PWA plugin, no router/backend, no Motion/Zod, no README/LICENSE (Phase 3), no CI/remote changes. Vite prints a non-fatal "no Svelte config found" info message because no `svelte.config.js` exists; `vite.config.ts` remains clean for Phase 2 edits.

## Primary verification

- **Command:** `pnpm verify:full`
- **Exit code:** 0
- **Result:** passed on 2026-12-15 - format:check, lint, check, test:coverage (14 tests, >= 80%), validate:assets (3/3), build (JS 12.29 kB gzip, CSS 1.64 kB gzip), 10 Chromium+WebKit E2E tests, 1 Chromium visual test.
- **Accepted deviation:** `pnpm-workspace.yaml` is the smallest necessary pnpm 12 supply-chain config file auto-created for exact pins; accepted.
