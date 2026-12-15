# Connect the GitHub Remote and Cloudflare Pages Project with PR Previews and Production Deploys - Specification

## Overview

Make Little Library's local repository a hosted, continuously verified public project: a public GitHub repository (`mansyar/little-library`), GitHub Actions CI running the full verification gate in parallel jobs, Cloudflare Pages connected to `main` with per-PR preview deployments, branch protection on `main`, and a reproducible deployment runbook.

## Problem / Motivation

The RM-1 scaffold is a complete local Vite + Svelte + TypeScript PWA foundation, but it exists only on this machine. There is no remote, no CI workflow, no hosting configuration, and no documented path to a public URL. Without RM-2 there is no publicly reachable showcase, no PR preview links, no automated check that a PR keeps the build green, and no reproducible way to deploy or roll back. RM-16 (PWA completion) and RM-22 (showcase packaging) depend on this track.

## Goals & Success Metrics

- **Goal:** A public GitHub repo with green parallel CI on pull requests and `main`, connected to a Cloudflare Pages project that serves the production site from `main` and preview deployments for pull requests, with `main` protected by required checks - all documented.
- **Metric:** Three CI jobs (`verify`, `e2e`, `visual`) run on PRs, pushes to `main`, and manual dispatch, and pass on the RM-2 PR; production URL and PR preview URL both serve the start screen and pass deep-link smoke checks; `gh api` confirms protection on `main`; the runbook reproduces preview, production, and rollback steps.

## Scope

### In Scope

- `.github/workflows/ci.yml` with parallel jobs, triggers, concurrency cancellation, least-privilege permissions, dependency caching, and failure diagnostics.
- Linux-canonical visual baseline with a measured cross-OS tolerance so `test:visual` passes on Windows and Ubuntu.
- `public/_redirects` SPA fallback copied into `dist/`, with an automated build-artifact assertion.
- `docs/deployment.md` runbook; short README CI/deployment section; remove the stale README caveat; sync `conductor/tech-stack.md` and the Deployment section of `conductor/workflow.md`.
- Human-assisted live setup: create the public GitHub repo and push `main` + track branch; connect the Cloudflare Pages project to the repo with Production and Preview settings and the authoritative custom domain `https://little-library.ansyar.dev/`; verify production, PR preview, CI checks, and apply branch protection with explicit approval.

### Out of Scope

- Custom domain/DNS setup, Cloudflare Access/preview protection, Cloudflare Pages Functions or Workers runtime, and migration to Workers Builds.
- `public/_headers`, CSP, and other security headers (RM-16); full PWA offline/install/update UX (RM-16).
- Application UI, story, art, narration, audio, manifest/schema work, or new runtime dependencies.
- Deploying from GitHub Actions via Wrangler/direct upload, GitHub secrets, or CI deployment tokens.
- Analytics, error tracking, uptime monitoring, dependency-update bots, and post-merge production smoke automation.

## Functional Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | Add `.github/workflows/ci.yml` triggered by `pull_request` targeting `main`, `push` to `main`, and `workflow_dispatch`; cancel superseded in-progress runs for the same ref; top-level permissions limited to `contents: read`. | must |
| FR-2 | Run a `verify` job on `ubuntu-latest`: set up Node from `.nvmrc` and pnpm from `packageManager`, install with `--frozen-lockfile`, run `pnpm verify`, within a 15-minute job timeout. | must |
| FR-3 | Run an `e2e` job on `ubuntu-latest`: install Chromium and WebKit with Playwright system dependencies, run `pnpm test:e2e` (Chromium + WebKit E2E and axe), within a 15-minute job timeout. | must |
| FR-4 | Run a `visual` job on `ubuntu-latest`: install Chromium with system dependencies, run `pnpm test:visual`. Establish a Linux-canonical committed baseline and configure the smallest measured, visibly justified threshold/tolerance so the visual check passes on both Windows and Ubuntu. | must |
| FR-5 | Upload Playwright failure diagnostics (`test-results/`, including traces/screenshots/diff images) as workflow artifacts only when the `e2e` or `visual` job fails, with short retention (7 days) and unique artifact names. | should |
| FR-6 | Add `public/_redirects` with `/* /index.html 200`; ensure `pnpm build` copies it to `dist/_redirects`; add an automated assertion for the built artifact. | must |
| FR-7 | Write `docs/deployment.md` covering prerequisites, GitHub repo setup, Cloudflare Pages build settings and Environment Variables for both Production and Preview (`NODE_VERSION`, `PNPM_VERSION`), preview flow, branch protection, rollback via deployment history, the post-merge production verification checklist, and troubleshooting. Add a short README section linking it, remove the "no CI/remote" caveat, and sync `conductor/tech-stack.md` and the `Deployment` section of `conductor/workflow.md`. | must |
| FR-8 | Live GitHub setup: create public repo `mansyar/little-library`, add `origin`, push `main` and the track branch, set default branch `main`, and confirm Actions runs. | must |
| FR-9 | Live Cloudflare Pages setup (human-exercised, agent-guided): Git-connected project serving the authoritative custom domain `https://little-library.ansyar.dev/`, production branch `main`, build command `pnpm build`, output `dist`, root `/`, no framework preset, `NODE_VERSION` and `PNPM_VERSION=12.21.0` set for both Production and Preview, preview deployments enabled; verify production URL and the track PR preview URL. | must |
| FR-10 | Apply `main` branch protection via `gh api` after CI checks exist and pass, only with user approval: require `verify`, `e2e`, `visual`; block force pushes and deletions; no required approving review. | must |
| FR-11 | Verify production deploy of `main` on connection and the track branch's PR preview before merge; document the post-merge production smoke check (production URL serves the merged `main`) as the closing human/tower step. | must |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | CI is fast and cache-friendly: pnpm store caching keyed by the lockfile, frozen lockfile installs, parallel jobs, concurrency cancellation, and a target of <= 10 minutes wall-clock per PR once caches are warm; hard job timeout 15 minutes. |
| NFR-2 | Workflow security: read-only `GITHUB_TOKEN`, no repository secrets, no untrusted PR input in `run:` expressions, only `actions/*` and `pnpm/action-setup` actions, and no write operations from PR workflows. |
| NFR-3 | Toolchain parity: local, GitHub Actions, and Cloudflare builds use the same Node (`.nvmrc`) and pnpm (`packageManager` / `PNPM_VERSION=12.21.0`) versions. |
| NFR-4 | Existing quality gates stay intact: `pnpm verify` and `pnpm verify:full` still pass locally; CI runs the E2E/axe checks on Chromium and WebKit and treats serious/critical axe violations as failures. |
| NFR-5 | Docs are accurate, copy-pasteable, link-checked, contain no secrets, and reflect the live project names/URLs and the actual CI job names. |
| NFR-6 | No generated artifacts (`dist/`, `test-results/`, Playwright reports) are committed; failure artifacts live only in Actions artifacts with 7-day retention. |
| NFR-7 | Cloudflare build requires no `wrangler` config, no Pages Functions, and no runtime environment variables; all config is documented in the runbook and set in the dashboard. |

## Acceptance Criteria

| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | Workflow YAML triggers on PRs to `main`, pushes to `main`, and `workflow_dispatch`; cancels superseded runs; declares read-only permissions; defines `verify`, `e2e`, and `visual` jobs with timeouts. | FR-1, NFR-2 |
| AC-2 | On the RM-2 PR, `gh pr checks` (or the Actions API) shows `verify`, `e2e`, and `visual` green; logs show `pnpm verify`, `pnpm test:e2e` on Chromium + WebKit, and `pnpm test:visual` on Chromium. | FR-2, FR-3, FR-4 |
| AC-3 | A failing browser job uploads Playwright diagnostics as an artifact with 7-day retention and unique artifact names; configuration is verified by review or one temporary red run, then final state is green. | FR-5 |
| AC-4 | The committed visual baseline is Linux-canonical; `pnpm test:visual` passes on Windows and in Ubuntu CI; config contains an explicit, documented tolerance (or exact match if outputs are identical); temporarily changing a visible token causes the visual check to fail. | FR-4, NFR-3, NFR-4 |
| AC-5 | `dist/_redirects` exists after `pnpm build` containing `/* /index.html 200`, asserted by an automated test; an unknown deep-link path on the live Cloudflare preview URL returns 200 app HTML, and static assets still return 200. | FR-6, FR-9 |
| AC-6 | `docs/deployment.md` contains all FR-7 sections and exact production/preview settings (`pnpm build`, `dist`, `/`, `NODE_VERSION`, `PNPM_VERSION=12.21.0`); README links it and no longer says there is no CI/remote/deployment config; `conductor/tech-stack.md` and `conductor/workflow.md` Deployment section are consistent with the live setup; links resolve. | FR-7, NFR-5 |
| AC-7 | `gh repo view mansyar/little-library` shows a public repo with default branch `main`; `origin` points to it; `main` and the track branch are pushed and tracked. | FR-8 |
| AC-8 | Cloudflare Pages project exists, connected to the repo, with production branch `main` and preview deployments enabled; the authoritative production URL `https://little-library.ansyar.dev/` returns 200 with the Little Library start screen and no console errors; the track PR preview URL does the same; both URLs are recorded in evidence and the runbook. | FR-9, FR-11 |
| AC-9 | Branch protection on `main` is active per `gh api`: required checks `verify`, `e2e`, `visual`; force pushes and deletions blocked; no required approving review; applied after checks exist with user approval. | FR-10 |
| AC-10 | Evidence records the production deploy of `main` on connection and the PR preview deploy for the track branch before merge, and the runbook contains the post-merge production verification checklist for execution after merge. | FR-11 |
| AC-11 | Local `pnpm verify` and `pnpm verify:full` pass after all changes; no secrets, `dist/`, or `test-results/` are committed. | NFR-4, NFR-6 |

## Edge Cases

- **Repo/project name or hostname taken:** stop and ask the user before choosing an alternate; never force-push or overwrite an existing repo.
- **Cloudflare defaults the toolchain:** first build uses Node 22 / pnpm 10.11.1 unless `NODE_VERSION` and `PNPM_VERSION=12.21.0` are set - configure both environments before the first build and confirm in build logs.
- **Production and Preview settings drift:** variables must be set for both environments; verify the Preview build succeeds on the track branch, not only Production.
- **Cross-OS visual differences:** if no small tolerance gives reliable passes on both Windows and Ubuntu, regenerate the Linux baseline using the pinned Playwright container (Docker 28.3.0 is available locally) and record the regeneration command; never inflate tolerance to mask real visual changes.
- **Branch protection before checks exist:** GitHub cannot require checks until they have run once; apply protection after the first green CI run. If job names change later, update protection and docs.
- **Cloudflare account or GitHub authorization unavailable:** pause at the human checkpoint and record blocked evidence; never fabricate live checks. Do not create accounts, bypass auth, or switch hosts without approval.
- **Preview URL propagation delay:** poll with a bounded wait/retry; record the deployment URL from the Cloudflare dashboard, PR comment/status, or API rather than guessing the branch-alias hostname.
- **SPA fallback vs. static assets:** the `_redirects` rule must not break hashed assets, PWA manifest, service worker, icons, or fonts; confirm asset requests still return 200 on the live preview.
- **Direct Upload migration caveat:** a Git-integrated Pages project cannot later switch to Direct Upload; document this in the runbook.
- **Workers Builds guidance:** Cloudflare's docs recommend Workers Builds for new Git-connected apps; this track intentionally stays on Cloudflare Pages per the recorded product/tech-stack decision.

## Dependencies

- **Tracks:** RM-1 -> `20261215-scaffold-pwa-foundation` (complete; merge `9466ed3` is an ancestor of base `main`).
- **External:** GitHub account `mansyar` with `gh` authenticated and permission to create a public repo; a Cloudflare account able to connect the GitHub repo and create a Pages project; user availability at the human checkpoints; GitHub Actions `ubuntu-latest`; local Docker (optional, for Linux baseline generation); no repository secrets required.

## Open Questions & Assumptions

- **Assumption (tower-authorized user correction):** the authoritative production URL is the custom domain `https://little-library.ansyar.dev/` connected to the Cloudflare Pages project. Do not assert or guess the Pages project name or default Cloudflare Pages hostname, and never request or test a guessed Pages hostname; the Cloudflare-reported preview URL is used for PR preview checks.
- **Assumption:** Cloudflare Pages Git integration remains available and is used instead of Workers Builds, per product/tech-stack.
- **Assumption:** Cloudflare build settings live in the dashboard and are captured in `docs/deployment.md`; no `wrangler` config file is added.
- **Assumption:** Node version is read from `.nvmrc`; pnpm is pinned explicitly with `PNPM_VERSION=12.21.0` because the Pages v3 build image does not detect pnpm from `packageManager`.
- **Assumption:** GitHub Actions can use maintained major versions of `actions/checkout`, `actions/setup-node`, `actions/upload-artifact`, and `pnpm/action-setup`; Dependabot/action pinning policy is deferred.
- **Assumption:** live external setup happens during this track while the user is available; post-merge production verification is a manual closing step recorded in the runbook.

## References

- [Conductor Product Definition](../../product.md) - [Product Guidelines](../../product-guidelines.md) - [Tech Stack](../../tech-stack.md) - [Workflow](../../workflow.md) - [Roadmap RM-2](../../roadmap.md)
- [Cloudflare Pages - Git integration](https://developers.cloudflare.com/pages/get-started/git-integration/) - [Build configuration](https://developers.cloudflare.com/pages/configuration/build-configuration/) - [Build image](https://developers.cloudflare.com/pages/configuration/build-image/)
- [Playwright - Visual comparisons](https://playwright.dev/docs/test-snapshots) - [GitHub Actions - Workflow syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax)
