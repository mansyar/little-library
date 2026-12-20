# Phase 1 Verification — Full Audio Precache, Offline Playback, and Manifest/Icons

- **Track:** 20261221-pwa-completion — Complete the PWA: manifest, icons, precache budget, offline replay, install hint, quiet updates, and CSP headers
- **Phase:** 1 — Full Audio Precache, Offline Playback, and Manifest/Icons
- **Date:** 2026-12-21
- **Branch:** `t3/pwa-completion`
- **Base commit:** `63fb197b2963183788fdad4f2bde446289b46e2e`
- **Head commit (implementation):** `78db42df49d4460d0946d977ca92191467bf585b` (evidence report committed separately)
- **Result:** **verified**

## Summary

All 45 committed audio MP3s (32 narration clips + 13 ambience/music beds), all 11 painted WebPs, the app shell, fonts, licenses, manifest and icons (including a new linked 180×180 `apple-touch-icon`) are precached by Workbox: **70 entries, 5,238,165 bytes (~5,115.40 KiB), within the 5.5 MiB / 5,767,168-byte budget**. `vite.config.ts` fails the production build when a required entry is omitted, an unwanted docs/audition/raw/review artifact appears, or the total exceeds budget. Production PWA E2E verifies offline narration and bed playback with network disabled, including blocked/missing clip fallback, Sound preference persistence, ducking, pause, all 11 painted deep links and client navigation. The manifest/icon audit adds the generated `public/icons/apple-touch-icon-180.png`, links it in `index.html`, and extends `validate-assets` with manifest-field, apple-touch-icon link/dimension and token-sync checks. `pnpm verify` passes.

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| Verification gate | `pnpm verify` | 0 | `format:check`/`lint`/`svelte-check` clean; 38 unit files, 580 tests pass; coverage 90.66% stmts / 85.51% branches / 90.40% funcs / 90.76% lines (all ≥80% gate); `validate:assets` 8/8 checks OK; `optimize:art:check` all 11 WebPs match masters; `validate:content` 1 story valid; `check:docs` 34 files / 365 links / 0 issues; `build` succeeds with precache guard, 70 entries, JS 98.07 kB gzip, CSS 7.41 kB gzip. |
| Targeted unit | `pnpm exec vitest run tests/unit/validate-assets.test.ts tests/unit/precache-guard.test.ts tests/unit/reader-shell-discipline.test.ts` | 0 | 3 files, 59 tests passed (including 8 new precache guard unit tests). |
| Targeted unit (docs) | `pnpm exec vitest run tests/unit/check-docs.test.ts` | 0 | 27 tests passed after updating stale pre-precache doc assertions. |
| Targeted E2E (standard command) | `pnpm test:e2e -- --project=chromium tests/e2e/deploy-artifacts.spec.ts tests/e2e/pwa.spec.ts` | 1 | Blocked before running against this worktree: port 4173 was already owned by another worktree's `vite preview` (`t3-d7ac9e38-044c88aa4a19b8b7`). Not a code failure; rerun with the isolated config below. |
| Targeted E2E (isolated port) | `pnpm exec playwright test --config .conductor/evidence/playwright.phase1.config.ts tests/e2e/deploy-artifacts.spec.ts tests/e2e/pwa.spec.ts tests/e2e/reader-narration.spec.ts tests/e2e/reader-audio-mix.spec.ts` | 0 | 31 Chromium tests passed in 53.7s against this worktree's production preview (port 4317): deploy artifacts/precache budget, PWA artifacts/SW registration, all 11 painted offline deep links, offline narration + ambience/music playback, dev SW isolation, and existing narration/audio-mix suites (blocked/missing calm fallback, Sound persistence, ducking, pause/stop). |
| Build | `pnpm build` | 0 | Vite build + PWA `generateSW`: 70 precache entries, `dist/sw.js` and `dist/workbox-2fbc6a65.js` emitted; closeBundle precache guard passed; JS 98.07 kB gzip, CSS 7.41 kB gzip, `index.html` 0.82 kB. |

## Acceptance Criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| AC-1 | Production precache contains all 45 audio MP3s (32 narration + 13 beds), 11 painted WebPs, shell, fonts, manifest/icons (70 entries total) within ≤5.5 MiB; guards/tests fail on omission or budget breach. | `vite.config.ts` `PRECACHE_*` constants, `readRequiredPrecacheUrls`, `validatePrecachePolicy`, `precacheGuardPlugin` (build fails closed); `tests/unit/precache-guard.test.ts` (70/45/11 membership, exact 5,767,168-byte limit pass and +1 byte fail, omitted audio failure, duplicates/unwanted/disallowed/missing-size failures); `tests/e2e/deploy-artifacts.spec.ts:139`; `tests/e2e/pwa.spec.ts:339`; `pnpm build` output 70 entries and build-time guard pass; measured dist total 5,238,165 bytes. | met |
| AC-2 | Offline production E2E with network disabled plays a narration clip plus ambience/music bed from precache and covers all 11 painted deep links and navigation, preserving calm fallback, Sound preference and ducking. | `tests/e2e/pwa.spec.ts:478` verifies offline 200 `fromServiceWorker()` responses for all 11 painted views, painted stage/image rendering, reload and page-4 Next/Back; `tests/e2e/pwa.spec.ts:555` verifies 70 cached entries/45 MP3s/11 WebPs, missing clip calm status + Listen retry, cover narration playback, `morning-meadow` + `morning-melody` fetch/decode/start, ducking to 0.075/0.1125 and restore to 0.3/0.45, pause, Sound Off persistence/no auto-start, Start story → page-1 narration/beds, Next → page-2 narration/`playful-woodland`+`playful-pluck`, zero page errors; preserved suites `tests/e2e/reader-narration.spec.ts` (blocked/missing fallback, Sound persistence) and `tests/e2e/reader-audio-mix.spec.ts` (ducking/stop) pass in the 31-test targeted run. | met |
| AC-3 | Manifest validates with required any/maskable icons plus linked 180×180 `apple-touch-icon`; theme/background token sync green. | `tools/assets/manifest.json` audited (name/short_name/description/lang/start_url/scope/display/colors/3 icons); `index.html` links `rel="icon"` and `<link rel="apple-touch-icon" sizes="180x180" href="/icons/apple-touch-icon-180.png" />`; `public/icons/apple-touch-icon-180.png` is 180×180 PNG; `tools/assets/validate-assets.ts` validates manifest description/lang/scope, token-synced theme/background (`--color-accent`/`--color-paper`), required icons, apple-touch link and file dimensions; `tests/unit/validate-assets.test.ts` covers missing/malformed link, missing/wrong/non-PNG touch icon and manifest field failures; `pnpm validate:assets` 8/8 checks OK; production PWA E2E checks HTML link and 180×180 icon delivery. | met |
| FR-1 | Complete shell/fonts/manifest/icons/11 painted WebPs/45 audio MP3s precached (70 entries), no docs/audition/raw/review artifacts. | `vite.config.ts` allowed/forbidden URL policy and guard; 70-entry `pnpm build`; deploy-artifacts/precache-guard tests reject `.svg/.wav/.ogg/.m4a/.aac`, kits, audition, raw, review, gallery and docs/art entries. | met |
| FR-2 | Offline narration + ambience/music beds load/play across story flow preserving Sound preference, ducking, pause/stop and calm error behavior. | `tests/e2e/pwa.spec.ts:555` real-audio probe with network disabled; existing `reader-narration.spec.ts` and `reader-audio-mix.spec.ts` pass. | met |
| FR-3 | Automated precache guards assert exact membership, byte budget and unwanted-file absence; fail on omission/budget breach. | `tests/unit/precache-guard.test.ts` (8 tests); `validatePrecachePolicy`; build-time closeBundle guard; `tests/e2e/deploy-artifacts.spec.ts` actual dist membership/budget assertion. | met |
| FR-4 | Manifest/icon completion with installability fields valid, linked 180×180 apple-touch-icon, any/maskable icon validation and token-synced colors. | `tools/assets/validate-assets.ts`, `tests/unit/validate-assets.test.ts`, `index.html`, `public/icons/apple-touch-icon-180.png`; `pnpm validate:assets` and `pnpm verify` green. | met |

## Evidence Paths

- `conductor/tracks/20261221-pwa-completion/verification/phase-1.md` (this report)
- `.conductor/evidence/playwright.phase1.config.ts` (temporary isolated-port Playwright config used for targeted E2E; not committed)
- `vite.config.ts` (precache globs, required URL discovery, byte/entry guard, build guard plugin)
- `tools/assets/validate-assets.ts` (manifest/apple-touch-icon validation)
- `tests/unit/precache-guard.test.ts`
- `tests/unit/validate-assets.test.ts`
- `tests/unit/reader-shell-discipline.test.ts`
- `tests/e2e/deploy-artifacts.spec.ts`
- `tests/e2e/pwa.spec.ts`
- `public/icons/apple-touch-icon-180.png` (180×180 PNG generated from `public/icons/icon-512.png` with existing `sharp` 0.35.6)
- `index.html`
- `docs/reader-shell.md`, `docs/deployment.md`, `README.md`
- `tests/unit/check-docs.test.ts` (updated documentation assertions for 70-entry precache and delivered RM-16 audio precache)

## Deviations

- None in product source. All edited source/tests/docs are within the phase Touches list (`tests/unit/**` covers the added `precache-guard.test.ts` and updated `check-docs.test.ts`).
- Temporary `.conductor/evidence/playwright.phase1.config.ts` was created solely under the allowed evidence directory to run targeted Playwright checks on port 4317 because the default port 4173 was held by another worktree's preview server. No standard config file was changed.

## Notes

- Precache byte total measured from `dist/sw.js` entries is **5,238,165 bytes** (5,115.40 KiB / 4.997 MiB), leaving ~528,996 bytes headroom under the 5,767,168-byte (5.5 MiB) budget. Vite's build log reports `precache 70 entries (5099.38 KiB)` using its own manifest accounting; both are below budget and the guard/test enforce the exact 5,767,168-byte cap over actual built file sizes.
- Manifest and icon changes add no runtime dependency, no storage key and no third-party request; the three existing storage keys (`little-library.reader.progress`, `little-library.motion.calm.v1`, `little-library.reader.sound`) are unchanged. Runtime pins remain `motion@15.0.3`, `svelte@5.61.1`, `zod@4.6.7`; deploy-artifacts gzip budgets pass.
- `docs/audio/story-audio.md`, `conductor/tech-stack.md` and other outside-Touches docs still contain older 25-entry/audio-deferred wording; not edited in Phase 1 per scope. `pnpm check:docs` passes and Phase 3 can synchronize those broader docs.
- Existing E2E offline/PWA checks remain Chromium-only per existing `test.skip(browserName !== 'chromium')`; WebKit support of shared PWA behavior is unchanged.

## Primary verification

- **Verified by:** primary agent (independent re-run on 2026-12-21)
- **Working tree:** clean (`git status --porcelain` empty; no state/secret violations or files outside Touches per phase guard).
- **`pnpm verify`** — exit **0**: `format:check`/`lint`/`check` clean; 38 unit files / 580 tests passed; coverage 90.66% stmts / 85.51% branches / 90.40% funcs / 90.76% lines; `validate:assets` 8/8 checks OK; `optimize:art:check` all 11 matched; `validate:content` 1 story valid; `check:docs` 34 files / 365 links / 0 issues; production build emitted `dist/sw.js` with 70 precache entries (5099.38 KiB), JS 98.07 kB gzip, CSS 7.41 kB gzip.
- **Targeted E2E (isolated port)** — `pnpm exec playwright test --config .conductor/evidence/playwright.phase1.config.ts tests/e2e/deploy-artifacts.spec.ts tests/e2e/pwa.spec.ts tests/e2e/reader-narration.spec.ts tests/e2e/reader-audio-mix.spec.ts` — exit **0**: 31 Chromium tests passed (deploy artifacts/precache budget, PWA artifacts/SW registration, 11 painted offline deep links, offline narration + ambience/music playback, dev SW isolation, narration fallback/Sound persistence and audio-mix/ducking suites). Port 4317 was used because port 4173 is held by another worktree's preview server in this environment.
- **Result:** verified; all Phase 1 acceptance criteria (AC-1, AC-2, AC-3) and FR-1..FR-4 confirmed with passing tests and evidence.
