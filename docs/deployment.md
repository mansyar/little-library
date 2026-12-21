# Deployment and Operations Runbook

Little Library is a static single-page PWA hosted on **Cloudflare Workers Builds** as the static-assets Worker `little-library` (no Worker script) from the public GitHub repository [`mansyar/little-library`](https://github.com/mansyar/little-library). Production is served from the authoritative custom domain **<https://little-library.ansyar.dev/>**, and pull requests get Worker Preview deployments when preview builds are enabled.

Build and hosting configuration lives in the GitHub workflow (`.github/workflows/ci.yml`), the root `wrangler.jsonc`, and the Cloudflare Workers Builds dashboard settings. There is no Worker application code, no runtime service and no repository secret.

**Platform status:** Workers Builds production deploys from `main` and Worker Preview builds for pull requests are live. Production was originally uploaded manually as Worker versions before the repository was connected to Workers Builds. The first Workers Build for PR #1 failed; a later PR #1 build (`8a06a81d-f7cd-4ccf-95bc-fc94f3c7d4ae` at head `19b69e3`) succeeded install, `pnpm run build` and `dist` output but failed on `npx wrangler preview` because `wrangler.jsonc` was missing the required top-level `previews` block. Adding `"previews": {}` fixed preview builds, and tests assert the block stays present. Dashboard settings are owned by the user/tower; this repository documents the expected values.

## Prerequisites

- **Node 24 LTS** — `.nvmrc` pins the Node 24 line (`24`, observed locally as `24.22.2`); `package.json` requires `>=24 <25`. Workers Builds image defaults provide Node `24.22.1` and read `.nvmrc` `24`.
- **pnpm 12.21.0** — pinned by `packageManager` in `package.json`; Workers Builds reads this pin directly (`pnpm@12.21.0`).
- **Wrangler `4.173.1`** — exact-pinned devDependency (must be `>=4.135.0` for `wrangler preview`); installed by `pnpm install`.
- **Git** with `origin` pointing at `https://github.com/mansyar/little-library.git`.
- **GitHub CLI (`gh`)**, authenticated for live read-only checks and for applying branch protection (`gh auth status`).
- **Cloudflare account** with access to the Worker `little-library` in the dashboard (build settings, Worker Previews, Deployments/Version History and rollback).
- **Docker** (optional) — only needed to regenerate the Linux-canonical visual baseline in the pinned Playwright container.
- No repository secrets, environment files, `NODE_VERSION` or `PNPM_VERSION` build variables, or runtime environment variables are required by the app, GitHub Actions or Workers Builds.

Use only the custom domain above for production checks, and only the preview URL Cloudflare actually reports for a branch or pull request (see [PR preview flow](#pr-preview-flow)). Never guess or construct a Worker preview hostname.

## GitHub repository and remote setup

The repository exists at <https://github.com/mansyar/little-library> as a public repository with default branch `main`.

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

Branch flow: work happens on feature/track branches, opens a pull request against `main`, passes CI and review, and is merged with a merge commit. Pushing to `main` (via a merged PR) triggers both CI and the Workers Builds production deploy. Never force-push `main`.

## CI workflow

`.github/workflows/ci.yml` defines the GitHub Actions CI workflow.

### Triggers and controls

- **Triggers:** `pull_request` targeting `main`, `push` to `main`, and `workflow_dispatch`.
- **Permissions:** top-level `permissions: contents: read` — read-only `GITHUB_TOKEN`; no repository secrets and no write operations.
- **Concurrency:** group `${{ github.workflow }}-${{ github.ref }}` with `cancel-in-progress: true` cancels superseded runs on the same ref.
- **Toolchain setup:** `actions/checkout@v7`, `pnpm/action-setup@v6` (reads `packageManager`), and `actions/setup-node@v7` with `node-version-file: .nvmrc` and `cache: pnpm`.
- **Install:** `pnpm install --frozen-lockfile`.

### Jobs

All four jobs run in parallel on `ubuntu-latest`. The `verify` and `visual` jobs have a 15-minute timeout; `e2e` has a 30-minute timeout; `performance` has a 20-minute timeout.

| Job           | What it runs                                                                                                                                                                                                                      | Failure artifacts                                                                                                                   |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `verify`      | `pnpm verify` — format check, oxlint, `svelte-check`, unit tests with the 80% coverage gate, asset validation, painted WebP parity, content validation, docs check, production build                                              | None                                                                                                                                |
| `e2e`         | `pnpm exec playwright install --with-deps chromium webkit firefox`, then `pnpm test:e2e` (Playwright E2E + axe on Chromium, WebKit and Firefox; 8 service-worker/offline/update tests skip on WebKit/Firefox and run on Chromium) | On failure, uploads `test-results/` as `playwright-e2e-${{ github.run_id }}-${{ github.run_attempt }}` with 7-day retention         |
| `performance` | `pnpm exec playwright install --with-deps chromium`, then `pnpm test:perf` (Chromium runtime performance budgets on the built production preview; see [performance.md](performance.md))                                           | On failure, uploads `test-results/` as `playwright-performance-${{ github.run_id }}-${{ github.run_attempt }}` with 7-day retention |
| `visual`      | `pnpm exec playwright install --with-deps chromium`, then `pnpm test:visual` (Chromium visual baseline)                                                                                                                           | On failure, uploads `test-results/` as `playwright-visual-${{ github.run_id }}-${{ github.run_attempt }}` with 7-day retention      |

Failure artifacts contain Playwright traces, screenshots and visual diff images. They live only in GitHub Actions artifacts for 7 days and are never committed.

### Local equivalents and deploy validation

| CI step / check              | Local command                                                                       |
| ---------------------------- | ----------------------------------------------------------------------------------- |
| `verify` job                 | `pnpm verify` (or `pnpm verify:full` to include performance, E2E and visual layers) |
| `e2e` job browser install    | `pnpm exec playwright install --with-deps chromium webkit firefox`                  |
| `e2e` job tests              | `pnpm test:e2e`                                                                     |
| `performance` job browser    | `pnpm exec playwright install --with-deps chromium`                                 |
| `performance` job tests      | `pnpm test:perf` (see [performance.md](performance.md))                             |
| `visual` job browser install | `pnpm exec playwright install --with-deps chromium`                                 |
| `visual` job tests           | `pnpm test:visual`                                                                  |
| Full track/PR gate           | `pnpm verify:full` (`verify && test:perf && test:e2e && test:visual`)               |
| Offline Worker config check  | `pnpm build && pnpm exec wrangler deploy --dry-run`                                 |

`pnpm exec wrangler deploy --dry-run` validates `wrangler.jsonc` and the built `dist/` assets without uploading or deploying anything; it requires no Cloudflare login. It does not exercise `wrangler preview`, so the deploy-artifact E2E test additionally asserts the required top-level `previews` block. Do not run a real `wrangler deploy` from a PR task — Workers Builds performs deploys.

## Cloudflare Workers Builds dashboard settings

The static-assets Worker `little-library` is connected to `mansyar/little-library` through Workers Builds and serves the authoritative custom domain <https://little-library.ansyar.dev/>. Confirm these settings in the Cloudflare dashboard (Workers & Pages → `little-library` → Settings → Builds & deployments):

| Setting           | Value                                                                |
| ----------------- | -------------------------------------------------------------------- |
| Worker            | `little-library` (static-assets Worker, no Worker script)            |
| Git integration   | Connected to `mansyar/little-library`                                |
| Production branch | `main`                                                               |
| Authoritative URL | `https://little-library.ansyar.dev/`                                 |
| Root directory    | Blank (repository root)                                              |
| Build command     | `pnpm build`                                                         |
| Deploy command    | `pnpm exec wrangler deploy`                                          |
| Preview command   | `pnpm exec wrangler preview`                                         |
| Preview builds    | Enabled                                                              |
| Build variables   | None required — no `NODE_VERSION` or `PNPM_VERSION`                  |
| Worker config     | Root `wrangler.jsonc` (`assets.directory: "./dist"`, `previews: {}`) |
| Runtime variables | None — no backend and no third-party runtime requests                |

Notes:

- **Toolchain:** Workers Builds image defaults provide Node `24.22.1` and read `.nvmrc` (`24`); pnpm is read from `packageManager` (`pnpm@12.21.0`). No `NODE_VERSION` or `PNPM_VERSION` build variables are required — do not add them.
- **Root directory blank:** keep the repository root as the working directory so `package.json`, `pnpm-lock.yaml` and `wrangler.jsonc` resolve. `wrangler.jsonc` points Worker static assets at `./dist`.
- **No Worker script:** `wrangler.jsonc` has no `main` entry; the Worker only serves static assets from `./dist`.
- **No runtime variables:** the app has no backend and makes no third-party runtime requests.

## Visual baseline regeneration and tolerance policy

The committed visual baselines under `tests/visual/__screenshots__/reader-shell.spec.ts/` (`library.png`, `cover.png`, `story-page.png`, `story-page-highlighted.png`, `story-page-sound-off.png`, `end-page.png`, `library-calm.png`, `cover-calm.png`, `story-page-calm.png`, `end-page-calm.png`, the per-story-page and hotspot response baselines, the painted loading/unavailable-retry states, and the static `grown-ups.png`/`grown-ups-calm.png`) are **Linux-canonical** (generated in the pinned Playwright Linux image). All reader baselines capture the painted stages; regenerate only after reviewing an intentional visual change. Do not update them from Windows without the documented tolerance policy.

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

The original container recipe and tolerance provenance are recorded in `../conductor/archive/20261215-github-remote-cloudflare-pages/verification/phase-2.md`. The original four reader-shell baselines (library, cover, story page and end page) were regenerated in the same pinned environment; their sizes and SHA-256 hashes are recorded in the archived reader-shell track's `verification/phase-2.md` (under `../conductor/archive/20261216-reader-shell/`). The narration track updated `cover.png`, `story-page.png` and `end-page.png` for the new controls, added `story-page-highlighted.png` and `story-page-sound-off.png`, and verified all six baselines in `../conductor/archive/20261216-audio-controller-readaloud/verification/phase-3.md`. The motion/calm track added `library-calm.png`, `cover-calm.png`, `story-page-calm.png` and `end-page-calm.png` and verified the combined ten baselines in `../conductor/archive/20261216-motion-parallax-calm-mode/verification/phase-3.md`.

### Tolerance policy

Configured in `../playwright.config.visual.ts`:

- `threshold: 0.2` (Playwright per-pixel YIQ threshold)
- `maxDiffPixelRatio: 0.002` — 0.2% of pixels (2,048 of 1,024,000 at 1280×800)

Rationale and bounds:

- Measured Windows-vs-Linux glyph antialiasing difference on the former start-screen baseline was 0.157% (1,609 pixels), with zero layout shift; 0.2% is the smallest clean ratio above that noise.
- Reader-shell snapshots reserve text layout but render glyph ink transparent during pixel capture so copy-heavy pages remain within the unchanged 0.2% budget across Windows and Linux glyph rasterisation. E2E tests assert the visible copy, font loading, document titles and focus; art, layout, spacing and control geometry remain full-pixel visual checks.
- The policy target is **<= 0.5%** differing pixels. Never inflate the tolerance to make a failing visual check pass.
- The negative check (changing `--color-accent` from `#a6432a` to `#0057d9`) fails at 0.28% (2,863 pixels), above the 0.2% allowance.
- Update baselines only for reviewed, intentional visual changes, regenerated on Linux with the command above, with before/after screenshots attached as evidence.
- First run on a clean Linux container may leave a stale Vite preview lock under `node_modules/.vite/lock`; remove it inside the isolated container if a subsequent run reports a lock error (not a repository change).

## PR preview flow

1. Push a branch and open a pull request targeting `main` on `mansyar/little-library`. CI runs `verify`, `e2e`, `performance` and `visual` on the PR.
2. With **Preview builds** enabled in Workers Builds, Cloudflare builds the PR branch with `pnpm build` and runs `pnpm exec wrangler preview` to create a **Worker Preview** deployment.
3. Locate the actual preview URL from a Cloudflare-reported source — never guess or construct a Worker preview hostname:
   - the Cloudflare Workers Builds PR check/comment or build log for the PR;
   - Cloudflare dashboard → Workers & Pages → `little-library` → Worker Previews / the preview deployment for the branch/PR;
   - or the Cloudflare-reported deployment entry for that branch.
4. Preview propagation can lag the push/PR. Poll with a bounded wait/retry rather than assuming failure; record the URL Cloudflare reports.
5. Verify the preview before merge:
   - The preview URL returns HTTP 200 with the Little Library library entry screen (page shell loads `/assets/*.js` and `/assets/*.css`).
   - Hashed JS/CSS, `/manifest.webmanifest`, `/sw.js`, icons and fonts return 200.
   - Responses carry the `_headers` policy: enforcing `Content-Security-Policy` (no `'unsafe-eval'`, self-only sources), `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy` and `X-Frame-Options: DENY`.
   - An unknown deep-link path returns 200 app HTML via `assets.not_found_handling` (not a 404 or redirect loop).
   - The PR's `verify`, `e2e`, `performance` and `visual` checks are green, and the Workers Builds preview succeeded.

Workers Builds preview status is verified manually at the merge gate alongside the preview URL check; it is not listed as a required status check in the branch-protection script below.

## Workers static assets and SPA fallback

Root `wrangler.jsonc` configures `little-library` as a static-assets Worker:

```json
{
  "name": "little-library",
  "compatibility_date": "2026-12-15",
  "assets": {
    "directory": "./dist",
    "not_found_handling": "single-page-application"
  },
  "previews": {}
}
```

The top-level `"previews": {}` block is required for `npx wrangler preview` / `pnpm exec wrangler preview` to create a Worker Preview; the block may be empty because this static-assets Worker has no Preview-specific variables or bindings. Keep `assets` and `compatibility_date` at the top level — they are not moved into `previews` (see the [Cloudflare Worker Previews configuration documentation](https://developers.cloudflare.com/workers/previews/configuration/)). Omitting the block fails the preview build with `Your Wrangler configuration is missing a previews block to run this command`. `tests/e2e/deploy-artifacts.spec.ts` asserts `previews: {}` is present so this cannot regress silently.

There is no `main` Worker script and no `_redirects` file. Cloudflare Workers Static Assets serves existing files emitted into `dist/` directly (hashed `/assets/*` JS/CSS and fonts, `/manifest.webmanifest`, `/sw.js`, `_headers`, icons including `/icons/apple-touch-icon-180.png`, and precached audio under `/audio/`), and `assets.not_found_handling: "single-page-application"` serves `/index.html` with HTTP 200 for unknown paths so client-side deep links work. `tests/e2e/deploy-artifacts.spec.ts` asserts the `wrangler.jsonc` name, `assets.directory`, `assets.not_found_handling`, absence of a Worker script entry, and required built artifacts (`index.html`, manifest and icons, service worker, `_headers`, hashed asset paths). `pnpm build` also runs the precache guard in `vite.config.ts`: it fails closed unless the service worker precaches exactly 70 entries (shell, fonts, licenses, manifest/icons including the apple-touch icon, 11 painted WebPs and 45 audio MP3s), excludes docs/audition/raw/review artifacts, and stays within 5.5 MiB (`5,767,168` bytes); the current build precaches 5,250,006 bytes. The security-headers guard validates the emitted `dist/_headers` policy. Runtime landscape behavior (manifest `"orientation": "landscape"`, best-effort installed Screen Orientation lock, calm portrait rotate gate), loading/retry/error-boundary recovery and post-gesture next-page prefetch are app-bundle behavior requiring no worker or deploy-config change and add no new origins; cleanup removed the legacy SVG kit/scene/rig/gallery artifacts from `dist/` and precache. Verify live preview and production deep links, assets and response headers (including an offline audio replay) after deploys.

## Content-Security-Policy and security headers

`public/_headers` is the single source of truth for the production header policy. Vite copies it verbatim to `dist/_headers`, and Cloudflare Workers Static Assets applies the `/*` rule to every document, SPA deep link, asset, manifest and service-worker response. The emitted policy is enforcing (not report-only):

- `default-src 'self'` — self-only defaults; no third-party origins, analytics or runtime requests.
- `script-src 'self'` — external module bundles only; no inline scripts and no `'unsafe-eval'` (the Zod runtime opts into jitless mode in `src/lib/zod-config.ts` so its `new Function` eval probe never runs under CSP).
- `style-src 'self' 'unsafe-inline'` — the minimal documented inline-style allowance required by Svelte dynamic `style` attributes (the hotspot projection coordinates, library label layering) and Motion-driven styles.
- `img-src 'self'; font-src 'self'; media-src 'self'; connect-src 'self'; manifest-src 'self'; worker-src 'self'; child-src 'self'` — self-hosted WebPs, icons, fonts, narration/ambience audio, manifest and service worker.
- `base-uri 'self'; form-action 'self'; frame-ancestors 'none'; object-src 'none'` — no base/form hijacking, framing or plugin content.

The same `/*` rule sets `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, a deny-by-default `Permissions-Policy` for accelerometer/camera/geolocation/gyroscope/magnetometer/microphone/payment/USB, and `X-Frame-Options: DENY` alongside `frame-ancestors 'none'`.

`vite.config.ts` parses and validates `_headers` at build time (`securityHeadersGuardPlugin`) and exports the same parser/validator used by `tests/unit/headers-policy.test.ts` and the E2E helper. Standard `vite preview` does not apply `_headers`, so `tests/e2e/csp.spec.ts` serves `dist/` with a self-contained Node static server that applies the emitted `dist/_headers` verbatim (plus exact MIME types and SPA fallback). It verifies the served headers match `public/_headers`, exercises fonts, painted images, audio, dynamic inline styles, motion, manifest and navigation with zero `securitypolicyviolation` events, console/page errors or third-party requests in Chromium, WebKit and Firefox, checks that an injected inline script is blocked by the enforcing policy, and on Chromium confirms service-worker registration, the 70-entry precache and an offline painted deep link under the same policy (8 service-worker/offline/update tests skip on WebKit and Firefox with documented Chromium-only automation reasons; skip inventory in [accessibility.md](accessibility.md)). After deploying, verify headers on the live origin, for example:

```bash
curl.exe -sS -D - -o NUL https://little-library.ansyar.dev/ | Select-String -Pattern "content-security-policy|x-content-type-options|referrer-policy|permissions-policy|x-frame-options"
```

## Branch protection

Apply branch protection to `main` only **after** CI checks exist and have passed at least once on a PR (GitHub cannot require checks that have not run), and only with explicit user/tower approval. Branch protection is a merge-gate step; do not apply it from a feature branch task. Workers Builds build/preview status is verified manually at the merge gate; the required checks remain the GitHub Actions jobs.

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

### Roll back to a previous Worker version or deployment

Production rollback is a human/operator action using Workers **Deployments** and **Version History**:

1. Open the Cloudflare dashboard → Workers & Pages → `little-library` → **Deployments** / **Version History**.
2. Find the last known-good production version/deployment (check commit SHA/version ID and time).
3. Roll back to that version via the dashboard's rollback/version promotion action, or from an authenticated operator CLI with Wrangler.

Read-only and rollback CLI commands (authenticated operator only; never run from a PR task):

```bash
pnpm exec wrangler deployments list
pnpm exec wrangler deployments status
pnpm exec wrangler versions list
pnpm exec wrangler versions view <version-id>
pnpm exec wrangler versions deploy <version-id>@100%
pnpm exec wrangler rollback <version-id>
```

`wrangler rollback` and `wrangler versions deploy` change production traffic; use them only with approval. Re-run the production verification checklist below afterwards.

### Roll forward with Git

Prefer an auditable Git revert for the long-term fix:

1. `git revert <bad-commit>` on a branch from `main`, open a PR, pass `pnpm verify:full` and CI, merge.
2. Workers Builds builds with `pnpm build` and deploys `main` with `pnpm exec wrangler deploy`.
3. Re-run the production verification checklist.

Rolling back a Worker version does not change repository history; follow up with a revert commit if the rollback was needed. If a broken service worker is cached on a device, a Worker rollback or a fixed deploy with an updated precache manifest delivers the recovery via the waiting-worker Refresh notice (or on next launch after existing tabs close).

## Post-merge production verification checklist

Run after a PR merges to `main` and Workers Builds reports the production build/deploy as successful (the closing human/tower step):

- [ ] GitHub Actions run for the merge commit on `main` is green (`gh run list --branch main --limit 1`).
- [ ] Workers Builds production build and deploy for `main` succeeded (`pnpm build` then `pnpm exec wrangler deploy`); build log shows the Node 24 toolchain (Workers Builds image default `24.22.1`, `.nvmrc` `24`) and pnpm `12.21.0` from `packageManager`.
- [ ] `curl.exe -sS -o NUL -w "%{http_code}" https://little-library.ansyar.dev/` returns `200`.
- [ ] The HTML shell loads and the built JS bundle contains the reader-shell UI copy (`Little Library`, `Open`, `Start story`).
- [ ] Hashed `/assets/*.js` and `/assets/*.css`, `/manifest.webmanifest`, `/sw.js` and icon assets (including `/icons/apple-touch-icon-180.png`) return 200.
- [ ] An unknown deep-link path returns 200 app HTML via `assets.not_found_handling: "single-page-application"`.
- [ ] Production responses carry the `public/_headers` policy (`Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options: DENY`).
- [ ] Production browser check shows the library entry screen, a clean console (no errors) and zero CSP violations.
- [ ] PR preview build and preview URL were verified before merge (Workers Builds preview check manually reviewed; preview URL recorded from Cloudflare's report; library screen, assets, deep link and clean console).
- [ ] Real-device manual verification (iPad Safari, Android Chrome, real AT/hardware and zoom) was completed against the production URL as recorded in the unified manual QA runbook [docs/manual-qa.md](manual-qa.md) — **pending — not yet executed** until a human tester records the evidence; do not mark this box checked without recorded results.
- [ ] Branch protection on `main` is active and requires `verify`, `e2e`, `visual` (`gh api repos/mansyar/little-library/branches/main/protection`). (The `performance` job runs in CI on every PR/push; branch-protection required checks remain unchanged unless the human/tower updates them.)

Example read-only production check from PowerShell:

```powershell
$url = 'https://little-library.ansyar.dev/'
curl.exe -sS -o "$env:TEMP\ll.html" -w "%{http_code} %{content_type}`n" $url
Get-Content "$env:TEMP\ll.html"
```

## Troubleshooting

- **Workers Build fails on the PR:** production was originally uploaded manually before the Git connection, and early PR #1 builds failed; Workers Builds production deploys and Worker Previews are now live. Confirm `wrangler.jsonc` is valid JSON with `assets.directory: "./dist"` and no `main`; confirm dashboard settings match the table above (root directory blank, build `pnpm build`, deploy `pnpm exec wrangler deploy`, preview `pnpm exec wrangler preview`); push a fix or re-run the Workers Build to trigger a new build. Workers Builds logs are read from the Cloudflare dashboard or PR check by the user/tower; if the API returns 403 for the build log, report the Cloudflare-reported build status and PR evidence to the user/tower. Do not manually deploy or guess credentials from a PR task.
- **Toolchain mismatch:** Workers Builds image defaults provide Node `24.22.1` and read `.nvmrc` `24`; pnpm `12.21.0` comes from `packageManager`. Do not add `NODE_VERSION` or `PNPM_VERSION` build variables; check the build log for the detected versions.
- **Root directory misconfigured:** leave root directory blank (repository root) so `pnpm build` and `pnpm exec wrangler deploy` find `package.json`, `pnpm-lock.yaml` and `wrangler.jsonc`.
- **Preview command failure:** `pnpm exec wrangler preview` requires Wrangler `>=4.135.0` (pinned `4.173.1`) and a top-level `previews` block in `wrangler.jsonc`; add `"previews": {}` if missing while keeping `assets` and `compatibility_date` top-level. The missing-block failure reads `Your Wrangler configuration is missing a previews block to run this command`. Worker Previews are open beta; check the PR check/comment or Cloudflare dashboard log for the reported error and preview URL.
- **Preview propagation delay:** preview deployments queue and build; the PR status/comment and dashboard link can trail the push. Poll with a bounded wait/retry and record the Cloudflare-reported URL rather than guessing a hostname.
- **Deep link 404 or asset returns HTML:** confirm `wrangler.jsonc` has `assets.not_found_handling: "single-page-application"` and `assets.directory: "./dist"`, and that `pnpm build` emitted `dist/index.html`, manifest, service worker, icons and hashed assets. Verify live preview/production asset URLs return 200 with the right content types.
- **Missing `wrangler.jsonc`/dist in build:** run `pnpm build` before `pnpm exec wrangler deploy --dry-run` locally; Workers Builds runs `pnpm build` as the build command before the deploy command.
- **CI job name mismatch:** if `.github/workflows/ci.yml` renames a job, update branch protection required checks and this runbook together.
- **Visual diff on Windows vs Linux:** a small glyph antialiasing diff (up to 0.2%) is expected and allowed; larger diffs indicate a real visual change or a non-Linux baseline. Regenerate on Linux with the command above rather than widening tolerance.

## Related documents

- [README](../README.md)
- [Manual QA runbook](manual-qa.md)
- [Runtime performance budgets](performance.md)
- [CI workflow](../.github/workflows/ci.yml)
- [Worker configuration](../wrangler.jsonc)
- [Visual test configuration](../playwright.config.visual.ts)
- [Project workflow](../conductor/workflow.md)
- [Phase 2 baseline provenance](../conductor/archive/20261215-github-remote-cloudflare-pages/verification/phase-2.md)
- [Workers Builds platform-correction evidence](../conductor/archive/20261215-github-remote-cloudflare-pages/verification/phase-4.md)
