# Phase 1 verification — Deterministic Audio Generator, Story Audio Assets & Manifest

- Phase commit: `c518120` (`feat(audio): deterministic generator, story beds, and manifest`) on base `c9537b9`.
- Subagent session: `ses_d790cc301ffefTs2qerZp4MZsC` (status failed only on the pre-existing flake below; implementation complete).

## Phase-owned checks (primary re-verified)

- `python tools/audio/generate.py --story tortoise-and-hare --check` → passed ("committed audio matches manifest").
- Determinism: two consecutive full generator runs byte-identical (subagent); primary spot-check SHA-256 `public/audio/tortoise-and-hare/ambience/morning-meadow.mp3` = `f88b86f4322c94507386560d8908110fd959af66f9d3e291fcd3093913526204` (matches subagent report).
- `pnpm exec vitest run tests/unit/story-audio.test.ts` → 21 passed (subagent).
- `python -m unittest discover -s tools/audio/tests` → 21 passed (subagent).
- Total new audio: 1,631,026 bytes (1.56 MiB) ≤ 2.5 MiB budget. 13 beds; views cover cover/page-1..8/end.
- `pnpm build` (primary) → passed; PWA precache still 14 entries (MP3 beds not precached; shell unchanged per spec).

## Full verification: `pnpm verify`

Primary ran `pnpm verify` twice at `c518120`: 613/614 tests passed both times. Sole failure:

`tests/unit/validate-assets.test.ts > reports malformed XML shapes and non-svg roots in plates` — `TestTimeoutError: Test timed out in 5000ms` (5681–5990ms). All earlier stages (format:check, lint, svelte-check, and — when the chain reaches them individually — validate:assets, check:production-scene, validate:content, check:docs, build) pass.

### Classification: pre-existing, unrelated to Phase 1

- The test spawns the `validate-assets` CLI repeatedly against temp fixtures; Phase 1 touches neither `tools/assets/validate-assets.ts`, the test, nor any plate SVG.
- Primary reproduced the identical failure at pre-phase base `c9537b9` with `pnpm test:coverage` (592/593 passed, same single timeout).
- Run in isolation at `c518120`, the single test passes (`pnpm exec vitest run tests/unit/validate-assets.test.ts -t "reports malformed XML shapes"` → 1 passed).

Phase 1 accepted on phase-owned evidence + all non-flake stages; the flake is recorded for final integration verification and review. It is expected to be host-load timing on this Windows machine (default 5s vitest timeout vs ~5.7–6.0s under coverage parallelism).

## Deviations recorded

- Single `tests/unit/story-audio.test.ts` instead of plan's two files (brief governed; coverage equivalent).
- `audio-schema.ts` not yet re-exported from `src/lib/book/index.ts` (outside Phase 1 Touches); Phase 2 must add the barrel export.
- Byte-identical regeneration is scoped to this ffmpeg/libmp3lame environment; `--check` compares committed size/duration.
