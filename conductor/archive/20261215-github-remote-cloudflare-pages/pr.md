## Summary

Adds the GitHub Actions CI workflow (`verify`, `e2e`, `visual` in parallel), the Cloudflare Pages SPA fallback artifact (`public/_redirects`) and its automated build-artifact tests, a Linux-canonical visual regression baseline with a measured cross-OS tolerance and negative token-change check, and the deployment runbook plus synchronized README/Conductor docs. Production is live at the authoritative custom domain `https://little-library.ansyar.dev/`.

## Track

- **ID:** `20261215-github-remote-cloudflare-pages`
- **Type:** `chore`
- **Spec:** [`conductor/archive/20261215-github-remote-cloudflare-pages/spec.md`](conductor/archive/20261215-github-remote-cloudflare-pages/spec.md)
- **Plan:** [`conductor/archive/20261215-github-remote-cloudflare-pages/plan.md`](conductor/archive/20261215-github-remote-cloudflare-pages/plan.md)
- **Review:** [`conductor/archive/20261215-github-remote-cloudflare-pages/review.md`](conductor/archive/20261215-github-remote-cloudflare-pages/review.md)

## What happened

| Phase | Goal | Result | Checkpoint | Notes |
| --- | --- | --- | --- | --- |
| 1: CI Workflow and SPA Fallback Artifact | Parallel GitHub Actions CI, Cloudflare Pages `_redirects` artifact and tests | verified | `9404588` | `pnpm verify:full` passed; deploy-artifact tests run on Chromium + WebKit |
| 2: Cross-OS Visual Regression Portability | Linux-canonical visual baseline with measured tolerance and negative check | verified | `f46d2b6` | Baseline generated in pinned Playwright Linux container; Windows diff 0.157%, negative token change 0.28% failed as expected |
| 3: Deployment Runbook, Docs Sync, and Live Production Baseline | Deployment/operations runbook, README/Conductor docs, live production evidence | verified | `fd16a76` | Authoritative production URL `https://little-library.ansyar.dev/`; no default Pages hostname asserted |

## Requirements

- [x] `FR-1` — CI triggers on PRs to `main`, pushes to `main`, and manual dispatch with concurrency cancellation and read-only permissions (`.github/workflows/ci.yml`)
- [x] `FR-2` — `verify` job on `ubuntu-latest` with Node from `.nvmrc`, pnpm from `packageManager`, frozen lockfile, and `pnpm verify` (`.github/workflows/ci.yml`)
- [x] `FR-3` — `e2e` job runs Chromium and WebKit with axe checks (`.github/workflows/ci.yml`, `tests/e2e/`)
- [x] `FR-4` — `visual` job runs Chromium against the Linux-canonical baseline with documented tolerance (`playwright.config.visual.ts`, `tests/visual/`)
- [x] `FR-5` — failing browser jobs upload Playwright diagnostics for 7 days with unique names (`.github/workflows/ci.yml`)
- [x] `FR-6` — SPA fallback rule in `public/_redirects`, copied to `dist/_redirects`, tested by `tests/e2e/deploy-artifacts.spec.ts`
- [x] `FR-7` — deployment runbook in `docs/deployment.md`, README CI/deployment section, synchronized `conductor/tech-stack.md` and `conductor/workflow.md`
- [x] `FR-8` — public repo `mansyar/little-library`, default branch `main`, `origin` configured
- [x] `FR-9` — Cloudflare Pages connected to the repo with production from `main` at `https://little-library.ansyar.dev/` and PR preview flow documented (preview verification at merge gate)
- [x] `FR-10` — branch protection settings and `gh api` commands documented in `docs/deployment.md` (application deferred to merge gate with approval)
- [x] `FR-11` — production deployment baseline recorded and post-merge verification checklist documented
- [x] `NFR-1` — parallel jobs, pnpm cache, concurrency cancel, 15-minute timeouts
- [x] `NFR-2` — read-only workflow permissions, no secrets, no PR expressions in `run:` steps
- [x] `NFR-3` — Node 24 and pnpm 12.21.0 toolchain consistency across CI, Cloudflare and baseline provenance
- [x] `NFR-4` — local `pnpm verify`/`verify:full` unchanged; E2E axe runs on both engines
- [x] `NFR-5` — docs complete and consistent, all relative links resolve, authoritative production URL only
- [x] `NFR-6` — generated output ignored and untracked
- [x] `NFR-7` — no `wrangler` config, Pages Functions or runtime environment variables
- [x] `AC-1` — workflow config meets triggers, permissions, jobs, timeouts
- [x] `AC-2` — PR checks `verify`, `e2e`, `visual` green on the track PR (tower merge gate)
- [x] `AC-3` — failure artifact uploads configured with 7-day retention and unique names
- [x] `AC-4` — Linux-canonical baseline, Windows/Linux visual pass, tolerance 0.2%, negative token-change check fails as expected
- [x] `AC-5` — built `dist/_redirects` asserted; production deep-link and assets return 200
- [x] `AC-6` — runbook sections/settings, README caveat removed, Conductor docs synced, links resolve
- [x] `AC-7` — public repo, default `main`, `origin` matches, track branch pushed
- [x] `AC-8` — authoritative production URL 200 with start-screen content; Cloudflare-reported PR preview and console check at merge gate
- [x] `AC-9` — branch protection runbook documented; application deferred to merge gate with user approval
- [x] `AC-10` — production baseline recorded and post-merge checklist documented; preview verification at merge gate
- [x] `AC-11` — `pnpm verify` and `verify:full` pass; no secrets, `dist/` or `test-results/` committed

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| format/lint/typecheck | `pnpm format:check`, `pnpm lint`, `pnpm check` | pass | `conductor/archive/20261215-github-remote-cloudflare-pages/verification/integrated.md` |
| unit/coverage | `pnpm test:coverage` | pass (22/22; 98.36% statements / 94.95% branches) | `conductor/archive/20261215-github-remote-cloudflare-pages/verification/integrated.md` |
| assets/build | `pnpm validate:assets`, `pnpm build` | pass (5/5 checks; Vite + PWA build) | `conductor/archive/20261215-github-remote-cloudflare-pages/verification/integrated.md` |
| e2e/a11y | `pnpm test:e2e` | pass (20 passed / 2 skipped, Chromium + WebKit) | `conductor/archive/20261215-github-remote-cloudflare-pages/verification/integrated.md` |
| visual | `pnpm test:visual` | pass (Windows + Linux container; negative check failed 0.28%) | `conductor/archive/20261215-github-remote-cloudflare-pages/verification/phase-2.md` |
| full gate | `pnpm verify:full` | pass at `b57fb1e` after review fixes | `conductor/archive/20261215-github-remote-cloudflare-pages/verification/phase-R1.md` |
| links | relative Markdown link check | pass (14 links, 0 broken) | `conductor/archive/20261215-github-remote-cloudflare-pages/verification/integrated.md` |
| live repo | `gh repo view mansyar/little-library` | pass (public; default `main`; origin matches) | `conductor/archive/20261215-github-remote-cloudflare-pages/verification/phase-3.md` |
| live production | HTTP checks against `https://little-library.ansyar.dev/` | pass (200 HTML, hashed JS/CSS, manifest, SW, icons, deep-link 200, start-screen copy) | `conductor/archive/20261215-github-remote-cloudflare-pages/verification/phase-3.md` |

## Media

Start screen captured from the Linux-canonical visual baseline on this branch at verified head `2a95aa7` (visual test passed):

![Little Library start screen](https://github.com/user-attachments/assets/bdeca804-0135-4b20-bb1b-bdeff7acee7d)

## Review

- **Verdict:** `PASS`
- **Rounds:** 2
- **Fixed:** 2 findings
- **Accepted/deferred:** 0 code findings (live merge-gate checks documented in `review.md` and `integrated.md`)

## Deviations and risks

- No code deviations. Tower correction applied: only `https://little-library.ansyar.dev/` is documented as production; no default Pages hostname or guessed project name is asserted.
- External merge-gate checks (PR CI checks, Cloudflare-reported PR preview verification, branch protection with user approval, merge, post-merge production smoke) are intentionally deferred to the tower and documented in `docs/deployment.md`.

## Follow-ups

- none

## Rollback

```bash
# Merge commit
git revert --no-edit -m 1 <merge-commit>

# Squash commit
git revert --no-edit <squash-commit>
```

Workflow/docs rollback is a plain `git revert`; Cloudflare Pages deployments can also be rolled back in the dashboard as documented in `docs/deployment.md`.
