## Summary

Adds an offline, deterministic `pnpm check:docs` checker for internal Markdown links and heading anchors, wires it into `pnpm verify` after `validate:content` and before `build`, and updates all GitHub Actions workflow action versions to current stable Node 24-compatible releases. Documentation is synchronized with the new check and CI runtime versions, with no new runtime dependencies and no CI job/branch-protection contract changes.

## Track

- **ID:** `20261216-docs-quality-guardrails`
- **Type:** `chore`
- **Spec:** [`conductor/archive/20261216-docs-quality-guardrails/spec.md`](conductor/archive/20261216-docs-quality-guardrails/spec.md)
- **Plan:** [`conductor/archive/20261216-docs-quality-guardrails/plan.md`](conductor/archive/20261216-docs-quality-guardrails/plan.md)
- **Review:** [`conductor/archive/20261216-docs-quality-guardrails/review.md`](conductor/archive/20261216-docs-quality-guardrails/review.md)

## What happened

| Phase | Goal | Result | Checkpoint | Notes |
| --- | --- | --- | --- | --- |
| 1: Offline Markdown Link and Anchor Checker | Add deterministic checker, fixture tests, and `verify` wiring | verified | `96d799f` | Plain TypeScript with no new dependencies; scan found 25 files / 166 links / 0 issues, so no Markdown fixes were needed. Added `tools/docs/**/*.ts` to existing coverage measurement include without changing thresholds. |
| 2: Node 24-Compatible GitHub Actions | Update workflow actions while preserving CI contract | verified | `9211d01` | Updated all 11 refs to `actions/checkout@v7`, `pnpm/action-setup@v6`, `actions/setup-node@v7`, `actions/upload-artifact@v7`; job names, triggers, permissions, concurrency, commands, caching, and artifact config preserved. |
| 3: Documentation Sync and Final Verification | Sync docs and audit scope | verified | `7f43e61` | Added `tools/docs/README.md`; updated `README.md`, `conductor/workflow.md`, `conductor/tech-stack.md`, and implementation docs. `docs/dependency-licenses.md` unchanged because no dependency was added. |
| R1: Review Fixes | Address review findings F1/F3/F4/F5 | verified | `d277ef8` | Hardened root containment against Windows backslash paths, preserved intraword underscores in heading slugs, updated stale action/verify-chain docs, added fixtures. |
| R2: Review Fix Finding F6 | Fix rare in-root `..notes.md` containment false positive | verified | `b34997a` | Segment-aware `path.relative` escape check plus regression fixture. |

## Requirements

- [x] `FR-1` — `pnpm check:docs` API/CLI under `tools/docs/`, deterministic sorted scope, summary/diagnostics, optional root, exit 0/1 (test: `tests/unit/check-docs.test.ts`)
- [x] `FR-2` — inline links/images, references, angle destinations, titles, encoded spaces, file/dir/root-relative resolution, code/external exclusions (test: `tests/unit/check-docs.test.ts`)
- [x] `FR-3` — GitHub-compatible heading slugs, duplicate suffixes, inline flattening, Unicode, same/cross-file anchors (test: `tests/unit/check-docs.test.ts`)
- [x] `FR-4` — documented scope exclusions and root validation; all in-scope docs pass cleanly
- [x] `FR-5` — `check:docs` wired into `pnpm verify` after `validate:content` and before `build`; no existing broken links required remediation
- [x] `FR-6` — 22 fixture-based checker tests; new `tools/docs` coverage above the 80% gate
- [x] `FR-7` — CI action versions updated to Node 24-compatible majors with workflow contract preserved; PR checks verified after push
- [x] `FR-8` — README, workflow, tech-stack, and `tools/docs/README.md` synchronized; no new dependency ledger entry needed
- [x] `NFR-1` — offline, deterministic, POSIX repo-relative paths, well under 2 seconds
- [x] `NFR-2` — zero new dependencies; app bundle/precache/runtime unchanged
- [x] `NFR-3` — strict TypeScript, formatting/lint/type/coverage/full verify pass
- [x] `NFR-4` — actionable `path:line` diagnostics; expected errors have no stack traces
- [x] `NFR-5` — required check names, triggers, permissions, concurrency, commands, artifacts preserved; no deploy/branch-protection edits
- [x] `NFR-6` — docs truthful and link-clean
- [x] `AC-1` — `pnpm check:docs` exits 0 with summary counts
- [x] `AC-2` — fixture tests verify valid cases and failures/diagnostics
- [x] `AC-3` — repository scan excludes archive/track/build dirs and reports 0 issues
- [x] `AC-4` — `pnpm verify` chain ordering and `pnpm verify:full` pass locally with coverage gate satisfied
- [x] `AC-5` — Node 24-compatible action versions; PR green on `verify`, `e2e`, `visual`, and `Workers Builds: little-library`, no Node 20 deprecation annotation (verified on PR)
- [x] `AC-6` — docs synchronized and passing checker
- [x] `AC-7` — RM-1 archive/doctor behavior, archived docs, and dependency/deploy config untouched; no spelling/external-link tooling

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| static | `pnpm format:check && pnpm lint && pnpm check` (in `pnpm verify:full`) | pass | `conductor/archive/20261216-docs-quality-guardrails/verification/phase-R2.md` |
| unit / coverage | `pnpm test:coverage` (in `pnpm verify:full`) | pass — 198 tests; global 94.16/87.64/98.71/94.22; `tools/docs` 94.85/86.42/100/94.79 | `conductor/archive/20261216-docs-quality-guardrails/verification/phase-R2.md` |
| asset | `pnpm validate:assets` | pass — 8/8 | `conductor/archive/20261216-docs-quality-guardrails/verification/phase-R2.md` |
| content | `pnpm validate:content` | pass — 1 story | `conductor/archive/20261216-docs-quality-guardrails/verification/phase-R2.md` |
| docs | `pnpm check:docs` | pass — 26 files, 170 links, 0 issues | `conductor/archive/20261216-docs-quality-guardrails/verification/phase-R2.md` |
| build | `pnpm build` | pass — app bundle unchanged | `conductor/archive/20261216-docs-quality-guardrails/verification/phase-R2.md` |
| e2e | `pnpm test:e2e` | pass — 102 passed, 2 skipped | `conductor/archive/20261216-docs-quality-guardrails/verification/phase-R2.md` |
| visual | `pnpm test:visual` | pass — 1 baseline | `conductor/archive/20261216-docs-quality-guardrails/verification/phase-R2.md` |
| integrated | `pnpm verify:full` (fresh on R2 tree) | pass | `conductor/archive/20261216-docs-quality-guardrails/verification/integrated.md` |

## Review

- **Verdict:** `PASS WITH FINDINGS`
- **Rounds:** 2
- **Fixed:** 5 findings (F1, F3, F4, F5, plus new Low F6 found and fixed in round 2)
- **Accepted/deferred:** 1 (F2 — PR CI/Workers/annotation verification is completed on the opened PR because it cannot exist pre-push; see `review.md`)

## Deviations and risks

- `vitest.config.ts` includes `tools/docs/**/*.ts` in the existing coverage include so the new checker is measured by the 80% coverage gate; thresholds are unchanged.
- Work proceeds on authorized thread branch `t3/harden-docs-link-guardrails` (metadata records the scaffold branch `chore/20261216-docs-quality-guardrails`).
- F2 is intentionally verified post-push on the live PR; no local claim substitutes for the GitHub Actions run.

## Follow-ups

- None.

## Rollback

```bash
# Merge commit
git revert --no-edit -m 1 <merge-commit>

# Squash commit
git revert --no-edit <squash-commit>
```

No migrations, feature flags, or data changes. Reverting restores the previous workflow action versions and removes the docs checker and its `verify` integration.
