# Integrated Verification

- **Track:** `20261221-pwa-completion` — Complete the PWA: manifest, icons, precache budget, offline replay, install hint, quiet updates, and CSP headers
- **Date:** 2026-12-21
- **Branch:** `t3/pwa-completion`
- **Base commit:** `d81420fea6ffbc9fa0f616f1d0c5125ee581cbd5` (`origin/main`)
- **Final phase checkpoint:** `2851cdf` (Phase 3 product/verification commit); state head at verification: `0801848`
- **Result:** `pass`

## Freshness reuse check

Command:

```bash
git diff --name-only 2851cdf..HEAD -- . ":!conductor"
```

Exit **0**, empty output. No non-`conductor/` file changed between the Phase 3 checkpoint and the integrated-verification head, so all layers proven in Phase 3's `## Primary verification` are reused rather than re-run. Phase 3's primary verification ran the complete configured Verification Strategy (`pnpm verify:full`), which already includes the fast gate, full Chromium + WebKit E2E, visual baselines, axe accessibility checks, CSP/header enforcement, docs, budgets, and production build; no remaining Strategy layer was unexecuted.

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| fast gate (`pnpm verify`, reused) | `pnpm verify:full` | 0 | From Phase 3 primary verification at `2851cdf` (`verification/phase-3.md`): format:check, lint (existing warnings only), svelte-check 0 errors/0 warnings, 43 unit files / 605 tests passed, coverage 90.82% stmts / 85.66% branches / 90.77% funcs / 90.92% lines, validate:assets 8/8, optimize:art:check 11/11, validate:content 1 story, check:docs 34 files / 368 links / 0 issues, production build including `dist/_headers` with 70 precache entries / 5,250,006 bytes (~5.5 MiB budget pass), JS 99.34 kB gzip, CSS 7.58 kB gzip. |
| E2E (`pnpm test:e2e`, reused) | `pnpm test:e2e` (inside `pnpm verify:full`) | 0 | 354 passed, 8 skipped (platform-conditional), 0 failed — 3.5m; Chromium + WebKit reader, offline audio precache, painted deep links, install control, grown-ups guidance, waiting-worker update notice, CSP/security header enforcement, deploy artifacts. |
| Visual (`pnpm test:visual`, reused) | `pnpm test:visual` (inside `pnpm verify:full`) | 0 | 28/28 passed (22.0s); no baseline changes at Phase 3. |
| E2E (isolated port check, reused) | `pnpm exec playwright test --config .conductor/evidence/playwright.phase3.config.ts` | 0 | 354 passed, 8 skipped, 0 failed (4.1m), confirming the full suite when the standard port 4173 is externally occupied. Not committed. |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| AC-1 | Precache contains all 45 audio MP3s, 11 WebPs, shell/fonts/icons (70 entries) and stays ≤5.5 MiB; guards fail on omission or budget breach. | `verification/phase-1.md`; `tests/unit/precache-guard.test.ts`; `tests/e2e/deploy-artifacts.spec.ts`; build 70 entries / 5,250,006 bytes. | pass |
| AC-2 | Offline production E2E plays a narration clip and ambience/music bed and covers all 11 painted deep links and navigation. | `verification/phase-1.md`; `tests/e2e/pwa.spec.ts`; `tests/e2e/reader-painted-views.spec.ts`; Phase 3 full E2E. | pass |
| AC-3 | Manifest validates with required icons plus linked 180×180 apple-touch-icon; token sync green. | `verification/phase-1.md`; `validate:assets` 8/8 (tokens, manifest, icons); `tests/unit/validate-assets.test.ts`. | pass |
| AC-4 | Install control tests cover `beforeinstallprompt`, click calling `prompt()`, `appinstalled` hide, in-memory dismissal with no new storage key, absent on story pages/unsupported browsers; `/grown-ups` guidance accessible with no external links. | `verification/phase-2.md`; `tests/unit/pwa-install-manager.test.ts`, `pwa-components.test.ts`; `tests/e2e/pwa-install.spec.ts`, `tests/e2e/grown-ups.spec.ts`. | pass |
| AC-5 | Update notice tests cover waiting-worker detection, calm Refresh/Dismiss notice, Refresh activating and reloading, dismissal retaining the session, and no automatic reload. | `verification/phase-2.md`; `tests/unit/pwa-update-manager.test.ts`, `pwa-update-runtime.test.ts`; `tests/e2e/pwa-update.spec.ts`. | pass |
| AC-6 | `_headers` tests validate emitted policy/headers; enforced-CSP production run in Chromium and WebKit reports zero CSP violations and all app features work. | `verification/phase-3.md`; `tests/unit/headers-policy.test.ts`; `tests/e2e/csp.spec.ts`; `tests/e2e/deploy-artifacts.spec.ts`. | pass |
| AC-7 | Regression gates pass: offline painted deep links, dev no-SW, bundle gzip caps, untouched three storage keys, no new network origins/analytics. | `verification/phase-1.md`, `phase-2.md`, `phase-3.md`; full E2E and unit suites. | pass |
| AC-8 | Docs, accessibility/axe, visual baselines, and coverage updates pass `pnpm verify:full`. | Phase 3 primary verification: `pnpm verify:full` exit 0; docs 34/34 files, 368 links, 0 issues; axe clean Chromium + WebKit; 28/28 visual; coverage 90.92% lines. | pass |

## Evidence

- `conductor/tracks/20261221-pwa-completion/verification/phase-1.md` — Phase 1 primary verification (`pnpm verify` exit 0; isolated targeted E2E 31 passed, 0 failed on port 4317; independent Phase 1 checkpoint `8f533bd`).
- `conductor/tracks/20261221-pwa-completion/verification/phase-2.md` — Phase 2 independent and primary verification (`pnpm verify` exit 0; isolated E2E 57 passed / 7 skipped / 0 failed; visual baseline refresh for grown-ups only; checkpoint `007f954`).
- `conductor/tracks/20261221-pwa-completion/verification/phase-3.md` — Phase 3 primary verification at `2851cdf` (`pnpm verify:full` exit 0; 354 passed / 8 skipped / 0 failed; visual 28/28; integrated CSP verification).
- `conductor/tracks/20261221-pwa-completion/verification/integrated.md` — this file.
- `.conductor/evidence/playwright.phase1.config.ts`, `.conductor/evidence/playwright.phase2.config.ts`, `.conductor/evidence/playwright.phase3.config.ts` — uncommitted isolated-port Playwright configs used only when another worktree occupied standard ports.

## Deviations

- **Accepted guard override — `conductor/product.md` and `conductor/tech-stack.md`:** `phase_guard.py` treats these generic files as forbidden conductor state, but both are explicit Phase 3 Touches and required by P3.T3.1 for documentation sync; no product/guideline contract was changed beyond recording the shipped PWA behavior, CSP/header policy, final measurements, and dated tech-stack notes.
- **Outside listed Touches — `src/lib/zod-config.ts` and `src/main.ts`:** minimal change enabling `zod.config({ jitless: true })` before schema parsing so pinned `zod@4.6.7`'s guarded `Function('')` eval probe emits zero CSP violations under the enforcing policy, without adding or changing dependencies.
- **Environment — Playwright ports:** another worktree intermittently occupied ports 4173/4174. Isolated temporary configs under `.conductor/evidence/` were used for targeted runs; the unmodified `pnpm verify:full` passed exit 0 once the standard ports were free.

## Notes

- All three phases are verified; 30/30 plan tasks are done; 7/7 product commits are squashed into one clean commit per phase plus state/evidence commits.
- The working tree was clean apart from ignored `.conductor/` evidence before this integrated-verification commit.
- Human-only exceptions remain as recorded in the workflow config: real iPad Safari QA, Cloudflare dashboard deployment checks, and final art/voice approval are not automated in this repository.
