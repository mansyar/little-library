# Clean up Conductor agent allowlists and synchronize product documentation with the delivered reader - Specification

> Requirements are stable. Once an `FR`, `NFR`, or `AC` ID is approved, do not
> renumber it. If a requirement is removed, mark it `Withdrawn` instead of
> deleting it.

## Overview

A small repository-maintenance chore that finishes the OpenCode Conductor host setup by filling the phase and reviewer shell allowlists, and synchronizes the product source-of-truth docs with the reader behavior and production vertical slice already delivered through RM-9 to RM-12. Local operational cleanup (tower ledger migration, pruning merged local branches, and removing the stale untracked track directory) is handled separately by the control tower outside this track's branch.

## Problem / Motivation

`conductor-status --doctor` still reports two `host_opencode` errors because `.opencode/agents/conductor-phase.md` retains its `PROJECT COMMANDS` marker block and `.opencode/agents/conductor-reviewer.md` retains its `PROJECT CHECKS` marker block. On a standalone OpenCode host those blocks would leave the phase executor and reviewer without the project's pnpm shell permissions. Separately, RM-12 review finding F4 records that `conductor/product.md` and `conductor/product-guidelines.md` still describe the 32-part kit and placeholder-only shell even though the 36-part kit, narration/read-along, motion/calm mode, tap hotspots, and production Page 3 vertical slice are delivered. Leaving both unresolved perpetuates misleading setup diagnostics and stale product documentation.

## Goals & Success Metrics

- **Goal:** Clear the resolvable OpenCode host setup diagnostics without weakening the agent security posture. The documented legacy scaffold no-PR archive drift remains an accepted exception.
- **Metric:** `.opencode/agents/conductor-phase.md` and `.opencode/agents/conductor-reviewer.md` contain no marker-block comments, remain valid frontmatter-configured agent definitions with default-deny permissions and no blanket shell allow, and `conductor-status --doctor` emits no `host_opencode` marker errors.
- **Goal:** Resolve RM-12 review debt F4 by making the product source docs accurately reflect the delivered reader.
- **Metric:** `conductor/product.md` and `conductor/product-guidelines.md` record the 36-part kit, delivered RM-9 to RM-12 behavior including the production Page 3 slice, and the remaining RM-13 art, RM-16 offline narration precache, and human voice-approval scope; `pnpm verify` passes.

## Scope

### In Scope

- Replace the `PROJECT COMMANDS` marker block in `.opencode/agents/conductor-phase.md` with explicit per-command `shell` allow rules for the repository's configured, non-long-running pnpm commands, using the workflow configuration and plan verification commands as the source of truth.
- Replace the `PROJECT CHECKS` marker block in `.opencode/agents/conductor-reviewer.md` with explicit read-only check-command allow rules for the reviewer.
- Synchronize `conductor/product.md` and `conductor/product-guidelines.md` with the delivered RM-9 narration/read-along, RM-10 motion/parallax/calm mode, RM-11 tap-to-discover hotspots, RM-12 production Page 3 vertical slice, current 36-part kit inventory, and remaining placeholder/future-track scope.
- Verify formatting, docs, agent diagnostics, and the standard repository gate; record evidence in the track verification folder.

### Out of Scope

- Local operational cleanup performed by the control tower outside the branch: tower ledger v1-to-v2 migration, pruning merged local branches, and removing the stale untracked empty track directory. These must not appear in the branch diff.
- Fabricating or altering archived metadata to clear the legacy scaffold no-PR drift (`pr_url: null` remains a documented historical exception).
- App/runtime code, story content, production art, narration audio, dependency, storage, precache, CI, or workflow-config changes.
- Expanding product scope or pre-approving RM-13 production art, RM-16 offline narration precaching, or final narration voice selection.

## Functional Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | Replace the `PROJECT COMMANDS` marker block in `.opencode/agents/conductor-phase.md` with one explicit `shell` allow rule per configured non-long-running repository pnpm command needed by phases (including setup, format, lint, typecheck, unit/coverage/E2E/visual tests, asset/content/docs validation, canonical SVG/gallery/inline-scene tooling, build, `pnpm verify`, and `pnpm verify:full`), retaining default-deny rules and avoiding a blanket `shell: allow` or long-running dev/watch/preview loops. | must |
| FR-2 | Replace the `PROJECT CHECKS` marker block in `.opencode/agents/conductor-reviewer.md` with explicit read-only `shell` allow rules for the configured check commands (test, coverage, lint, format check, typecheck, build), retaining the read-only default-deny posture and setting no edit or write allowances. | must |
| FR-3 | Synchronize `conductor/product.md` and `conductor/product-guidelines.md` with the delivered state: the 36-part Sunny Meadow kit (9 characters, 16 props/landmarks, 11 layers/lighting primitives including the four Page 3 props), delivered RM-9 narration/read-along, RM-10 motion/parallax/calm mode, RM-11 tap-to-discover hotspots, RM-12 production Page 3 inline scene with rig/calm/hotspot wiring, remaining placeholder library/cover/end and Story Pages 1-2 and 4-8, RM-13 final-art approval, RM-16 online/offline narration precache scope, and pending human voice approval. | must |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | Minimal, non-functional documentation/configuration change: no app/runtime/story/content/dependency/storage/precache/CI changes; archived history remains intact. |
| NFR-2 | Repository gates remain green and deterministic: agent YAML frontmatter stays valid, no marker-block comments remain, no blanket shell allow is introduced, and `pnpm verify` passes (format, lint, typecheck, tests, coverage, assets, content, docs, build). |

## Acceptance Criteria

| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | `.opencode/agents/conductor-phase.md` no longer contains the `PROJECT COMMANDS` marker block; it contains explicit per-command allow rules covering the configured phase pnpm commands including `pnpm verify` and `pnpm verify:full`, preserves default-deny frontmatter and the template version comment, and `conductor-status --doctor` emits no marker-block error for it. | FR-1, NFR-2 |
| AC-2 | `.opencode/agents/conductor-reviewer.md` no longer contains the `PROJECT CHECKS` marker block; it contains explicit read-only check-command allow rules, preserves its read-only default-deny frontmatter and template version comment, and `conductor-status --doctor` emits no marker-block error for it. | FR-2, NFR-2 |
| AC-3 | `conductor/product.md` and `conductor/product-guidelines.md` accurately state the 36-part kit, delivered RM-9 to RM-12 behavior including production Page 3, and remaining RM-13/RM-16/voice-approval placeholders and future work; no stale 32-part or "placeholder-only/no production kit imports" contradiction remains. | FR-3, NFR-1 |
| AC-4 | `pnpm verify` passes and the branch diff is limited to `.opencode/agents/*.md`, `conductor/product.md`, `conductor/product-guidelines.md`, and track artifacts; no app/runtime/content/dependency/storage/precache/CI changes or local-only cleanup files are included. | NFR-1, NFR-2 |

## Edge Cases

- `.oxfmtrc.json` ignores `.opencode/agents/**`, so the agent markdown/frontmatter is not reformatted automatically; keep the YAML frontmatter valid and the existing template version comment intact manually.
- The phase allowlist must cover both bare and argument-bearing commands (`pnpm verify *` matches `pnpm verify` and `pnpm verify -- ...`); include `pnpm verify:full` because UI/scene/audio/asset phases use it even though it is not in the minimal workflow commands map.
- Do not add `pnpm dev`, `pnpm preview`, or watch loops to the phase allowlist; these are interactive/long-running and not phase verification commands.
- `conductor-status --doctor` will still report the documented legacy `20261215-scaffold-pwa-foundation` no-PR archive drift; that exception must remain untouched.
- Product docs must preserve the still-pending human narration voice approval, RM-16 offline narration precache deferral, and RM-13 whole-book final art approval; do not imply those are complete.
- Local cleanup (ledger migration, stale local branches, untracked empty directory) is performed outside this worktree and must not create branch changes.

## Dependencies

- **Tracks:** none
- **External:** none (uses local repo docs and the conductor-setup/status skill guidance; no network access)

## Open Questions & Assumptions

- **Assumption:** Explicit user approval for editing `conductor/product.md` and `conductor/product-guidelines.md` is granted by selecting this debt-cleanup scope; only stale facts are synchronized to the already-delivered state, with no new product decisions.
- **Assumption:** The OpenCode agent allowlists should follow the conductor-setup guidance (read workflow commands and add one rule per command) and retain default deny; no blanket shell rule is acceptable.
- **Assumption:** Local tower/ledger/branch/directory cleanup is operational state handled separately by the control tower and excluded from the track branch diff.

## References

- `conductor/workflow.md` Workflow Config and Development Commands
- `.opencode/agents/conductor-phase.md`, `.opencode/agents/conductor-reviewer.md`
- `conductor/product.md`, `conductor/product-guidelines.md`
- `conductor/archive/20261217-vertical-slice-production-spread/review.md` finding F4
- `conductor/archive/20261217-conductor-hygiene-cleanup/spec.md` accepted marker-block exceptions
- `conductor/status` doctor output from the 2026-12-18 `/next-track` analysis
