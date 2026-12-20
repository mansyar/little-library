# Phase R1 Verification — Review Fixes

- Track: 20261221-pwa-completion
- Phase: R1 — Review Fixes (F1–F5)
- Date: 2026-12-21
- Branch: `t3/pwa-completion`
- Base commit: `007861f`
- Head commit (implementation): `70ebdaf`
- Result: PASS

## Summary

Resolved review findings F1–F5:

- F1: install-prompt state now lives in an in-memory page-session runtime initialized once from `src/main.ts`; `PwaInstallControl` only subscribes/unsubscribes, so deferred prompts and session dismissal survive SPA navigation and deep-link arrivals capture `beforeinstallprompt`.
- F2: `update-manager` tracks an installing worker that is already present when `register()` resolves, reloads once directly when Refresh finds an already-activated worker, and returns to idle when the waiting worker is redundant.
- F3: `validateSecurityHeaders` validates effective headers for `/` and for a concrete sample path matching every rule pattern, prefixing path-scoped errors; a later `/stories/*` rule weakening CSP or X-Frame-Options now fails validation.
- F4: synthetic update workers are no longer left in `dist/` on failure: cleanup is failure-tolerant and stale `__e2e-sw-update-*.js` files older than ten minutes are swept at setup. The route-fulfill alternative was tried and rejected (see Deviations).
- F5: rollback wording in `docs/deployment.md` now references the waiting-worker Refresh notice or next launch after existing tabs close.

## Commands

| Command | Exit | Result |
| --- | --- | --- |
| `pnpm verify` | 0 | Passed: format, lint, svelte-check (0 errors/warnings), 44 test files / 611 tests passed, coverage 90.89% statements / 85.81% branches / 90.89% functions / 90.99% lines, assets/content/docs checks passed, production build passed (JS 99.51 KB gzip, CSS 7.58 KB gzip, precache 70 entries / 5106.02 KiB). |
| `pnpm exec playwright test --config .conductor/evidence/playwright.phaseR1.config.ts pwa-install.spec.ts pwa-update.spec.ts` | 0 | Passed: 16 passed, 2 skipped (webkit update cases intentionally skip), 18 tests. Used isolated port 4327 because standard port 4173 was occupied. Temporary config was removed after the run and not committed. |

## Findings resolved

| Finding | Status | Evidence |
| --- | --- | --- |
| F1 (High) | Resolved (`eaf5ac6`) | New singleton runtime `src/lib/pwa/install-runtime.ts`, exported from `src/lib/pwa/index.ts`, started before mount in `src/main.ts`. `PwaInstallControl.svelte` initializes from shared state and only unsubscribes on unmount. Unit tests in `tests/unit/pwa-install-runtime.test.ts`; E2E cases in `tests/e2e/pwa-install.spec.ts` cover story-and-back navigation, grown-ups dismissal persistence with zero storage keys, and deep-link story capture for the later Library view. All install E2E passed in Chromium and WebKit. |
| F2 (Medium) | Resolved (`e92b0d2`) | `src/lib/pwa/update-manager.ts` adds deduped `trackInstalling(worker)` used on `updatefound` and after `register()` resolves; `refresh()` reloads once via `reloadOnce()` for an activated worker when no registration waiting worker exists, and returns to idle for a redundant worker. Unit tests in `tests/unit/pwa-update-manager.test.ts` cover register-with-installing, activated refresh, and redundant refresh. All 611 unit tests passed. |
| F3 (Low) | Resolved (`70ebdaf`) | `vite.config.ts` validates resolved headers for `/` and each rule sample path (`rule.pattern.replaceAll('*', 'sample')`), skipping duplicate header signatures; path-scoped errors are prefixed with the path. Unit test in `tests/unit/headers-policy.test.ts` verifies `/stories/*` rules weakening CSP and X-Frame-Options fail with `/stories/sample` errors. |
| F4 (Low) | Resolved (`70ebdaf`) | `tests/e2e/pwa-update.spec.ts` now uses failure-tolerant cleanup plus a setup sweep for stale `__e2e-sw-update-*.js` files older than ten minutes. Both Chromium update E2E cases passed, repeated update check included. |
| F5 (Low) | Resolved (`70ebdaf`) | `docs/deployment.md` rollback sentence now reads “delivers the recovery via the waiting-worker Refresh notice (or on next launch after existing tabs close).” `pnpm check:docs` passed (34 files, 368 links, 0 issues). |

## Evidence paths

- `src/lib/pwa/install-runtime.ts`
- `src/lib/pwa/index.ts`
- `src/components/reader/PwaInstallControl.svelte`
- `src/main.ts`
- `src/lib/pwa/update-manager.ts`
- `vite.config.ts`
- `docs/deployment.md`
- `tests/unit/pwa-install-runtime.test.ts`
- `tests/unit/pwa-update-manager.test.ts`
- `tests/unit/headers-policy.test.ts`
- `tests/e2e/pwa-install.spec.ts`
- `tests/e2e/pwa-update.spec.ts`
- `conductor/tracks/20261221-pwa-completion/verification/phase-R1.md`

## Deviations

- F4: `context.route('**/__e2e-sw-update-*.js', ...)` was implemented and tested first. Initial registration succeeded through the route, but Chromium’s later `registration.update()` service-worker script check bypassed Playwright routing and received the SPA fallback HTML, failing with unsupported MIME type `text/html`. As permitted by the brief, the test reverted to writing the unique synthetic worker into `dist/` with robust cleanup and stale-file sweeping in setup. No product behavior changed.
- Targeted Playwright used a temporary isolated-port config at `.conductor/evidence/playwright.phaseR1.config.ts` (port 4327) because port 4173 was occupied; the config was deleted after verification and `playwright.config.ts` was not modified.

## Notes

- No new runtime dependencies, storage keys, analytics, or third-party requests were added.
- Existing assertions were preserved; new tests were added for the runtime, lifecycle races, and path-scoped header validation.
- Conductor state files (`plan.md`, `metadata.json`, `review.md`, `tracks.md`) were not modified.
- The implementation HEAD verified was `70ebdaf` (squashed into `54b8087` before the state commit); this evidence file is committed separately.

## Primary verification

- **Verified by:** primary agent on 2026-12-21 at implementation HEAD `70ebdaf` (squashed to `54b8087`), independently of the implementer report.
- **Scope/state guard:** `phase_guard.py --track 20261221-pwa-completion --phase R1 --reported-commits eaf5ac6,e92b0d2,70ebdaf,a48baa1` — `ok: true`, working tree clean, no secret or state violations, no files outside Touches, `can_squash: true`, evidence present.
- **Primary fast gate:** `pnpm verify` — exit **0**: format/lint clean (warnings only, non-failing), svelte-check 0 errors / 0 warnings, 44 unit files / 611 tests passed, coverage 90.89% statements / 85.81% branches / 90.89% functions / 90.99% lines, validate:assets 8/8, art 11/11, content valid, check:docs 34 files / 368 links / 0 issues, production build passed with 70 precache entries / 5,106.02 KiB and JS 99.51 KB gzip / CSS 7.58 KB gzip.
- **Primary targeted production E2E:** `pnpm exec playwright test tests/e2e/pwa-install.spec.ts tests/e2e/pwa-update.spec.ts` on the standard config/port 4173 — exit **0**: 16 passed, 2 skipped (intentional WebKit update skips), 0 failed in 14.7s. All three new F1 E2E cases and both F2/F4 update cases passed.
- **Code inspection:** confirmed F1 shared page-session runtime initialized from `src/main.ts` with no storage; F2 deduped `trackInstalling` plus activated/redundant refresh paths and single reload; F3 sample-path validation per rule pattern; F4 failure-tolerant cleanup + stale sweep in update E2E; F5 deployment wording updated.
- **Result:** verified; all review findings F1–F5 resolved and primary checks pass. Full-suite integrated verification will be refreshed after review before PR.
