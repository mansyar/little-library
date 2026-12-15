# Phase 4 Verification — Cloudflare Workers Builds Platform Correction (Rework)

- **Track:** 20261215-github-remote-cloudflare-pages — Connect the GitHub Remote and Cloudflare Workers Builds with PR Previews and Production Deploys
- **Phase:** 4 — Cloudflare Workers Builds Platform Correction (Rework)
- **Date:** 2026-12-15
- **Branch:** `chore/20261215-github-remote-cloudflare-pages`
- **Starting head:** `cc90b8d7dde215c83cd9ffed584645ece733c38f` (archived completion commit before rework)
- **Code/docs commits:** `d5734dd` (remove `public/_redirects`), `d428fd2` (Workers config + Wrangler tooling + deploy-artifact tests), `58a54c0` (runbook + README + Conductor docs)
- **Result:** verified (re-review and merge-gate items recorded in `review.md` / `integrated.md`)

## Context

Tower decision `action=rework` (user-approved platform correction, 2026-12-15): the live Cloudflare service is **Workers Builds** for the static-assets Worker `little-library`, not Cloudflare Pages. Before rework, production was served from manually uploaded Worker versions, and the first Workers Build for PR #1 failed (`Workers Builds: little-library`, build `5f924340-e66d-497f-9a49-f5c7b7b42728`, check details URL returned API 403 to the tower). Dashboard settings are owned by the user/tower and were not changed from this thread; this rework aligns repository configuration, tests, docs, spec/plan/ACs, and evidence with Workers Builds.

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| dependency | `pnpm add -D --save-exact wrangler@4.173.1` | 0 | Exact devDependency `wrangler: "4.173.1"` (`>=4.135.0` required for `wrangler preview`); lockfile updated; licence `MIT OR Apache-2.0` recorded in `docs/dependency-licenses.md`. |
| build scripts | `pnpm approve-builds --all`; `pnpm install --frozen-lockfile` | 0 | `pnpm-workspace.yaml` allows `esbuild` and `workerd` build scripts; frozen-lockfile install succeeds. |
| build | `pnpm build` | 0 | Vite build + PWA 14 precache entries; emits `dist/index.html`, manifest, `registerSW.js`, `sw.js`, icons, hashed JS/CSS/fonts. No `dist/_redirects`. |
| offline deploy validation | `pnpm exec wrangler deploy --dry-run` | 0 | Wrangler `4.173.1` reads `wrangler.jsonc` and 20 files from `dist` (0.37 KiB); exits without uploading or deploying. |
| full gate | `pnpm verify:full` (initial run) | 1 | Failed in `deploy-artifacts` after oxfmt added trailing commas to `wrangler.jsonc`, making it invalid strict JSON for `JSON.parse`. Fixed by restoring strict JSON and excluding `wrangler.jsonc` from oxfmt in `.oxfmtrc.json` (the extension is JSONC, but the project requirement is valid JSON). |
| full gate | `pnpm verify:full` (final run) | 0 | Format check clean (33 files), oxlint clean, svelte-check 0 errors/0 warnings, Vitest 22/22 (98.36% statements / 94.95% branches / 100% functions / 98.32% lines), assets 5/5, Vite build, E2E 20 passed / 2 skipped (Chromium + WebKit; deploy-artifact config + dist tests pass on both engines), visual 1 passed (Chromium). |
| markdown links | one-off read-only Node link/anchor checker | 0 | See `verification/integrated.md` for the final count; all changed/archive docs resolve. |
| forbidden host | `git grep -n -i -F` for the Pages domain suffix (exact pattern recorded in command history) and URL-scoped `git grep -n -i -E 'https?://[^ ]*pages\.dev'` over tracked files | 1 (no matches) | No default Pages hostname or guessed project hostname/URL is mentioned as a host in tracked docs or evidence; the only production URL is `https://little-library.ansyar.dev/`. |
| artifacts/secrets | `git ls-files` generated-artifact scan; `git status --short`; diff secret pattern scan | 0 | No tracked `dist/`, `.wrangler/`, `test-results/`, `playwright-report/`, `coverage/`, or `.env*`; no secrets. |
| live repo / PR | `gh repo view mansyar/little-library ...`; `git ls-remote origin refs/heads/main`; `gh pr view 1 --repo mansyar/little-library --json state,headRefOid,statusCheckRollup` | 0 | Public repo, default branch `main` at `9466ed3cc6542802a3977bab07acd3fba440504e`, `origin` matches. PR #1 is OPEN at pre-push head `cc90b8d`; GitHub Actions `verify`, `e2e`, `visual` succeeded, `Workers Builds: little-library` failed (build `5f924340-e66d-497f-9a49-f5c7b7b42728`), matching the tower decision. |
| live production | `curl.exe` against `https://little-library.ansyar.dev/` and assets/deep link | 0 | Root `200 text/html` title `Little Library`; `/assets/index-C5cE-dI4.js` `200 text/javascript` containing `Little Library` and `A quiet corner for stories.`; `/manifest.webmanifest` `200 application/manifest+json`; `/some/unknown/deep-link` `200 text/html`. |

## Acceptance Criteria (Workers Builds)

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| AC-5 | Root `wrangler.jsonc` is valid JSON with `name: "little-library"`, `compatibility_date: "2026-12-15"`, `assets.directory: "./dist"`, `assets.not_found_handling: "single-page-application"`, top-level `"previews": {}`, no `main`; `public/_redirects` removed; automated tests assert config (including `previews: {}`) and required `dist/` artifacts (index.html, manifest/icons, service worker, hashed assets); deep link returns 200. | `wrangler.jsonc` (strict JSON, excluded from oxfmt); `public/_redirects` deleted; `tests/e2e/deploy-artifacts.spec.ts` passes on Chromium + WebKit; production deep link 200 above. Preview deep-link check deferred to merge gate. | pass locally/live production; preview at merge gate |
| AC-6 | `docs/deployment.md` documents Workers Builds settings/toolchain, SPA fallback, required `wrangler.jsonc` `previews` block, preview flow, branch protection script, rollback and post-merge checklist; README/Conductor docs consistent; links resolve. | `docs/deployment.md`; `README.md`; `conductor/tech-stack.md`; `conductor/workflow.md`; link check above; no default Pages hostname anywhere. | pass |
| AC-8 | Workers Builds connected to repo, production branch `main`, previews enabled; production URL 200 with start screen; preview URL verified at merge gate from Cloudflare-reported source. | Live production check above; dashboard settings documented (owned by user/tower); PR #1 Workers Build failed before rework and next push triggers a new build; Worker Preview verification and console check deferred to merge gate. | production HTTP/content pass; build/preview at merge gate |
| AC-10 | Production deployment baseline recorded; post-merge checklist documented; PR preview record at merge gate. | Live production baseline above; `docs/deployment.md` post-merge checklist and Workers Version History/Deployments rollback; PR preview deferred. | pass for production baseline; preview/merge gate pending |
| AC-11 | `pnpm verify` and `pnpm verify:full` pass; `pnpm build` + `wrangler deploy --dry-run` pass; no secrets or generated artifacts committed. | Final `pnpm verify:full` and dry-run exit 0 above; artifact/secret scan clean. | pass |
| NFR-3 | Node 24 / pnpm 12.21.0 toolchain documented for Workers Builds image defaults and local CI; no Node/PNPM build variables. | `docs/deployment.md` table/notes; `conductor/tech-stack.md`; `README.md`. | pass |
| NFR-5 | Docs complete/consistent; only authoritative production URL `https://little-library.ansyar.dev/`; no guessed hostnames. | Link check; forbidden-host grep; docs review. | pass |
| NFR-6 | Generated outputs ignored and untracked (including `.wrangler/`). | `.gitignore`; artifact scan clean. | pass |
| NFR-7 | Root `wrangler.jsonc` static-assets Worker config, no Worker script, no `_redirects`, required top-level `previews: {}` block for `wrangler preview`, no runtime env vars; exact-pinned Wrangler `>=4.135.0`. | `wrangler.jsonc`; `package.json` (`wrangler: "4.173.1"`); `docs/deployment.md`. | pass |

## Files Changed

- Added: `wrangler.jsonc`, `conductor/archive/20261215-github-remote-cloudflare-pages/verification/phase-4.md`
- Removed: `public/_redirects`
- Updated: `tests/e2e/deploy-artifacts.spec.ts`, `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `docs/dependency-licenses.md`, `.gitignore`, `.oxfmtrc.json`, `docs/deployment.md`, `README.md`, `conductor/tech-stack.md`, `conductor/workflow.md`, archived `spec.md`/`plan.md`/`index.md`/`metadata.json`/`verification/*`, `conductor/tracks.md`

## Deviations

- Added `wrangler.jsonc` to `.oxfmtrc.json` `ignorePatterns` so `pnpm format` keeps the file valid strict JSON rather than adding JSONC trailing commas. This was added to Phase 4 Touches. No behavioral deviation from the tower correction.

## Notes

- Dashboard settings, the Workers build/preview check, the real preview URL (only from Cloudflare-reported sources), branch protection, merge, and post-merge production smoke remain merge-gate steps handled by the user/tower. No deploy was run from this thread.
- `conductor/product.md` and the older `20261215-scaffold-pwa-foundation` archive still contain historical Cloudflare Pages wording; editing product/guideline docs requires approval and was not authorized for this rework. This is noted as out of scope.

## Follow-up (2026-12-16): Worker Previews configuration fix after build-log finding

Tower-supplied Workers Builds log for build `8a06a81d-f7cd-4ccf-95bc-fc94f3c7d4ae` at head `19b69e3`: environment, `pnpm install`, `pnpm run build`, and `dist` output all succeeded; the preview build command `npx wrangler preview` (Wrangler `4.173.1`) failed with `Your Wrangler configuration is missing a previews block to run this command` and directed adding `{ "previews": {} }` at the top level.

Cloudflare Worker Previews configuration docs (fetched 2026-12-16 from <https://developers.cloudflare.com/workers/previews/configuration/#wrangler-configuration-file>) confirm the `previews` block is required and may be empty; `assets` and `compatibility_date` stay at the top level, and a Worker with only top-level settings needs the empty block. Local Wrangler `4.173.1` bundle contains the matching missing-previews error. No static-assets-specific extra Preview fields are required because this Worker has no Preview variables or bindings.

Fix commit `6a4e01b` (`fix(deploy): add required Worker Previews configuration block`):

- `wrangler.jsonc`: added top-level `"previews": {}` while keeping `name`, `compatibility_date` and `assets` top-level (no `main`).
- `tests/e2e/deploy-artifacts.spec.ts`: asserts `config.previews` equals `{}` so removing the block cannot regress silently.
- `docs/deployment.md`: documents the requirement in the config snippet, platform status, Worker Previews flow/SPA section, dashboard config row, offline-validation caveat, and troubleshooting; includes the actual build-log finding.
- `README.md`, `conductor/tech-stack.md`, `conductor/workflow.md`: document the required top-level `previews` block for `wrangler preview`.
- Archived `spec.md` / `plan.md`: updated FR-6/FR-7/NFR-7/AC-5/AC-6/assumptions and added P4.T4 for the finding/fix.

Validation at commit `6a4e01b`:

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| format | `pnpm format` / `oxfmt --check .` | 0 | 33 files formatted |
| build | `pnpm build` | 0 | Vite build + PWA 14 precache entries; emits dist artifacts |
| offline config validation | `pnpm exec wrangler deploy --dry-run` | 0 | Wrangler `4.173.1` accepted `wrangler.jsonc` (including `previews: {}`), read 20 files from `dist` (0.37 KiB), exited without upload/deploy |
| full gate | `pnpm verify:full` | 0 | format, oxlint, svelte-check 0/0, Vitest 22/22 (98.36% statements / 94.95% branches), assets 5/5, build; E2E 20 passed / 2 skipped including `deploy-artifacts` config + dist tests on Chromium + WebKit; visual 1 passed |
| links / hygiene | read-only link/anchor checker; `git diff --check`; JSON parse; forbidden-host grep | 0 | recorded in `verification/integrated.md` |

No dashboard settings were changed and no deploy/manual preview was run from this thread; the next push triggers a new Workers Build that exercises the dashboard preview command `npx wrangler preview` with the fixed config.
