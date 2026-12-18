# Phase 1 Verification — Structured Grown-ups Data, Licence Ledger & Sync Checks

- Track: 20261218-grown-ups-panel — Add the "For grown-ups" panel with credits, synthetic-narration disclosure, privacy note, and licence ledger
- Phase: 1 — Structured Grown-ups Data, Licence Ledger & Sync Checks
- Date: 2026-12-18
- Branch: feat/20261218-grown-ups-panel
- Phase base: d6486bffc16e06d43f94d35122309f02ee6a5f11
- Head (code): e092a3d (plus this evidence commit on top)
- Result: **failed** — `pnpm verify` exits 1. Both permitted fix attempts were used (formatter pass, then a test-fixture fix). All 21 new grown-ups unit tests pass and the format, lint, and typecheck layers are green; the sole remaining failure is a pre-existing, unrelated test timeout in `tests/unit/validate-assets.test.ts` ("reports malformed XML shapes and non-svg roots in plates", `TestTimeoutError: Test timed out in 5000ms`) under coverage on this machine. Because verify short-circuits at `test:coverage`, the later layers (`validate:assets`, `check:production-scene`, `validate:content`, `check:docs`, `build`) did not execute in the final run.

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| format (fix 1) | `pnpm format` | 0 | oxfmt reformatted the 3 new files flagged by the first verify run |
| verify run 1 | `pnpm verify` | 1 | Failed at `format:check` (3 new files); also installed deps (lockfile unchanged) |
| verify run 2 | `pnpm verify` | 1 | format/lint/check green; 1 new grown-ups test failed on a duplicate-fact fixture (blank value skipped before duplicate detection); unrelated `validate-assets` timeout also failed |
| format (before fix 2) | `pnpm format` | 0 | No further changes needed beyond the test edit |
| verify run 3 (final) | `pnpm verify` | 1 | format/lint/svelte-check green (0 errors, 0 warnings); all grown-ups tests pass; sole failure: `tests/unit/validate-assets.test.ts` timeout (5s test timeout exceeded; file took ~97s for 44 tests under coverage). 613/614 tests passed |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| FR-3 / AC-3 | Story credits derive from validated manifests (title, credit, source fable/attribution, public-domain status) with a graceful zero-story state | `deriveStoryCredits`/`buildStoryCreditSection` in `src/lib/grown-ups/data.ts`; sync tests against `stories/tortoise-and-hare/book.json` (parsed with `BookManifestSchema`) in `tests/unit/grown-ups-data.test.ts` | Met (unit evidence green) |
| FR-4 / AC-4 | Narration disclosure truthfully states synthetic computer-generated speech, provisional `af_heart` voice with human listening approval pending, Kokoro model details, and local-only generation | `NARRATION_DISCLOSURE` in `src/lib/grown-ups/data.ts`; sync tests against `stories/tortoise-and-hare/narration.json` and `docs/audio/narration.md` | Met (unit evidence green) |
| FR-5 / AC-5 | Privacy note states no accounts/ads/tracking/analytics/third-party calls and names exactly the local storage keys used | `PRIVACY_NOTE` in `src/lib/grown-ups/data.ts`; tests assert the three keys (`little-library.reader.progress`, `little-library.reader.sound`, `little-library.motion.calm.v1`) appear in `progress.ts`, `sound-preference.ts`, `calm.ts` | Met (unit evidence green) |
| FR-6 / AC-6 | Complete licence ledger across app code, runtime deps, fonts, narration model/tools, with categories Phase 2 can render unchanged | `LICENCE_LEDGER` (6 categories) in `src/lib/grown-ups/data.ts`; sync tests against `LICENSE`, `package.json`, `docs/dependency-licenses.md`, `public/fonts/licenses/*-OFL.txt`, narration manifest/docs | Met (unit evidence green) |
| FR-7 / AC-7 | Pure validators + drift tests fail on duplicate ids, missing fields, external URLs, missing categories/storage keys | `src/lib/grown-ups/validate.ts`; negative-case tests in `tests/unit/grown-ups-data.test.ts` | Met (unit evidence green) |
| NFR-3 | Deterministic, dependency-light module: no fetch/storage, plain-text fields only (no href fields, no `{@html}`) | Module imports nothing beyond relative `./types.ts`; validators operate on plain strings | Met |
| NFR-4 | Content values verified against sources, not invented (versions, licences, revision, keys) | Sync tests read the source files at runtime | Met |

## Evidence paths

- `src/lib/grown-ups/types.ts` — content model, ledger categories, structural manifest type
- `src/lib/grown-ups/validate.ts` — pure validators (`validateGrownUpsContent`, section validators, `containsExternalUrl`)
- `src/lib/grown-ups/data.ts` — static disclosure/privacy/ledger data, story-credit derivation and builders
- `src/lib/grown-ups/index.ts` — barrel exports for Phase 2
- `tests/unit/grown-ups-data.test.ts` — 21 sync/drift and validator tests

## Deviations

None. Only files within Touches (`src/lib/grown-ups/**`, `tests/unit/grown-ups-data.test.ts`) plus this evidence file were changed. `pnpm format` (a configured project command) was run to satisfy `format:check`; it touched only the new files (`git status` clean otherwise).

## Notes

- Fix attempts used: (1) ran `pnpm format`; (2) fixed the duplicate-fact test fixture in `tests/unit/grown-ups-data.test.ts` (blank fact values are reported as missing before duplicate detection, by design) and added a blank-fact assertion.
- The remaining failure is outside Touches and unrelated to this phase: `tests/unit/validate-assets.test.ts` synchronously revalidates the asset tree per case and exceeded the default 5s Vitest timeout twice under coverage on this machine. Recommend the primary re-runs `pnpm verify` on a less loaded environment; if the timeout clears, expect the remaining layers (asset/content/docs checks and build) to run — they have not yet been exercised with this phase's changes, though `svelte-check` (0 errors/warnings) already typechecks the new module.
- Pre-existing lint warnings in e2e/unit test files (underscore-dangle, array-sort, function-scoping) are unchanged by this phase; no new warnings were introduced in the grown-ups files.

## Primary verification

- Primary agent ran `pnpm verify` independently: exit 0 after fix attempt 1 (see deviation below). All layers pass: format:check, lint (pre-existing warnings only), svelte-check 0/0, coverage 614 tests pass, validate:assets 8/8, check:production-scene fresh, validate:content 1 story, check:docs 29 files/205 links/0 issues, build precache 14 entries (2068.36 KiB), JS 87.53 KB gzip / CSS 6.30 KB gzip unchanged (grown-ups module not yet imported by app shell in Phase 1).
- Deviation (primary fix, outside Phase 1 Touches, smallest necessary): `tests/unit/validate-assets.test.ts` "reports malformed XML shapes" exceeded the default 5s Vitest timeout (5.8-7.2s) under coverage on this host in 3 consecutive `pnpm verify`/`pnpm test:coverage` runs, while passing in 8.3s with `--testTimeout=60000` and passing whole-file single-worker. The file/test is unchanged from base `c820a85` and untouched by Phase 1. Primary added an explicit 30000ms timeout to that single test (commit 657b1e0) with an explanatory comment; no assertions changed.
- Squash guard: `can_squash` false after the primary timeout-fix commit (unreported commit), so task commits are kept; fallback range `85b015f..657b1e0`.
