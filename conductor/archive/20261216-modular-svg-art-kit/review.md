# Review: Build the modular SVG art kit, asset validate/optimize tools, and kit gallery

- **Track:** `20261216-modular-svg-art-kit`
- **Type:** `feature`
- **Branch:** `feat/20261216-modular-svg-art-kit`
- **Range:** `18d3f5fd092eede2e30e5555be1467659e15a5f4..4805eab6c388347b126cfd9f29b0864e7cac670a`
- **Date:** `2026-12-16`
- **Verdict:** `PASS`

## Summary

The track delivers the strict kit catalog schema, the complete 32-part `tortoise-and-hare` SVG kit, the preservation-safe SVGO optimizer, the extended `art-kit` asset validator, the deterministic offline docs gallery, Chromium + WebKit Playwright coverage, and the documentation sync. Round 1 found no Critical or High findings and recorded three Medium/Low findings: ART-1 (internal SVG IDs duplicated/unprefixed and unchecked by the validator), ART-2 (validator missed CSS named colors and some pure-black forms), and ART-3 (nine broken relative links in the track spec). Phase R1 fixed all three at commit `6060605` with regression tests; a fresh read-only round 2 delta re-review returned **PASS** with 0 remaining Critical/High/Medium/Low findings.

## Verification

Integration freshness: `verification/integrated.md` records `pnpm verify:full` passing at checkpoint `8932576`; no non-conductor diff exists between `8932576` and the review head, so the verified check results are reused.

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| test | `pnpm verify:full` | pass | `verification/integrated.md` (174 unit tests; 102 e2e passed / 2 skipped; 1 visual passed) |
| coverage | `pnpm test:coverage` | pass | 93.86% statements, 88.02% branches, 98.47% functions, 93.94% lines (≥80 gate) |
| lint | `pnpm lint` | pass | oxlint clean |
| format | `pnpm format:check` | pass | 117 files formatted |
| typecheck | `pnpm check` | pass | svelte-check 0 errors / 0 warnings |
| validate | `pnpm validate:assets` | pass | 8/8 checks OK including `art-kit`; content 1 story |
| build | `pnpm build` | pass | unchanged app bundle/precache; kit/gallery absent from `dist/` and `sw.js` |
| e2e / visual | `pnpm test:e2e`, `pnpm test:visual` | pass | Chromium + WebKit; existing Chromium baseline untouched |
| review fix (Phase R1) | `pnpm verify:full` at `6060605`, `pnpm optimize:assets:check`, Markdown link check | pass | `verification/phase-R1.md`: 176 unit tests, 102 e2e passed / 2 skipped, visual 1 passed, 8/8 asset checks, 0 broken links in 35 non-archived Markdown files |

## Requirements

| ID | Implemented by | Verified by | Status |
| --- | --- | --- | --- |
| FR-1 | P1.T1, P1.T2 | `src/lib/art/kit-schema.ts`, `tests/unit/art-kit-schema.test.ts` | covered |
| FR-2 | P2.T1–P2.T5, P4.T1 | `kit.json` + 32 canonical SVGs, `art-kit` validator checks, `tests/unit/validate-assets.test.ts` | covered |
| FR-3 | P2.T1–P2.T4, P4.T1, R1.T1 | `art-kit` safety/token/budget checks incl. named-color and expanded pure-black rejection; 13 SVGs re-prefixed | covered |
| FR-4 | P4.T1, R1.T1 | `kitCheck` wired as `art-kit`, 8/8 checks, negative tests incl. internal-ID prefix/uniqueness | covered |
| FR-5 | P3.T1, P3.T2 | exact `svgo@4.1.0`, `tools/assets/optimize-svg.ts`, `tests/unit/optimize-svg.test.ts`, canonicalization check | covered |
| FR-6 | P4.T2 | `tools/assets/build-kit-gallery.ts`, `docs/art/gallery/{index.html,gallery.css}`, `tests/unit/art-kit-gallery.test.ts`, `tests/e2e/art-kit.spec.ts` | covered |
| FR-7 | P5.T1, P5.T2, R1.T3 | `docs/art/{art-kit,asset-conventions,style-bible}.md`, `README.md`, licence/conductor docs; spec links fixed and link check clean | covered |
| FR-8 | P4.T3, P5.T2 | unit suites, `tests/e2e/art-kit.spec.ts`, `pnpm verify:full` | covered |
| NFR-1 | P1–P5 | deterministic LF outputs/offline tooling/gallery, integrated gate | covered |
| NFR-2 | P2, P4.T1 | budgets validated: total 216,136 bytes (<2 MB), per-SVG limits, no heavy filters/rasters | covered |
| NFR-3 | P3.T1, P4.T1, P4.T3 | only devDependency `svgo`; app build/precache unchanged; non-shipping e2e assertions | covered |
| NFR-4 | P2, P4.T2, P4.T3 | gallery semantic landmarks/headings, native controls, focus, token contrast, accessible summaries, e2e | covered |
| NFR-5 | P1–P5 | strict TS/oxlint/oxfmt clean, 174 unit tests, exact svgo pin + licence ledger | covered |
| NFR-6 | P2, P4, P5 | `kit.json` single source of truth for validator/gallery/optimizer; docs updated | covered |
| NFR-7 | P3, P4, P5, R1.T1 | fail-closed errors/escaping/optimizer precompute; unique prefixed internal SVG IDs enforced | covered |
| AC-1 | P1.T1, P1.T2 | schema fixtures/tests, pure module | covered |
| AC-2 | P2, P4.T1, R1.T1 | 32-part catalog + SVGs validated, unique IDs, no orphans/missing/extra | covered |
| AC-3 | P4.T1, R1.T1 | validator negative cases incl. named-color/pure-black hardening + render checks | covered |
| AC-4 | P4.T1 | `validate:assets` 8/8, canonical/gallery freshness negative tests | covered |
| AC-5 | P3.T1, P3.T2 | optimizer write/check/idempotence/all-or-nothing tests; canonical kit | covered |
| AC-6 | P4.T2, P4.T3 | deterministic gallery, escaping tests, file:// Chromium + WebKit e2e | covered |
| AC-7 | P5.T1, P5.T2, R1.T3 | docs synced; spec links fixed; repo-wide non-archive link check 0 broken | covered |
| AC-8 | P4.T3, P5.T2 | 70 art-kit e2e tests, full gate pass, visual baseline untouched | covered |

## Findings

### Critical

- none

### High

- none

### Medium

- **ART-1 — Duplicate and unprefixed internal SVG IDs; validator never checks them**
  - **Status:** Resolved in Phase R1 (`6060605`); confirmed in round 2 re-review. All 120 internal IDs across 32 SVGs are unique and part-prefixed; validator and tests enforce it.
  - **File:** `src/lib/art/kits/tortoise-and-hare/characters/char-rabbit-tall.svg:1`, `.../characters/char-rabbit-small.svg:1`; `.../layers/layer-*.svg:1`; `tools/assets/validate-assets.ts:895-1248`
  - **What:** Both rabbit masters define `char-rabbit-grain`; eleven layer patterns use unprefixed IDs (`sky-morning-grain`, `fg-left-grain`, etc.); gallery inlines all SVGs so duplicate DOM IDs make `url(#...)` ambiguous. Validator has no internal-ID prefix/uniqueness check.
  - **Why:** Duplicate IDs can resolve to the wrong pattern when inlined, and unprefixed IDs contradict documented convention/NFR-7 fail-closed uniqueness.
  - **Fix:** Rename rabbit patterns to `<part-id>-grain` and layer patterns to `<part-id>-grain` in generators/masters, re-optimize/regenerate gallery; add validator checks for internal ID prefix and within/across-SVG uniqueness plus negative tests and gallery DOM-ID uniqueness e2e assertion.
  - **Requirement:** NFR-7, FR-4, asset-conventions §3.2
  - **Test gap:** No tests for duplicate/unprefixed SVG IDs or gallery DOM ID uniqueness.

- **ART-2 — Validator misses CSS named colors and some pure-black literals**
  - **Status:** Resolved in Phase R1 (`6060605`); confirmed in round 2 re-review. Validator rejects named CSS colors and expanded pure-black forms with safe-keyword allowlist; regression tests added.
  - **File:** `tools/assets/validate-assets.ts:960`, `tools/assets/validate-assets.ts:1024`
  - **What:** Pure-black regex misses `rgba(0,0,0,0.5)`, `rgb(0 0 0 / 50%)`, `hsl(0 0% 0%)`, 4/8-digit black hex and named `black`; raw-color regex misses named CSS colors such as `fill="red"`.
  - **Why:** Such literals pass the kit token/pure-black contract despite FR-3 requiring token-only colors and banning pure black.
  - **Fix:** Reject named CSS colors in color-bearing attributes/styles (allowing safe keywords/local refs), expand pure-black detection for rgba/hsl/alpha hex/black, and share or mirror logic in `checkReferencePlate` where practical; add negative tests.
  - **Requirement:** FR-3, AC-3, NFR-7
  - **Test gap:** No named-color, alpha-black, hsl-black, or 4/8-digit black hex tests.

### Low

- **ART-3 — Nine broken relative links in track spec; link check missed them**
  - **Status:** Resolved in Phase R1 (`6060605`); confirmed in round 2 re-review. Nine spec links corrected to `../../../`; git-tracked Markdown link check reports 0 broken in 35 non-archived files.
  - **File:** `conductor/tracks/20261216-modular-svg-art-kit/spec.md:116-122`
  - **What:** Nine links use `../../` from `conductor/tracks/<track>/`, resolving under `conductor/` instead of repo root (`docs/...`, `src/...`, `stories/...`, `tools/...`, `tests/...`).
  - **Why:** Broken references in the track spec violate AC-7 documentation link accuracy; the earlier manual link check did not include this file.
  - **Fix:** Change the nine targets to `../../../...`; rerun a repo-wide relative Markdown link check including `conductor/tracks/**` and record the corrected count.
  - **Requirement:** FR-7, AC-7
  - **Test gap:** No automated repo-wide Markdown link check; manual check scope omitted track spec.

## Overrides

- none

## Plan compliance

All phases 1–5 have `Result: verified`, checkpoints (`c3aecc9`, `45fd633`, `0b0d715`, `ea64020`, `8932576`) and evidence files `verification/phase-{1..5}.md`. All 14 plan tasks are implemented and checked. Final diff is within the union of phase `Touches` except the disclosed `.oxfmtrc.json` gallery ignore deviation and scoped non-shipping test matching. `verification/integrated.md` records the full-gate reuse at `4805eab` with only conductor diff since `8932576`.

## Out of scope

- Fixture/validator exact inventory pinned in `REQUIRED_KIT_PART_IDS` and documented inventory table means adding a part needs both plus catalog; inherent tension between FR-4 exact inventory and FR-7 inventory guidance, noted as debt.
- `svgo` transitive dev/build packages only; no runtime dependency or bundle impact.
- Gallery e2e toggles expression radios programmatically; native arrow-key radio behavior is browser-native and low risk.
- Masters' internal `<title>`/`<desc>` IDs and `role="img"` are not cross-checked against `aria-labelledby`; all 32 comply and non-empty title/desc is enforced.

## Debt

- No deferred findings; all three findings are addressed in Phase R1 review fixes.

## Doc sync

`none` — review fixes changed validator behavior and internal IDs already described by existing docs; track spec link targets were corrected in the Phase R1 fix commit `6060605`. Product/guideline docs required no post-review changes.

## History

| Round | Verdict | Critical | High | Medium | Low | Fixed |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | PASS WITH FINDINGS | 0 | 0 | 2 | 1 | 0 |
| 2 | PASS | 0 | 0 | 0 | 0 | 3 |
