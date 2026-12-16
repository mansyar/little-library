# Harden docs link guardrails and CI action versions - Implementation Plan

> **Branch:** `chore/20261216-docs-quality-guardrails`
> **Base:** `main` @ `88cd31d2d3dc2eafe20a45900fff609bcc47d9cb`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

## Phase 1: Offline Markdown Link and Anchor Checker

- **Goal:** `pnpm check:docs` deterministically checks the defined non-archived Markdown scope for broken internal file links and heading anchors, has fixture-backed unit tests, is wired into `pnpm verify`, and reports zero issues on the repository after fixing any broken links.
- **Depends on:** none
- **Covers:** FR-1, FR-2, FR-3, FR-4, FR-5, FR-6, NFR-1, NFR-2, NFR-3, NFR-4, AC-1, AC-2, AC-3
- **Touches:** `tools/docs/**`, `tests/fixtures/docs/**`, `tests/unit/check-docs.test.ts`, `package.json`, `pnpm-lock.yaml`, `docs/dependency-licenses.md`, `README.md`, `docs/**/*.md`, `conductor/*.md`, `stories/**/*.md`, `tools/narrate/README.md`
- **Verification:** `pnpm verify`
- **Status:** verified

- [x] **P1.T1: Implement the Markdown link/anchor checker API and CLI** - covers: FR-1, FR-2, FR-3, FR-4, NFR-1, NFR-3, NFR-4
  - Build testable pure modules under `tools/docs/` for scope discovery (excluding `node_modules/`, `coverage/`, `dist/`, `.conductor/`, `conductor/archive/`, `conductor/tracks/`), Markdown scanning (inline links/images, reference definitions, angle-bracket destinations, titles, URL decoding; ignoring code fences/inline code/external schemes), path resolution (file/dir, relative/root-relative), GitHub-compatible heading slug generation with duplicate suffixes, and `runDocsCheck(root)`/CLI main with sorted `path:line: message` diagnostics, summary counts, root argument, and exit codes 0/1.
- [x] **P1.T2: Add fixture-based unit tests for the docs checker** - covers: FR-2, FR-3, FR-4, FR-6, NFR-4, AC-2
  - Use temporary fixture directories (no repo mutation) covering valid files/images/references/angle brackets/encoded spaces/root-relative/directory links, same-file and cross-file anchors, duplicate headings, punctuation and inline formatting in headings, external schemes, fenced/inline code, broken files and anchors with line numbers, missing root, empty docs, exclusion rules, summary counts, and CLI exit codes; meet 80% new-code coverage.
- [x] **P1.T3: Wire `check:docs` into the verification chain and fix flagged repo links** - covers: FR-1, FR-3, FR-5, NFR-6, AC-1, AC-3
  - Add the `check:docs` package script, insert it into `verify` after `validate:content` and before `build`, run it across the repository, and fix any broken internal links/anchors found in existing in-scope docs without adding suppressions; record the command summary.

**Result:** verified
**Checkpoint:** 96d799f
**Evidence:** conductor/tracks/20261216-docs-quality-guardrails/verification/phase-1.md

## Phase 2: Node 24-Compatible GitHub Actions

- **Goal:** `.github/workflows/ci.yml` uses current stable Node 24-compatible action versions, preserves the exact workflow contract, and produces green CI checks without Node 20 deprecation annotations.
- **Depends on:** none (can run in parallel with Phase 1 during implementation, but phase ordering is sequential)
- **Covers:** FR-7, NFR-5, AC-5
- **Touches:** `.github/workflows/ci.yml`
- **Verification:** `pnpm verify:full`
- **Status:** verified

- [x] **P2.T1: Research and update workflow action versions for Node 24** - covers: FR-7, NFR-5
  - Check official release notes/tags for each action in `.github/workflows/ci.yml` (at minimum `pnpm/action-setup`, plus checkout/setup-node/upload-artifact), upgrade any that still target Node 20 to the latest stable major that runs on Node 24, and leave job names (`verify`, `e2e`, `visual`), triggers, permissions, concurrency, frozen install, browser install, commands, artifact names/retention, and caching unchanged.
- [x] **P2.T2: Audit and record the workflow contract and PR CI annotations** - covers: FR-7, NFR-5, AC-5
  - Diff the workflow to confirm only action version references changed, record old/new versions, check job names against branch protection contexts, and after pushing the branch verify the PR CI run is green with `verify`, `e2e`, `visual`, and Workers Builds passing and no Node 20 deprecation annotation; record evidence.

**Result:** verified
**Checkpoint:** 9211d01
**Evidence:** conductor/tracks/20261216-docs-quality-guardrails/verification/phase-2.md

## Phase 3: Documentation Sync and Final Verification

- **Goal:** Commands, scope, exclusions, CI versions, and any dependency are documented accurately, all in-scope links pass, and the integrated gate is green.
- **Depends on:** Phase 1, Phase 2
- **Covers:** FR-8, NFR-6, AC-4, AC-5, AC-6, AC-7
- **Touches:** `tools/docs/README.md`, `README.md`, `conductor/workflow.md`, `conductor/tech-stack.md`, `docs/dependency-licenses.md`
- **Verification:** `pnpm verify:full`
- **Status:** verified

- [x] **P3.T1: Document the docs checker and sync project docs** - covers: FR-8, NFR-6, AC-6
  - Add `tools/docs/README.md` (usage, scope, supported syntax, exclusions, diagnostics); update README commands/verification tiers, `conductor/workflow.md` command contract/commands/verification chain, `conductor/tech-stack.md` quality tooling, and `docs/dependency-licenses.md` if a dev dependency was added; remove stale claims about missing automated docs checks or CI deprecation annotations.
- [x] **P3.T2: Final integrated verification and scope audit** - covers: FR-5, FR-6, FR-7, FR-8, NFR-3, NFR-6, AC-4, AC-5, AC-6, AC-7
  - Run `pnpm verify` and `pnpm verify:full`, confirm `check:docs` runs in the chain with zero issues, confirm unit coverage ≥ 80% new code, confirm unchanged visual/E2E results and app bundle, confirm RM-1 archive metadata/doctor behavior/archived docs are untouched, and record final evidence including PR CI annotation status.

**Result:** verified
**Checkpoint:** 7f43e61
**Evidence:** conductor/tracks/20261216-docs-quality-guardrails/verification/phase-3.md

## Phase R1: Review Fixes

- **Goal:** Resolve review findings F1, F3, F4, and F5.
- **Depends on:** Phase 3
- **Covers:** F1, F3, F4, F5
- **Touches:** `tools/docs/resolve.ts`, `tools/docs/slug.ts`, `tests/unit/check-docs.test.ts`, `docs/deployment.md`, `docs/content-schema.md`, `verification/phase-R1.md`
- **Verification:** `pnpm verify:full`
- **Status:** verified

- [x] **R1.T1: Resolve F1 — reject Windows backslash root escapes and add containment tests** - covers: F1
  - Reject backslash-containing decoded URL paths and add defense-in-depth containment using `path.relative` in `validateLink`; add fixture tests for `..\\outside.md`, `\\outside.md`, and mixed-separator escapes.
- [x] **R1.T2: Resolve F3 — preserve intraword underscores in heading slugs** - covers: F3
  - Restrict underscore emphasis stripping to CommonMark word boundaries or separate `_` from `*` handling so intraword underscores survive; add a fixture test for ``## `snake_case_name` `` → `#snake_case_name`.
- [x] **R1.T3: Resolve F4 and F5 — update stale docs references** - covers: F4, F5
  - Update `docs/deployment.md` action refs and verify-job description, and insert `check:docs` into the verify chain in `docs/content-schema.md`; run full checks and record evidence.

**Result:** verified
**Checkpoint:** d277ef8
**Evidence:** conductor/tracks/20261216-docs-quality-guardrails/verification/phase-R1.md
