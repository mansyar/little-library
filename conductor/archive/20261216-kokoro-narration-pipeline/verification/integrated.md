# Integrated Verification — 20261216-kokoro-narration-pipeline

- **Track:** 20261216-kokoro-narration-pipeline — Build the Kokoro narration pipeline with voice audition, sentence clips, word timings, loudness, and licence metadata
- **Date:** 2026-12-16
- **Branch:** `t3/kokoro-narration-pipeline` (worktree branch for `feat/20261216-kokoro-narration-pipeline`)
- **Base:** `eac6740b4c7b46939d4b6ae6b3e72ab628381948` (`main`)
- **Verified head:** `fbe55e7` (after phase 3 checkpoint `c5de55a` plus integration licence-metadata fix)
- **Result:** pass

## Scope of this run

All three implementation phases are verified (checkpoints `29c3f8f`, `ad2edf2`, `c5de55a`). A non-conductor follow-up commit (`fbe55e7`) corrected `tools/narrate/config.py`'s unused runtime licence pin from `Apache-2.0` to the installed `kokoro-onnx==0.6.1` MIT metadata and aligned the docs/tests, so the full configured verification strategy was re-run on the final tree rather than reused from the Phase 3 run.

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| narration unit tests | `python -m unittest discover -s tools/narrate/tests -p "test_*.py"` | 0 | 86 stdlib-only tests passed under system Python 3.13.5 |
| narration validation | `tools/narrate/.venv/Scripts/python.exe tools/narrate/narrate.py validate --story tortoise-and-hare` | 0 | 10 pages, 32 sentences; `manifest narration.json: voice=af_heart, clips=32, duration=78.60s, checks=pass` |
| app phase gate | `pnpm verify` | 0 | format:check (44 files), oxlint, svelte-check 0 errors/warnings, 36 vitest tests at 89.69% statements, 7/7 asset checks, Vite build |
| PWA/build | inside `pnpm verify:full` | 0 | Precached 14 entries / 116.05 KiB; narration clips/auditions not precached; app source unchanged |
| E2E (Chromium + WebKit) | `pnpm test:e2e` (inside `pnpm verify:full`) | 0 | 32 passed, 2 skipped (WebKit preview/dev-SW isolation), 34 total; axe and no-third-party-request checks pass |
| visual | `pnpm test:visual` (inside `pnpm verify:full`) | 0 | 1 passed — tablet-landscape reference frame matches baseline |
| hygiene/inventory | clip/audition size audit; `git status`; `git ls-files` local-only check; app-path diff from base | 0 | 32 clips = 1,292,888 bytes (budget 2,621,440); auditions = 377,548 bytes; no `.venv`/`models`/`.cache`/`tmp`/`.env` tracked; no app source/fonts/icons/manifest/package/lock/vite config changes from base; working tree clean before this evidence file |

## Acceptance criteria

| ID | Evidence | Status |
| --- | --- | --- |
| AC-1 | 32 clips cover `cover`, `page-1`..`page-8`, `end`; `narration.json` valid; every clip exists non-empty and validates as MP3 44.1 kHz mono. | met |
| AC-2 | Validator passes contract fields/model metadata, IDs/order, page text reconstruction, clip path/format, 10 ms duration tolerance, word coverage/order, monotonic integer in-range timings, `timingSource: estimated`. | met |
| AC-3 | Committed clips independently measured at -16.3 LUFS integrated / -2.1 dBTP true peak / 1.8 LU LRA (Phase 2 evidence); one uniform +10.20 dB gain and -2.00 dBFS limiter; target pass. Clips unchanged since measurement. | met |
| AC-4 | Three auditions exist (`af_heart`, `af_bella`, `af_nicole`) under `docs/audio/auditions/tortoise-and-hare/`, same `page-1` excerpt; alternate-voice regeneration and stale-clip pruning covered by tests. | met |
| AC-5 | `tools/narrate/README.md`, `docs/audio/narration.md`, `docs/dependency-licenses.md`, `conductor/product.md`, `conductor/tech-stack.md`, and `README.md` document model/runtime/licence/provenance, voice/speed, commands, local-only GPLv3 tools, and pending human voice approval. | met |
| AC-6 | 86 narration tests pass; failure/atomicity tests pass; `pnpm verify:full` passes unchanged on the integrated tree. | met |
| AC-7 | No venv/models/cache/secrets/temp tracked; shipped audio 1,292,888 bytes ≤ 2.5 MB; auditions docs-only; app source and precache output unchanged. | met |

## Notes

- Voice approval remains **pending human listening**; the manifest keeps provisional `af_heart`.
- Local-only `.venv` and model weights remain gitignored for reproducible regeneration.
- The Phase 3 scope guard's blanket `conductor/**` warnings for `conductor/product.md` and `conductor/tech-stack.md` are expected: both files are explicitly listed in the Phase 3 `Touches` and required by FR-10/AC-5; no conductor state files (`plan.md`, `spec.md`, `metadata.json`, `tracks.md`, `conductor/index.md`, `review.md`, `pr.md`) were touched by any phase subagent.

## Post-review fix verification at `d5a10a7`

After review round 1, Phase R1 resolved findings F1–F4 in `tools/narrate/`
(`generate.py` transactional publication rollback, `synthesis.py` pinned digest
enforcement, new `test_synthesis.py`, deferred audition publication) with doc
updates in `tools/narrate/README.md` and `docs/audio/narration.md`; generated
clips, auditions, and `narration.json` were unchanged. The full configured
strategy was re-run on `d5a10a7` with the same commands and all exited `0`:
112 narration unit tests passed; `validate --story tortoise-and-hare` passed
(10 pages, 32 sentences, checks=pass, duration 78.60 s); `pnpm verify:full`
passed (format/lint/svelte-check, 36 vitest tests at 89.69% statements, 7/7
asset checks, build precache 14 entries / 116.05 KiB, E2E 32 passed / 2 skipped,
visual 1 passed). See `verification/phase-R1.md`. Delta re-review verdict:
PASS.

## Post-merge reconciliation verification at `2e46a9d`

After PR #5 (RM-6) merged to `main` as `b1128ba`, `origin/main` was merged into
`feat/20261216-kokoro-narration-pipeline` without rebase or force-push (merge
commit `2e46a9d`). Conflicts in `README.md`, `conductor/product.md`,
`conductor/tech-stack.md`, `conductor/tracks.md`, and
`docs/dependency-licenses.md` were resolved preserving both tracks' content and
registry/roadmap state; two stale narration statements in
`docs/content-schema.md` were updated, and `conductor/roadmap.md` retains both
tracks' retired rows. The merged story narration manifest passes the RM-6
content validator (auto-detected sibling `narration.json`, 32 clips). Full
verification on `2e46a9d` exited `0`:

- `python -m unittest discover -s tools/narrate/tests -p "test_*.py"`: 112
  tests passed.
- `tools/narrate/.venv/Scripts/python.exe tools/narrate/narrate.py validate
  --story tortoise-and-hare`: 10 pages, 32 sentences, 32 clips, 78.60 s,
  checks=pass.
- `pnpm verify:full`: format/lint/svelte-check clean; 133 Vitest tests passed
  at 92.68% statements; `validate:assets` 7/7; `validate:content` passed (real
  story with sibling narration manifest); build precache 14 entries / 116.05
  KiB; E2E 32 passed / 2 skipped; visual 1 passed.
