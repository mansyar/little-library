# Integrated verification — 20261218-production-book-art

- **Track:** 20261218-production-book-art — Produce the remaining spreads, cover, and end page to production fidelity and approve the final art
- **Branch:** `t3/production-book-art`
- **Base:** `693b14f` (origin/main at track start)
- **Head at integrated verification:** `35d671d` (phase 4 stamp; integrated doc committed on top)
- **Date:** 2026-12-18
- **Result:** PASS — primary (orchestrator) `pnpm verify:full` exit 0 after Phase 4; Phase 3 primary also exit 0 after fix round 1.

## Gate evidence (primary reruns, not executor claims)

| Gate | Command | Exit | Summary |
| --- | --- | --- | --- |
| Phase 1 | `pnpm verify` | 0 | format/lint/svelte-check, 585 unit tests, assets 8/8, production-scene freshness, content/docs/build |
| Phase 2 | `pnpm verify` | 0 | 590 unit tests, 11 scenes inline, JS 87.35 KB gzip / CSS 6.30 KB gzip |
| Phase 3 (initial) | `pnpm verify:full` | 1 | 8 real E2E failures found by primary (art-kit dist-leak strip regex non-global; reader-motion placeholder beam probes) — fixed in `8922fef` |
| Phase 3 (primary rerun) | `pnpm verify:full` | 0 | unit 590/590, E2E 361 passed + 3 skipped (Chromium+WebKit, 2 workers), visual 26/26 |
| Phase 4 (primary rerun) | `pnpm verify:full` | 0 | unit 593 passed, E2E 361 passed + 3 skipped, visual 26/26, assets 8/8, docs check 29 files/204 links |

## Acceptance criteria (spec AC-1..AC-10)

| AC | Criterion (short) | Evidence | Status |
| --- | --- | --- | --- |
| AC-1 | All 11 views production inline SVG, Page 3 preserved | `verification/phase-1.md`, `phase-2.md`; inline block in `index.html` (11 templates) | Pass |
| AC-2 | Budgets: ≤600 KB raw/scene, ≤1500 elements, ≤6 animated placements, ≤1 rig group | Per-scene table in `fidelity-review.md` §1.7; freshness + deploy-artifacts guards | Pass |
| AC-3 | JS ≤100 KB gzip, CSS ≤30 KB gzip; precache unchanged, no kit/gallery/narration | Build output Phase 3/4: JS 87.53 KB gzip, CSS 6.30 KB gzip, 14 precache entries | Pass |
| AC-4 | Hotspots/rig/parallax/calm/narration contracts preserved on all views | E2E suites (hotspots, motion, narration, accessibility) Chromium+WebKit green | Pass |
| AC-5 | Axe zero serious/critical | `reader-accessibility.spec.ts` in full gate | Pass |
| AC-6 | Deterministic review renders + contact sheet committed, outside bundles | `verification/review-renders/` (40 PNGs + contact sheet), regeneration command documented | Pass |
| AC-7 | Fidelity review recorded per view with deviations | `verification/fidelity-review.md` (D1–D4 panel occlusions for human approver) | Pass (agent) |
| AC-8 | Docs synced; doc-check assertions verify commands/artifacts | Phase 4 P4.T3/P4.T4; `check-docs` green | Pass |
| AC-9 | `pnpm verify:full` passes | Primary reruns above | Pass |
| AC-10 | Human final-art approval before merge | Pending human approval at tower merge gate (manual exception); PR carries contact sheet + preview steps | Pending (gate) |

## Budgets (measured, Phase 3/4)

- Inline scenes total: 1,548,013 bytes across 11 scenes in `index.html` (1,693,539 bytes built); Page 3 unchanged (174,644 raw bytes, 1,338 elements, 6 animated placements).
- Per-scene maxima all within 600 KB / 1,500 elements / 6 animated placements / rig concurrency 1 (table in `fidelity-review.md`).
- JS 87.53 KB gzip (≤100), CSS 6.30 KB gzip (≤30), precache 14 entries (no kit/gallery/narration additions).

## In-scope addition (direct user instruction via tower)

Commit `0d68b32`: `playwright.config.ts` caps E2E workers at 2 (`process.env.CI ? 2 : 2`) and makes trace conditional (`process.env.CI ? 'retain-on-failure' : 'off'`). Projects/webServer/behavior unchanged. Verified within the Phase 3/4 full gates (E2E reported "Running N tests using 2 workers").

## Deviations carried to review / human gate

- D1–D4 (fidelity-review.md): Tortoise occluded by HTML text panel at 1280×800 on Cover (D1), Page 8 (D3), End (D4); Page 4 cue at panel edge (D2). Agent verdict: approve with deviations; human approver accepts or requests nudge at merge gate.
- Phase squash skipped: `phase_guard` tool unavailable in this harness; per-phase commits retained (recorded in run file).
- Gallery regeneration (`docs/art/gallery/index.html`) in Phase 1, outside Touches, required by freshness validation.

## Post-review addendum (fix round 1)

Independent review verdict: **PASS** (`review.md`, round 1; findings F1–F10). Resolvable minors fixed in `9505f86`: sustained-zero ambient probe in `reader-motion.spec.ts` (F7), guarded `decodeURIComponent` + awaited `server.close()` in `render-art-plates.ts` (F10), baseline counts corrected to 40 total / 34 changed in `phase-3.md` (F8). F5/F6 accepted as latent debt; F9 accepted nit (load-bearing inline style); F1–F4 (D1–D4) reserved to the human approver. Orchestrator reran `pnpm verify:full` after the fix round: exit 0 (unit, E2E Chromium+WebKit, visual 26/26). Reviewer-tool deviation: native `conductor-reviewer` substituted for configured `antigravity:gemini-4-hydrogen` (T3 `delegate_task` unavailable — namespace absent); recorded in `review.md`.

## Human approval gate

Final art approval is pending human approval at the merge gate (tower). PR must include: contact-sheet/renders under `verification/review-renders/`, preview steps (`pnpm build && pnpm exec vite preview --host 127.0.0.1 --port 4173`), and deviations D1–D4.
