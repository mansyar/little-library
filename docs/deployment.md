# Deployment and Operations Runbook

Little Library is a static single-page PWA hosted on **Cloudflare Pages** from the public GitHub repository [`mansyar/little-library`](https://github.com/mansyar/little-library). Production is served from the authoritative custom domain **<https://little-library.ansyar.dev/>**, and pull requests get Cloudflare Pages preview deployments when preview deployments are enabled.

All build and hosting settings live in the GitHub workflow (`.github/workflows/ci.yml`) and the Cloudflare Pages dashboard. There is no `wrangler` config, no Pages Functions runtime and no repository secret.

## Prerequisites

- **Node 24 LTS** — `.nvmrc` pins the Node 24 line (`24`, observed `24.22.2`) and `package.json` requires `>=24 <25`; Cloudflare pins `NODE_VERSION=24.22.2` explicitly.
- **pnpm 12.21.0** — pinned by `packageManager` in `package.json`.
- **Git** with `origin` pointing at `https://github.com/mansyar/little-library.git`.
- **GitHub CLI (`gh`)**, authenticated for live read-only checks and for applying branch protection (`gh auth status`).
- **Cloudflare account** with access to the Pages project connected to `mansyar/little-library` (dashboard access for build settings, deployment history and rollback).
- **Docker** (optional) — only needed to regenerate the Linux-canonical visual baseline in the pinned Playwright container.
- No repository secrets, environment files or runtime environment variables are required by the app or by GitHub Actions.

The Cloudflare Pages project name is not asserted in this repository — confirm it in the Cloudflare dashboard. Use the custom domain above for production checks and only the preview URL Cloudflare reports for a branch or pull request (see [PR preview flow](#pr-preview-flow)).

## GitHub repository and remote setup

The repository already exists at <https://github.com/mansyar/little-library> as a public repository with default branch `main`.

Verify the local remote and the live repository (read-only):

```bash
git remote -v
# origin  https://github.com/mansyar/little-library.git (fetch)
# origin  https://github.com/mansyar/little-library.git (push)

gh repo view mansyar/little-library --json nameWithOwner,visibility,defaultBranchRef,url
```

For a fresh clone or a machine without `origin`:

```bash
git clone https://github.com/mansyar/little-library.git
cd little-library
git remote add origin https://github.com/mansyar/little-library.git
git fetch origin
git branch --set-upstream-to=origin/main main
```

If `origin` exists but points elsewhere:

```bash
git remote set-url origin https://github.com/mansyar/little-library.git
```

Branch flow: work happens on feature/track branches, opens a pull request against `main`, passes CI and review, and is merged with a merge commit. Pushing to `main` (via a merged PR) triggers both CI and the Cloudflare Pages production deploy. Never force-push `main`.

## CI workflow

`.github/workflows/ci.yml` defines the GitHub Actions CI workflow.

### Triggers and controls

- **Triggers:** `pull_request` targeting `main`, `push` to `main`, and `workflow_dispatch`.
- **Permissions:** top-level `permissions: contents: read` — read-only `GITHUB_TOKEN`; no repository secrets and no write operations.
- **Concurrency:** group `${{ github.workflow }}-${{ github.ref }}` with `cancel-in-progress: true` cancels superseded runs on the same ref.
- **Toolchain setup:** `actions/checkout@v5`, `pnpm/action-setup@v4` (reads `packageManager`), and `actions/setup-node@v5` with `node-version-file: .nvmrc` and `cache: pnpm`.
- **Install:** `pnpm install --frozen-lockfile`.

### Jobs

All three jobs run in parallel on `ubuntu-latest` with a 15-minute timeout.

| Job      | What it runs                                                                                                                    | Failure artifacts                                                                                                              |
| -------- | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `verify` | `pnpm verify` — format check, oxlint, `svelte-check`, unit tests with the 80% coverage gate, asset validation, production build | None                                                                                                                           |
| `e2e`    | `pnpm exec playwright install --with-deps chromium webkit`, then `pnpm test:e2e` (Playwright E2E + axe on Chromium and WebKit)  | On failure, uploads `test-results/` as `playwright-e2e-${{ github.run_id }}-${{ github.run_attempt }}` with 7-day retention    |
| `visual` | `pnpm exec playwright install --with-deps chromium`, then `pnpm test:visual` (Chromium visual baseline)                         | On failure, uploads `test-results/` as `playwright-visual-${{ github.run_id }}-${{ github.run_attempt }}` with 7-day retention |

Failure artifacts contain Playwright traces, screenshots and visual diff images. They live only in GitHub Actions artifacts for 7 days and are never committed.

### Local equivalents

| CI step                      | Local command                                                        |
| ---------------------------- | -------------------------------------------------------------------- |
| `verify` job                 | `pnpm verify` (or `pnpm verify:full` to include both browser layers) |
| `e2e` job browser install    | `pnpm exec playwright install --with-deps chromium webkit`           |
| `e2e` job tests              | `pnpm test:e2e`                                                      |
| `visual` job browser install | `pnpm exec playwright install --with-deps chromium`                  |
| `visual` job tests           | `pnpm test:visual`                                                   |
| Full track/PR gate           | `pnpm verify:full`                                                   |

## Cloudflare Pages dashboard settings

The Pages project is connected to `mansyar/little-library` through Git integration and serves the authoritative custom domain <https://little-library.ansyar.dev/>. Confirm the project name and custom domain mapping in the Cloudflare dashboard.

| Setting                | Production                            | Preview                                                   |
| ---------------------- | ------------------------------------- | --------------------------------------------------------- |
| Git integration        | Connected to `mansyar/little-library` | Connected to `mansyar/little-library`                     |
| Production branch      | `main`                                | n/a — previews build from pull-request branches           |
| Authoritative URL      | `https://little-library.ansyar.dev/`  | Only the preview URL Cloudflare reports for the branch/PR |
| Build command          | `pnpm build`                          | `pnpm build`                                              |
| Build output directory | `dist`                                | `dist`                                                    |
| Root directory         | `/` (repository root)                 | `/` (repository root)                                     |
| Framework preset       | None                                  | None                                                      |
| `NODE_VERSION`         | `24.22.2`                             | `24.22.2`                                                 |
| `PNPM_VERSION`         | `12.21.0`                             | `12.21.0`                                                 |
| Preview deployments    | n/a                                   | Enabled                                                   |

Notes:

- **Set `NODE_VERSION` and `PNPM_VERSION=12.21.0` for both Production and Preview.** Cloudflare Pages stores environment variables per environment; configuring only Production leaves Preview builds on the v3 image defaults (Node 22 / pnpm 10.11.1), which fail against the repo's `engines` pin and `engine-strict=true`.
- **No framework preset** — Vite's default output `dist` is declared explicitly, and the app is a static SPA with no Pages Functions.
- **No runtime variables** — the app has no backend and makes no third-party runtime requests.
- The `dist/` output includes `_redirects` copied from `public/_redirects` (see [SPA fallback](#spa-fallback-_redirects)).

## Visual baseline regeneration and tolerance policy

The committed baseline `tests/visual/__screenshots__/start-screen.spec.ts/start-screen.png` is **Linux-canonical** (generated in the pinned Playwright Linux image). Do not update it from Windows.

### Regeneration command

Run inside the pinned Linux container with the repository at `/work`, after `pnpm install --frozen-lockfile` and with Node 24 available at `/opt/node24`:

```sh
PATH=/opt/node24/bin:$PATH pnpm test:visual -- -u
```

Pinned environment used for the committed baseline:

- Container image: `mcr.microsoft.com/playwright:v1.66.0-noble`
- Playwright: `@playwright/test` 1.66.0 (Chromium from the image)
- Node: `24.22.2` (installed at `/opt/node24`; the image default is outside the repo's Node 24 range)
- pnpm: `12.21.0`
- Viewport: 1280×800, device scale factor 1, Chromium only, reduced motion

The full container recipe and baseline checksum are recorded in `../conductor/tracks/20261215-github-remote-cloudflare-pages/verification/phase-2.md`.

### Tolerance policy

Configured in `../playwright.config.visual.ts`:

- `threshold: 0.2` (Playwright per-pixel YIQ threshold)
- `maxDiffPixelRatio: 0.002` — 0.2% of pixels (2,048 of 1,024,000 at 1280×800)

Rationale and bounds:

- Measured Windows-vs-Linux glyph antialiasing difference is 0.157% (1,609 pixels), with zero layout shift; 0.2% is the smallest clean ratio above that noise.
- The policy target is **<= 0.5%** differing pixels. Never inflate the tolerance to make a failing visual check pass.
- The negative check (changing `--color-accent` from `#a6432a` to `#0057d9`) fails at 0.28% (2,863 pixels), above the 0.2% allowance.
- Update baselines only for reviewed, intentional visual changes, regenerated on Linux with the command above, with before/after screenshots attached as evidence.
- First run on a clean Linux container may leave a stale Vite preview lock under `node_modules/.vite/lock`; remove it inside the isolated container if a subsequent run reports a lock error (not a repository change).

## PR preview flow

1. Push a branch and open a pull request targeting `main` on `mansyar/little-library`. CI runs `verify`, `e2e` and `visual` on the PR.
2. With **Preview deployments** enabled, Cloudflare Pages builds the PR branch using the Preview environment variables (`pnpm build` → `dist`) and reports a preview URL.
3. Locate the preview URL from a Cloudflare-reported source — never guess or construct a branch-alias hostname:
   - Cloudflare dashboard → the Pages project → **Deployments**, filtered to the branch/PR;
   - the Cloudflare Pages GitHub status/comment on the PR (the bot posts the preview link when the deployment is ready);
   - or the Cloudflare API/dashboard deployment entry for that branch.
4. Preview propagation can lag the push/PR. Poll with a bounded wait/retry rather than assuming failure; record the URL Cloudflare reports.
5. Verify the preview before merge:
   - The preview URL returns HTTP 200 with the Little Library start screen (page shell loads `/assets/*.js` and `/assets/*.css`).
   - Hashed JS/CSS, `/manifest.webmanifest`, `/registerSW.js`, icons and fonts return 200.
   - An unknown deep-link path returns 200 app HTML via the SPA fallback (not a 404/redirect loop).
   - The PR's `verify`, `e2e` and `visual` checks are green.

## SPA fallback (`_redirects`)

`public/_redirects` contains:

```text
/* /index.html 200
```

`pnpm build` copies it to `dist/_redirects`. Cloudflare Pages serves existing static files first, then applies the rule as a **200 rewrite** to `/index.html` for any unknown path. This keeps client-side deep links working without a 404 or redirect, while hashed `/assets/*` files, the PWA manifest, service worker, icons and fonts are still served as static assets. `tests/e2e/deploy-artifacts.spec.ts` asserts the built rule and built PWA artifacts; verify live previews/production keep returning 200 for assets and deep links.

## Branch protection

Apply branch protection to `main` only **after** CI checks exist and have passed at least once on a PR (GitHub cannot require checks that have not run), and only with explicit user/tower approval. Branch protection is a merge-gate step; do not apply it from a feature branch task.

Required settings:

- Required status checks: `verify`, `e2e`, `visual` (strict/up-to-date optional; job names must match `.github/workflows/ci.yml`)
- Block force pushes: enabled (`allow_force_pushes: false`)
- Block deletions: enabled (`allow_deletions: false`)
- Required approving reviews: none (`required_pull_request_reviews: null`)

Apply with `gh api` (example — the merge gate runs this with approval):

```bash
gh api --method PUT repos/mansyar/little-library/branches/main/protection \
  --input - <<'JSON'
{
  "required_status_checks": {
    "strict": true,
    "contexts": ["verify", "e2e", "visual"]
  },
  "enforce_admins": false,
  "required_pull_request_reviews": null,
  "restrictions": null,
  "allow_force_pushes": false,
  "allow_deletions": false
}
JSON
```

Verify:

```bash
gh api repos/mansyar/little-library/branches/main/protection
```

If a CI job is renamed later, update both `.github/workflows/ci.yml` and the required checks above.

## Rollback

### Roll back to a previous deployment

Use Cloudflare Pages deployment history (dashboard-only, human step):

1. Open the Cloudflare dashboard → the Pages project → **Deployments**.
2. Find the last known-good **Production** deployment (check commit SHA and time).
3. Use the deployment's rollback action to restore that deployment to production (Cloudflare creates a new deployment from the earlier build and repoints production).
4. Re-run the production verification checklist below.

### Roll forward with Git

Prefer an auditable Git revert for the long-term fix:

1. `git revert <bad-commit>` on a branch from `main`, open a PR, pass `pnpm verify:full` and CI, merge.
2. Cloudflare Pages builds and deploys `main` automatically.
3. Re-run the production verification checklist.

Rollback in Cloudflare Pages does not change repository history; follow up with a revert commit if the rollback was needed. If a broken service worker is cached on a device, a deployment rollback or a fixed deploy with an updated precache manifest delivers the recovery on the next launch/page turn.

## Post-merge production verification checklist

Run after a PR merges to `main` and Cloudflare Pages reports the production deployment as successful (the closing human/tower step):

- [ ] GitHub Actions run for the merge commit on `main` is green (`gh run list --branch main --limit 1`).
- [ ] Cloudflare Pages production deployment for `main` succeeded; build log shows Node `24.22.2` and pnpm `12.21.0` (no v3 defaults).
- [ ] `curl.exe -sS -o NUL -w "%{http_code}" https://little-library.ansyar.dev/` returns `200`.
- [ ] The HTML shell loads and the built JS bundle contains the start-screen copy (`Little Library`, `A quiet corner for stories.`).
- [ ] Hashed `/assets/*.js` and `/assets/*.css`, `/manifest.webmanifest`, `/registerSW.js` and icon assets return 200.
- [ ] An unknown deep-link path returns 200 app HTML via `_redirects`.
- [ ] Production browser check shows the start screen and a clean console (no errors).
- [ ] Quick physical-iPad Safari smoke pass (cover → story → end, offline replay) once stories ship; for the current scaffold, confirm the start screen on desktop and iPad Safari.
- [ ] Branch protection on `main` is active and requires `verify`, `e2e`, `visual` (`gh api repos/mansyar/little-library/branches/main/protection`).

Example read-only production check from PowerShell:

```powershell
$url = 'https://little-library.ansyar.dev/'
curl.exe -sS -o "$env:TEMP\ll.html" -w "%{http_code} %{content_type}`n" $url
Get-Content "$env:TEMP\ll.html"
```

## Troubleshooting

- **Cloudflare v3 build image Node/pnpm defaults:** the Pages v3 image defaults to Node 22 and pnpm 10.11.1 when unset, which fails `engines`/`engine-strict=true`. Set `NODE_VERSION=24.22.2` and `PNPM_VERSION=12.21.0` in the dashboard and confirm them in the build log before the first build.
- **Per-environment variables:** Cloudflare Pages variables are scoped per environment. Set `NODE_VERSION` and `PNPM_VERSION` for **both** Production and Preview; a Preview-only failure is often a missing Preview variable. Redeploy after changing variables.
- **Preview propagation delay:** preview deployments queue and build; the PR status/comment and dashboard link can trail the push. Poll with a bounded wait/retry and record the Cloudflare-reported URL rather than guessing a hostname.
- **SPA rewrite vs assets:** if a deep link returns 404 or an asset returns HTML, confirm `dist/_redirects` contains `/* /index.html 200` and that the build copied `public/_redirects`; verify hashed JS/CSS, manifest, service worker and icons still return 200 with the right content types.
- **Git integration cannot switch to Direct Upload:** a Git-connected Pages project cannot later be converted to Direct Upload; doing so requires a new project. This track intentionally stays on Git integration and does not deploy via Wrangler or CI upload tokens.
- **Workers Builds note:** Cloudflare's docs recommend Workers Builds for new Git-connected apps, but this project intentionally stays on Cloudflare Pages Git integration per the recorded product/tech-stack decision. Migrating to Workers Builds is out of scope and would require a separate decision/track.
- **CI job name mismatch:** if `.github/workflows/ci.yml` renames a job, update branch protection required checks and this runbook together.
- **Visual diff on Windows vs Linux:** a small glyph antialiasing diff (up to 0.2%) is expected and allowed; larger diffs indicate a real visual change or a non-Linux baseline. Regenerate on Linux with the command above rather than widening tolerance.

## Related documents

- [README](../README.md)
- [CI workflow](../.github/workflows/ci.yml)
- [Visual test configuration](../playwright.config.visual.ts)
- [SPA fallback source](../public/_redirects)
- [Project workflow](../conductor/workflow.md)
- [Phase 2 baseline provenance](../conductor/tracks/20261215-github-remote-cloudflare-pages/verification/phase-2.md)
