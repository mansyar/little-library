# Review: Complete the PWA: manifest, icons, precache budget, offline replay, install hint, quiet updates, and CSP headers

- **Track:** `20261221-pwa-completion`
- **Type:** `feature`
- **Branch:** `t3/pwa-completion` (explicit current-branch instruction from the tower; `metadata.branch` still records `feat/20261221-pwa-completion`)
- **Range:** `d81420fea6ffbc9fa0f616f1d0c5125ee581cbd5..54b8087` (product commits; Conductor state/evidence through `e3d1ca2`)
- **Date:** `2026-12-21`
- **Verdict:** `PASS`

## Summary

Independent read-only review by `antigravity:gemini-4-neon` (large-review strategy: per-phase checkpoint diffs plus cross-phase integration, 50 non-`conductor/` files, +3,984 / −98 lines at round 1). Phase 1 (70-entry / 5,250,006-byte full audio precache, offline narration/bed playback, manifest and 180×180 `apple-touch-icon`) and Phase 3 (enforcing self-only CSP/security headers, minimal Zod jitless config, Chromium + WebKit enforced-CSP E2E, docs and final measurements) are solid and well tested. Round 1 returned **BLOCK** with one High (F1 install runtime scoped to Library mount), one Medium (F2 update lifecycle race), and three Low findings (F3–F5). Phase R1 (`54b8087`) fixed all five findings. Independent delta re-review round 2 by `antigravity:gemini-4-neon` returned **PASS**: F1–F5 resolved with new unit/E2E coverage, no new Critical/High/Medium/Low findings, and Phase R1 changes all within its Touches. History of round 1 findings is retained below for traceability.

## Verification

Checks were reused from `conductor/tracks/20261221-pwa-completion/verification/integrated.md` at commit `54bca2d` (which sources the Phase 3 primary `pnpm verify:full` at `2851cdf`, `verification/phase-3.md`). Freshness verified: `git diff --name-only 54bca2d..HEAD -- . ':!conductor'` is empty (only `conductor/product-guidelines.md` changed in `ff3b39b`).

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| test / coverage / lint / format / typecheck / build | `pnpm verify:full` (`pnpm verify` layers) | pass (exit 0) | `verification/integrated.md` @ `54bca2d`: format clean (210 files), oxlint 0 errors (warnings only), svelte-check 0 errors/0 warnings, 43 unit files / 605 tests, coverage 90.82% stmts / 85.66% branches / 90.77% funcs / 90.92% lines, build 70 precache entries / 5,250,006 bytes, JS 99.34 kB gzip, CSS 7.58 kB gzip, `dist/_headers` emitted and guarded |
| assets / art / content / docs | `validate:assets`, `optimize:art:check`, `validate:content`, `check:docs` (in `verify:full`) | pass (exit 0) | assets 8/8, art 11/11, content 1 story, docs 34 files / 368 links / 0 issues |
| e2e + axe + CSP | `pnpm test:e2e` (in `verify:full`) | pass (exit 0) | 354 passed, 8 skipped (Chromium-only SW/offline checks), 0 failed across Chromium + WebKit |
| visual | `pnpm test:visual` (in `verify:full`) | pass (exit 0) | 28/28 passed; only `grown-ups.png` and `grown-ups-calm.png` refreshed in Phase 2 |

## Requirements

| ID | Implemented by | Verified by | Status |
| --- | --- | --- | --- |
| FR-1 | P1.T1 `vite.config.ts` precache list/guard | `tests/unit/precache-guard.test.ts`, `tests/e2e/deploy-artifacts.spec.ts`, `tests/e2e/pwa.spec.ts` | covered |
| FR-2 | P1.T2 Workbox audio precache | `tests/e2e/pwa.spec.ts` (offline narration, beds, ducking, Sound pref, pause, missing-clip fallback), `reader-narration.spec.ts`, `reader-audio-mix.spec.ts` | covered |
| FR-3 | P1.T1 `validatePrecachePolicy` / `precacheGuardPlugin` | `tests/unit/precache-guard.test.ts`, `tests/e2e/deploy-artifacts.spec.ts` | covered |
| FR-4 | P1.T3 `public/icons/apple-touch-icon-180.png`, `index.html`, `tools/assets/validate-assets.ts` | `tests/unit/validate-assets.test.ts`, `pnpm validate:assets`, `tests/e2e/pwa.spec.ts` | covered |
| FR-5 | P2.T1 `install-manager.ts`, `install-runtime.ts`, `PwaInstallControl.svelte`, `LibraryView.svelte`, `GrownUpsView.svelte` | `tests/unit/pwa-install-manager.test.ts`, `pwa-install-runtime.test.ts`, `tests/e2e/pwa-install.spec.ts`, `grown-ups.spec.ts`, `grown-ups-view.test.ts` | covered (F1 resolved in `54b8087`) |
| FR-6 | P2.T2 `update-manager.ts`, `update-runtime.ts`, `PwaUpdateNotice.svelte`, `App.svelte`, `main.ts` | `tests/unit/pwa-update-manager.test.ts`, `pwa-update-runtime.test.ts`, `pwa-components.test.ts`, `tests/e2e/pwa-update.spec.ts` | covered (F2 resolved in `54b8087`) |
| FR-7 | P3.T1 `public/_headers`, `vite.config.ts`, `zod-config.ts`, `main.ts` | `tests/unit/headers-policy.test.ts`, `tests/e2e/csp.spec.ts`, `deploy-artifacts.spec.ts` | covered (F3 resolved in `54b8087`) |
| FR-8 | Regression preservation P1–P3 | full E2E + unit + visual gates (`integrated.md` refreshed post-review) | covered |
| FR-9 | P1–P3 docs/tests sync + `ff3b39b` + post-review sync | `check-docs` 0 issues, `verify:full` exit 0 | covered (F5 resolved in `54b8087`) |
| NFR-1 | Precache budget ≤5,767,168 bytes; non-blocking SW | 5,250,006 bytes (70 entries); precache guard and deploy-artifacts tests | covered |
| NFR-2 | ≥64 px targets, keyboard/focus, AA contrast, calm notice | `pwa-install.spec.ts`, `pwa-update.spec.ts`, `grown-ups.spec.ts` Chromium + WebKit axe | covered |
| NFR-3 | Enforcing self-only CSP, no `unsafe-eval`, minimal `style-src 'unsafe-inline'` | `headers-policy.test.ts`, `csp.spec.ts` Chromium + WebKit | covered |
| NFR-4 | Chromium + WebKit support and graceful degradation | full E2E Chromium + WebKit; capability tests | covered |
| NFR-5 | No new runtime deps, storage keys, analytics, third-party requests | `package.json` unchanged; deploy-artifacts and CSP assertions | covered |
| NFR-6 | Deterministic tests and accurate docs | unit/E2E/visual + docs check | covered (F4, F5 resolved in `54b8087`) |
| AC-1 | 70-entry / ≤5.5 MiB precache and failure guards | `precache-guard.test.ts`, `deploy-artifacts.spec.ts`, `phase-1.md` | covered |
| AC-2 | Offline narration + bed playback + 11 painted deep links | `pwa.spec.ts` | covered |
| AC-3 | Manifest, icons, 180×180 `apple-touch-icon`, token sync | `validate-assets.test.ts`, `validate:assets`, `pwa.spec.ts` | covered |
| AC-4 | Install control and `/grown-ups` guidance tests | `pwa-install.spec.ts` (including SPA/deep-link/session-dismissal cases), `grown-ups.spec.ts` | covered (F1 resolved in `54b8087`) |
| AC-5 | Update notice waiting/Refresh/Dismiss/no-auto-reload tests | `pwa-update-manager.test.ts`, `pwa-update.spec.ts` | covered (F2 resolved in `54b8087`) |
| AC-6 | `_headers` validation + enforced-CSP production E2E Chromium & WebKit | `headers-policy.test.ts`, `csp.spec.ts`, `deploy-artifacts.spec.ts` | covered |
| AC-7 | Regression gates (offline painted, dev no-SW, gzip caps, 3 storage keys, no new origins) | `integrated.md` refreshed post-review | covered |
| AC-8 | Docs, axe, visual baselines, coverage pass `pnpm verify:full` | `integrated.md` refreshed post-review | covered |

## Findings

All findings below were raised in round 1; all are resolved in `54b8087` and verified resolved by round 2 delta re-review (see History). Original descriptions retained for traceability.

### Critical

- none

### High

- **F1 — `PwaInstallControl` scopes `InstallManager` to `LibraryView` mount instead of the page session, losing deferred prompts and resetting dismissal on SPA navigation**
  - **File:** `src/components/reader/PwaInstallControl.svelte:14-31`, `src/lib/pwa/install-manager.ts:47-134`, `src/App.svelte:591-636`
  - **What:** `PwaInstallControl.svelte` calls `createInstallManager({ target: window, ... })` inside `onMount` and destroys it (`deferredPrompt = null`, removes listeners, discards `dismissed`/`installed`) in unmount cleanup. `App.svelte` conditionally mounts `LibraryView` only while `activeRoute.kind === 'library'`, so every SPA navigation away from `/` destroys the manager and every return creates a fresh one.
  - **Why:** Breaks FR-5's session-scoped behavior: (1) dismissal on `/`, visit `/grown-ups` or open a story, return to `/` → fresh `dismissed = false`, allowing a later `beforeinstallprompt` to re-show the button in the same session; (2) browsers usually fire `beforeinstallprompt` once per document load — after leaving and returning to `/`, the deferred prompt was cleared and `Install app` is gone until a hard reload; (3) deep-link arrival on `/stories/tortoise-and-hare` or `/grown-ups` fires the event while `LibraryView` is unmounted, so it is neither `preventDefault()`ed nor preserved for later Library visits.
  - **Fix:** Mirror `update-runtime.ts` with an in-memory singleton install runtime (zero web storage) initialized once from `main.ts` (or lazily on first browser mount without destroying on unmount; starting in `main.ts` also captures deep-link `beforeinstallprompt` and suppresses browser mini-infobars on story pages). `PwaInstallControl.svelte` subscribes on mount and only unsubscribes on unmount. Story pages and `/grown-ups` still never render the control.
  - **Requirement:** FR-5, AC-4
  - **Test gap:** `tests/e2e/pwa-install.spec.ts:60-124` only tests dismissal on a single `/` mount and story-page absence via fresh `page.goto()` calls. Add E2E cases: (a) `/` → prompt → navigate to Cover → `Back to library` (button remains visible and prompts); (b) `/` → dismiss → `/grown-ups` → `Back to library` → prompt (button stays hidden for session, zero storage keys); (c) deep-link `/stories/tortoise-and-hare` → prompt (no button on story) → navigate to `/` (button appears on Library).

### Medium

- **F2 — `update-manager.ts` misses an already-`installing` worker on `register()` resolution and can wedge `reloading` if the waiting worker already activated or became redundant**
  - **File:** `src/lib/pwa/update-manager.ts:92-126`, `src/lib/pwa/update-manager.ts:148-167`
  - **What:** (1) On `container.register(scriptUrl, { scope })` resolution it attaches `updatefound` and checks `registered.waiting`, but not `registered.installing`. (2) In `refresh()`, `registration?.waiting ?? waitingWorker` falls back to `waitingWorker` without checking `state`, sets `state = 'reloading'` (disabling Refresh and Dismiss in `PwaUpdateNotice.svelte:42-50`), and waits indefinitely for `controllerchange`.
  - **Why:** With a 70-entry / ~5.25 MB precache a returning user's `register()` update check often starts installing the new worker before the `.then()` continuation attaches `updatefound`, leaving `registered.installing` populated and `registered.waiting === null`; the transition to `installed` is missed for the session. If another tab clicks Refresh first (activating the waiting worker while this tab has `pendingReload === false`) or a newer worker supersedes it, `registration.waiting` is `null` while `waitingWorker.state` is `activated`/`redundant`; posting `SKIP_WAITING` to that stale worker never fires `controllerchange`, freezing the notice.
  - **Fix:** Extract `trackInstalling(worker)` (deduped via a tracked reference) and call it from `handleUpdateFound()` and from the `register().then()` callback when `registered.installing !== null`. In `refresh()`, if `registration?.waiting === null` and `waitingWorker?.state === 'activated'`, call `reload()` once directly; if `worker.state === 'redundant'`, clear `waitingWorker` and transition to `idle` instead of `reloading`.
  - **Requirement:** FR-6, AC-5
  - **Test gap:** `tests/unit/pwa-update-manager.test.ts:118-264` lacks coverage for already-present `registration.installing` on `register()` resolve, and `refresh()` after `waitingWorker` is already `activated` or `redundant`.

### Low

- **F3 — `validateSecurityHeaders` validates resolved headers only for path `'/'`**
  - **File:** `vite.config.ts:405-410`
  - **What:** It calls `resolveHeadersForPath(rules, '/')` only, never checking effective headers for path-scoped rules.
  - **Why:** Current `public/_headers` has only `/*` (pinned by `headers-policy.test.ts:25`), so no current bypass; a future path rule (e.g., `/assets/*` caching) weakening CSP or `X-Frame-Options` would not be caught by the build guard.
  - **Fix:** Validate resolved headers for `'/'` and for a concrete sample path matching every rule pattern (`rule.pattern.replaceAll('*', 'sample')`).
  - **Requirement:** FR-7, NFR-3
  - **Test gap:** Add a `headers-policy.test.ts:85-133` case asserting a later `/stories/*` rule weakening CSP fails `validateSecurityHeaders`.

- **F4 — `tests/e2e/pwa-update.spec.ts` mutates `dist/` on disk during parallel E2E runs**
  - **File:** `tests/e2e/pwa-update.spec.ts:23-35`
  - **What:** `stageNextWorker()` writes `__e2e-sw-update-<uuid>.js` into `dist/` and deletes it in `finally` while Playwright runs `fullyParallel: true, workers: 2` (`playwright.config.ts:9-10`).
  - **Why:** An interrupted worker leaves temporary JS files in `dist/` until the next build.
  - **Fix:** Serve the synthetic update worker via `context.route('**/__e2e-sw-update-*.js', ...)` with `contentType: 'text/javascript; charset=utf-8'` instead of writing into `dist/`, or sweep stale files in test setup.
  - **Requirement:** NFR-6
  - **Test gap:** N/A.

- **F5 — Minor stale off-line recovery wording in `docs/deployment.md`**
  - **File:** `docs/deployment.md:281`
  - **What:** Rollback section still reads `delivers the recovery on the next launch/page turn`.
  - **Why:** Prompt-mode SW registration no longer activates updates on SPA page turns; recovery activates via the `App update` Refresh button or a fresh launch once existing tabs close.
  - **Fix:** Update the phrase to `via the waiting-worker Refresh notice (or on next launch after existing tabs close)`.
  - **Requirement:** FR-9, NFR-6
  - **Test gap:** None required.

## Overrides

- none

## Plan compliance

- **Phase 1 (`8f533bd`)**: `Status: verified`, `Result: verified`, `Checkpoint: 8f533bd`, `Evidence: verification/phase-1.md`. P1.T1–P1.T4 implemented and verified; all changed files within Touches.
- **Phase 2 (`007f954`)**: `Status: verified`, Result recorded, `Checkpoint: 007f954`, `Evidence: verification/phase-2.md`. P2.T1–P2.T4 implemented; all changed files within Touches; F1 (P2.T1.1) and F2 (P2.T2.1) were missed by unit/E2E coverage.
- **Phase 3 (`2851cdf`)**: `Status: verified`, Result recorded, `Checkpoint: 2851cdf`, `Evidence: verification/phase-3.md`. P3.T1–P3.T4 implemented and verified.
- **Accepted recorded deviations**: (1) `src/lib/zod-config.ts` + `src/main.ts` minimal Zod `jitless: true` config outside Phase 3 Touches, accepted as required for zero CSP violations; (2) `conductor/product.md` and `conductor/tech-stack.md` flagged by `phase_guard`, accepted as explicit Phase 3 Touches required by P3.T3.1; (3) `conductor/product-guidelines.md` sync `ff3b39b` accurately removes stale RM-16/update wording (contingent on fixing F1); (4) Playwright port conflicts from another worktree handled with uncommitted temporary configs while unmodified `pnpm verify:full` passed; (5) branch `t3/pwa-completion` accepted per explicit current-branch instruction.

## Out of scope

- Pre-existing stale Conductor prose in `conductor/workflow.md` (lines 196, 331, 359 still mentioned the 25-entry precache / "next launch or page turn") was corrected in the post-review doc sync.
- Human-only verification exceptions: real iPad Safari QA, Cloudflare dashboard/live header spot-check, final art/voice approval under RM-13/RM-19.
- Unrelated WCAG 2.2 AA audit (RM-17) and device QA (RM-19).

## Debt

- none

## Doc sync

`updated` — post-review sync corrected stale `conductor/workflow.md` PWA prose (70-entry precache, 5.5 MiB guard, waiting-worker Refresh notice) alongside this review record.

## History

| Round | Verdict | Critical | High | Medium | Low | Fixed |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | BLOCK | 0 | 1 | 1 | 3 | 0 |
| 2 (delta re-review of `007861f..54b8087`) | PASS | 0 | 0 | 0 | 0 | 5 |

### Round 2 delta re-review (2026-12-21)

Independent reviewer `antigravity:gemini-4-neon`, read-only delta review of squashed R1 commit `54b8087` (12 files, +454 / −71) and state `e3d1ca2`, verdict **PASS**, no new findings, no needs.

| ID | Round 1 severity | Disposition | Evidence |
| --- | --- | --- | --- |
| F1 | High | Resolved | `src/lib/pwa/install-runtime.ts` page-session singleton initialized in `src/main.ts`, `PwaInstallControl.svelte` subscribes/unsubscribes only; unit `pwa-install-runtime.test.ts` and all three SPA/deep-link E2E cases in `pwa-install.spec.ts` |
| F2 | Medium | Resolved | `update-manager.ts` `trackInstalling` dedupe from `updatefound` + `register().then`, `reloadOnce` pendingReload gating; `refresh()` activated reload + redundant→idle; unit tests `pwa-update-manager.test.ts` |
| F3 | Low | Resolved | `vite.config.ts` validates `'/'` plus sample path per rule pattern; `headers-policy.test.ts` `/stories/*` weakening CSP/XFO cases |
| F4 | Low | Resolved | `pwa-update.spec.ts` unique worker files with `finally` cleanup + 10-minute stale sweep; documented Chromium `registration.update()` routing-bypass deviation; zero residue in `dist/` |
| F5 | Low | Resolved | `docs/deployment.md` waiting-worker Refresh notice wording |

Round 2 primary verification accepted: `pnpm verify` exit 0 (44 unit files / 611 tests, coverage 90.89% stmts / 85.81% branches / 90.89% funcs / 90.99% lines, build 70 entries / 5,250,006 bytes, JS 99.51 KB gzip, CSS 7.58 KB gzip, docs 0 issues); standard-config targeted E2E `pwa-install.spec.ts` + `pwa-update.spec.ts` 16 passed / 2 intentional WebKit skips / 0 failed. Full `pnpm verify:full` is refreshed post-review (see `verification/integrated.md` update).
