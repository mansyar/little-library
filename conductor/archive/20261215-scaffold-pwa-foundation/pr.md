## Summary

Establishes the project's executable foundation: a Vite 8 + Svelte 5 + TypeScript 6 single-page app with exact-pinned pnpm tooling, tokenised styling, self-hosted Andika/Fredoka fonts, a branded accessible start screen, and the full 15-script verification contract. It also wires the minimal PWA foundation (manifest, placeholder icons, production-only service worker), a dependency-free asset validator, Chromium + WebKit Playwright E2E with axe, a Chromium visual baseline, and the repository documentation and MIT licence.

## Track

- **ID:** `20261215-scaffold-pwa-foundation`
- **Type:** `chore`
- **Spec:** [`conductor/archive/20261215-scaffold-pwa-foundation/spec.md`](conductor/archive/20261215-scaffold-pwa-foundation/spec.md)
- **Plan:** [`conductor/archive/20261215-scaffold-pwa-foundation/plan.md`](conductor/archive/20261215-scaffold-pwa-foundation/plan.md)
- **Review:** [`conductor/archive/20261215-scaffold-pwa-foundation/review.md`](conductor/archive/20261215-scaffold-pwa-foundation/review.md)

## What happened

| Phase | Goal | Result | Checkpoint | Notes |
| --- | --- | --- | --- | --- |
| 1: Foundation, tokens, fonts, start screen, and command contract | Vite/Svelte/TypeScript scaffold, tokens, fonts, branded start screen, 15 scripts, asset validator, initial unit/E2E/visual tests | verified | `6da4eec` | `pnpm-workspace.yaml` added by pnpm 12 to record `minimumReleaseAgeExclude` for newly pinned exact versions; recorded and accepted as a deviation. |
| 2: PWA foundation, icons, assets, and coverage | `vite-plugin-pwa` manifest/service worker/icons, expanded asset validation and tests, PWA E2E, visual stability, coverage gate | verified | `3650d84` | Production-only registration; 16 E2E passed with 2 Chromium-only service-worker checks intentionally skipped on WebKit. |
| 3: Documentation, licence, and hygiene | README, MIT `LICENSE`, dependency licence notice, hygiene audit and clean-install verification | verified | `5720f4f` | Added `engine-strict=true` to `.npmrc`; clean `pnpm install --frozen-lockfile` then `pnpm verify:full` passed. |

## Requirements

- [x] `FR-1` — Vite + Svelte + TypeScript strict SPA baseline (`pnpm check`)
- [x] `FR-2` — Exact-pinned dependencies, pnpm 12.21.0, committed lockfile, frozen install (`pnpm install --frozen-lockfile`)
- [x] `FR-3` — Single CSS custom-property token source with override support (`tests/unit/content.test.ts`, E2E theme test)
- [x] `FR-4` — Self-hosted Andika 400/700 and Fredoka 500/600 with OFL texts (`pnpm validate:assets`, E2E font/licence checks)
- [x] `FR-5` — Branded, accessible start screen (`tests/e2e/start-screen.spec.ts`, axe)
- [x] `FR-6` — Minimal PWA foundation: manifest, three icons, production-only service worker (`tests/e2e/pwa.spec.ts`)
- [x] `FR-7` — All 15 scripts wired, including `verify` and `verify:full` (`package.json`, `verification/integrated.md`)
- [x] `FR-8` — Pure-Node `validate:assets` with pass/fail coverage (`tools/assets/validate-assets.ts`, `tests/unit/validate-assets.test.ts`)
- [x] `FR-9` — Vitest with 80% thresholds and a failing-below-gate test (22 tests; 98.36% statements)
- [x] `FR-10` — Playwright E2E + axe on Chromium and WebKit (`tests/e2e/`)
- [x] `FR-11` — Chromium visual baseline with `maxDiffPixels: 0` (`tests/visual/`)
- [x] `FR-12` — Repository hygiene, README, MIT licence and dependency notice
- [x] `NFR-1` — Bundle budgets: JS 12.29 kB gzip / CSS 1.64 kB gzip (limits 100 / 30)
- [x] `NFR-2` — WCAG 2.2 AA baseline: zero serious/critical axe findings, reduced motion, no overflow, zoom not disabled
- [x] `NFR-3` — Privacy and licences: zero third-party runtime requests, no analytics or env files, complete licence notice
- [x] `NFR-4` — Type safety and code quality: format, lint and svelte-check clean
- [x] `NFR-5` — Deterministic, Windows-portable Node/pnpm scripts and stable visual runs
- [x] `NFR-6` — Chromium + WebKit reach
- [x] `NFR-7` — MIT project licence plus OFL font texts and dependency licence inventory
- [x] `AC-1`–`AC-4` — Branded dev screen, 15 scripts/six-layer gate, clean full run without leftover servers, validator pass/fail
- [x] `AC-5`–`AC-8` — Token-only screen and theme override, same-origin fonts/licences, PWA build/preview/dev behaviour, E2E criteria
- [x] `AC-9`–`AC-12` — Visual stability/update workflow, coverage gate, accurate hygiene docs, static checks and budgets

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| format | `pnpm format:check` | pass | [`verification/integrated.md`](conductor/archive/20261215-scaffold-pwa-foundation/verification/integrated.md) |
| lint | `pnpm lint` | pass | same |
| typecheck | `pnpm check` | pass (0 errors, 0 warnings) | same |
| unit + coverage | `pnpm test:coverage` | pass (22 tests; 98.36/94.95/100/98.32%) | same |
| assets | `pnpm validate:assets` | pass (5/5 checks) | same |
| build | `pnpm build` | pass (manifest, icons, SW; budgets met) | same |
| E2E + a11y | `pnpm test:e2e` | pass (16 passed, 2 Chromium-only skips on WebKit) | same |
| visual | `pnpm test:visual` | pass (1 baseline) | same |
| full gate | `pnpm verify:full` | pass | [`verification/phase-R1.md`](conductor/archive/20261215-scaffold-pwa-foundation/verification/phase-R1.md) |

## Review

- **Verdict:** `PASS WITH FINDINGS`
- **Rounds:** 1
- **Fixed:** 3 Low findings (two README accuracy nits; duplicate service-worker precache URLs, now 14 unique with an E2E uniqueness assertion)
- **Accepted/deferred:** 0

## Deviations and risks

- `pnpm-workspace.yaml` was auto-created by pnpm 12.21.0 to record `minimumReleaseAgeExclude` entries for the exact pins. It is kept for reproducible installs and supply-chain policy checks and was accepted during Phase 1 verification.
- **Accepted legacy pre-remote/no-PR exception:** this checkout has **no git remote** and merged before any remote existed, so no pull request was ever opened. Per `references/pr-and-watch.md` §8.3, `pr_url: null` in `metadata.json` is intentional and must not be fabricated; the branch/completion commit was the deliverable. Remote, CI and Cloudflare hosting were explicitly RM-2. The residual `conductor-status` / `--doctor` drift flag for this archived track is therefore expected and accepted as historical legacy state, not a defect to suppress or backfill.
- The PWA foundation precaches the shipped shell only; full offline replay and install/update UX remain RM-16.

## Follow-ups

- RM-2: connect the GitHub remote, PR previews and Cloudflare Pages, then open the PR for this branch.
- RM-16: complete offline replay, install hint and quiet update UX.

## Rollback

```bash
# This branch was not merged (no remote); revert is unnecessary.
# To discard locally:
git checkout main
git branch -D chore/20261215-scaffold-pwa-foundation
```

No migrations, feature flags or stored data are involved; reverting the branch commit range restores the pre-scaffold repository state.
