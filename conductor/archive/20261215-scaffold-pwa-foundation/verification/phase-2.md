# Phase 2 Verification — PWA foundation, complete asset validator, and full browser/visual coverage

- **Track:** `20261215-scaffold-pwa-foundation` — Scaffold the Vite + Svelte + TypeScript PWA foundation with pinned tooling, fonts, tokens, and verify scripts
- **Phase:** 2 — PWA foundation, complete asset validator, and full browser/visual coverage
- **Date:** 2026-12-15
- **Branch:** `chore/20261215-scaffold-pwa-foundation`
- **Base commit:** `39c74bcb76386a2599bbcb21adb7b4cdc8a815ae`
- **Head commit (verified):** `2b6f6e051ca0ca4e4d5f2d85bd2f9bdf896efcdb`
- **Result:** verified

## Commands

All commands ran synchronously in the foreground on Windows with Node `v24.22.2` and pnpm `12.21.0`.

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| setup | `pnpm add -D vite-plugin-pwa@2.0.0 --save-exact` | 0 | Exact-pinned `vite-plugin-pwa@2.0.0` (supports Vite 8); lockfile updated and committed. |
| static | `pnpm format` / `pnpm format:check` | 0 | All 28 matched files formatted (`oxfmt`). |
| static | `pnpm lint` | 0 | `oxlint .` zero errors/warnings. |
| static | `pnpm check` | 0 | `svelte-check` 0 errors, 0 warnings. |
| unit | `pnpm test:coverage` | 0 | 2 files, 22 tests passed. Statements 98.36% (180/183), branches 94.95% (113/119), functions 100% (22/22), lines 98.32% (176/179); 80% thresholds enforced. |
| asset | `pnpm validate:assets` | 0 | `Asset validation passed: 5/5 checks OK (tokens, manifest, icons, fonts, licenses).` |
| build | `pnpm build` | 0 | Emitted `manifest.webmanifest`, `sw.js`, `workbox-2fbc6a65.js`, `registerSW.js`, placeholder icons, fonts and OFL licence files; JS 30.66 kB (`12.29 kB` gzip by Vite), CSS 5.19 kB (`1.64 kB` gzip by Vite). |
| asset/budget | `node .conductor/evidence/phase-2/check-budget.mjs` | 0 | Independent gzip measurement: JS 12.13 kB gzip (budget ≤ 100 kB), CSS 1.63 kB gzip (budget ≤ 30 kB), SW registration script 0.13 kB gzip separate. |
| dev smoke | `node .conductor/evidence/phase-2/check-dev.mjs` | 0 | Dev server served the start screen with `/@vite/client` and Svelte `import.meta.hot` hooks; no SW/registerSW/manifest injection; server stopped cleanly. |
| e2e / a11y | `pnpm test:e2e` | 0 | 16 passed, 2 Chromium-only tests skipped on WebKit with reason: Chromium + WebKit start-screen/axe/overflow/reduced-motion/console/third-party/licence checks; PWA build artifact checks on both engines; Chromium preview SW registration check; Chromium dev no-SW check. |
| visual | `pnpm test:visual -- -u` | 0 | Baseline update workflow regenerated the committed Chromium baseline (unchanged, deterministic). |
| visual | `pnpm test:visual` (two consecutive runs) | 0 | Both consecutive runs matched the committed baseline (1 test each, `maxDiffPixels: 0`). |
| visual negative | `pnpm test:visual` after temporary tagline edit | 1 | Failed as expected with 2483 differing pixels (ratio 0.01); temporary edit reverted and baseline re-passed. |
| phase gate | `pnpm verify` | 0 | Ran `format:check → lint → check → test:coverage → validate:assets → build` in order. |
| full gate | `pnpm verify:full` | 0 | `verify → test:e2e → test:visual` all passed; no listeners remained on ports 4173/4174/5175/5176. |

## Acceptance Criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| AC-3 | From clean checkout after install, `pnpm verify:full` exits 0 including Chromium + WebKit E2E and visual, with no leftover server. | `pnpm verify:full` exited 0; 16 E2E passed + 2 intentionally skipped Chromium-only checks on WebKit; visual passed; port check clean. | met |
| AC-4 | `pnpm validate:assets` passes valid starter assets and exits non-zero with clear messages when token group, manifest/icon, or font/licence file is missing/invalid; unit tests cover pass/fail. | `pnpm validate:assets` 5/5 checks OK; unit tests cover token, manifest missing/invalid JSON/non-object/fields/colours/icons, each required icon missing/wrong-dimension/not-PNG/broken IHDR, fonts and licences plus CLI exit codes (22 tests, ≥94% coverage). | met |
| AC-6 | Built app serves Andika + Fredoka from same-origin bundled assets only; OFL licence files present; E2E observes zero requests to non-same-origin hosts. | Both-engine E2E asserts zero third-party requests, loaded Andika/Fredoka from same-origin bundled WOFF2, and HTTP 200 OFL licence files containing SIL Open Font License text; `dist/fonts/licenses/` contains both files. | met |
| AC-7 | `pnpm build` emits valid web manifest, 192/512/maskable PNG icons and a service worker; preview registers the worker (Chromium check); dev does not. | `dist/manifest.webmanifest` valid fields + token colours, three valid PNG icons with verified dimensions, `dist/sw.js` emitted; Chromium preview test confirms `/sw.js` active and manifest/icons served; Chromium dev test confirms 0 registrations and no SW/manifest requests; dev smoke script confirms no production-only injection. | met |
| AC-8 | E2E passes on Chromium and WebKit: heading visible, no console/page errors, reduced-motion emulation, no horizontal overflow at 1280×800 or 390×844, axe zero serious/critical. | Both-engine E2E suite passed all start-screen checks including axe serious/critical zero and overflow at both viewports. | met |
| AC-9 | `pnpm test:visual` passes on two consecutive runs against committed baseline and fails when start screen changes; baseline update workflow works. | Two consecutive passes after `pnpm test:visual -- -u`; temporary tagline change failed with pixel diff then passed after revert; diff and log saved under `.conductor/evidence/phase-2/`. | met |
| AC-12 | `pnpm format:check`, `pnpm lint`, `pnpm check` pass with zero errors; direct dependency versions exact; lockfile committed; build output within NFR-1 gzip budgets (measured and recorded). | All static checks exit 0; `vite-plugin-pwa@2.0.0` exact; lockfile committed; JS 12.13 kB gzip / CSS 1.63 kB gzip measured (Vite-reported 12.29 kB / 1.64 kB gzip), within 100 kB / 30 kB budgets. | met |

## Requirements Mapping

- **FR-6 / P2.T1:** `vite-plugin-pwa` 2.0.0 `generateSW` build with manifest from `tools/assets/manifest.json`, placeholder PNG icons in `public/icons/`, production-only registration via injected `registerSW.js` (`injectRegister: 'script'`, `devOptions.enabled: false`). `theme_color` `#a6432a` and `background_color` `#fbf3e4` mirror `--color-accent` and `--color-paper`; the validator enforces consistency with `src/styles/tokens.css`.
- **FR-8 / P2.T2:** `tools/assets/validate-assets.ts` checks tokens, manifest, icons, fonts and licences with pure Node and concise failure output; extensible `AssetCheck` list preserved.
- **FR-9:** Vitest unit coverage 22 tests, 98.36% statements / 94.95% branches / 100% functions / 98.32% lines.
- **FR-10 / NFR-2 / NFR-3 / NFR-6 / P2.T3:** Chromium + WebKit E2E plus axe and licence/PWA checks; no third-party requests; isolated contexts; `serviceWorkers: 'block'` retained for ordinary E2E/visual runs and explicitly allowed only in isolated PWA checks; dev server spawned and terminated cleanly in a `finally` block.
- **FR-11 / NFR-5 / P2.T4:** Chromium visual baseline at 1280×800 DPR 1 with `document.fonts.ready`, font checks, explicit animation/transition disable style, computed `animationName === 'none'`, deterministic screenshot options, and verified consecutive-run stability plus update/failure workflow.
- **NFR-1:** Production start-screen JS and CSS measured under budgets; dev HMR smoke verified.

## Evidence Paths

- Report: `conductor/tracks/20261215-scaffold-pwa-foundation/verification/phase-2.md`
- Production PWA sources: `vite.config.ts`, `tools/assets/manifest.json`, `public/icons/icon-192.png`, `public/icons/icon-512.png`, `public/icons/icon-maskable-512.png`
- Validator and unit tests: `tools/assets/validate-assets.ts`, `tests/unit/validate-assets.test.ts`
- E2E suites: `tests/e2e/start-screen.spec.ts`, `tests/e2e/pwa.spec.ts`, `playwright.config.ts`
- Visual baseline and test: `tests/visual/start-screen.spec.ts`, `tests/visual/__screenshots__/start-screen.spec.ts/start-screen.png`, `playwright.config.visual.ts`
- Ignored evidence artifacts: `.conductor/evidence/phase-2/` (`generate-icons.mjs`, `check-budget.mjs`, `bundle-budget.txt`, `check-dev.mjs`, `visual-change-fail.txt`, `visual-change-diff.png`, `start-screen-baseline.png`)

## Deviations

None. All modified/created project files are within the Phase 2 Touches; evidence artifacts live under gitignored `.conductor/evidence/`.

## Notes

- **Manifest source:** `tools/assets/manifest.json` is the single source consumed by both `vite.config.ts` (for `vite-plugin-pwa`) and `validate:assets`; token-derived colours are validated against the base `:root` declarations in `src/styles/tokens.css`, so theme overrides (`data-theme="dusk"`) do not affect manifest validation.
- **Placeholder icons:** Generated with a pure Node PNG encoder script (supersampled rounded shapes using token colours) to avoid adding an image dependency; simple token-coloured book marks intended for replacement in RM-16.
- **Service worker:** `injectRegister: 'script'` injects `registerSW.js` only into the production build; `devOptions.enabled: false` keeps `pnpm dev` free of SW registration and manifest injection. Preview registration is exercised only in Chromium with a fresh context and explicit unregister afterwards; ordinary E2E/visual tests keep `serviceWorkers: 'block'` to prevent stale-SW flakes.
- **Visual test:** Explicitly waits for `document.fonts.ready`, checks loaded fonts, injects a disable-animation/transition style and asserts computed `animationName === 'none'` before screenshot; `pnpm test:visual -- -u` regenerated the identical committed baseline. Negative check log and diff are preserved under `.conductor/evidence/phase-2/`.
- **Tooling:** `vite-plugin-pwa` 2.0.0 supports Vite 8 in its peer range; pnpm lockfile was updated with the exact pin. Vite still prints a non-fatal "no Svelte config found" info message (unchanged from Phase 1). E2E reports 2 skipped WebKit tests for the explicitly Chromium-only AC-7 service-worker checks; no required check was skipped silently.

## Primary verification

- **Command:** `pnpm verify:full`
- **Exit code:** 0
- **Result:** passed on 2026-12-15 - format:check, lint, svelte-check (0/0), test:coverage (22 tests, 98.36% statements / 94.95% branches / 100% functions / 98.32% lines), validate:assets (5/5: tokens, manifest, icons, fonts, licenses), build (manifest, sw.js, registerSW.js, three valid icons; JS 12.29 kB gzip, CSS 1.64 kB gzip), 16 Chromium+WebKit E2E passed with 2 intentionally Chromium-only service-worker checks skipped on WebKit, and 1 Chromium visual baseline passed.
- **Accepted deviation:** none - `tools/assets/manifest.json` is inside Phase 2 `tools/assets/**` Touches and is the single manifest source shared by the build and validator.
