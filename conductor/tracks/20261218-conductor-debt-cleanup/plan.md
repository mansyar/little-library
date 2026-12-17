# Clean up Conductor agent allowlists and synchronize product documentation with the delivered reader - Implementation Plan

> **Branch:** `chore/20261218-conductor-debt-cleanup`
> **Base:** `main` @ `6d709f1b3c1b396bb9dade2e9f6e436f94020d9b`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

## Phase 1: Conductor Setup Allowlists & Product Documentation Sync

- **Goal:** Clear the two OpenCode marker-block doctor errors by filling explicit phase/reviewer shell allowlists, and resolve RM-12 F4 by synchronizing the product source docs with the delivered RM-9 to RM-12 state.
- **Depends on:** none
- **Covers:** FR-1, FR-2, FR-3, NFR-1, NFR-2, AC-1, AC-2, AC-3, AC-4
- **Touches:** `.opencode/agents/**`, `conductor/product.md`, `conductor/product-guidelines.md`
- **Verification:** `pnpm verify`
- **Status:** verified

- [x] **P1.T1: Fill OpenCode Conductor agent shell allowlists** - covers: FR-1, FR-2
  - [x] **P1.T1.1:** In `.opencode/agents/conductor-phase.md`, replace the `PROJECT COMMANDS` marker block with explicit `shell` allow rules for each configured non-long-running pnpm command needed by phases (setup, format, lint, typecheck, unit/coverage/E2E/visual tests, asset/content/docs validation, SVG optimizer, gallery, inline production-scene build/check, build, `pnpm verify`, and `pnpm verify:full`), retaining default-deny rules and avoiding a blanket shell allow or dev/watch/preview loops.
  - [x] **P1.T1.2:** In `.opencode/agents/conductor-reviewer.md`, replace the `PROJECT CHECKS` marker block with explicit read-only `shell` allow rules for the configured check commands (test, coverage, lint, format check, typecheck, build), retaining read-only default-deny permissions.
  - [x] **P1.T1.3:** Validate both agent files' frontmatter/permission structure and confirm `conductor-status --doctor` no longer emits marker-block errors for either file.
- [x] **P1.T2: Synchronize product source docs with the delivered reader state** - covers: FR-3
  - [x] **P1.T2.1:** Update `conductor/product.md` to record the 36-part kit (9 characters, 16 props/landmarks, 11 layers/lighting primitives), delivered RM-9 narration/read-along, RM-10 motion/parallax/calm mode, RM-11 hotspots, RM-12 production Page 3 vertical slice, and remaining placeholder/RM-13/RM-16/voice-approval scope.
  - [x] **P1.T2.2:** Update `conductor/product-guidelines.md` to replace placeholder-only/production-art-planned statements and move delivered narration, motion/calm, hotspots, and production Page 3 slice behavior into the implemented sections while preserving remaining future scope accurately.
  - [x] **P1.T2.3:** Confirm no stale `32-part`, "placeholder-only", or "hotspots planned" contradictions remain, and `pnpm check:docs` plus `pnpm verify` pass.
