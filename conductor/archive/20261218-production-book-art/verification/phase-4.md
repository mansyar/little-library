# Phase 4 evidence — review renders, fidelity review, docs sync (track `20261218-production-book-art`)

- **Phase:** 4 (final phase) — tasks P4.T1–P4.T4
- **Branch:** `t3/production-book-art` (already checked out; no branch switch, push, merge or reset performed)
- **Phase base:** `37cfe3c` (Phase 3 gate green end-to-end; see `phase-3.md`)
- **Date:** 2026-12-18
- **Evidence commits:** `a3cd45d` feat(assets): add deterministic production review renders; `81619ac` docs(verification): record per-view fidelity review for production art; `8d47a4b` docs: sync production book art status across guides and notes; `a674c6e` test(docs): assert production art commands, artifacts, and approval status; plus this evidence commit.

## P4.T1 — Deterministic review renders and contact sheet (done, `a3cd45d`)

- Extended `tools/assets/render-art-plates.ts` (in touches) with a `--review-renders` mode. Existing plate behaviour is unchanged: `node tools/assets/render-art-plates.ts` still renders the five reference plates, and `listPlateFiles`/`renderArtPlates` exports are preserved.
- The new mode serves the built `dist/` app from a local ephemeral static server (SPA fallback, traversal-guarded), captures with Playwright Chromium at 1280×800 (`reducedMotion: no-preference` for normal, `reduce` for calm, service workers blocked), waits for fonts, freezes motion at rest, and — for activated captures — freezes hotspot timers and clicks the native hotspot button before screenshotting. It asserts one production scene per expected `sceneKey` (Library expects both library and cover scenes) and fails loudly otherwise.
- Stable plan order (40 renders): normal rest for library, cover, pages 1–8, end and not-found; normal activated for pages 1–8; calm rest; calm activated. Committed artifacts under `verification/review-renders/`: the 40 PNGs, `contact-sheet.html` and `contact-sheet.png` (42 files). Generation output began `Rendered 42 review render(s):`.
- Regeneration command (documented in README, reader shell, style bible, asset conventions, art kit, product and tech notes): `pnpm build && node tools/assets/render-art-plates.ts --review-renders`. Output is written only under track verification — never into `dist/` or the PWA precache (the tool serves `dist/` read-only; the final gate's precache assertions cover this).
- PR preview steps for a human approver are documented in `fidelity-review.md` §4 (committed renders/contact sheet on the PR, plus local `pnpm build` + `vite preview` walkthrough of every route with hotspots and calm on/off).

## P4.T2 — Per-view fidelity review (done, `81619ac`)

- Record: `verification/fidelity-review.md`, based on actually inspecting the committed renders full-size (all normal-rest and normal-activated views, calm samples, and the contact sheet as a whole) against the fidelity checklist dimensions 1–12 and the style-bible beat maps.
- Verdict: **Approve with documented deviations D1–D4** — panel occlusions at 1280×800 noted for the human approver (D1 cover Tortoise behind the title panel; D2 Page 4 cue glow at the panel edge, still legible; D3 Page 8 Tortoise mostly behind the panel; D4 End Tortoise occluded by the moral panel). No must-pass blocker found (contrast pairs validator-enforced, every cue visible/≥64 px/captioned, calm equivalents present, no scripts/rasters/external resources, meaning never colour-only).
- **Final art approval: pending human approval at the merge gate.** Nothing in this phase merges the track; a human must explicitly approve the final art (and confirm or send back D1–D4).

## P4.T3 — Docs sync (done, `8d47a4b`)

Synchronized to whole-book production delivery across `docs/art/style-bible.md`, `docs/art/fidelity-checklist.md`, `docs/art/asset-conventions.md`, `docs/art/art-kit.md`, `docs/reader-shell.md`, `README.md`, `conductor/product.md`, `conductor/product-guidelines.md` and `conductor/tech-stack.md`:

- Production coverage: all 11 scenes (library, cover, Pages 1–8, end) inline via per-scene templates/metadata with `${sceneKey}--`-scoped SVG ids; Story Page 3 retained as the first/largest exemplar.
- Budgets (Phase 3 measured): JS 311.13 kB raw / 87.53 KB gzip, CSS 32.87 kB raw / 6.30 KB gzip, `index.html` 1,693,539 bytes including 1,548,013 bytes of inline scenes, per-scene ≤600 KB / ≤1,500 elements / ≤6 animated placements / ≤1 concurrently animated group, precache exactly 14 entries (2,068.36 KiB).
- Fallbacks: not-found remains a simple HTML/typographic fallback with no production scene; stories/views without a production recipe keep the safe fallback stages.
- Commands: `pnpm build:production-scene` / `pnpm check:production-scene`, `pnpm optimize:assets(:check)`, `pnpm gallery:assets`, `pnpm validate:assets`, review-render regeneration, and `pnpm verify:full`.
- Approval/residual: final art approval pending human approval at the merge gate (RM-13); narration voice approval pending human listening; RM-16 offline narration precaching deferred; backend/accounts/multi-book management out of scope.
- `pnpm check:docs` after the sync: `Docs check passed: files checked 29, links checked 204, issues 0.`

## P4.T4 — Docs assertions (done, `a674c6e`)

- `tests/unit/check-docs.test.ts` gained a `production book art documentation` suite (3 tests) anchored to exact commands (`node tools/assets/render-art-plates.ts --review-renders`, `pnpm build:production-scene`, `pnpm check:production-scene`), committed artifact paths and non-empty sizes (contact sheet HTML/PNG and representative per-view renders), scene keys, budget figures, fallback rules, the approval phrase across README/reader-shell/style-bible/product/product-guidelines/tech-stack, fidelity deviations D1–D4, and residual RM-16/voice-approval scope — plus negative assertions against the stale Page-3-only figures (607.21 KiB, 86.44 KB gzip). No brittle prose snapshots.
- Focused run after one fix retry (assertion initially anchored to README for commands README does not carry; re-anchored to reader-shell/art-kit): `pnpm exec vitest run tests/unit/check-docs.test.ts` — 25 passed.

## In-scope-adjacent change recorded (not modified)

Commit `0d68b32` `chore(test): Cap E2E workers at 2 and disable local traces` changed `playwright.config.ts`: `workers: process.env.CI ? 2 : 2` (workers capped at 2 in both modes) and `trace: process.env.CI ? 'retain-on-failure' : 'off'`. This `playwright.config.ts` change is in-scope-adjacent for this track, was **not** modified in Phase 4, and is recorded here for the PR summary.

## Verification

- Command: `pnpm verify:full` (synchronous, foreground, against the final committed tree).
- Attempts: attempt 1 failed `format:check` on `README.md` (fixed by formatting, `6c9d011`); attempt 2 failed lint `vitest(valid-expect)` on two-argument `expect` calls in the new docs assertions (fixed by single-argument expects, `a53bfe2`; focused test 25 passed and lint clean apart from pre-existing warnings). Final run exit code **0**: format check, lint (pre-existing warnings only), svelte-check 0 errors, unit tests 593 passed (34 files, coverage gate green), `pnpm validate:assets` 8/8, production-scene freshness fresh for all 11 scenes, content validation passed, `pnpm check:docs` passed (29 files, 204 links, 0 issues), build JS 311.13 kB raw / 87.53 KB gzip and CSS 32.87 kB raw / 6.30 KB gzip with a 14-entry precache (2,068.36 KiB), E2E 361 passed + 3 skipped (Chromium + WebKit), visual 26 passed.
- This evidence file lives under `conductor/tracks/**`, which the docs checker excludes; the gate above ran against the code-complete committed tree (`a53bfe2`), and this result-recording commit touches only this evidence file.
