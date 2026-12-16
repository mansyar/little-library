# Phase 1 Verification

- **Track:** `20261216-modular-svg-art-kit`
- **Phase:** `Kit Catalog Schema and Fixture Tests`
- **Date:** `2026-12-16T17:21:00+11:00`
- **Branch:** `feat/20261216-modular-svg-art-kit`
- **Base commit:** `48082f46b1d9cb5a7dbfe5504e6c9e79330fd7f6`
- **Head commit:** `c3aecc97dae077b762d87e02895a3a0152ff95fe`
- **Result:** `verified`

## Commands

| Layer        | Command                                                                           | Exit | Summary                                                                                                                                             |
| ------------ | --------------------------------------------------------------------------------- | ---- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| unit         | `pnpm exec vitest run tests/unit/art-kit-schema.test.ts`                          | 0    | 6/6 schema tests passed.                                                                                                                            |
| format       | `pnpm format:check`                                                               | 0    | All matched files use the correct format.                                                                                                           |
| lint         | `pnpm lint`                                                                       | 0    | oxlint clean.                                                                                                                                       |
| typecheck    | `pnpm check`                                                                      | 0    | svelte-check 0 errors, 0 warnings.                                                                                                                  |
| coverage     | `pnpm test:coverage`                                                              | 0    | 139/139 unit tests; global 93.23% statements / 88.26% branches / 97.54% functions / 93.18% lines; `src/lib/art/kit-schema.ts` 100% lines, 97.77% branches. |
| asset check  | `pnpm validate:assets`                                                            | 0    | 7/7 checks OK (existing asset checks unchanged).                                                                                                    |
| content      | `pnpm validate:content`                                                           | 0    | 1 story manifest validated.                                                                                                                         |
| build        | `pnpm build`                                                                      | 0    | Vite production build succeeded; bundle/precache unchanged from baseline.                                                                           |
| phase gate   | `pnpm verify`                                                                     | 0    | Full Phase 1 gate passed.                                                                                                                           |

## Acceptance criteria

| ID   | Criterion | Evidence | Status |
| ---- | --------- | -------- | ------ |
| AC-1 | Strict Zod `KitManifest` schema and exported TypeScript types parse the valid fixture into a typed manifest and reject invalid fixtures with path-aware errors. | `src/lib/art/kit-schema.ts`, `tests/fixtures/art/kit-valid.json`, `tests/fixtures/art/invalid/*.json`, `tests/unit/art-kit-schema.test.ts` (6 tests: constants, valid parse, 23 invalid fixtures with exact paths/messages, malformed path cases, path formatter, throwing parse helper). | pass |

## Evidence

- `src/lib/art/kit-schema.ts` — pure TypeScript/Zod schema, exported constants, types, `parseKitManifest`, `formatKitIssues`; no Node or browser globals.
- `src/lib/art/index.ts` — barrel export for the art schema module.
- `tests/fixtures/art/kit-valid.json` — valid three-part fixture catalog (character with expressions, prop, lighting layer).
- `tests/fixtures/art/invalid/*.json` — 23 invalid fixture catalogs.
- `tests/unit/art-kit-schema.test.ts` — coverage for FR-1 edge cases and error paths.

## Primary verification

- Working tree clean at phase checkpoint; only `src/lib/art/**`, `tests/fixtures/art/**`, `tests/unit/art-kit-schema.test.ts` changed in the phase commit.
- Re-ran `pnpm verify` from the phase checkpoint: exit 0, all 7 gate commands passed as recorded above.
- Confirmed the schema module imports only `zod` and has no runtime app/bundle impact (`pnpm build` output unchanged; only start-screen assets emitted).

## Deviations

- None. A small follow-up test edit fixed two oxlint vitest rules (`valid-expect`, `no-conditional-expect`); it was squashed into the single phase commit.

## Notes

- The stage values are enforced as literals (`1600×1000`, 4:3 safe zone `133.33,0,1333.33,1000`, 10% bleed `-160,-100,1920,1200`), and coordinate/pivot/ground values are strictly positive numbers.
- Layer parts require `parallax`; non-layer parts reject it. Expressions are allowed only on characters, must be non-empty, have unique kebab-case IDs, and exactly one default.
