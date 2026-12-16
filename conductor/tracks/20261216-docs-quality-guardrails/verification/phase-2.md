# Phase 2 Verification — Node 24-Compatible GitHub Actions

- Track: `20261216-docs-quality-guardrails`
- Phase: `2`
- Date: `2026-12-16`
- Branch: `t3/harden-docs-link-guardrails`
- Base: `6768f794463e764c47da0adfc23f266691204fda` (Phase 2 base)
- Head: `3a1778620c93edbc8543c287055c387b650ce48b` (code commit; this evidence file is committed separately)
- Result: `verified`

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| Full verification | `pnpm verify:full` | 0 | Passed formatting (122 files), lint, svelte-check (0 errors/warnings), Vitest coverage (8 files, 195 tests; 94.19% statements, 87.65% branches, 98.71% functions, 94.25% lines), asset validation (8/8 checks), content validation (1 story manifest), docs check (29 files, 166 links, 0 issues), production build, E2E (102 passed, 2 skipped of 104; Chromium + WebKit), and visual (1 passed). |

## Tasks

| ID | Task | Status | Commits |
| --- | --- | --- | --- |
| P2.T1 | Research/update workflow action versions for Node 24 | completed | `3a1778620c93edbc8543c287055c387b650ce48b` |
| P2.T2 | Audit and record the workflow contract and PR CI annotations | completed | `3a1778620c93edbc8543c287055c387b650ce48b` (audit), evidence commit (this file) |

## Requirement / Acceptance-Criteria Evidence

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| FR-7 | Update GitHub Actions action versions in `.github/workflows/ci.yml` to current stable Node 24-compatible releases, preserving job names `verify`, `e2e`, `visual`, triggers, permissions, concurrency, frozen installs, Playwright install steps, test commands, artifact names, and retention. PR CI run green with no Node 20 deprecation annotation. | All 11 `uses:` action references updated to Node 24 major tags (`pnpm/action-setup@v6`, `actions/checkout@v7`, `actions/setup-node@v7`, `actions/upload-artifact@v7`). Diff against base contains only those 11 version-reference lines in `.github/workflows/ci.yml`; contract fields and commands unchanged. Local `pnpm verify:full` exited 0. PR CI run/annotation is pending until the PR exists and will be verified by the primary after PR creation/open. | locally verified; PR CI check pending |
| NFR-5 | CI contract preserved: required check names and triggers stay exactly the same, so branch protection continues to work; no deployment, domain, or Cloudflare dashboard changes. | Job IDs/names remain `verify`, `e2e`, `visual`. Triggers, `permissions: contents: read`, concurrency group/cancel-in-progress, step order/names/commands, Node `.nvmrc` + pnpm cache, Playwright installs, and artifact settings are unchanged in the diff. No branch protection, deployment, domain, or Cloudflare changes were made. | passed |
| AC-5 | `.github/workflows/ci.yml` uses current Node 24-compatible action versions while preserving job names, triggers, permissions, concurrency, commands, and artifact configuration; PR CI run is green on all checks plus Workers Builds and has no Node 20 deprecation annotation. | Workflow action refs updated and contract-preservation diff audited. Local `pnpm verify:full` exited 0. PR CI run (verify/e2e/visual, Workers Builds, no Node 20 annotation) is deferred until the PR exists and will be checked by the primary post-PR. | locally verified; PR CI check deferred until PR exists |

## Action Updates

| Action | Old ref | New ref | Latest stable release (confirmed 2026-12-16) | Node runtime |
| --- | --- | --- | --- | --- |
| `pnpm/action-setup` | `v4` (3 occurrences) | `v6` (3 occurrences) | `v6.1.1` (published 2026-11-03) | `runs.using: node24` |
| `actions/checkout` | `v5` (3 occurrences) | `v7` (3 occurrences) | `v7.0.1` (published 2026-07-20) | `runs.using: node24` |
| `actions/setup-node` | `v5` (3 occurrences) | `v7` (3 occurrences) | `v7.2.0` (published 2026-12-02) | `runs.using: node24` |
| `actions/upload-artifact` | `v5` (2 occurrences) | `v7` (2 occurrences) | `v7.0.2` (published 2026-10-07) | `runs.using: node24` |

No old action major refs remain in `.github/workflows/ci.yml`.

## Contract Audit Summary

- **Job IDs and names:** `verify`, `e2e`, `visual` preserved; all run on `ubuntu-latest` with `timeout-minutes: 15`.
- **Triggers:** `pull_request` on `main`, `push` on `main`, `workflow_dispatch` unchanged.
- **Permissions:** `contents: read` unchanged.
- **Concurrency:** group `${{ github.workflow }}-${{ github.ref }}` with `cancel-in-progress: true` unchanged.
- **Steps/commands:** All step names, order, and `run` commands unchanged; `.nvmrc` node version file and `cache: pnpm` unchanged; `pnpm install --frozen-lockfile`, `pnpm verify`, `pnpm test:e2e`, `pnpm test:visual` unchanged.
- **Playwright installs:** `pnpm exec playwright install --with-deps chromium webkit` (e2e) and `pnpm exec playwright install --with-deps chromium` (visual) unchanged.
- **Artifacts:** `if: failure()`, `name: playwright-e2e-${{ github.run_id }}-${{ github.run_attempt }}` / `playwright-visual-...`, `path: test-results/`, `retention-days: 7`, `if-no-files-found: ignore` all unchanged.
- **Diff scope:** `git diff 6768f79..3a17786` changes only `.github/workflows/ci.yml`, 11 insertions / 11 deletions, every changed line an action `uses:` version ref. `git diff --check` clean.
- **Required status-check contexts:** workflow job names `verify`, `e2e`, `visual` remain the required check contexts; branch protection was not queried or modified (read-only branch-protection introspection is not available in this environment, so preserved context names are recorded from the workflow contract).

## Deviations

None.

## Notes

- No new dependencies were added; `package.json`, lockfile, docs, deployment config, and branch protection were untouched.
- No conductor state files (`plan.md`, `tracks.md`, `metadata.json`, `conductor/index.md`, `review.md`, `pr.md`) were edited. Only the two local Phase 2 commits on `t3/harden-docs-link-guardrails` were created; no push, PR, or merge was performed.
- PR CI status and Node 20 deprecation annotation verification are pending because pushing/opening a PR is forbidden before review under Conductor; the primary will verify them after the PR is created/opened.
- One initial `pnpm verify:full` run failed only in E2E: 4 Chromium `page.goto` tests hit a 30s timeout with `net::ERR_ABORTED` (98 passed, 2 skipped at that point); no files were changed afterward and an immediate rerun of the exact same command passed all layers (102 E2E passed, 2 skipped; visual passed; exit 0).
- Branch protection introspection was not possible read-only in this environment; no modifications were attempted.

## Primary verification

- Commands run by primary: `git status --porcelain=v1`, `git log --oneline 6768f79..HEAD`, `git diff 6768f79..HEAD -- .github/workflows/ci.yml`, `pnpm verify:full`, and phase acceptance guards.
- Diff inspection confirmed `.github/workflows/ci.yml` changed only the 11 `uses:` version lines (`actions/checkout@v7`, `pnpm/action-setup@v6`, `actions/setup-node@v7`, `actions/upload-artifact@v7`), with all job names, triggers, permissions, concurrency, commands, caching, Playwright setup, and artifact configuration preserved.
- Primary `pnpm verify:full` exit code: `0` — format/lint/svelte-check passed; 195 unit tests passed; docs check passed (29 files, 166 links, 0 issues); build passed; E2E 102 passed / 2 skipped; visual 1 passed.
- Acceptance: FR-7 and NFR-5 locally verified; AC-5 local portion verified and PR CI run/Node 20 annotation verification deferred to primary after PR creation/open. No deviations.
- Working tree clean at verification checkpoint. Recorded local action updates and contract audit; no push, PR, merge, branch-protection, or deployment changes.
