# Phase R1 Verification — Review Fixes (`20261216-docs-quality-guardrails`)

- Track: `20261216-docs-quality-guardrails`
- Phase: `R1` (Review fixes for F1, F3, F4, F5)
- Date: `2026-12-16`
- Branch: `t3/harden-docs-link-guardrails`
- Base: `41b2ebd318137809352e2f72ef1830132f111d81` (Phase R1 base)
- Result: `verified`

## Fix Summary

- **F1 — Windows backslash root escapes:** `tools/docs/resolve.ts` now rejects decoded URL paths containing `\` in `parseLinkTarget` with diagnostic `link target "<target>" contains a backslash; use "/" path separators`. `validateLink` also resolves the target against `root` and rejects containment escapes using `path.relative(root, absoluteTarget)` when the relative path starts with `..` or is absolute (covering cross-drive Windows results), reporting `link target "<target>" resolves outside the repository root`.
- **F3 — Intraword underscores in heading slugs:** `tools/docs/slug.ts` strips `*`/`**` emphasis as before and applies `_`/`__` emphasis stripping only at non-alphanumeric/underscore word boundaries, preserving intraword underscores such as `snake_case_name` while still flattening `_italic_` and `__bold__`.
- **F4 — Stale deployment docs:** `docs/deployment.md` now lists `actions/checkout@v7`, `pnpm/action-setup@v6`, and `actions/setup-node@v7`, and describes the `verify` job as including content validation and docs checking.
- **F5 — Verify chain docs:** `docs/content-schema.md` documents `check:docs` between `validate:content` and `build` in the `pnpm verify` chain.

## Tasks

| ID | Task | Status | Commits |
| --- | --- | --- | --- |
| R1.T1 | Resolve F1: reject Windows backslash root escapes, add containment, add fixture tests | completed | `5e4c4e0528713ee9a34e930586e7c9f09b033526` |
| R1.T2 | Resolve F3: preserve intraword underscores in heading slugs, add fixture test | completed | `5e4c4e0528713ee9a34e930586e7c9f09b033526` |
| R1.T3 | Resolve F4/F5: update stale docs references and run full checks | completed | `5e4c4e0528713ee9a34e930586e7c9f09b033526` + this evidence commit |

## Files Changed

- `tools/docs/resolve.ts`
- `tools/docs/slug.ts`
- `tests/unit/check-docs.test.ts`
- `docs/deployment.md`
- `docs/content-schema.md`
- `conductor/tracks/20261216-docs-quality-guardrails/verification/phase-R1.md` (new evidence)

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| Docs checker | `pnpm check:docs` | 0 | `Docs check passed: files checked 26, links checked 170, issues 0.` |
| Phase gate | `pnpm verify` | 0 | Formatting clean (123 files), oxlint clean, svelte-check 0 errors/0 warnings, Vitest coverage 8 files / 197 tests passed, assets 8/8, content 1 story manifest, docs 26 files / 170 links / 0 issues (after `validate:content`, before `build`), production build passed with unchanged app bundle (`index-CcmBeJeC.css` 7.06 kB, `index-Cxyo7swx.js` 30.66 kB, precache 14 entries 116.05 KiB). Global coverage 94.16% statements / 87.63% branches / 98.71% functions / 94.22% lines; `tools/docs` 94.85% / 86.37% / 100% / 94.79%. |
| Full gate | `pnpm verify:full` (first run) | 1 | `pnpm verify` failed in `tests/unit/check-docs.test.ts` CLI behavior test with a 5000 ms `TestTimeoutError` while spawning the CLI (`196 passed, 1 failed`); no file changes made. |
| Full gate | `pnpm verify:full` (rerun, exact command, no file changes) | 0 | `pnpm verify` passed (197 tests, same coverage and docs summary above); E2E passed 102, skipped 2 of 104 (Chromium + WebKit via `node tests/e2e/run.ts`); visual passed 1 Chromium baseline. |

Targeted pre-check: `pnpm exec vitest run tests/unit/check-docs.test.ts` exited 0 with 21 tests passed.

## Requirement / Acceptance-Criteria Evidence

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| FR-2 / NFR-4 / AC-2 (F1) | Internal link validation rejects targets outside the repository root and reports actionable `path:line` diagnostics and exit code 1. | `tools/docs/resolve.ts` rejects decoded backslash paths and adds `path.relative` containment in `validateLink`; fixture test `reports Windows backslash and mixed-separator escapes even when the outside file exists` covers `..\outside.md`, `\outside.md`, `..\/outside.md`, `sub/..\outside.md`, `..%5Coutside.md`, and a valid `target.md` regression, expecting 5 path:line issues with a pre-existing outside file and 1 passing link. | passed |
| FR-3 (F3) | GitHub-compatible heading slugs flatten inline Markdown while preserving GitHub's intraword underscore behavior; anchors resolve correctly. | `tools/docs/slug.ts` separates `*` handling from boundary-aware `_` handling; `slugifyHeading('snake_case_name')` assertion, `flattenInlineMarkdown('__bold__ snake_case_name')` assertion, and fixture test linking `#snake_case_name` to ``## `snake_case_name` `` pass; all prior slug tests pass. | passed |
| NFR-6 / FR-8 (F4) | Documentation accurately reflects current CI action versions and verify job contents. | `docs/deployment.md` updated to `actions/checkout@v7`, `pnpm/action-setup@v6`, `actions/setup-node@v7`; `verify` description includes asset validation, content validation, docs check, and production build. | passed |
| NFR-6 / FR-8 (F5) | Documentation accurately reflects the current `pnpm verify` chain including `check:docs`. | `docs/content-schema.md` chain now `format:check → lint → check → test:coverage → validate:assets → validate:content → check:docs → build`; matches `package.json` and `pnpm verify` output. | passed |
| AC-4 / AC-6 | Full verification gate remains green after review fixes. | `pnpm verify` exit 0 and rerun `pnpm verify:full` exit 0 with 197 unit tests, E2E 102 passed / 2 skipped, visual 1 passed, docs check 26 files / 170 links / 0 issues. | passed |

## Scope Audit

- Changed paths before the evidence commit are limited to allowed files: `tools/docs/resolve.ts`, `tools/docs/slug.ts`, `tests/unit/check-docs.test.ts`, `docs/deployment.md`, `docs/content-schema.md`.
- `git diff --name-only 41b2ebd... -- package.json pnpm-lock.yaml docs/dependency-licenses.md` is empty; no dependencies added and lockfile/ledger unchanged.
- No Conductor state files edited (`plan.md`, `tracks.md`, `metadata.json`, `conductor/index.md`, `review.md`, `pr.md` untouched by this phase).
- **F2 is intentionally not addressed** — PR CI, Workers Builds, and Node 20 annotation verification remains deferred until the primary pushes and opens the PR.
- No push, PR, branch-protection, deploy, or workflow changes performed.

## Deviations

- None in implementation or scope.

## Blockers / Notes

- First `pnpm verify:full` attempt hit a transient 5-second timeout in the pre-existing CLI `spawnSync` test (`tests/unit/check-docs.test.ts`); the exact command was rerun once with no file changes and passed exit 0. The same test passed in the standalone `pnpm verify` run and targeted Vitest run.
- F2 remains open as a deferred post-PR verification item per the Phase R1 brief; it is not claimed as verified here.

## Primary verification

- Date: `2026-12-16`
- Independent diff review confirmed the changes are limited to the allowed Phase R1 code/test/docs files and evidence.
- `phase_guard.py --track 20261216-docs-quality-guardrails --phase R1 --phase-base 41b2ebd --reported-commits 5e4c4e0,f3c8e9f` reported `ok: true`, clean working tree, no state/secret violations, and no outside-Touches files (`outside_touches: []`). The evidence existed and `can_squash: true`.
- Independently ran `pnpm verify:full` from a clean tree; exit `0`: formatting clean (123 files), oxlint clean, svelte-check 0 errors/warnings, `197` Vitest tests passed across 8 files, global coverage `94.16%` statements / `87.63%` branches / `98.71%` functions / `94.22%` lines, `tools/docs` `94.85%` / `86.37%` / `100%` / `94.79%`, assets `8/8`, content `1` story, docs `26 files / 170 links / 0 issues` after `validate:content` and before `build`, production build succeeded with unchanged app bundle, E2E `102 passed / 2 skipped`, visual `1 passed`.
- Confirmed acceptance evidence for F1 (`FR-2`, `NFR-4`, `AC-2`), F3 (`FR-3`), F4/F5 (`NFR-6`, `FR-8`), and clean full-gate status. F2 remains deferred for post-PR CI/Workers Builds/annotation verification.

