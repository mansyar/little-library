# Phase 3 Verification Report — Safe SVG Optimizer CLI and Canonical Kit

- **Track:** `20261216-modular-svg-art-kit`
- **Phase:** 3 — Safe SVG Optimizer CLI and Canonical Kit
- **Date:** 2026-12-16
- **Branch:** `feat/20261216-modular-svg-art-kit`
- **Base commit:** `3390c5d40114429c0d0f43444e6b313c8940876c`
- **Head commit:** `0b0d7153c84e9014afe125913edd09f6297cd447` (squashed phase commit)
- **Result:** verified

## Commands

| Command | Result | Notes |
| --- | --- | --- |
| `pnpm add -D -E svgo@4.1.0` | passed | Exact-pinned `svgo` 4.1.0 (MIT) added to `devDependencies`; lockfile updated. |
| `pnpm optimize:assets` | passed | First run: `Optimized 32 of 32 kit SVG(s).` Second run: `All 32 kit SVGs are already canonical.` (idempotent). |
| `node tools/assets/optimize-svg.ts --check` | passed | `All 32 kit SVGs are canonical.` Exit 0. |
| `pnpm exec vitest run tests/unit/optimize-svg.test.ts` | passed | 21 tests: preservation, determinism/LF, idempotence, unsafe input rejection, missing viewBox/malformed XML, write/check modes, all-or-nothing write failure, docs untouched, CLI argument handling. |
| `pnpm verify` | passed | `format:check` 113 files OK, `oxlint` clean, `svelte-check` 0 errors/0 warnings, 6 test files / 160 tests pass, `validate:assets` 7/7, `validate:content` 1 story, `vite build` unchanged with PWA precache 14 entries / 116.05 KiB. |

Coverage for the new optimizer (`tools/assets/optimize-svg.ts`): 92.3% statements, 81.57% branches, 100% functions, 94.91% lines. Global coverage: 93.13% statements, 87.61% branches, 97.95% functions, 93.36% lines.

## Acceptance criteria

| Criterion | Evidence |
| --- | --- |
| FR-5 / AC-5: exact-pinned `svgo` devDependency and licence ledger | `package.json` has `"svgo": "4.1.0"` (no caret/tilde), `pnpm-lock.yaml` updated, `docs/dependency-licenses.md` lists `svgo 4.1.0 dev / build MIT` and notes it is build/asset tooling not shipped in the app bundle. |
| Preservation-safe optimizer with write and `--check` modes | `tools/assets/optimize-svg.ts` exports `optimizeSvgSource`, `findKitSvgFiles`, `runOptimize`, `main`. Explicit SVGO plugin list (no `preset-default`/`convertShapeToPath`/`cleanupIds`/`removeTitle`/`removeDesc`/`removeUnknownsAndDefaults`); post-parse guard asserts IDs, data attributes, display/transform, title/desc, exact `var(--art-*, #hex)` tokens, hrefs, core attributes, and group/title/desc/use counts are unchanged. Safety guard rejects script/foreignObject/image/text/event handlers/javascript:/data:/external references/@import/heavy filter primitives and external http(s) URLs. |
| Deterministic LF canonical output, all-or-nothing writes, idempotence | Output normalized to LF with single trailing newline; computed for all files before writing; write aborts with no writes if any file fails. Unit tests cover determinism, idempotence, no-write-on-failure, and CLI `--check` exit 1 naming non-canonical paths. |
| Only production kit SVGs optimized; docs plates/previews untouched | `findKitSvgFiles` only walks `src/lib/art/kits/**/*.svg`; test confirms a matching SVG under `docs/art/reference/` is left byte-identical. |
| All 32 canonical kit SVGs | All 32 SVG masters under `src/lib/art/kits/tortoise-and-hare/{characters,props,layers}` rewritten canonically; `--check` clean; `kit.json` retains schema validity and is formatted. |

## Deviations

- `char-rabbit-small.svg` contained a malformed stray attribute (`4` emitted by the ignored generator helper) that browsers tolerated but XML/SVGO parsing rejected (`Invalid attribute name`). Fixed the generator expression to emit a proper `stroke` highlight path with exact token fallback, regenerated, and re-optimized. The generator lives under gitignored `.conductor/evidence/art-kit/` and is not committed; generated source files are tracked. This is within Phase 3's `src/lib/art/kits/tortoise-and-hare/**` touch set.
- Added a convenience `pnpm optimize:assets:check` script in addition to the required `pnpm optimize:assets`; both call `tools/assets/optimize-svg.ts` (the latter with `--check`). Documented in Phase 5 docs.
- No changes to `docs/art/reference/**` plates or previews.

## Notes

- Exact-pinned `svgo@4.1.0` resolves `optimize` from `svgo` ESM entry; Node 24 native TS runs the CLI directly.
- Kit SVGs are now single-line canonical SVGs; visual rendering and all art semantics are re-verified in Phase 4's Playwright suite.

## Primary verification

- Phase guard run against task commits `e1cf914` and `a1e78d6` from phase base `3390c5d` confirmed only allowed paths were touched (product source/tests/tooling + package/lock/docs), no state files, no `.env`.
- Independently re-ran `pnpm verify` at the task head: exit 0 with the results above.
- Independent checks: `pnpm exec vitest run tests/unit/optimize-svg.test.ts` (21 pass), `node tools/assets/optimize-svg.ts --check` (all 32 canonical), `pnpm lint` (no warnings), `git status --porcelain` clean after commits (evidence/run files gitignored).
- Phase 3 evidence and brief live under `conductor/tracks/20261216-modular-svg-art-kit/verification/phase-3.md` and `.conductor/runs/20261216-modular-svg-art-kit/phase-3-brief.md`.
