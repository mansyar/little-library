# Phase 3 Verification — Deployment Runbook, Docs Sync, and Live Production Baseline

- **Track:** 20261215-github-remote-cloudflare-pages
- **Phase:** 3 — Deployment Runbook, Docs Sync, and Live Production Baseline
- **Date:** 2026-12-15
- **Branch:** `chore/20261215-github-remote-cloudflare-pages`
- **Base commit:** `61019de9301c96f9be4dfc29cdb47723cc30b871`
- **Head commit (tested):** `58e890f4bf7a9ab887e26f7f0df9a2157878a2f8` (task commits `0354c88033040021aa34eaf70003beadbc5579ac`, `58e890f4bf7a9ab887e26f7f0df9a2157878a2f8`)
- **Result:** verified (merge-gate items deferred; see Notes)

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| format | `pnpm exec oxfmt --check README.md conductor/tech-stack.md conductor/workflow.md docs/deployment.md` | 0 | All four changed Markdown files formatted after applying `pnpm exec oxfmt docs/deployment.md`. |
| links | one-off read-only Node Markdown link checker over `README.md`, `docs/deployment.md`, `conductor/tech-stack.md`, `conductor/workflow.md` | 0 | `checked 16 relative links across 4 files, broken 0` (files and heading anchors resolved; fenced code blocks ignored). |
| static/build | `pnpm verify` | 0 | `oxfmt --check` clean (33 files), `oxlint` clean, `svelte-check` 0 errors/0 warnings, Vitest 22/22 with coverage 98.36% statements / 94.95% branches / 100% functions / 98.32% lines, asset validation 5/5, Vite build succeeded (PWA precache 14 entries). |
| full | `pnpm verify:full` | 0 | All of `pnpm verify` plus E2E 20 passed / 2 skipped (Chromium + WebKit, axe included) and visual 1 passed (Chromium start-screen Linux-canonical baseline). |
| live repo | `gh repo view mansyar/little-library --json nameWithOwner,visibility,defaultBranchRef,url,isPrivate` | 0 | `{"defaultBranchRef":{"name":"main"},"isPrivate":false,"nameWithOwner":"mansyar/little-library","url":"https://github.com/mansyar/little-library","visibility":"PUBLIC"}` |
| live repo | `git remote get-url origin`; `git ls-remote origin refs/heads/main`; `gh api repos/mansyar/little-library/branches/main --jq .commit.sha` | 0 | `origin` = `https://github.com/mansyar/little-library.git`; live `main` = `9466ed3cc6542802a3977bab07acd3fba440504e`; `origin/main` is an ancestor of HEAD. |
| live prod | `curl.exe -sS -o <temp> -w "%{http_code} %{content_type}" https://little-library.ansyar.dev/` plus asset and deep-link requests | 0 | Root `200 text/html`; `/assets/index-C5cE-dI4.js` 200 `text/javascript` (30,661 bytes); `/assets/index-6E8eGD72.css` 200 `text/css` (5,199 bytes); `/manifest.webmanifest` 200 `application/manifest+json`; `/registerSW.js` 200 `text/javascript`; `/icons/icon-192.png` 200 `image/png`; `/icons/icon-512.png` 200 `image/png`; `/some/unknown/deep-link` 200 `text/html` via SPA fallback. |
| live content | bundle text check of served `https://little-library.ansyar.dev/assets/index-C5cE-dI4.js` | 0 | Built JS contains start-screen copy `Little Library` and `A quiet corner for stories.` (from `START_SCREEN_COPY` in `src/lib/content.ts`); served HTML shell carries `<title>Little Library</title>` and loads the hashed JS/CSS above. |
| forbidden host | read-only grep for default Pages hostnames in `README.md`, `docs/deployment.md`, `conductor/tech-stack.md`, `conductor/workflow.md` | 1 (no matches) | No default Pages hostname or guessed Pages project name documented. |
| artifacts/secrets | `git status --short`; `git ls-files` forbidden-path filter; `git diff base..HEAD` secret-pattern scan | 0 | Working tree clean; no tracked `dist/`, `test-results/`, `playwright-report/`, `blob-report/`, `coverage/` or `.env*`; diff touches only the four docs files; no secret/token patterns found. |

## Acceptance Criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| AC-6 | `docs/deployment.md` contains all FR-7 sections and exact production/preview settings (`pnpm build`, `dist`, `/`, `NODE_VERSION`, `PNPM_VERSION=12.21.0`); README links it and no longer says there is no CI/remote/deployment config; `conductor/tech-stack.md` and `conductor/workflow.md` Deployment section are consistent with the live setup; links resolve. | `docs/deployment.md` covers prerequisites, GitHub remote setup, CI overview (triggers, jobs, failure artifacts, local equivalents), Cloudflare Pages settings table (`NODE_VERSION=24.22.2`, `PNPM_VERSION=12.21.0` for Production and Preview, production branch `main`, `pnpm build`, `dist`, `/`, no framework preset, preview deployments enabled, authoritative URL `https://little-library.ansyar.dev/`), visual baseline regeneration/tolerance, PR preview flow, `_redirects` SPA rationale, branch protection + `gh api`, rollback, post-merge checklist, troubleshooting (v3 defaults, per-environment variables, preview propagation delay, SPA rewrite vs assets, Git integration cannot switch to Direct Upload, Workers Builds note). `README.md` adds CI and deployment section linking `docs/deployment.md` and replaces the old "no CI workflow, deployment configuration or remote setup" caveat. `conductor/tech-stack.md` and `conductor/workflow.md` Deployment section reflect live GitHub + Cloudflare Pages setup, CI, branch protection, preview verification, rollback pointer. Link check: 16 relative links, 0 broken. | pass |
| AC-7 (public repo / origin portion) | `gh repo view mansyar/little-library` shows a public repo with default branch `main`; `origin` points to it. | Live output above: public, default branch `main` at `9466ed3cc6542802a3977bab07acd3fba440504e`, `origin` matches `https://github.com/mansyar/little-library.git`. Track branch push/tracking is deferred to tower merge gate. | pass (production repo portion) |
| AC-8 (production portion) | Authoritative production URL `https://little-library.ansyar.dev/` returns 200 with the Little Library start screen; production URL recorded in evidence and runbook. | HTTP 200 HTML shell, hashed JS/CSS/manifest/service-worker/icons 200, built bundle contains `Little Library` and `A quiet corner for stories.`, deep link returns 200 app HTML; URL recorded in `docs/deployment.md`, README, tech-stack, workflow and this evidence. Console-error check and PR preview URL verification are deferred to the tower merge gate. | pass (production HTTP/content portion) |
| AC-10 (runbook portion) | Runbook contains the post-merge production verification checklist; evidence records production deploy of `main`. | `docs/deployment.md` "Post-merge production verification checklist"; `conductor/workflow.md` post-deployment checklist; live production checks against `main` at `9466ed3`. Track PR preview record deferred to merge gate. | pass (runbook/production portion) |
| AC-11 | Local `pnpm verify` and `pnpm verify:full` pass after all changes; no secrets, `dist/`, or `test-results/` are committed. | Both commands exit 0 with summaries above; working tree clean; no forbidden paths tracked; no secret patterns in base..head diff. | pass |
| NFR-5 | Deployment documentation complete and consistent across README, tech-stack and workflow. | Four docs files updated; 16 relative links resolve; no default Pages hostname or guessed project name. | pass |
| NFR-6 | No generated artifacts committed. | `git status --short` clean; `git ls-files` has no `dist/`, `test-results/`, Playwright reports, coverage or `.env*`; `dist/` remains ignored. | pass |

## Live Check Output

### GitHub

```text
$ gh repo view mansyar/little-library --json nameWithOwner,visibility,defaultBranchRef,url,isPrivate
{"defaultBranchRef":{"name":"main"},"isPrivate":false,"nameWithOwner":"mansyar/little-library","url":"https://github.com/mansyar/little-library","visibility":"PUBLIC"}

$ git remote get-url origin
https://github.com/mansyar/little-library.git

$ git ls-remote origin refs/heads/main
9466ed3cc6542802a3977bab07acd3fba440504e	refs/heads/main
```

### Production URL

```text
root: 200 text/html
js=/assets/index-C5cE-dI4.js css=/assets/index-6E8eGD72.css
/assets/index-C5cE-dI4.js -> 200 text/javascript
/assets/index-6E8eGD72.css -> 200 text/css
/manifest.webmanifest -> 200 application/manifest+json
/registerSW.js -> 200 text/javascript
/icons/icon-192.png -> 200 image/png
/icons/icon-512.png -> 200 image/png
/some/unknown/deep-link -> 200 text/html
bundle contains 'Little Library': True
bundle contains 'A quiet corner for stories.': True
```

Response headers on the first check included `Server: cloudflare`, `HTTP/1.1 200 OK`, `Content-Type: text/html`, `CF-Cache-Status: HIT`.

## Markdown Link Check Output

```text
checked 16 relative links across 4 files, broken 0
EXIT=0
```

Checked files: `README.md`, `docs/deployment.md`, `conductor/tech-stack.md`, `conductor/workflow.md`. Checker resolved relative file paths and GitHub-style heading anchors, ignoring fenced code blocks; no script file was added to the repo.

## Verify Runs

- **`pnpm verify`:** exit 0 — format check clean (33 files), oxlint clean, svelte-check 0 errors/0 warnings, Vitest 2 files / 22 tests passed, coverage 98.36% statements (180/183), 94.95% branches (113/119), 100% functions (22/22), 98.32% lines (176/179), assets 5/5, Vite build (118 modules, PWA precache 14 entries).
- **`pnpm verify:full`:** exit 0 — includes `pnpm verify`, then E2E 20 passed / 2 skipped (Chromium + WebKit; skipped are Chromium-only service-worker checks on WebKit), then visual 1 passed (Chromium start-screen baseline).

## Artifacts and Secret Check

- `git status --short` after verification: clean (no modified or untracked tracked-scope files).
- `git diff --name-status 61019de9301c96f9be4dfc29cdb47723cc30b871..HEAD`: `M README.md`, `M conductor/tech-stack.md`, `M conductor/workflow.md`, `A docs/deployment.md`. Evidence file added in a separate evidence commit after verification.
- `git ls-files` matched none of `dist/`, `test-results/`, `playwright-report/`, `blob-report/`, `coverage/`, or `.env*`.
- Secret/token pattern scan of the base..HEAD diff found no matches; no repository secrets or Cloudflare credentials are documented or committed.

## Tower-Authorized Production URL Correction

Recorded per tower-authorized user correction (also documented in the track spec): the authoritative production URL is the custom domain `https://little-library.ansyar.dev/` connected to the Cloudflare Pages project. The Pages project name and any default Cloudflare Pages hostname are not asserted, guessed, requested or tested anywhere; the runbook directs operators to locate preview URLs only from Cloudflare-reported sources (dashboard, PR status/comment, or API) and to confirm the project name in the dashboard.

## Evidence Paths

- `docs/deployment.md`
- `README.md`
- `conductor/tech-stack.md`
- `conductor/workflow.md`
- `conductor/tracks/20261215-github-remote-cloudflare-pages/verification/phase-3.md`

## Deviations

None.

## Notes

- **Deferred to tower merge gate (not executed in Phase 3, per brief):** pushing the track branch; opening the RM-2 PR; observing CI checks `verify`, `e2e`, `visual` green on the PR; verifying the track PR preview deployment at the Cloudflare-reported URL (including console errors and deep-link/asset 200s); applying branch protection on `main` with approval (`gh api` commands documented in `docs/deployment.md`); merging; and the post-merge production smoke/checklist run. Branch protection is not applied.
- **Live production check scope:** production HTML/CSS/JS/manifest/service-worker/icons returned 200, the served JS bundle contains the start-screen copy, and an unknown deep path returns 200 app HTML. Browser-rendered console-error verification on production was not performed in this run; it remains in the post-merge checklist.
- **Runbook links:** `docs/deployment.md` links to the Phase 2 baseline provenance at `../conductor/tracks/20261215-github-remote-cloudflare-pages/verification/phase-2.md` and the visual config at `../playwright.config.visual.ts`; both resolve.
- **Forbidden hostname check:** no occurrence of a default Cloudflare Pages hostname or a guessed Pages project name in any changed document.

## Primary verification

- **Command:** `pnpm verify:full` (run independently by the primary on the verified tree, after a review of all four docs and evidence)
- **Exit code:** 0
- **Result:** pass — format check clean (33 files), oxlint clean, svelte-check 0 errors/0 warnings, Vitest 22/22 (98.36% statements / 94.95% branches / 100% functions / 98.32% lines), asset validation 5/5, Vite build ok, E2E 20 passed / 2 skipped (Chromium + WebKit), visual 1 passed (Chromium).
- **Reviewed:** `docs/deployment.md` covers every runbook section with the authoritative custom domain `https://little-library.ansyar.dev/` and no guessed Pages hostname/project name; `README.md` links the runbook and removes the stale CI/deployment caveat; `conductor/tech-stack.md` and `conductor/workflow.md` match the live setup and link the runbook; relative Markdown links resolved (16/16); working tree clean with no generated artifacts or secrets. Branch protection, PR preview/CI/merge and post-merge smoke remain deferred to the tower merge gate.
