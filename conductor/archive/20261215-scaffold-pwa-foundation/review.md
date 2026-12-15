# Review: Scaffold the Vite + Svelte + TypeScript PWA foundation with pinned tooling, fonts, tokens, and verify scripts

- **Track:** `20261215-scaffold-pwa-foundation`
- **Type:** `chore`
- **Branch:** `chore/20261215-scaffold-pwa-foundation`
- **Range:** `b2ad06e581c10be871d621f4b09dfe460c68f4dd..ba62bdc`
- **Date:** `2026-12-15`
- **Verdict:** `PASS WITH FINDINGS`

## Summary

All three phases are verified with evidence, all 13 planned tasks are implemented, and the non-Conductor diff stays within each phase's `Touches` plus the recorded Phase 1 `pnpm-workspace.yaml` deviation. The integrated gate (`pnpm verify:full`, `4b9afff`) covers the reviewed tree unchanged. No Critical, High or Medium defects were found. Three Low findings cover two README inaccuracies and duplicate Workbox precache entries; all three are fixed in Phase R1.

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| format | `pnpm format:check` | pass | `verification/integrated.md` (`4b9afff`) |
| lint | `pnpm lint` | pass | `verification/integrated.md` |
| typecheck | `pnpm check` | pass | `verification/integrated.md` |
| unit + coverage | `pnpm test:coverage` | pass — 22 tests, 98.36% statements / 94.95% branches / 100% functions / 98.32% lines | `verification/integrated.md` |
| assets | `pnpm validate:assets` | pass — 5/5 checks | `verification/integrated.md` |
| build / budget | `pnpm build` | pass — JS 12.29 kB gzip, CSS 1.64 kB gzip | `verification/integrated.md` |
| E2E + a11y | `pnpm test:e2e` | pass — 16 passed, 2 Chromium-only skips | `verification/integrated.md` |
| visual | `pnpm test:visual` | pass — 1 baseline | `verification/integrated.md` |
| full gate | `pnpm verify:full` | pass | `verification/integrated.md` |

Checks were reused because `git diff --name-only 4b9afff..HEAD -- . ':!conductor'` was empty at review time.

## Requirements

| ID | Implemented by | Verified by | Status |
| --- | --- | --- | --- |
| FR-1 Vite + Svelte + TS strict SPA | P1.T1 | `package.json`, `tsconfig.json`, `pnpm check` | covered |
| FR-2 pnpm pinning / exact deps / lockfile | P1.T1, P3.T3 | `package.json`, `.npmrc`, `pnpm-lock.yaml`, frozen reinstall | covered |
| FR-3 Single token source + override | P1.T3 | `src/styles/tokens.css`, `content.test.ts`, dusk E2E | covered |
| FR-4 Self-hosted Andika/Fredoka + OFL | P1.T3 | `fonts.css`, WOFF2 files, OFL texts, E2E font/licence checks | covered |
| FR-5 Branded accessible start screen | P1.T4 | `App.svelte`, E2E heading/lang/axe/overflow/reduced motion | covered |
| FR-6 Minimal PWA foundation | P2.T1 | `vite.config.ts`, manifest, icons, `pwa.spec.ts` | covered |
| FR-7 15 scripts + exact verify chain | P1.T2 | `package.json:6-21`, `integrated.md` | covered |
| FR-8 Pure Node `validate:assets` | P1.T5, P2.T2 | `validate-assets.ts`, CLI unit tests | covered |
| FR-9 Vitest + 80% gate | P1.T2, P1.T5, P2.T2 | `vitest.config.ts`, 22 tests, coverage report | covered |
| FR-10 Playwright E2E + axe, Chromium/WebKit | P1.T6, P2.T3 | `start-screen.spec.ts`, `pwa.spec.ts` | covered |
| FR-11 Chromium visual baseline | P1.T6, P2.T4 | `tests/visual/start-screen.spec.ts`, committed baseline | covered |
| FR-12 Repo hygiene + docs | P3.T1, P3.T2, P3.T3 | hygiene files, `LICENSE`, `README.md`, dependency notice | covered — Low doc nits fixed in R1 |
| NFR-1 Small/fast scaffold budgets | P2.T1 | 12.29 kB JS / 1.64 kB CSS gzip vs 100/30 budgets | covered |
| NFR-2 Accessibility baseline | P1.T4, P2.T3 | axe zero serious/critical, reduced motion, zoom allowed | covered |
| NFR-3 Privacy/security/licences | P2.T1, P2.T3, P3.T2 | zero third-party requests, no analytics/env, dependency notice | covered |
| NFR-4 Type safety/code quality | P1.T2, P3.T3 | `format:check`, `lint`, `check` exit 0 | covered |
| NFR-5 Determinism/Windows portability | P2.T3, P2.T4, P3.T3 | Node/pnpm scripts, visual two-run stability, clean Windows install | covered |
| NFR-6 Browser reach | P2.T3 | Chromium + WebKit projects pass | covered |
| NFR-7 Licensing | P3.T2 | MIT `LICENSE`, OFL texts, dependency notice | covered |
| AC-1 Dev serves branded screen | P1.T1, P1.T3, P1.T4 | dev smoke + E2E | covered |
| AC-2 15 scripts + 6-layer verify | P1.T2 | `package.json`, `integrated.md` | covered |
| AC-3 Full gate clean, no leftover server | P1.T6, P2 | `integrated.md`, Phase 3 clean install + port checks | covered |
| AC-4 Validator pass/fail + tests | P1.T5, P2.T2 | 5/5 checks, validator CLI unit tests | covered |
| AC-5 Token-only start screen + theme override | P1.T3 | `content.test.ts`, dusk E2E | covered |
| AC-6 Same-origin fonts + licence files | P2.T3 | `start-screen.spec.ts` font and licence checks | covered |
| AC-7 Build emits manifest/icons/SW; preview registers; dev not | P2.T1 | `pwa.spec.ts` build/preview/dev checks | covered |
| AC-8 E2E Chromium + WebKit criteria | P2.T3 | 16 passed / 2 Chromium-only skips | covered |
| AC-9 Visual stability, change fails, `-u` | P1.T6, P2.T4 | Phase 2 negative-diff run, committed baseline | covered |
| AC-10 Coverage ≥80% fails below | P1.T2, P1.T5 | `vitest.config.ts`, coverage report | covered |
| AC-11 Hygiene files + accurate README | P3.T1, P3.T2, P3.T3 | files present; F1/F2 corrected in R1 | covered |
| AC-12 Static checks, exact pins, budget | P2.T1, P2.T4, P3.T3 | Phase 3 `verify:full` | covered |

## Findings

### Critical

- <none>

### High

- <none>

### Medium

- <none>

### Low

- **F1 — README misstates where reduced-motion defaults live** — fixed in R1
  - **File:** `README.md:85`
  - **What:** The structure comment says `global.css # base styles and reduced-motion defaults`, but `src/styles/global.css` has no reduced-motion rules; the override lives in `src/App.svelte:130-134`.
  - **Why:** Future components could assume a global rule that does not exist.
  - **Fix:** Change the comment to `# base styles`.
  - **Requirement:** FR-12, AC-11
  - **Test gap:** none (doc only)
- **F2 — README claims “no runtime dependencies” while Svelte is a dependency** — fixed in R1
  - **File:** `README.md:9`
  - **What:** `package.json:23-25` declares `svelte` under `dependencies`.
  - **Why:** The statement is inaccurate as a package statement; the intended meaning is no runtime services or third-party network requests.
  - **Fix:** Reword to “no runtime services or third-party requests”.
  - **Requirement:** FR-12, AC-11
  - **Test gap:** none (doc only)
- **F3 — Duplicate Workbox precache entries** — fixed in R1
  - **File:** `vite.config.ts:23-25`
  - **What:** `includeAssets` overlaps `workbox.globPatterns`; `dist/sw.js` lists every icon, both OFL texts and `manifest.webmanifest` twice with identical revisions.
  - **Why:** Redundant precache entries bloat the worker and are fragile if revision generation ever differs between the two paths.
  - **Fix:** Remove `includeAssets`; `globPatterns` already covers icons, licence texts and the manifest. Add an E2E assertion that precache URLs are unique.
  - **Requirement:** FR-6, NFR-1
  - **Test gap:** `pwa.spec.ts` now asserts uniqueness of precache URLs.

## Overrides

- <none>

## Plan compliance

- **Phase 1 (`6da4eec`):** Result/Checkpoint/Evidence present; P1.T1–T6 all `[x]`; diff within `Touches` except `pnpm-workspace.yaml`, recorded and accepted in `verification/phase-1.md`.
- **Phase 2 (`3650d84`):** Result/Checkpoint/Evidence present; P2.T1–T4 all `[x]`; all changes within `Touches`.
- **Phase 3 (`5720f4f`):** Result/Checkpoint/Evidence present; P3.T1–T3 all `[x]`; all changes within `Touches`.
- **Integrated gate:** `4b9afff` records `pnpm verify:full` pass; no non-Conductor changes after it at review time.
- No silent drops, missing evidence, or out-of-touch application changes.

## Out of scope

None observed. No reader, story schema, Motion, Zod, audio/narration, SVG kit, router, backend, CI, deployment or remote configuration was added. No secrets, env files, analytics or cookies.

## Debt

- <none>

## Doc sync

`none` — review fixes corrected README wording and precache configuration only. `conductor/tech-stack.md` was already synchronized before review; product, product guidelines and spec needed no further change.

## History

| Round | Verdict | Critical | High | Medium | Low | Fixed |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | PASS WITH FINDINGS | 0 | 0 | 0 | 3 | 3 |
