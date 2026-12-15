## Summary

Adds the GitHub Actions CI workflow (`verify`, `e2e`, `visual` in parallel), the Cloudflare Workers Builds static-assets configuration (`wrangler.jsonc`, exact-pinned `wrangler@4.173.1`, no `public/_redirects`), automated deploy-artifact and dist assertions, a Linux-canonical visual regression baseline with a measured cross-OS tolerance and negative token-change check, and the Workers Builds runbook plus synchronized README/Conductor docs. Production is live at the authoritative custom domain `https://little-library.ansyar.dev/`.

**Platform correction (user/tower-authorized rework):** the live Cloudflare service is **Workers Builds** for the static-assets Worker `little-library`, not Cloudflare Pages. Production was manually uploaded before Git connection and the first Workers Build for PR #1 failed; the next push after this config and dashboard settings are in place triggers a new build. Dashboard settings, the new Workers build/preview verification, branch protection, merge, and post-merge production smoke are handled at the tower/user merge gate. Only `https://little-library.ansyar.dev/` is documented as production; Worker Preview URLs come only from Cloudflare's report, never a guessed hostname.

## Track

- **ID:** `20261215-github-remote-cloudflare-pages`
- **Type:** `chore`
- **Spec:** [`conductor/archive/20261215-github-remote-cloudflare-pages/spec.md`](conductor/archive/20261215-github-remote-cloudflare-pages/spec.md)
- **Plan:** [`conductor/archive/20261215-github-remote-cloudflare-pages/plan.md`](conductor/archive/20261215-github-remote-cloudflare-pages/plan.md)
- **Review:** [`conductor/archive/20261215-github-remote-cloudflare-pages/review.md`](conductor/archive/20261215-github-remote-cloudflare-pages/review.md)

## What happened

| Phase | Goal | Result | Checkpoint | Notes |
| --- | --- | --- | --- | --- |
| 1: CI Workflow and SPA Fallback Artifact | Parallel GitHub Actions CI and deploy-artifact tests | verified | `9404588` | Initial Pages fallback was superseded by Phase 4 Workers static-assets config and tests |
| 2: Cross-OS Visual Regression Portability | Linux-canonical visual baseline with measured tolerance and negative check | verified | `f46d2b6` | Baseline generated in pinned Playwright Linux container; Windows diff 0.157%, negative token change 0.28% failed as expected |
| 3: Deployment Runbook, Docs Sync, and Live Production Baseline | Deployment/operations runbook, README/Conductor docs, live production evidence | verified | `fd16a76` | Initial runbook rewritten for Workers Builds in Phase 4; authoritative production URL `https://little-library.ansyar.dev/` |
| 4: Cloudflare Workers Builds Platform Correction (Rework) | Root `wrangler.jsonc`, remove `_redirects`, exact-pinned Wrangler, tests/docs/evidence/spec/plan/ACs for Workers Builds | verified | `58a54c0` | Local `pnpm build`, offline `wrangler deploy --dry-run`, `pnpm verify:full` pass; first PR #1 Workers Build failure recorded; build/preview at merge gate |

## Requirements

- [x] `FR-1` — CI triggers on PRs to `main`, pushes to `main`, and manual dispatch with concurrency cancellation and read-only permissions (`.github/workflows/ci.yml`)
- [x] `FR-2` — `verify` job on `ubuntu-latest` with Node from `.nvmrc`, pnpm from `packageManager`, frozen lockfile, and `pnpm verify` (`.github/workflows/ci.yml`)
- [x] `FR-3` — `e2e` job runs Chromium and WebKit with axe checks (`.github/workflows/ci.yml`, `tests/e2e/`)
- [x] `FR-4` — `visual` job runs Chromium against the Linux-canonical baseline with documented tolerance (`playwright.config.visual.ts`, `tests/visual/`)
- [x] `FR-5` — failing browser jobs upload Playwright diagnostics for 7 days with unique names (`.github/workflows/ci.yml`)
- [x] `FR-6` — root strict `wrangler.jsonc` static-assets config, `public/_redirects` removed, deploy-artifact test asserts config and required `dist/` artifacts (`wrangler.jsonc`, `tests/e2e/deploy-artifacts.spec.ts`)
- [x] `FR-7` — Workers Builds runbook in `docs/deployment.md`, README CI/deployment section, synchronized `conductor/tech-stack.md` and `conductor/workflow.md`
- [x] `FR-8` — public repo `mansyar/little-library`, default branch `main`, `origin` configured; rework head pushed to PR #1
- [x] `FR-9` — Workers Builds for static-assets Worker `little-library` documented with production branch `main`, root blank, build `pnpm build`, deploy `pnpm exec wrangler deploy`, preview `pnpm exec wrangler preview`, preview builds enabled, toolchain defaults and no Node/PNPM build vars; production baseline verified; first Workers Build PR #1 failure recorded; live build/preview at merge gate
- [x] `FR-10` — branch protection script and `gh api` commands documented in `docs/deployment.md` requiring `verify`, `e2e`, `visual` with Workers build/preview verified manually at merge gate (application deferred with approval)
- [x] `FR-11` — production deployment baseline recorded and post-merge verification checklist documented; preview record at merge gate
- [x] `NFR-1` — parallel jobs, pnpm cache, concurrency cancel, 15-minute timeouts
- [x] `NFR-2` — read-only workflow permissions, no secrets, no PR expressions in `run:` steps
- [x] `NFR-3` — Node 24 line (`.nvmrc` `24`, Workers Builds image default `24.22.1`) and pnpm `12.21.0` from `packageManager`; no `NODE_VERSION`/`PNPM_VERSION` build variables
- [x] `NFR-4` — local `pnpm verify`/`verify:full` unchanged; E2E axe runs on both engines
- [x] `NFR-5` — docs complete and consistent, all relative links resolve, authoritative production URL only, preview URLs only from Cloudflare's report
- [x] `NFR-6` — generated output ignored and untracked (including `.wrangler/`)
- [x] `NFR-7` — root `wrangler.jsonc` static-assets Worker config, no Worker script, no `_redirects`, no runtime environment variables, exact-pinned Wrangler `4.173.1`
- [x] `AC-1` — workflow config meets triggers, permissions, jobs, timeouts
- [x] `AC-2` — PR checks `verify`, `e2e`, `visual` green on the track PR (PR #1 Checks green at old head; new head checks at tower merge gate)
- [x] `AC-3` — failure artifact uploads configured with 7-day retention and unique names
- [x] `AC-4` — Linux-canonical baseline, Windows/Linux visual pass, tolerance 0.2%, negative token-change check fails as expected
- [x] `AC-5` — `wrangler.jsonc` fields and required dist artifacts asserted on Chromium + WebKit; production deep-link, assets, manifest return 200
- [x] `AC-6` — runbook sections/settings for Workers Builds, README caveat removed, Conductor docs synced, links resolve
- [x] `AC-7` — public repo, default `main`, `origin` matches, track branch pushed
- [x] `AC-8` — authoritative production URL 200 with start-screen content; Workers Builds settings documented (user/tower-owned); first PR #1 Workers Build failure recorded; Cloudflare-reported PR Worker Preview and console check at merge gate
- [x] `AC-9` — branch protection runbook/script documented; application deferred to merge gate with user approval; Workers build/preview verified manually
- [x] `AC-10` — production baseline recorded and post-merge checklist documented; preview verification at merge gate
- [x] `AC-11` — `pnpm verify`, `verify:full`, `pnpm build`, and offline `wrangler deploy --dry-run` pass; no secrets, `dist/`, `.wrangler/` or `test-results/` committed

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| format/lint/typecheck | `pnpm format:check`, `pnpm lint`, `pnpm check` | pass | `conductor/archive/20261215-github-remote-cloudflare-pages/verification/integrated.md` |
| unit/coverage | `pnpm test:coverage` | pass (22/22; 98.36% statements / 94.95% branches) | `conductor/archive/20261215-github-remote-cloudflare-pages/verification/integrated.md` |
| assets/build | `pnpm validate:assets`, `pnpm build` | pass (5/5 checks; Vite + PWA build) | `conductor/archive/20261215-github-remote-cloudflare-pages/verification/integrated.md` |
| offline Worker config | `pnpm exec wrangler deploy --dry-run` | pass (Wrangler 4.173.1 reads `wrangler.jsonc` and 20 files from `dist`; no upload) | `conductor/archive/20261215-github-remote-cloudflare-pages/verification/phase-4.md` |
| e2e/a11y | `pnpm test:e2e` | pass (20 passed / 2 skipped, Chromium + WebKit; deploy-artifact config + dist checks) | `conductor/archive/20261215-github-remote-cloudflare-pages/verification/integrated.md` |
| visual | `pnpm test:visual` | pass (Windows + Linux container; negative check failed 0.28%) | `conductor/archive/20261215-github-remote-cloudflare-pages/verification/phase-2.md` |
| full gate | `pnpm verify:full` | pass at `58a54c0` (rework tree) | `conductor/archive/20261215-github-remote-cloudflare-pages/verification/phase-4.md` |
| links | relative Markdown link check | pass (23 links, 0 broken) | `conductor/archive/20261215-github-remote-cloudflare-pages/verification/integrated.md` |
| live repo/PR | `gh repo view mansyar/little-library`, `gh pr view 1` | pass (public; default `main`; origin matches; PR #1 open, old-head Actions green, first Workers Build failed as corrected) | `conductor/archive/20261215-github-remote-cloudflare-pages/verification/phase-4.md` |
| live production | HTTP checks against `https://little-library.ansyar.dev/` | pass (200 HTML, hashed JS, manifest, deep-link 200, start-screen copy) | `conductor/archive/20261215-github-remote-cloudflare-pages/verification/integrated.md` |
| artifacts/secrets | generated-artifact and secret scans | pass | `conductor/archive/20261215-github-remote-cloudflare-pages/verification/integrated.md` |

## Media

Start screen captured from the Linux-canonical visual baseline on this branch (visual test passed):

![Little Library start screen](https://github.com/user-attachments/assets/bdeca804-0135-4b20-bb1b-bdeff7acee7d)

## Review

- **Verdict:** `PASS`
- **Rounds:** 3 (rework round resolved 3 Low documentation/evidence findings mechanically)
- **Fixed:** 5 findings total (2 original Low + 3 rework Low)
- **Accepted/deferred:** 0 code findings (live merge-gate checks documented in `review.md` and `integrated.md`)

## Deviations and risks

- Platform correction authorized by user/tower: Cloudflare Pages → Cloudflare Workers Builds static-assets Worker `little-library`. `wrangler.jsonc` is strict JSON and excluded from oxfmt via `.oxfmtrc.json` to prevent trailing commas; this is recorded as the sole implementation deviation.
- Historical Pages wording in `conductor/product.md` and the older scaffold archive remains out of scope because product/guideline docs require separate approval.
- External merge-gate checks (dashboard settings confirmation, new Workers Build/Preview verification from Cloudflare-reported status/URL, PR checks on rework head, branch protection with user approval, merge, post-merge production smoke) are intentionally deferred to the tower and documented in `docs/deployment.md`.

## Follow-ups

- Complete the tower/user merge-gate items listed above; never guess a preview hostname.

## Rollback

```bash
# Merge commit
git revert --no-edit -m 1 <merge-commit>

# Squash commit
git revert --no-edit <squash-commit>
```

Workflow/docs rollback is a plain `git revert`; Worker deployments can also be rolled back via Workers Version History/Deployments or `wrangler deployments`/`wrangler versions` as documented in `docs/deployment.md`.
