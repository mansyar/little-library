## Summary

Replaces the inline SVG production art with a painted/hybrid gouache-and-paper-cut illustration pipeline across all 11 reader views (library nook, cover, Story Pages 1–8, end), backed by a strict versioned art manifest, deterministic `sharp` WebP optimizer/validator, hybrid gentle motion with Calm/reduced-motion freeze, painted hotspot anchors, an offline-precached 11-WebP runtime set, and a deterministic review pack for the human final-art approval gate. The legacy modular SVG production kit, scene recipes/schemas/rigs, inline scenes, gallery, tools, tests and docs are fully retired.

## Track

- **ID:** `20261220-painted-book-art-rework`
- **Type:** `feature`
- **Spec:** [`conductor/archive/20261220-painted-book-art-rework/spec.md`](conductor/archive/20261220-painted-book-art-rework/spec.md)
- **Plan:** [`conductor/archive/20261220-painted-book-art-rework/plan.md`](conductor/archive/20261220-painted-book-art-rework/plan.md)
- **Review:** [`conductor/archive/20261220-painted-book-art-rework/review.md`](conductor/archive/20261220-painted-book-art-rework/review.md)

## What happened

| Phase | Goal | Result | Checkpoint | Notes |
| --- | --- | --- | --- | --- |
| 1: Painted Pipeline Foundation and Page 3 Vertical Slice | Manifest schema/loader, optimizer/validator, hybrid painted stage/motion, Page 3 anchor, review-render scaffold | verified | `6c5f4b6` | Exact-pinned `sharp` `0.35.6`; 1600×1000 PNG master + 133,622-byte WebP; legacy views untouched until Phase 2 |
| 2: All 11 Production Spreads, Cover Refinement, and Human Art Approval | All 11 painted spreads, anchors/overlays/provenance, painted library/card, cover panel safe zone, review pack | verified | `2286c44` | 11 WebPs total 1,819,264 bytes (max 189,494 ≤ 450 KB); cover panel clear of Tortoise/Hare at 1280×800 & 1024×768; 79-artifact review pack; human final-art approval pending at merge gate |
| 3: Retire SVG Pipeline, PWA Precache, Tests, Docs, and Licence Ledger | Remove legacy SVG pipeline/inline scenes, precache painted WebPs, modernize tests/E2E/a11y/visual baselines, docs/provenance/ledger | verified | `8dd771e` | `index.html` 0.66 kB; Workbox precache 25 entries (~2,243.88 KiB) incl. all 11 painted WebPs; 332 E2E passed (axe clean, offline deep links), 28 visual; provenances/ledger synced with zero external links |
| R1: Review Fixes | Resolve round-1 findings F1–F5 | verified | `adfd93e` | Fallback motion teardown; Page 4 anchor on oak canopy + displacement guard; contact-sheet escaping; duplicate wrapper attr; doc/ledger wording; refreshed Page 4 baselines/review pack |
| R2: Review Fixes (trivial) | Resolve round-2 finding F6 | verified | `fa870ac` | E2E fallback `playState` assertion now maps states inside the browser so the zero-running-animations check is non-vacuous |

## Requirements

- [x] `FR-1` — All 11 reader views render painted art from the story art manifest (tests: `tests/unit/painted-views.test.ts`, `tests/e2e/reader-painted-views.spec.ts`)
- [x] `FR-2` — Versioned typed fail-closed art manifest with dimensions, masters, anchors, overlays, per-scene provenance (tests: `tests/unit/painted-art-manifest.test.ts`, `painted-art-assets.test.ts`)
- [x] `FR-3` — Deterministic WebP optimizer with check-mode parity (`tools/assets/optimize-painted-art.ts`, `pnpm optimize:art:check` in `pnpm verify`)
- [x] `FR-4` — Full-bleed slice-equivalent painted stage, eager load, calm token/paper fallback; fallback stops motion (`PaintedStage.svelte`, `tests/unit/painted-stage.test.ts`, `reader-painted-views.spec.ts`)
- [x] `FR-5` — Overscan drift, clamped pointer parallax, overlay presets; Calm/reduced-motion freeze (`painted-motion.ts`, `tests/e2e/reader-motion.spec.ts`)
- [x] `FR-6` — All 8 hotspots visibly painted, manifest-anchored, pointer/keyboard operable, panel avoidance, calm behavior (`tests/unit/painted-hotspot.test.ts`, `reader-accessibility.spec.ts`)
- [x] `FR-7` — Painted cover left safe zone + refined panel keeps Tortoise/Hare visible and controls AA-legible at 1280×800 & 1024×768 (`tests/e2e/painted-cover.spec.ts`, Chromium + WebKit)
- [x] `FR-8` — Painted library nook and painted cover card (`tests/unit/painted-views.test.ts`, `reader-painted-views.spec.ts`)
- [x] `FR-9` — Legacy SVG production kit/scenes/rigs/inline templates/tools/scripts/tests/docs retired, no dead references (`tests/unit/reader-shell-discipline.test.ts`, `deploy-artifacts.spec.ts`)
- [x] `FR-10` — All 11 painted WebPs precached offline; audio precache untouched (RM-16 deferred) (`vite.config.ts`, `tests/e2e/pwa.spec.ts`, `deploy-artifacts.spec.ts`)
- [x] `FR-11` — Provenance in manifest, docs and `/grown-ups` ledger; accurate build-time AI disclosure, no external links (`tests/unit/grown-ups-data.test.ts`, `docs/art/painted-art.md`)
- [x] `FR-12` — Contact sheet + 76 deterministic 1280×800/1024×768 review renders incl. calm/hotspot states under track verification (`pnpm build && pnpm review:art`)
- [x] `FR-13` — Unit/integration/E2E/a11y/visual/PWA tests and docs updated; coverage ≥ 80% on changed code
- [x] `NFR-1` — WebPs ≤ 450 KB each and ≤ 4.5 MB total (1,819,264 bytes total); explicit 1600×1000 dimensions
- [x] `NFR-2` — Decorative art hidden from AT; axe zero critical/serious; AA contrast; Calm freeze verified
- [x] `NFR-3` — Chromium + WebKit/iPad Safari WebP; 1280×800/1024×768 primary; 390×844 phone best-effort no clipping
- [x] `NFR-4` — Optimizer/validator deterministic fail-closed; build-time-only AI generation; no runtime AI calls
- [x] `NFR-5` — `pnpm verify:full` passes; no dead legacy SVG pipeline imports/assets/scripts/docs
- [x] `NFR-6` — No analytics; grown-ups ledger zero external links; accurate AI provenance disclosure
- [x] `AC-1`..`AC-11`, `AC-13` — verified in phase/integrated evidence
- [x] `AC-12` — Review pack generated + committed; **human final-art approval pending at the tower merge gate** (per RM-13 precedent; see `verification/phase-2.md` preview steps and `verification/review-renders/`)

## Verification

All layers passed by the primary on the final tree (`pnpm verify:full` exit 0, recorded in `conductor/archive/20261220-painted-book-art-rework/verification/phase-R2.md` and `integrated.md`).

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| static (format/lint/typecheck) | `pnpm format:check && pnpm lint && pnpm check` | pass | `verification/phase-R2.md` (188 files, oxlint 0 errors, svelte-check 0/0) |
| unit + coverage | `pnpm test:coverage` | pass | 36 files / 567 tests; coverage 90.6% stmts / 85.38% branches / 90.37% funcs / 90.7% lines |
| asset | `pnpm validate:assets && pnpm optimize:art:check` | pass | 8/8 checks OK; 11/11 painted WebPs byte-identical to masters (1,819,264 bytes) |
| content | `pnpm validate:content` | pass | 1 story manifest validated |
| docs | `pnpm check:docs` | pass | 33 files, 342 internal links, 0 issues |
| build | `pnpm build` | pass | `index.html` 0.66 kB, JS 98.07 kB gzip, CSS 7.41 kB gzip, Workbox precache 25 entries / 2,243.83 KiB |
| e2e + a11y | `pnpm test:e2e` | pass | Chromium + WebKit 336 tests: 332 passed, 4 expected WebKit skips, 0 failed; axe 0 serious/critical; offline painted deep links |
| visual | `pnpm test:visual` | pass | 28/28 against 42 refreshed painted baselines |
| full gate | `pnpm verify:full` | pass | `verification/phase-R2.md`, `verification/integrated.md` |

## Media

Captured against `fa870ac` at 1280×800 (calm mode) in the production preview:

- Library painted nook + painted book card:

  ![Library painted nook and painted book card](https://github.com/user-attachments/assets/c364c5b3-e1a5-455c-be98-c41473397508)

- Painted cover with refined left-safe-zone panel:

  ![Painted cover with safe-zone panel](https://github.com/user-attachments/assets/f666856f-cbf8-4e72-939d-839bb14fcf3a)

- Story Page 1 painted spread with butterfly cue:

  ![Story Page 1 painted spread](https://github.com/user-attachments/assets/fded3a91-84e4-42eb-b9a0-48801372165b)

- Story Page 4 painted spread with hotspot activated on the oak canopy above Hare:

  ![Story Page 4 hotspot activated above Hare](https://github.com/user-attachments/assets/d087f62a-b03d-4b03-a254-4885a60972ce)

- End page golden-hour painted spread:

  ![End page painted spread](https://github.com/user-attachments/assets/72b2375a-292f-4486-8e44-0ae546364408)

## Review

- **Verdict:** `PASS`
- **Rounds:** 2
- **Fixed:** 6 findings (F1–F5 in R1; F6 in R2)
- **Accepted/deferred:** 0 (human final-art approval pending at merge gate)

## Deviations and risks

- **Art generation provenance:** approved Story Page 3 and Page 7 spike anchors were produced with the Antigravity image-generator (Nano Banana Gemini image model); the recomposed Cover (to guarantee a clean left safe zone) and remaining 8 views were produced at build time with local Qwen-Image 2.1 (GGUF via ComfyUI) using the approved Page 3 painting as style reference. This deviates from the spec assumption of Antigravity for all art and is disclosed accurately in `art.json` per-scene provenance, docs, `/grown-ups` ledger and Conductor product/tech-stack docs. No runtime AI calls; no external links.
- **Final-art approval (AC-12):** agent review verdicts are recorded and the 79-artifact review pack (contact sheet + 76 WebP renders + manifest) is committed under `conductor/archive/20261220-painted-book-art-rework/verification/review-renders/`; human final-art approval must be recorded at the merge gate before merge. Noted for human review: Page 2/Page 6 4:3 right-edge crop observations and library card portrait crop (see `verification/phase-2.md`).
- **Review-artifact determinism note:** `pnpm review:art` hotspot-activated captures can vary byte-wise due to pointer-parallax timing after programmatic clicks (pre-existing behavior); regenerated pack artifacts are committed consistently.
- **Lockfile/tooling:** exact-pinned dev-only `sharp` `0.35.6` added (Apache-2.0); retired `svgo` removed; WebPs deterministic with `pnpm optimize:art:check` in `pnpm verify`.

## Follow-ups

- Human final-art approval at the tower merge gate (AC-12); optional future follow-ups: offline narration/audio precaching (RM-16), WCAG 2.2 AA audit (RM-17), and making `pnpm review:art` hotspot captures byte-deterministic.

## Rollback

```bash
# Merge commit (replace with the merge commit SHA)
git revert --no-edit -m 1 <merge-commit>
```

No data migration or feature flags are involved. Reverting restores the prior inline SVG production scenes, `index.html`, and legacy kit assets; painted masters/WebPs and review renders are additive assets and may remain harmlessly on disk if a partial revert is needed.
