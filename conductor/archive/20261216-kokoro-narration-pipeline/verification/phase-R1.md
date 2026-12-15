# Phase R1 Verification — Review Fixes

- **Track:** 20261216-kokoro-narration-pipeline — Build the Kokoro narration pipeline with voice audition, sentence clips, word timings, loudness, and licence metadata
- **Phase:** R1 — Review Fixes
- **Date:** 2026-12-16
- **Branch:** `feat/20261216-kokoro-narration-pipeline`
- **Base commit:** `9452c5b5c3758aa36859f31aafb11b76e4596ea6`
- **Head commit:** `437c5e3`
- **Result:** verified

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| narration unit tests | `python -m unittest discover -s tools/narrate/tests -p "test_*.py"` | 0 | 112 stdlib-only tests passed under system Python 3.13 (86 prior + 26 new: 20 synthesis/digest, 6 generation/audition rollback) |
| narration validation | `tools/narrate/.venv/Scripts/python.exe tools/narrate/narrate.py validate --story tortoise-and-hare` | 0 | 10 pages, 32 sentences; `manifest narration.json: voice=af_heart, clips=32, duration=78.60s, checks=pass` |
| format/lint/typecheck | `pnpm format:check`, `pnpm lint`, `pnpm check` (inside `pnpm verify:full`) | 0 | oxfmt clean (44 files), oxlint clean, svelte-check 0 errors/warnings |
| unit/coverage | `pnpm test:coverage` (inside `pnpm verify:full`) | 0 | 36 tests passed, 89.69% statements |
| assets | `pnpm validate:assets` (inside `pnpm verify:full`) | 0 | 7/7 checks OK |
| build/PWA | `pnpm build` (inside `pnpm verify:full`) | 0 | 14 precached entries / 116.05 KiB; narration not precached |
| e2e/a11y | `pnpm test:e2e` (inside `pnpm verify:full`) | 0 | 32 passed, 2 skipped |
| visual | `pnpm test:visual` (inside `pnpm verify:full`) | 0 | 1 passed |

Full verification command run synchronously in the foreground:
`python -m unittest discover -s tools/narrate/tests -p "test_*.py" && tools/narrate/.venv/Scripts/python.exe tools/narrate/narrate.py validate --story tortoise-and-hare && pnpm verify:full` — exit 0.

## Findings resolved

| Finding | Fix summary | Test evidence |
| --- | --- | --- |
| F1 (Medium) — clip publication before manifest write | Added `_destination_transaction` in `generate.py`: existing destination clips are backed up into the temp workspace (absent destinations recorded), clips publish, manifest writes atomically; any exception during clip publication or manifest write restores prior clips byte-for-byte via atomic temp replace, removes newly created clips, leaves stale clips unpruned, cleans temp files, and re-raises the original error. | Extended `test_manifest_write_failure_keeps_old_manifest_and_skips_prune` (af_bella failing run asserts full clip-byte snapshot, stale file, manifest, clean workspace); added `test_publish_failure_midway_rolls_back_published_clips`, `test_first_run_manifest_failure_removes_published_clips`, `test_first_run_publish_failure_removes_partial_clips`. |
| F2 (Low) — pinned ONNX model/voices SHA-256 not enforced | `synthesis.py::check_model_files` now hashes both existing files with stdlib `hashlib.sha256` chunked reads (`_sha256_file`) and compares to `config.ONNX_MODEL_SHA256` / `config.VOICES_SHA256`; mismatches raise `SynthesisError` naming path, expected/actual digest, download URL, and README re-download guidance. Missing files still fail before any hashing; pinned digest constants unchanged. README/narration docs updated to describe runtime preflight enforcement and mismatch troubleshooting. | New `test_synthesis.py::ModelFileDigestTest`: matching digests pass, model mismatch and voices mismatch raise actionable errors, missing file is not hashed. Also ran `synthesis.check_model_files()` against local real model files: both pinned digests match. |
| F3 (Low) — no direct synthesis-layer tests | Added stdlib-only `tools/narrate/tests/test_synthesis.py` (no third-party imports, no real runtime/model files). | 20 tests covering `_check_samples` (empty/zero-size/non-sized, silent, tiny, NaN/±inf, non-numeric, valid), `validate_voice`/`validate_speed` success and boundary errors (bad ids, non-str, 0/negative/non-finite/bool/non-numeric), `check_runtime_packages` (missing spec, missing metadata, mismatch, exact match), and `KokoroSynthesizer.synthesize` via `__new__` + fake runtime (valid pass-through, wrong sample rate, wrapped runtime exception, invalid audio). |
| F4 (Low) — per-voice audition publication | `generate_auditions` now renders and probes all three voices into the temp workspace first, then publishes all three destinations inside `_destination_transaction` so a late publish failure restores prior audition files intact. | Added `test_audition_third_voice_failure_leaves_existing_files` (third voice synth failure leaves prior audition files byte-for-byte unchanged and workspace cleaned) and `test_audition_publish_failure_rolls_back_existing_files`; happy-path test remains green. |

## Deviations

- None from the phase contract. Documentation wording in `tools/narrate/README.md` (test count 86→112, failure/atomicity behavior, troubleshooting SHA-256 mismatch row) and `docs/audio/narration.md` (digest preflight and rollback/audition behavior) was updated as part of F2/F1/F4 within Touches.

## Notes

- Commits: `99e8b6e` fix(narrate): roll back story and audition publication on failure; `675072f` fix(narrate): enforce pinned model SHA-256 digests and add synthesis tests; `437c5e3` docs(narrate): document digest preflight and publish rollback.
- The first `pnpm verify:full` attempt failed only on `oxfmt --check` for the edited `tools/narrate/README.md`; reformatting that file with `oxfmt` and re-running the exact verification command passed exit 0.
- No conductor state files, product docs, or generated audio artifacts (`public/audio/**`, `docs/audio/auditions/**`, `stories/tortoise-and-hare/narration.json`) were modified.

## Primary verification

Primary independently inspected the fix delta (`9452c5b..437c5e3`: 6 files, all inside Phase R1 Touches; no changes to generated audio, manifest, or conductor state; working tree clean apart from this evidence file) and re-ran the exact verification command synchronously:

- `python -m unittest discover -s tools/narrate/tests -p "test_*.py"` — exit 0, 112 tests OK.
- `tools/narrate/.venv/Scripts/python.exe tools/narrate/narrate.py validate --story tortoise-and-hare` — exit 0, 10 pages / 32 sentences, `manifest narration.json: voice=af_heart, clips=32, duration=78.60s, checks=pass`.
- `pnpm verify:full` — exit 0: oxfmt clean (44 files), oxlint clean, svelte-check 0 errors/warnings, 36 vitest tests at 89.69% statements, 7/7 asset checks, Vite build precache 14 entries / 116.05 KiB, E2E 32 passed / 2 skipped, visual 1 passed.

Reviewed fixes: `_destination_transaction` backs up existing destination clips/auditions in the temp workspace and restores them byte-for-byte (or removes newly created files) on failure while preserving stale clips and manifest; `check_model_files` hashes both existing model files against pinned `config.ONNX_MODEL_SHA256`/`VOICES_SHA256` before load and raises actionable mismatch errors; new stdlib-only `test_synthesis.py` covers validation, runtime package checks, digests, and synthesizer errors; `generate_auditions` stages all three voices before publication inside the transaction. Findings F1–F4 verified resolved.
