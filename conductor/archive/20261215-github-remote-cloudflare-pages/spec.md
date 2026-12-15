# Connect the GitHub Remote and Cloudflare Workers Builds with PR Previews and Production Deploys - Specification

## Overview

Make Little Library's local repository a hosted, continuously verified public project: a public GitHub repository (`mansyar/little-library`), GitHub Actions CI running the full verification gate in parallel jobs, Cloudflare Workers Builds connected to `main` as the static-assets Worker `little-library` with per-PR Worker Preview builds, branch protection on `main`, and a reproducible deployment runbook.

## Problem / Motivation

The RM-1 scaffold is a complete local Vite + Svelte + TypeScript PWA foundation, but it exists only on this machine. There is no remote, no CI workflow, no hosting configuration, and no documented path to a public URL. Without RM-2 there is no publicly reachable showcase, no PR preview links, no automated check that a PR keeps the build green, and no reproducible way to deploy or roll back. RM-16 (PWA completion) and RM-22 (showcase packaging) depend on this track.

## Goals & Success Metrics

- **Goal:** A public GitHub repo with green parallel CI on pull requests and `main`, connected to Cloudflare Workers Builds for the static-assets Worker `little-library` that serves the production site from `main` at the authoritative custom domain `https://little-library.ansyar.dev/` and Worker Preview builds for pull requests, with `main` protected by required checks - all documented.
- **Metric:** Three CI jobs (`verify`, `e2e`, `visual`) run on PRs, pushes to `main`, and manual dispatch, and pass on the RM-2 PR; production URL and the Cloudflare-reported PR preview URL both serve the start screen and pass deep-link/asset smoke checks; `gh api` confirms protection on `main`; the runbook reproduces preview, production, and rollback steps.

## Scope

### In Scope

- `.github/workflows/ci.yml` with parallel jobs, triggers, concurrency cancellation, least-privilege permissions, dependency caching, and failure diagnostics.
- Linux-canonical visual baseline with a measured cross-OS tolerance so `test:visual` passes on Windows and Ubuntu.
- Root `wrangler.jsonc` static-assets Worker config (`name: "little-library"`, `compatibility_date: "2026-12-15"`, `assets.directory: "./dist"`, `assets.not_found_handling: "single-page-application"`, top-level `"previews": {}` required by `wrangler preview`, no `main` Worker script), exact-pinned `wrangler` devDependency `>=4.135.0` (needed for `wrangler preview`), and automated assertions for the config (including the `previews` block) and built `dist/` artifacts; remove the `public/_redirects` fallback.
- `docs/deployment.md` runbook; short README CI/deployment section; remove the stale README caveat; sync `conductor/tech-stack.md` and the Deployment section of `conductor/workflow.md`.
- Human-assisted live setup: public GitHub repo and push `main` + track branch; connect Cloudflare Workers Builds for Worker `little-library` to the repo with Production and Preview settings and the authoritative custom domain `https://little-library.ansyar.dev/`; verify production, the Cloudflare-reported PR preview, CI checks, and apply branch protection with explicit approval. Dashboard settings are changed by the user/tower, not by the implementation agent.

### Out of Scope

- Custom domain/DNS setup, Cloudflare Access/preview protection, Worker runtime code or Cloudflare Functions, and other security headers (RM-16 is CSP/headers; full PWA offline/install/update UX is RM-16).
- Application UI, story, art, narration, audio, manifest/schema work, or new runtime dependencies beyond the Wrangler deploy tooling devDependency.
- Deploying from GitHub Actions via Wrangler/direct upload, GitHub secrets, CI deployment tokens, or manual production deploys from PR tasks.
- Analytics, error tracking, uptime monitoring, dependency-update bots, and post-merge production smoke automation.

## Functional Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | Add `.github/workflows/ci.yml` triggered by `pull_request` targeting `main`, `push` to `main`, and `workflow_dispatch`; cancel superseded in-progress runs for the same ref; top-level permissions limited to `contents: read`. | must |
| FR-2 | Run a `verify` job on `ubuntu-latest`: set up Node from `.nvmrc` and pnpm from `packageManager`, install with `--frozen-lockfile`, run `pnpm verify`, within a 15-minute job timeout. | must |
| FR-3 | Run an `e2e` job on `ubuntu-latest`: install Chromium and WebKit with Playwright system dependencies, run `pnpm test:e2e` (Chromium + WebKit E2E and axe), within a 15-minute job timeout. | must |
| FR-4 | Run a `visual` job on `ubuntu-latest`: install Chromium with system dependencies, run `pnpm test:visual`. Establish a Linux-canonical committed baseline and configure the smallest measured, visibly justified threshold/tolerance so the visual check passes on both Windows and Ubuntu. | must |
| FR-5 | Upload Playwright failure diagnostics (`test-results/`, including traces/screenshots/diff images) as workflow artifacts only when the `e2e` or `visual` job fails, with short retention (7 days) and unique artifact names. | should |
| FR-6 | Add root `wrangler.jsonc` (valid JSON) with `name: "little-library"`, `compatibility_date: "2026-12-15"`, `assets.directory: "./dist"`, `assets.not_found_handling: "single-page-application"`, top-level `"previews": {}` required by `wrangler preview` (empty is valid for a static-assets Worker; `assets` and `compatibility_date` stay top-level), and no Worker script (`main`). Remove `public/_redirects` and Pages-only fallback assumptions. Add automated assertions for the `wrangler.jsonc` fields (including the `previews` block) and required `dist/` artifacts (`index.html`, manifest and icons, service worker, hashed assets). | must |
| FR-7 | Write `docs/deployment.md` covering prerequisites, GitHub repo setup, Workers Builds dashboard settings (production branch `main`; root directory blank; build command `pnpm build`; deploy command `pnpm exec wrangler deploy`; preview command `pnpm exec wrangler preview`; preview builds enabled; toolchain from Workers Builds image defaults Node `24.22.1` reading `.nvmrc` `24` and `packageManager` pnpm `12.21.0`, no `NODE_VERSION`/`PNPM_VERSION` build vars), local `pnpm build` + `wrangler deploy --dry-run` validation, preview flow via Worker Previews and the required top-level `wrangler.jsonc` `previews` block, SPA fallback via `assets.not_found_handling`, branch protection, rollback via Workers Version History/Deployments and `wrangler deployments`/`versions`, the post-merge production verification checklist, and troubleshooting. Add a short README section linking it, remove the "no CI/remote" caveat, and sync `conductor/tech-stack.md` and the `Deployment` section of `conductor/workflow.md`. | must |
| FR-8 | Live GitHub setup: create public repo `mansyar/little-library`, add `origin`, push `main` and the track branch, set default branch `main`, and confirm Actions runs. | must |
| FR-9 | Live Cloudflare Workers Builds setup (user/tower-exercised, agent-guided): Worker `little-library` connected to the repo as a static-assets Worker (no Worker script), production branch `main`, root directory blank, build command `pnpm build`, deploy command `pnpm exec wrangler deploy`, preview command `pnpm exec wrangler preview`, preview builds enabled, authoritative custom domain `https://little-library.ansyar.dev/`, and no `NODE_VERSION`/`PNPM_VERSION` build variables; record that production was manually uploaded before Git connection and the first Workers Build for PR #1 failed, and that the next push after config/settings are in place triggers a new build; verify production URL and the Cloudflare-reported track PR preview URL. | must |
| FR-10 | Apply `main` branch protection via `gh api` after CI checks exist and pass, only with user approval: require `verify`, `e2e`, `visual`; block force pushes and deletions; no required approving review. Workers Builds build/preview status is verified manually at the merge gate. | must |
| FR-11 | Verify production deploy baseline and the track branch's Cloudflare-reported PR preview before merge; document the post-merge production smoke check (production URL serves the merged `main`) as the closing human/tower step. | must |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | CI is fast and cache-friendly: pnpm store caching keyed by the lockfile, frozen lockfile installs, parallel jobs, concurrency cancellation, and a target of <= 10 minutes wall-clock per PR once caches are warm; hard job timeout 15 minutes. |
| NFR-2 | Workflow security: read-only `GITHUB_TOKEN`, no repository secrets, no untrusted PR input in `run:` expressions, only `actions/*` and `pnpm/action-setup` actions, and no write operations from PR workflows. |
| NFR-3 | Toolchain parity: local, GitHub Actions, and Workers Builds use the Node 24 line (`.nvmrc` `24`; Workers Builds image default `24.22.1`; local observed `24.22.2`) and pnpm `12.21.0` (`packageManager`); no `NODE_VERSION`/`PNPM_VERSION` build variables are required. |
| NFR-4 | Existing quality gates stay intact: `pnpm verify` and `pnpm verify:full` still pass locally; CI runs the E2E/axe checks on Chromium and WebKit and treats serious/critical axe violations as failures. |
| NFR-5 | Docs are accurate, copy-pasteable, link-checked, contain no secrets, and reflect the live project names/URLs and the actual CI job names; the only production URL is `https://little-library.ansyar.dev/`, and preview URLs come only from Cloudflare's report. |
| NFR-6 | No generated artifacts (`dist/`, `.wrangler/`, `test-results/`, Playwright reports) are committed; failure artifacts live only in Actions artifacts with 7-day retention. |
| NFR-7 | Cloudflare config is the root `wrangler.jsonc` static-assets Worker config with no Worker script, no `_redirects` file, the required top-level `previews` block for `wrangler preview`, and no runtime environment variables; all deploy settings are documented in the runbook and owned by the dashboard. |

## Acceptance Criteria

| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | Workflow YAML triggers on PRs to `main`, pushes to `main`, and `workflow_dispatch`; cancels superseded runs; declares read-only permissions; defines `verify`, `e2e`, and `visual` jobs with timeouts. | FR-1, NFR-2 |
| AC-2 | On the RM-2 PR, `gh pr checks` (or the Actions API) shows `verify`, `e2e`, and `visual` green; logs show `pnpm verify`, `pnpm test:e2e` on Chromium + WebKit, and `pnpm test:visual` on Chromium. | FR-2, FR-3, FR-4 |
| AC-3 | A failing browser job uploads Playwright diagnostics as an artifact with 7-day retention and unique artifact names; configuration is verified by review or one temporary red run, then final state is green. | FR-5 |
| AC-4 | The committed visual baseline is Linux-canonical; `pnpm test:visual` passes on Windows and in Ubuntu CI; config contains an explicit, documented tolerance (or exact match if outputs are identical); temporarily changing a visible token causes the visual check to fail. | FR-4, NFR-3, NFR-4 |
| AC-5 | Root `wrangler.jsonc` is valid JSON with `name: "little-library"`, `compatibility_date: "2026-12-15"`, `assets.directory: "./dist"`, `assets.not_found_handling: "single-page-application"`, top-level `"previews": {}`, and no `main` Worker script; `public/_redirects` is removed; automated tests assert the config (including the `previews` block) and required `dist/` artifacts (`index.html`, manifest/icons, service worker, hashed assets); an unknown deep-link path on the live Cloudflare preview/production URL returns 200 app HTML, and static assets still return 200. | FR-6, FR-9 |
| AC-6 | `docs/deployment.md` contains all FR-7 sections and exact Workers Builds production/preview settings (Worker `little-library` static-assets, production branch `main`, root blank, `pnpm build`, `pnpm exec wrangler deploy`, `pnpm exec wrangler preview`, preview builds enabled, Workers Builds image defaults Node `24.22.1` / `.nvmrc` `24` / pnpm `12.21.0` from `packageManager`, no `NODE_VERSION`/`PNPM_VERSION`, SPA via `assets.not_found_handling`, required top-level `previews` block for `wrangler preview`); README links it and no longer says there is no CI/remote/deployment config; `conductor/tech-stack.md` and `conductor/workflow.md` Deployment section are consistent with the live setup; links resolve. | FR-7, NFR-5 |
| AC-7 | `gh repo view mansyar/little-library` shows a public repo with default branch `main`; `origin` points to it; `main` and the track branch are pushed and tracked. | FR-8 |
| AC-8 | Cloudflare Workers Builds for static-assets Worker `little-library` is connected to the repo with production branch `main`, root directory blank, build `pnpm build`, deploy `pnpm exec wrangler deploy`, preview `pnpm exec wrangler preview`, preview builds enabled; the authoritative production URL `https://little-library.ansyar.dev/` returns 200 with the Little Library start screen and no console errors; the Cloudflare-reported track PR preview URL does the same; evidence records that production was manually uploaded before Git connection and the first Workers Build for PR #1 failed, that the next push after config/settings triggers a new build, and both URLs (when available). | FR-9, FR-11 |
| AC-9 | Branch protection on `main` is active per `gh api`: required checks `verify`, `e2e`, `visual`; force pushes and deletions blocked; no required approving review; applied after checks exist with user approval; Workers build/preview verified manually at the merge gate. | FR-10 |
| AC-10 | Evidence records the production baseline and the Cloudflare-reported PR preview deploy for the track branch before merge, and the runbook contains the post-merge production verification checklist for execution after merge. | FR-11 |
| AC-11 | Local `pnpm verify`, `pnpm verify:full`, and `pnpm build && pnpm exec wrangler deploy --dry-run` pass after all changes; no secrets, `dist/`, `.wrangler/`, or `test-results/` are committed. | NFR-4, NFR-6 |

## Edge Cases

- **Repo/worker name or hostname taken:** stop and ask the user before choosing an alternate; never force-push or overwrite an existing repo. Never mention, guess, or test any default Pages hostname or unverified project hostname; the only production URL is `https://little-library.ansyar.dev/`.
- **Workers Builds toolchain:** the Workers Builds image default provides Node `24.22.1` and reads `.nvmrc` `24`; pnpm `12.21.0` is read from `packageManager`. Do not add `NODE_VERSION`/`PNPM_VERSION` build variables; confirm detected versions in build logs if a build fails.
- **Workers Builds previews:** preview builds use `pnpm exec wrangler preview` and Worker Previews; locate the actual preview URL only from Cloudflare's PR check/comment/log or dashboard, never by guessing a hostname.
- **First Workers Build failed on PR #1 / previews block finding:** production was manually uploaded before Git connection and the first build predates the Workers Builds config/settings. A later PR #1 build (`8a06a81d-f7cd-4ccf-95bc-fc94f3c7d4ae` at head `19b69e3`) succeeded install, `pnpm run build` and `dist` output but failed on `npx wrangler preview` with `Your Wrangler configuration is missing a previews block to run this command`. Fix: add top-level `"previews": {}` to `wrangler.jsonc` (empty valid; `assets`/`compatibility_date` remain top-level), assert it in the deploy-artifact test, and document it. The next push after `wrangler.jsonc` and dashboard settings are in place triggers a new build; dashboard settings are changed by user/tower, and build logs may be inaccessible to the agent (403) — report the failure and evidence rather than guessing or manually deploying.
- **Cross-OS visual differences:** if no small tolerance gives reliable passes on both Windows and Ubuntu, regenerate the Linux baseline using the pinned Playwright container (Docker 28.3.0 is available locally) and record the regeneration command; never inflate tolerance to mask real visual changes.
- **Branch protection before checks exist:** GitHub cannot require checks until they have run once; apply protection after the first green CI run. If job names change later, update protection and docs.
- **Cloudflare account or GitHub authorization unavailable:** pause at the human checkpoint and record blocked evidence; never fabricate live checks. Do not create accounts, bypass auth, or switch hosts without approval.
- **Preview URL propagation delay:** poll with a bounded wait/retry; record the deployment URL from Cloudflare's PR check/comment/log or dashboard rather than guessing a Worker preview hostname.
- **SPA fallback vs. static assets:** `assets.not_found_handling: "single-page-application"` must not break hashed assets, PWA manifest, service worker, icons, or fonts; confirm asset requests still return 200 on the live preview/production.
- **Manual deploys during rework:** `wrangler deploy --dry-run` is the only local deploy command allowed in tasks; never run a real deploy, branch protection update, or merge from a PR task. Dashboard settings are user/tower-owned.

## Dependencies

- **Tracks:** RM-1 -> `20261215-scaffold-pwa-foundation` (complete; merge `9466ed3` is an ancestor of base `main`).
- **External:** GitHub account `mansyar` with `gh` authenticated and permission to manage the public repo; a Cloudflare account able to connect the GitHub repo to Workers Builds for Worker `little-library` and manage the custom domain; user/tower availability at the human checkpoints; GitHub Actions `ubuntu-latest`; local Docker (optional, for Linux baseline generation); no repository secrets required.

## Open Questions & Assumptions

- **Assumption (tower-authorized user correction):** the authoritative production URL is the custom domain `https://little-library.ansyar.dev/`. Do not assert, guess, request or test any default Cloudflare hostname; use only the Cloudflare-reported preview URL for PR preview checks.
- **Assumption (tower-authorized user platform correction, 2026-12-15):** the live Cloudflare service is **Workers Builds** for the static-assets Worker `little-library`, not Cloudflare Pages. Root `wrangler.jsonc` replaces `public/_redirects`; the first Workers Build for PR #1 failed, and production was manually uploaded before Git connection. The next push after config/settings are in place triggers a new build.
- **Assumption:** Workers Builds dashboard settings are owned by user/tower and captured in `docs/deployment.md`: production branch `main`, root directory blank, build `pnpm build`, deploy `pnpm exec wrangler deploy`, preview `pnpm exec wrangler preview`, preview builds enabled.
- **Assumption:** the Workers Builds image defaults Node `24.22.1` and reads `.nvmrc` `24` and `packageManager` (`pnpm@12.21.0`); no `NODE_VERSION`/`PNPM_VERSION` build variables are required.
- **Assumption:** `wrangler` is exact-pinned `4.173.1` (minimum `4.135.0` required for `wrangler preview`); `wrangler deploy --dry-run` is offline validation only and no real deploy occurs from tasks. `wrangler preview` requires a top-level `"previews": {}` block in `wrangler.jsonc` (documents verified 2026-12-16 against Cloudflare Worker Previews configuration docs); the deploy-artifact test asserts its presence.
- **Assumption:** GitHub Actions can use maintained major versions of `actions/checkout`, `actions/setup-node`, `actions/upload-artifact`, and `pnpm/action-setup`; Dependabot/action pinning policy is deferred.
- **Assumption:** live external setup happens during this track while the user is available; post-merge production verification is a manual closing step recorded in the runbook.

## References

- [Conductor Product Definition](../../product.md) - [Product Guidelines](../../product-guidelines.md) - [Tech Stack](../../tech-stack.md) - [Workflow](../../workflow.md) - [Roadmap RM-2](../../roadmap.md)
- [Cloudflare Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/) - [Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/) - [SPA fallback handling](https://developers.cloudflare.com/workers/static-assets/routing/single-page-application/) - [Wrangler configuration](https://developers.cloudflare.com/workers/wrangler/configuration/)
- [Playwright - Visual comparisons](https://playwright.dev/docs/test-snapshots) - [GitHub Actions - Workflow syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax)
