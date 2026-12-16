# Harden docs link guardrails and CI action versions - Specification

> Requirements are stable. Once an `FR`, `NFR`, or `AC` ID is approved, do not
> renumber it. If a requirement is removed, mark it `Withdrawn` instead of
> deleting it.

## Overview

A small, dependency-light quality chore that closes two pieces of verified repository debt left after the foundation tracks: internal Markdown links and heading anchors are currently checked only by one-off manual scripts, and GitHub Actions emits a Node 20 deprecation annotation because `pnpm/action-setup@v4` is forced onto Node 24 on current runners. The track adds a deterministic offline `pnpm check:docs` guard wired into `pnpm verify`, fixes any broken links it finds, and updates CI action versions to Node 24-compatible releases without changing the CI contract or deployment setup.

## Problem / Motivation

The visual style bible, kit guide, content schema, narration docs, README, and Conductor docs are now a substantial documentation surface. RM-4 and RM-5 verified links with ad-hoc scripts, and RM-5 review notes explicitly recorded that automated Markdown link checking is not wired into `pnpm verify`; broken relative links or heading anchors can therefore merge unnoticed. Separately, every recent CI run carries the annotation "Node.js 20 is deprecated. The following actions target Node.js 20 but are being forced to run on Node.js 24: pnpm/action-setup@v4." That is harmless today but will become a failing or unsupported configuration later. Both are small, local, and can run alongside RM-7 without touching app runtime code.

## Goals & Success Metrics

- **Goal:** Catch broken internal Markdown file links and heading anchors before merge with a fast, offline, deterministic check.
- **Metric:** `pnpm check:docs` scans the defined non-archived Markdown scope, exits 0 with a summary on the repository, exits 1 with `path:line` diagnostics on injected broken links/anchors in unit fixtures, and is wired into `pnpm verify`.
- **Goal:** Remove Node 20 deprecation annotations from GitHub Actions while preserving the protected check names and deployment behavior.
- **Metric:** CI run on the track PR is green with `verify`, `e2e`, `visual`, and `Workers Builds: little-library` passing, and the run/step annotations contain no Node 20 deprecation warning from action runtime versions.
- **Goal:** Keep the change small and honest.
- **Metric:** No new runtime dependency; any dev dependency is exact-pinned and recorded in `docs/dependency-licenses.md`; RM-1 archive metadata and doctor status are left untouched; no spelling or external-link checker is added.

## Scope

### In Scope

- A Node/TypeScript CLI and testable API under `tools/docs/` run as `pnpm check:docs` that checks internal Markdown links and heading anchors across the repository's non-archived documentation scope.
- Deterministic Markdown parsing that covers inline links and images, reference-style link definitions, angle-bracket destinations, optional titles, URL-encoded spaces, links to files and directories, relative and repo-root-relative paths, and same-file or cross-file `#fragment` anchors.
- GitHub-compatible heading anchor generation (lowercase, punctuation removal, spaces to hyphens, duplicate heading suffixes, inline formatting stripped from heading text) with explicit support for the existing anchor styles used in `docs/art/asset-conventions.md`, `docs/art/style-bible.md`, `docs/deployment.md`, `docs/content-schema.md`, `docs/audio/narration.md`, `docs/art/art-kit.md`, `README.md`, and the core `conductor/*.md` docs.
- Ignoring external URLs (`http:`, `https:`, `mailto:`, `tel:`, protocol-relative), pure code blocks and inline code spans, and the documented excluded directories (`node_modules/`, `coverage/`, `dist/`, `.conductor/`, `conductor/archive/`, and active `conductor/tracks/` planning documents).
- Clear success/failure output, optional repository-root argument, exit code 0/1, and integration into `pnpm verify` after `validate:content` and before `build`.
- Unit tests with temporary fixture trees covering every supported syntax, exclusions, anchor generation, error reporting, root argument, and CLI exit codes.
- Fix any existing internal links or anchors that the new checker reports as broken.
- Update `.github/workflows/ci.yml` action versions to the latest stable releases that run on Node 24 (research current official releases during implementation; at minimum replace `pnpm/action-setup@v4` with its Node 24-compatible successor). Keep job names `verify`, `e2e`, `visual` (required status-check contexts), triggers, permissions, concurrency, caching, install/test commands, artifact names/retention, and behavior unchanged.
- Documentation sync: README commands table and verification tiers, `conductor/workflow.md` command contract/commands/verification chain, `conductor/tech-stack.md` quality tooling note, a short tool README if useful, and `docs/dependency-licenses.md` if a dev dependency is added.

### Out of Scope

- Spellchecking (`cspell` or any spelling tool) and prose style linting.
- External link checking (network) and HTTP status validation.
- Checking Markdown inside `conductor/archive/` or active track planning documents under `conductor/tracks/`.
- Fixing historical archived track docs.
- The known RM-1 `conductor-status --doctor` drift false positive; no archive metadata or PR URL is fabricated or changed.
- Branch protection changes, workflow job renaming, CI trigger/permission changes, Cloudflare Workers Builds settings, or production deploy behavior.
- Reader shell, app runtime code, styles, assets, or narration.

## Functional Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | Provide `pnpm check:docs` backed by `tools/docs/` with a testable API (`runDocsCheck(root = process.cwd())` or equivalent returning issues/counts) and CLI entry point. It scans the documented non-archived Markdown scope deterministically, accepts an optional root argument, prints a concise success summary or `path:line: message` failures, and exits 0 on pass or 1 on any issue or discovery error. | must |
| FR-2 | Internal link validation checks inline links/images, reference-style definitions, angle-bracket destinations, optional titles, URL-encoded spaces, and file or directory targets resolved relative to the source file or repo root. Links inside fenced code blocks and inline code spans are ignored; external URLs and non-file schemes are skipped. | must |
| FR-3 | Anchor validation resolves `#fragment` targets against GitHub-compatible heading slugs: lowercase, punctuation stripped, spaces to hyphens, duplicates suffixed `-1`, `-2`, inline Markdown emphasis/code/links flattened, and Unicode letters preserved. Anchors in the same file and cross-file anchors are checked; anchors on non-Markdown targets or directory links are skipped. Explicit heading anchors already used across the docs pass. | must |
| FR-4 | Define and document the scan scope and exclusions: repository Markdown outside `node_modules/`, `coverage/`, `dist/`, `.conductor/`, `conductor/archive/`, and `conductor/tracks/`; deterministic sorted traversal; root must exist and contain Markdown or an explicit error is reported. Empty files or files with no links pass cleanly. | must |
| FR-5 | Wire `check:docs` into `package.json` and the `pnpm verify` chain (after `validate:content`, before `build`), keeping `pnpm verify:full` behavior intact. Fix any internal links/anchors flagged in the existing docs rather than suppressing them. | must |
| FR-6 | Add Vitest unit tests using temporary fixture directories (no mutation of repo docs) covering: valid file/image/reference/angle-bracket/encoded-space/root-relative/directory links, same-file and cross-file anchors, duplicate-heading slugs, punctuation cases, external links ignored, fenced/inline code ignored, broken file and broken anchor failures with line numbers, exclusion rules, missing root, CLI exit codes and output, and summary counts. New code meets the 80% coverage gate. | must |
| FR-7 | Update GitHub Actions action versions in `.github/workflows/ci.yml` to current stable Node 24-compatible releases, preserving the job names `verify`, `e2e`, `visual`, triggers, permissions, concurrency, frozen installs, Playwright install steps, test commands, artifact names, and retention. The updated workflow produces green `verify`, `e2e`, `visual`, and Workers Builds checks on the PR with no Node 20 deprecation annotation. | must |
| FR-8 | Sync documentation: README commands and verification tiers mention `pnpm check:docs`; `conductor/workflow.md` command contract/verification chain includes it; `conductor/tech-stack.md` notes the docs checker and CI action maintenance; if a dev dependency is used it is exact-pinned and added to `docs/dependency-licenses.md`; a short `tools/docs/README.md` documents scope, syntax, exclusions, and usage. | should |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | Fully offline and deterministic: no network calls, stable ordering, identical results across Windows and Linux for repository-relative POSIX paths; completes in under 2 seconds on the current repository. |
| NFR-2 | Zero new runtime dependencies; any dev dependency must be exact-pinned, open-source compatible with the project licence policy, and recorded in `docs/dependency-licenses.md`. The web app bundle, precache, and runtime behavior are unchanged. |
| NFR-3 | Strict TypeScript and existing toolchain: passes `oxfmt --check`, `oxlint`, `svelte-check`, Vitest coverage, and the full `pnpm verify` chain; CLI code is separated into testable pure functions with no process.exit side effects in imported APIs. |
| NFR-4 | Accurate, actionable diagnostics: each failure names the source file, 1-based line number, offending target, and reason (missing file, missing anchor, etc.); expected user/data errors never dump stack traces. |
| NFR-5 | CI contract preserved: required check names and triggers stay exactly the same, so branch protection continues to work; no deployment, domain, or Cloudflare dashboard changes. |
| NFR-6 | Documentation stays truthful and link-clean: no stale claims about missing docs checking or CI deprecation annotations remain; the checker's own docs pass `pnpm check:docs` and all links/anchors in scope resolve. |

## Acceptance Criteria

| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | `pnpm check:docs` exists, runs offline against the repo, prints a summary with file/link counts, and exits 0 with zero issues. | FR-1, FR-4, NFR-1 |
| AC-2 | Fixture tests prove valid links/images/references/anchors pass and broken files, missing anchors, malformed references, and uncovered edge cases fail with `path:line` diagnostics and exit code 1. | FR-2, FR-3, FR-6, NFR-4 |
| AC-3 | Repository scan covers the defined non-archived Markdown scope, excludes archive/track/build directories, and all in-scope links and anchors pass (any existing broken links fixed). | FR-3, FR-4, FR-5, NFR-6 |
| AC-4 | `pnpm verify` runs `check:docs` after `validate:content` and before `build`; `pnpm verify:full` passes locally with unit coverage ≥ 80% new code and unchanged browser/visual results. | FR-5, FR-6, NFR-3 |
| AC-5 | `.github/workflows/ci.yml` uses current Node 24-compatible action versions while preserving job names `verify`, `e2e`, `visual`, triggers, permissions, concurrency, commands, and artifact configuration; the PR CI run is green on all checks plus Workers Builds and contains no Node 20 deprecation annotation. | FR-7, NFR-5 |
| AC-6 | README, `conductor/workflow.md`, `conductor/tech-stack.md`, `tools/docs/README.md`, and (if applicable) `docs/dependency-licenses.md` accurately document the command, scope, and any dependency; no stale wording remains; links in those docs pass the checker. | FR-8, NFR-6 |
| AC-7 | RM-1 archive metadata, `conductor-status --doctor` behavior, and all archived track docs remain untouched; no PR URL is fabricated and no spelling/external-link scope is added. | Scope, NFR-5 |

## Edge Cases

- Markdown link destinations wrapped in angle brackets, with optional titles, with URL-encoded characters (`%20`), with query strings, or pointing to directories; anchor-only links (`#section`) resolve in the current file.
- Headings containing punctuation, numbers, inline code/emphasis/links, em dashes, apostrophes, or duplicate titles; links to an anchor whose heading changed must fail.
- Links inside fenced code blocks (backticks or tildes), indented code blocks, or inline code must not be treated as links.
- External URLs, `mailto:`, `tel:`, protocol-relative `//host`, and pure fragments are handled deterministically; empty targets are reported or skipped per documented rule without crashing.
- Windows path separators in source files: URL targets use POSIX `/`; resolution is cross-platform and root-argument paths work with either separator.
- Missing root directory, a root with no Markdown files, unreadable files, or broken UTF-8 never throw bare stack traces in CLI output.
- CI action upgrades: latest majors may still publish Node 24 support; verify official release notes rather than guessing. If another action still emits a Node 20 annotation, update it too. Job names and triggers must not change, or branch protection breaks.
- GitHub Actions run on PR may still show unrelated runner notices; only action-runtime Node 20 deprecation annotations are targeted.

## Dependencies

- **Tracks:** none required before starting; complements RM-1/RM-2/RM-4/RM-5 outputs already on `main` and can run in parallel with RM-7. It intentionally avoids overlapping RM-7's app/reader files and shared product docs except where noted (README/Conductor workflow/tech-stack edits may conflict with RM-7's docs sync and must be resolved preserving both).
- **External:** none; no network at check time. GitHub Actions and Cloudflare Workers Builds run on push/PR as existing services.

## Open Questions & Assumptions

- **Assumption:** The checker verifies internal Markdown file links and heading anchors only; spelling and external URLs are explicitly out of scope.
- **Assumption:** Active track planning documents (`conductor/tracks/**`) and archived tracks (`conductor/archive/**`) are excluded; core `conductor/*.md`, `docs/**/*.md`, `README.md`, `AGENTS.md`, `stories/**/*.md`, and tool READMEs are in scope.
- **Assumption:** A GitHub-compatible slugger may be implemented in-repo or provided by an exact-pinned dev dependency if chosen; whichever is chosen must be deterministic and documented/licensed.
- **Assumption:** Updating CI action majors is allowed without changing the workflow's job names, triggers, permissions, commands, or artifact behavior; versions will be confirmed from official release notes during implementation.
- **Assumption:** The known RM-1 doctor drift warning and optional `.opencode/agents` warnings are tool quirks outside this chore and stay documented, not "fixed" by editing history or inventing PR metadata.
- **Question:** None blocking.

## References

- `conductor/roadmap.md` (unplanned debt chore; complements RM-4/RM-5 review notes and RM-2 CI work)
- `conductor/workflow.md` (verification tiers, command contract, docs sync)
- `conductor/tech-stack.md` (quality tooling and dependency policy)
- `README.md`, `docs/deployment.md`, `docs/art/`, `docs/audio/`, `docs/content-schema.md`
- `.github/workflows/ci.yml`
- `tools/assets/validate-assets.ts`, `tools/content/validate-books.ts` (CLI/API patterns to mirror)
- RM-4/RM-5 archive notes on manual docs link checks; recent CI annotations on `pnpm/action-setup@v4`
