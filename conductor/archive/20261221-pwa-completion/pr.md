## Summary

Completes the Little Library PWA for offline-first reading. After one online visit, service-worker precache covers the full story — shell, fonts, manifest/icons, 11 painted WebPs, and all 45 audio MP3s (32 narration + 13 beds), 70 entries within the 5.5 MiB budget — with offline narration/bed playback verified. Adds a quiet `beforeinstallprompt`-driven Install control on the Library, static Add-to-Home-Screen guidance on `/grown-ups`, a calm waiting-worker Refresh/Dismiss notice that never auto-reloads, a linked 180×180 apple-touch-icon, and enforcing CSP/security headers emitted in `dist/_headers` with zero CSP violations in Chromium and WebKit.

## Track

- **ID:** `20261221-pwa-completion`
- **Type:** `feature`
- **Spec:** [`conductor/archive/20261221-pwa-completion/spec.md`](conductor/archive/20261221-pwa-completion/spec.md)
- **Plan:** [`conductor/archive/20261221-pwa-completion/plan.md`](conductor/archive/20261221-pwa-completion/plan.md)
- **Review:** [`conductor/archive/20261221-pwa-completion/review.md`](conductor/archive/20261221-pwa-completion/review.md)

## What happened

| Phase | Goal | Result | Checkpoint | Notes |
| --- | --- | --- | --- | --- |
| 1: Full Audio Precache, Offline Playback, and Manifest/Icons | Precache all 45 audio MP3s + 11 WebPs + shell/fonts/icons (70 entries, ≤5.5 MiB), verify offline playback, complete manifest/apple-touch-icon | verified | `8f533bd` | Build-time membership/budget guard fails on omissions/unwanted entries/over-budget; linked `apple-touch-icon-180.png`; token sync validated. |
| 2: Install Hint and Quiet Update UX | Library Install control only when `beforeinstallprompt` is available; `/grown-ups` static Add-to-Home-Screen guidance; calm waiting-worker Refresh notice | verified | `007f954` | Switched to module registration (no inline script); no new storage keys; grown-ups visual baselines refreshed. |
| 3: Enforcing CSP/Security Headers, Budgets, Docs, and Full Verification | Emit enforcing CSP/security headers in `dist/_headers`, zero CSP violations Chromium + WebKit, docs/budgets, full gate | verified | `2851cdf` | Minimal `zod.config({ jitless: true })` avoids Zod's guarded eval probe under CSP; final measured values synced across docs/tests. |
| R1: Review Fixes | Resolve review findings F1–F5 | verified | `54b8087` | Page-session install runtime for SPA/deep-link navigation; update-manager installing/refresh race fixes; path-scoped header validation; update E2E cleanup; rollback wording. |

## Requirements

- [x] `FR-1` — Workbox precaches 70 entries: shell, fonts, manifest/icons, 11 painted WebPs, 45 audio MP3s; no docs/audition/raw artifacts (test: `tests/unit/precache-guard.test.ts`, `tests/e2e/deploy-artifacts.spec.ts`, build guard in `vite.config.ts`)
- [x] `FR-2` — Offline narration clips and ambience/music beds play from precache across the story flow preserving Sound, ducking, pause/stop, calm errors (test: `tests/e2e/pwa.spec.ts`, `tests/e2e/reader-narration.spec.ts`, `tests/e2e/reader-audio-mix.spec.ts`)
- [x] `FR-3` — Precache guards assert exact membership, ≤5.5 MiB budget, and absence of unwanted files; fail on omission or budget breach (test: `tests/unit/precache-guard.test.ts`)
- [x] `FR-4` — Manifest and icon set audited/completed with linked 180×180 apple-touch-icon and synced theme/background tokens (test: `tests/unit/validate-assets.test.ts`, `tools/assets/validate-assets.ts`)
- [x] `FR-5` — Library quiet accessible Install control only with `beforeinstallprompt`; prompt/hide/session dismissal with no new storage key; absent on stories; `/grown-ups` link-free guidance (test: `tests/unit/pwa-install-manager.test.ts`, `pwa-install-runtime.test.ts`, `tests/e2e/pwa-install.spec.ts`, `tests/e2e/grown-ups.spec.ts`)
- [x] `FR-6` — Waiting-worker calm dismissible Refresh/Dismiss notice; no automatic mid-story reload; Refresh activates waiting worker and reloads (test: `tests/unit/pwa-update-manager.test.ts`, `pwa-update-runtime.test.ts`, `tests/e2e/pwa-update.spec.ts`)
- [x] `FR-7` — Production build emits `dist/_headers` with enforcing CSP/security headers; zero CSP violations Chromium + WebKit, no `unsafe-eval`, minimal documented inline-style allowance (test: `tests/unit/headers-policy.test.ts`, `tests/e2e/csp.spec.ts`)
- [x] `FR-8` — Existing PWA/reader behavior preserved: offline deep links for all 11 painted views, dev no-SW, JS/CSS gzip caps, same three storage keys, no new network origins/analytics (test: `tests/e2e/pwa.spec.ts`, `tests/e2e/deploy-artifacts.spec.ts`, `tests/e2e/reader-*.spec.ts`)
- [x] `FR-9` — Docs, unit/E2E/axe/visual tests, budgets, and ≥80% new-code coverage updated; `pnpm check:docs` and `pnpm verify:full` pass (evidence: `verification/integrated.md`)
- [x] `NFR-1` — Precache 70 entries / 5106.02 KiB ≤5.5 MiB; install-time precache does not block first interaction (test: build guard + `tests/unit/precache-guard.test.ts`)
- [x] `NFR-2` — New UI is keyboard-operable, named, ≥64 px targets, AA contrast, calm/reduced-motion friendly, axe serious/critical clean Chromium + WebKit (test: `tests/e2e/pwa-install.spec.ts`, `tests/e2e/pwa-update.spec.ts`, `tests/e2e/grown-ups.spec.ts`)
- [x] `NFR-3` — Enforcing `default-src 'self'` CSP with no `unsafe-eval`, documented `style-src 'unsafe-inline'` allowance, no third-party origins (test: `public/_headers`, `tests/unit/headers-policy.test.ts`, `tests/e2e/csp.spec.ts`)
- [x] `NFR-4` — Chromium + WebKit production/offline behavior verified where supported; install capability detection degrades gracefully including iOS guidance (evidence: `verification/phase-3.md`, `tests/e2e/csp.spec.ts`)
- [x] `NFR-5` — No new runtime dependency, storage key, analytics, or extra network request added (test: `tests/e2e/deploy-artifacts.spec.ts`, `tests/unit/reader-shell-discipline.test.ts`)
- [x] `NFR-6` — Deterministic tests; docs accurately describe precache scope/budget, install/update UX, CSP policy, and deployment headers (test: `pnpm check:docs`)
- [x] `AC-1` — 70-entry precache with all audio/WebPs/shell/fonts/icons, ≤5.5 MiB, guard tests fail on omission/budget breach
- [x] `AC-2` — Offline E2E plays narration + bed with network disabled, covers all 11 painted deep links and navigation
- [x] `AC-3` — Manifest validates with required icons, linked 180×180 apple-touch-icon, and token sync
- [x] `AC-4` — Install control tests cover prompt event, click calling `prompt()`, `appinstalled` hide, session dismissal with zero storage keys, SPA/deep-link retention, absent on stories/unsupported browsers; `/grown-ups` guidance accessible and link-free
- [x] `AC-5` — Update notice tests cover waiting-worker detection, already-installing registration, calm notice, Refresh activation/reload, activated/redundant handling, dismissal, and no automatic reload
- [x] `AC-6` — `_headers` tests validate emitted policy/headers; enforced-CSP production run in Chromium and WebKit reports zero CSP violations and all features work
- [x] `AC-7` — Regression gates pass: painted deep links, dev no-SW, gzip caps, three storage keys, no new origins/analytics
- [x] `AC-8` — Docs, axe, visual baselines, coverage, and `pnpm verify:full` pass

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| full gate (format, lint, typecheck, unit/coverage, assets, content, docs, build, E2E, visual) | `pnpm verify:full` | pass (exit 0) | `conductor/archive/20261221-pwa-completion/verification/integrated.md` |
| unit/coverage | `pnpm test:coverage` (via `verify`) | pass — 44 files / 611 tests; 90.89% stmts / 85.81% branches / 90.89% funcs / 90.99% lines | `verification/phase-R1.md`, `verification/integrated.md` |
| build/budgets | `pnpm build` (via `verify`) | pass — 70 precache entries / 5106.02 KiB; JS 99.51 kB gzip; CSS 7.58 kB gzip; `dist/_headers` emitted | `verification/phase-3.md`, `verification/integrated.md` |
| E2E | `pnpm test:e2e` (via `verify:full`) | pass — 360 passed, 8 skipped, 0 failed (Chromium + WebKit) | `verification/integrated.md` |
| visual | `pnpm test:visual` (via `verify:full`) | pass — 28/28 | `verification/integrated.md` |
| docs/assets/content | `pnpm check:docs`, `pnpm validate:assets`, `pnpm validate:content` | pass — 34 files / 368 links / 0 issues; 8/8 asset checks; content valid | `verification/phase-3.md` |
| review-fix targeted E2E | `pnpm exec playwright test tests/e2e/pwa-install.spec.ts tests/e2e/pwa-update.spec.ts` | pass — 16 passed, 2 skipped, 0 failed | `verification/phase-R1.md` |

Post-review refresh was run at `a427f02` (product `54b8087`): `pnpm verify:full` exit 0 with all layers above green; log in `.conductor/evidence/post-review-verify-full.log` (not committed).

## Media

Captured at commit `bee63dd` (product code `54b8087`).

- Library with the quiet Install app control visible after `beforeinstallprompt`:

![Library showing the Install app control](https://github.com/user-attachments/assets/a7ab853f-0b82-46bf-9c50-3cd44579fe72)

- Calm waiting-service-worker update notice with Refresh and Dismiss:

![Library showing the calm update notice with Refresh and Dismiss](https://github.com/user-attachments/assets/774ed895-3e17-458e-afe3-8f8bd5d40412)

## Review

- **Verdict:** `PASS`
- **Rounds:** 2
- **Fixed:** 5 findings (1 High, 1 Medium, 3 Low)
- **Accepted/deferred:** 0 (no open blocking findings; recorded deviations accepted in `review.md`)

## Deviations and risks

- **Branch:** implemented and verified on `t3/pwa-completion` (explicit instruction to work on the current branch); base is `main` at `d81420fa`. `metadata.branch` still names the original `feat/20261221-pwa-completion`.
- **Zod jitless config:** `src/lib/zod-config.ts` and `src/main.ts` are outside Phase 3's listed Touches but minimally required to enable `zod.config({ jitless: true })` before schema parsing so Zod 4's guarded `Function('')` eval probe emits zero CSP violations under the enforcing policy. No dependency changed.
- **Product/tech-stack doc sync:** `conductor/product.md` and `conductor/tech-stack.md` were explicit Phase 3 Touches; `phase_guard` mislabels them as generic state files. `conductor/product-guidelines.md` was synced in `ff3b39b`/`a427f02` to replace stale RM-16 "not precached"/"next launch or page turn" prose with shipped behavior.
- **Module service-worker registration:** switching to prompt-mode module registration removed the generated `registerSW.js`; the 70-entry precache includes the linked icons via `includeAssets` (45 audio MP3s + 11 painted WebPs + 14 shell/font/manifest/icon entries).
- **Test environment:** another worktree intermittently occupied Playwright preview ports 4173/4174; targeted runs used temporary isolated-port configs under `.conductor/evidence/` (uncommitted), and the standard unmodified `pnpm verify:full` passed once ports were free.
- **Human-only checks still outside local automation:** real iPad Safari home-screen/offline QA (RM-19), Cloudflare dashboard/deployed-header verification, and final art/voice approval remain human steps; local tests cover the emitted `_headers` and enforced-CSP Chromium/WebKit behavior.

## Follow-ups

- none (out-of-scope WCAG 2.2 AA audit RM-17 and device/performance QA RM-19 remain existing roadmap items)

## Rollback

```bash
# Merge commit
git revert --no-edit -m 1 <merge-commit>

# Squash commit
git revert --no-edit <squash-commit>
```

No data migration or storage-key change is involved. Reverting restores the previous precache/auto-update behavior and removes the emitted `_headers` CSP/security policy; docs and test updates revert with the same commit.

