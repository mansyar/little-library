# Phase R1 — Review Fixes — 20261215-scaffold-pwa-foundation

- **Goal:** Resolve review findings F1, F2 and F3.
- **Date:** 2026-12-15
- **Base:** `ba62bdc`
- **Result:** verified

## Findings resolved

- **F1 — README reduced-motion claim:** `README.md` now describes `global.css` as `# base styles`; the reduced-motion override remains where it is implemented, in `src/App.svelte`.
- **F2 — README “no runtime dependencies”:** reworded to “no runtime services and no third-party network requests”, which is accurate with `svelte` declared under `dependencies`.
- **F3 — Duplicate Workbox precache entries:** removed `includeAssets` and excluded `png`/`webmanifest` from `workbox.globPatterns`; the manifest and its icons are precached once by vite-plugin-pwa, while fonts, licence texts, JS, CSS and HTML still come from the glob. `dist/sw.js` now lists 14 unique precache URLs (previously 18 entries / 14 unique). `tests/e2e/pwa.spec.ts` asserts that precache URLs are unique.

## Verification

Command: `pnpm verify:full`

Exit code: `0`

- `format:check`: pass (30 files).
- `lint`: pass (oxlint, zero findings).
- `check`: pass (svelte-check 0 errors, 0 warnings).
- `test:coverage`: pass — 22 tests; 98.36% statements, 94.95% branches, 100% functions, 98.32% lines.
- `validate:assets`: pass — 5/5 checks.
- `build`: pass — PWA precache 14 entries (114.23 KiB); JS 12.29 kB gzip, CSS 1.64 kB gzip.
- `test:e2e`: pass — 16 passed, 2 Chromium-only service-worker checks skipped on WebKit.
- `test:visual`: pass — 1 Chromium baseline.

## Notes

No product, scope, dependency or behaviour change beyond removing redundant precache entries. The README corrections are documentation-only.
