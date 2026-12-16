# Review: Harden docs link guardrails and CI action versions

- **Track:** `20261216-docs-quality-guardrails`
- **Type:** Track review (pre-PR)
- **Branch:** `t3/harden-docs-link-guardrails`
- **Range:** `88cd31d2d3dc2eafe20a45900fff609bcc47d9cb..91bf84a017ffcdd7df117fed616af7f42804dddf`
- **Date:** `2026-12-16`
- **Verdict:** `PASS WITH FINDINGS`

## Summary

The track adds the offline `pnpm check:docs` checker, fixture-backed unit tests, coverage inclusion, `verify` wiring, Node 24-compatible workflow action updates, and required documentation sync. Repository-wide `pnpm check:docs` passes (`26 files, 170 links, 0 issues`) and integrated verification passes with `tools/docs` coverage above 80%. Review found no Critical or High issues. Fixable findings cover a Windows backslash root-escape edge, intraword underscore slug handling, two adjacent stale documentation references, and the expected post-PR verification of CI checks and annotations. Large-diff strategy was used: each phase checkpoint diff, cross-phase integration diff, and full non-Conductor diff were reviewed.

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| static | `pnpm format:check`, `pnpm lint`, `pnpm check` | pass | `verification/phase-3.md`, `verification/integrated.md` |
| unit / coverage | `pnpm test:coverage` | pass — 195 tests; `tools/docs` 95.03% stmts / 86.44% branches / 100% funcs / 94.97% lines | `verification/phase-1.md`, `verification/phase-3.md`, `verification/integrated.md` |
| asset | `pnpm validate:assets` | pass — 8/8 | `verification/integrated.md` |
| content | `pnpm validate:content` | pass — 1 story | `verification/integrated.md` |
| docs | `pnpm check:docs` | pass — 26 files, 170 links, 0 issues (fresh reviewer rerun) | `verification/integrated.md` |
| build | `pnpm build` | pass — app bundle unchanged | `verification/integrated.md` |
| e2e / a11y | `pnpm test:e2e` | pass — 102 passed, 2 skipped | `verification/integrated.md` |
| visual | `pnpm test:visual` | pass — 1 Chromium baseline | `verification/integrated.md` |

## Requirements

| ID | Implemented by | Verified by | Status |
| --- | --- | --- | --- |
| FR-1 | P1.T1/T3 — `tools/docs/check-docs.ts`, `package.json` | `tests/unit/check-docs.test.ts`, `pnpm check:docs`, phase/integrated evidence | partial — F1 Windows backslash containment edge |
| FR-2 | P1.T1 — `tools/docs/markdown.ts`, `tools/docs/resolve.ts` | Fixture tests for destinations, references, angle brackets, titles, encoding, root-relative and directory links | partial — F1 |
| FR-3 | P1.T1 — `tools/docs/slug.ts`, `tools/docs/markdown.ts` | Slug, duplicate, Unicode, punctuation and inline-format tests; repo scan | partial — F3 intraword underscore slug |
| FR-4 | P1.T1 — `tools/docs/check-docs.ts` discovery | Exclusion, missing/empty root, deterministic order and summary tests | covered |
| FR-5 | P1.T3 — `package.json` `verify` chain | Phase/integrated `pnpm verify`; no pre-existing broken in-scope links | covered |
| FR-6 | P1.T2 — tests and `vitest.config.ts` | 19 fixture tests; coverage above 80% | covered — edge tests requested under F1/F3 |
| FR-7 | P2.T1/T2 — `.github/workflows/ci.yml` | Phase-2 diff/contract audit and local `pnpm verify:full`; PR CI pending | partial — F2 post-PR verification pending |
| FR-8 | P3.T1 — `README.md`, `conductor/workflow.md`, `conductor/tech-stack.md`, `tools/docs/README.md` | Docs diff, `pnpm check:docs` 26/170/0 | partial — F4/F5 stale adjacent docs |
| NFR-1 | `tools/docs/*` deterministic traversal/parsing, Node built-ins only | Repo scan and tests; under 2 seconds | partial — F1 Windows edge |
| NFR-2 | `package.json`, unchanged `pnpm-lock.yaml`, no new dependency | Diff audit; bundle unchanged | covered |
| NFR-3 | Strict TS modules, pure API, CLI `main` returns exit code without imported-API `process.exit` | Static checks, typecheck, lint, format, coverage | covered |
| NFR-4 | `tools/docs/markdown.ts`, `resolve.ts`, `check-docs.ts` diagnostics | Fixture diagnostics tests | partial — F1 |
| NFR-5 | `.github/workflows/ci.yml` action refs only | Phase-2 contract audit | covered |
| NFR-6 | P3 docs sync and docs checker | `pnpm check:docs`, `format:check` | partial — F4/F5 |
| AC-1 | `check:docs` script/CLI | `pnpm check:docs` exit 0 and summary | covered |
| AC-2 | `tests/unit/check-docs.test.ts` | Fixture pass/fail and CLI exit-code tests | partial — F1/F3 edge tests |
| AC-3 | Scope discovery/exclusions | Repo scan 26 files/170 links/0 issues; exclusion tests | covered |
| AC-4 | `package.json`, `vitest.config.ts`, `check:docs` | Integrated `pnpm verify:full`; coverage above 80% | covered |
| AC-5 | `.github/workflows/ci.yml` | Local contract audit and `pnpm verify:full`; PR CI pending | partial — F2 post-PR verification pending |
| AC-6 | P3 docs | Named docs diff; `check:docs` passes; dependency ledger unchanged | covered |
| AC-7 | Scope unchanged outside allowed files | Diff confirms no archive/roadmap/app/deploy/dependency/spelling/external-link changes | covered |

## Findings

### Critical

- none

### High

- none

### Medium

- **F1 — Windows backslash targets can escape the repository root**
  - **File:** `tools/docs/resolve.ts:30` and `tools/docs/resolve.ts:106`
  - **What:** `escapesRoot` checks POSIX `../`, leading `/`, and drive-prefix paths, but not Windows backslash forms such as `..\\outside.md`, `\\outside.md`, or mixed separators. `parseLinkTarget` normalizes with `path.posix`, then `validateLink` resolves with platform `path.resolve`. On Windows, a target like `..\\outside.md` resolves outside `root`; if that outside file exists, validation returns `{ checked: true }` instead of reporting an outside-root target.
  - **Why:** Contradicts `tools/docs/README.md`'s documented rule that targets resolving outside the root are reported as issues and weakens cross-platform containment.
  - **Fix:** Reject backslashes in decoded URL paths (consistent with documented POSIX `/` URL targets) and add defense-in-depth containment in `validateLink` using `path.relative(root, absoluteTarget)` (reject paths starting with `..` or absolute). Add fixture tests for `..\\outside.md`, `\\outside.md`, and mixed-separator escapes.
  - **Requirement:** FR-2, NFR-4, AC-2.
  - **Test gap:** No fixture covers Windows backslash or mixed-separator root escapes.

- **F2 — PR CI, Workers Builds, and Node 20 annotation verification pending**
  - **File:** `.github/workflows/ci.yml:38`
  - **What:** Workflow action updates and contract preservation are locally verified, but the PR-level `verify`, `e2e`, `visual`, and `Workers Builds: little-library` checks and absence of Node 20 deprecation annotations cannot run until the PR exists.
  - **Why:** FR-7/AC-5 require the pushed PR CI run to be green with no Node 20 annotation; an unrun check must not be claimed as passed.
  - **Fix:** After pushing and opening the PR, verify all four checks are green and inspect run annotations; if any action still emits a Node 20/runtime warning, update it and rerun. Record the results in track/PR evidence.
  - **Requirement:** FR-7, AC-5.
  - **Test gap:** External PR CI and Workers Builds execution pending PR creation.

### Low

- **F3 — Intraword underscores are stripped during heading slug generation**
  - **File:** `tools/docs/slug.ts:14`
  - **What:** `.replace(/(\*|_)(.*?)\1/g, '$2')` treats paired underscores as emphasis even inside words. `slugifyHeading('snake_case_name')` returns `snakecasename`, whereas GitHub preserves intraword underscores (`snake_case_name`).
  - **Why:** Can produce false missing-anchor failures for headings containing technical names.
  - **Fix:** Apply underscore emphasis only under CommonMark flanking/word boundaries (or separate `*` from `_` handling) so intraword underscores are preserved; add a fixture test such as ``## `snake_case_name` `` → `#snake_case_name`.
  - **Requirement:** FR-3.
  - **Test gap:** Existing underscore fixture has one underscore; no paired intraword case.

- **F4 — Stale CI action versions and verify job description**
  - **File:** `docs/deployment.md:63` and `docs/deployment.md:72`
  - **What:** Line 63 still lists `actions/checkout@v5`, `pnpm/action-setup@v4`, and `actions/setup-node@v5`; line 72 describes the `verify` job without `check:docs` (and omits pre-existing `validate:content`).
  - **Why:** Made stale by this diff; NFR-6/FR-8 require accurate documentation.
  - **Fix:** Update line 63 to `actions/checkout@v7`, `pnpm/action-setup@v6`, and `actions/setup-node@v7`; update line 72 to describe the current `pnpm verify` chain including content validation and docs checking.
  - **Requirement:** NFR-6, FR-8.
  - **Test gap:** Link/anchor checker does not verify prose accuracy.

- **F5 — Verify chain omits `check:docs`**
  - **File:** `docs/content-schema.md:203`
  - **What:** Documented chain is `format:check → lint → check → test:coverage → validate:assets → validate:content → build`, omitting `check:docs` between `validate:content` and `build`.
  - **Why:** Made stale by this diff; NFR-6/FR-8 require accurate documentation.
  - **Fix:** Insert `check:docs` after `validate:content` and before `build`.
  - **Requirement:** NFR-6, FR-8.
  - **Test gap:** Link/anchor checker does not verify command-chain prose.

## Overrides

- none

## Plan compliance

Phases 1–3 are verified with checkpoints `96d799f`, `9211d01`, and `7f43e61`, evidence files present, and all seven tasks marked `[x]` and implemented. Final non-Conductor diff stayed within planned Touches plus the recorded `vitest.config.ts` coverage-include deviation. Post-PR CI verification in P2.T2 remains accurately deferred and is tracked as F2. A Review Fixes phase is required for F1, F3, F4, and F5.

## Out of scope

Confirmed unchanged versus base: app runtime source/styles/assets, deployment/workflow behavior beyond action versions, `pnpm-lock.yaml`, `docs/dependency-licenses.md`, archive/roadmap/doctor metadata, branch protection, and spelling/external-link tooling.

## Debt

- **F2:** Deferred until the primary pushes and opens the PR in this same track; required evidence is the green PR CI checks (`verify`, `e2e`, `visual`), `Workers Builds: little-library`, and absence of Node 20 annotations. No issue link; verification is a mandatory completion gate recorded in PR/track evidence.

## Doc sync

`pending` — to be updated after the review fixes.

## History

| Round | Verdict | Critical | High | Medium | Low | Fixed |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | PASS WITH FINDINGS | 0 | 0 | 2 | 3 | 0 |
