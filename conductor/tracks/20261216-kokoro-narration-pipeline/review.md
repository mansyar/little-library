# Review: Build the Kokoro narration pipeline with voice audition, sentence clips, word timings, loudness, and licence metadata

- **Track:** `20261216-kokoro-narration-pipeline`
- **Type:** `feature`
- **Branch:** `feat/20261216-kokoro-narration-pipeline`
- **Range:** `eac6740b4c7b46939d4b6ae6b3e72ab628381948..d5a10a7`
- **Date:** `2026-12-16T10:42:00Z`
- **Verdict:** `PASS`

## Summary

The track is functionally complete and verified: `tools/narrate/` parses all 10
pages into 32 deterministic sentences, generates 32 committed `af_heart` MP3
clips and a schema-v1 `narration.json` that passes `validate` (78.60 s;
independently measured -16.3 LUFS integrated / -2.1 dBTP true peak), produces
the three docs-only auditions, keeps app source/dependencies/precache unchanged,
and passes all checked gates (112 stdlib unittest tests, `pnpm verify:full`).
Provenance docs are candid about the ONNX weight origin and the MIT
`kokoro-onnx` licence correction in `fbe55e7`. Round 1 found no Critical or High
issues; its one Medium finding (clip publication before the manifest write could
leave new clips paired with an old manifest on a late publish failure) and three
Low findings (model digest enforcement advisory only, missing direct
synthesis-layer tests, per-voice audition publication) were fixed in Phase R1
(`d5a10a7`) with regression tests and documentation updates. Delta re-review
confirmed F1–F4 fixed with no new findings.

## Verification

Post-fix verification was re-run in full on `d5a10a7` (see
`conductor/tracks/20261216-kokoro-narration-pipeline/verification/phase-R1.md`);
the original integrated verification at `5e48b98` is in
`verification/integrated.md`.

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| narration unit tests | `python -m unittest discover -s tools/narrate/tests -p "test_*.py"` | pass (112 tests) | `verification/phase-R1.md` at `d5a10a7` |
| narration validation | `tools/narrate/.venv/Scripts/python.exe tools/narrate/narrate.py validate --story tortoise-and-hare` | pass (10 pages, 32 sentences, checks=pass) | `verification/phase-R1.md` at `d5a10a7` |
| unit/coverage | `pnpm test:coverage` (inside `pnpm verify:full`) | pass (36 tests, 89.69% statements) | `verification/phase-R1.md` at `d5a10a7` |
| lint/format/typecheck | `pnpm format:check`, `pnpm lint`, `pnpm check` (inside `pnpm verify:full`) | pass | `verification/phase-R1.md` at `d5a10a7` |
| asset | `pnpm validate:assets` (inside `pnpm verify:full`) | pass (7/7) | `verification/phase-R1.md` at `d5a10a7` |
| build/PWA | `pnpm build` (inside `pnpm verify:full`) | pass (14 entries, 116.05 KiB, narration not precached) | `verification/phase-R1.md` at `d5a10a7` |
| e2e/a11y | `pnpm test:e2e` (inside `pnpm verify:full`) | pass (32 passed, 2 skipped) | `verification/phase-R1.md` at `d5a10a7` |
| visual | `pnpm test:visual` (inside `pnpm verify:full`) | pass (1 passed) | `verification/phase-R1.md` at `d5a10a7` |
| loudness/audio size | independent ffmpeg ebur128 audit of committed clips | pass (-16.3 LUFS, -2.1 dBTP, LRA 1.8 LU; 1,292,888 bytes) | `verification/phase-2.md`, `verification/integrated.md` (clips unchanged in R1) |

## Requirements

| ID | Implemented by | Verified by | Status |
| --- | --- | --- | --- |
| FR-1 | P1.T1/P1.T2 (`narrate.py`, `requirements.txt`, `.gitignore`) | `test_config.py`, `test_cli.py`, phase-1/3 evidence | covered |
| FR-2 | P1.T2 (`config.py`, `synthesis.py`) | runtime spike, manifest model metadata, `test_config.py`, runtime digest enforcement (F2 fixed in R1) | covered |
| FR-3 | P1.T3 (`manuscript.py`, `sentences.py`) | `test_manuscript.py` all 10 pages | covered |
| FR-4 | P1.T3 (`sentences.py`) | `test_sentences.py`, `test_manifest.py` | covered |
| FR-5 | P2.T1/P2.T4 (`synthesis.py`, `generate.py`) | `test_generate.py`, `test_audio.py`, `test_synthesis.py`, 32 committed clips | covered |
| FR-6 | P2.T2 (`timing.py`) | `test_timing.py`, `test_manifest.py`, manifest `timingSource: estimated` | covered |
| FR-7 | P2.T2 (`audio.py`, `generate.py`) | `test_audio.py`, loudness evidence (-16.3 LUFS / -2.1 dBTP) | covered |
| FR-8 | P2.T3 (`manifest.py`, `generate.py`) | `test_manifest.py`, `test_generate.py` rollback tests, `validate` pass (F1 fixed in R1) | covered |
| FR-9 | P2.T1/P2.T4 (`generate.py`) | 3 audition MP3s, `test_generate.py` deferred-publish tests (F4 fixed in R1) | covered |
| FR-10 | P3.T1/P3.T2 (README/docs/licences/product/tech-stack) | docs inspection, `verification/phase-3.md`, R1 doc updates | covered |
| FR-11 | P1.T3/P2.T5 (9 test modules) | 112 unittest tests including direct `test_synthesis.py` (F3 fixed in R1) | covered |
| NFR-1 | no app runtime changes | app path diff empty, E2E no third-party requests | covered |
| NFR-2 | exact pins, model revision/digests, deterministic IDs/timings | `requirements.txt`, `config.py`, `test_synthesis.py` digest enforcement (F2 fixed in R1) | covered |
| NFR-3 | size budget, local-only ignores | 1,292,888 bytes shipped, 377,548 bytes auditions, `git ls-files` hygiene | covered |
| NFR-4 | provenance/licence docs, no secrets/tracked weights | docs, `.gitignore`, tracked-file audit | covered |
| NFR-5 | staging workspace, atomic manifest writer, transactional publication rollback, failure tests | `test_generate.py`, `test_manifest.py` rollback tests (F1 fixed in R1) | covered |
| NFR-6 | isolated modules under `tools/narrate/` | module structure, README commands | covered |
| NFR-7 | uniform story gain/limiter, parser text purity | loudness evidence, manifest text, `test_manifest.py` | covered |
| NFR-8 | app unchanged, `pnpm verify:full` green | `verification/integrated.md`, `verification/phase-R1.md`, app diff empty | covered |
| AC-1 | P2.T4 | validate pass, 32 non-empty clips | covered |
| AC-2 | P2.T3 | `test_manifest.py`, validate pass | covered |
| AC-3 | P2.T2/P2.T4 | measured -16.3 LUFS / -2.1 dBTP, uniform +10.20 dB gain | covered |
| AC-4 | P2.T1/P2.T4 | 3 audition MP3s, alternate-voice regeneration/pruning tests, deferred publish tests | covered |
| AC-5 | P3.T1/P3.T2 | docs/dependency-licences/product open question | covered |
| AC-6 | P2.T5/P3.T2 | 112 tests, failure/atomicity tests, `pnpm verify:full` pass | covered |
| AC-7 | P1.T1/P3.T2 | tracked hygiene, size audit, PWA precache unchanged | covered |

## Findings

All four findings below were fixed in Phase R1 (`d5a10a7`) and confirmed fixed
by delta re-review of `9452c5b..d5a10a7`; no new findings were introduced.

### Critical

- none

### High

- none

### Medium

- **F1 — Manifest write failure can leave new clips paired with the old manifest, contradicting documented atomicity**
  - **File:** `tools/narrate/generate.py:387`
  - **What:** `generate_story` publishes every rendered clip into the destination clip directory (lines 387–391) before calling `write_manifest_atomic` (line 392). If the manifest write/replace fails, or a clip publish fails partway through, some or all destination clips are already overwritten while `narration.json` remains the old manifest (and stale clips are not pruned). `tools/narrate/README.md:186` and `docs/audio/narration.md:133-134` state without qualification that any failed run leaves the previous valid manifest and clips intact. `test_manifest_write_failure_keeps_old_manifest_and_skips_prune` (`tools/narrate/tests/test_generate.py:341`) asserts only the manifest and stale file, not destination clip bytes.
  - **Why:** After a late publish failure the committed state can be internally inconsistent (e.g. `af_bella` clips beside an `af_heart` manifest whose `durationMs` values no longer match), so a plain re-run of `validate` fails. NFR-5's enumerated synthesis/transcode/loudness failures are safe because they occur in the temp workspace, but the docs claim a stronger guarantee than the code provides.
  - **Fix:** Stage/back up existing destination clips and restore them if publication or `write_manifest_atomic` fails (rollback before pruning), or narrow the docs to the exact guarantee. Prefer rollback so the documented guarantee holds, and extend the manifest-write-failure test to snapshot and assert destination clip bytes are restored/unchanged.
  - **Requirement:** FR-8, NFR-5
  - **Test gap:** `test_generate.py:341-376` does not assert destination clips are unchanged/restored when manifest writing fails after clip publication.

### Low

- **F2 — Pinned ONNX model SHA-256 digests are never enforced at runtime**
  - **File:** `tools/narrate/synthesis.py:95`
  - **What:** `check_model_files` only tests `path.is_file()` for `kokoro-v1.0.onnx` and `voices-v1.0.bin`. `config.py:42-58` pins SHA-256 digests for both, but the tool never hashes them; README leaves hash verification as a manual step.
  - **Why:** A truncated, corrupted, or swapped model file passes preflight and produces clips/manifest claiming the pinned revision/runtime, weakening NFR-2 reproducibility.
  - **Fix:** Verify each file's SHA-256 against `ONNX_MODEL_SHA256`/`VOICES_SHA256` in `check_model_files` and raise an actionable `SynthesisError` on mismatch; add a unit test with temp files and fake digests.
  - **Requirement:** FR-2, NFR-2
  - **Test gap:** No test exercises `check_model_files` digest verification.

- **F3 — Synthesis validation layer has no direct unit tests**
  - **File:** `tools/narrate/synthesis.py:130`
  - **What:** `_check_samples` (empty/silent/non-finite rejection), `KokoroSynthesizer.synthesize` (sample-rate check and wrapper errors), `validate_voice`/`validate_speed` success paths, and `check_runtime_packages` version mismatch are untested or only indirectly exercised; `FakeSynth` bypasses `synthesis.py` in generation tests.
  - **Why:** Spec edge cases (reject empty/silent short-fragment output) and exact-version pin checks could regress without failing tests.
  - **Fix:** Add a stdlib-only `test_synthesis.py` covering `_check_samples` (empty, zero, NaN, non-numeric), `validate_voice`/`validate_speed` boundaries, `check_runtime_packages` with mocked `find_spec`/`metadata.version` mismatch, and `KokoroSynthesizer.synthesize` with a fake runtime returning a wrong sample rate or raising.
  - **Requirement:** FR-11
  - **Test gap:** No `test_synthesis.py`.

- **F4 — Audition generation publishes per voice before all three succeed**
  - **File:** `tools/narrate/generate.py:504`
  - **What:** `generate_auditions` synthesizes, fits, probes, and immediately publishes each voice inside the loop. If a later voice fails, earlier audition MP3s have already been replaced.
  - **Why:** Inconsistent with `generate_story`'s publish-after-all-succeed pattern and the tool's overall atomicity expectation, though auditions are docs-only.
  - **Fix:** Defer `_publish_file` for all voices until all three render and probe successfully; add a mid-run third-voice failure test asserting destination directory unchanged.
  - **Requirement:** FR-9
  - **Test gap:** `test_generate.py:483-521` covers only the happy path.

## Overrides

- none

## Plan compliance

All three phases and the review-fix phase have verified checkpoints (`29c3f8f`,
`ad2edf2`, `c5de55a`, `d5a10a7`), all 10 plan tasks and R1.T1–R1.T4 are checked,
and all phase verification reports and `verification/integrated.md` are present.
The recorded deviations are accepted: Phase 1 uses pinned
`kokoro-onnx==0.6.1`/`onnxruntime==1.32.0` because reference `kokoro` 0.9.4
requires Python <3.13, with ONNX/voices files from the official `kokoro-onnx`
model-files-v1.1 release; the Phase 3 runtime licence pin was corrected in
`fbe55e7` and the full verification strategy re-run. Findings F1–F4 were fixed
in track in Phase R1.

## Out of scope

- Final voice selection/approval — human listening gate pending; committed
  manifest uses provisional `af_heart`.
- Reader playback integration, read-along highlighting UI, `AudioController`,
  and PWA precache wiring (later tracks).
- Background music, ambience, sound effects, mixing/ducking (RM-14).
- Runtime TTS, browser speech synthesis, runtime model downloads.
- Manuscript/app UI/production bundle changes; local venv/models shipped to app.

## Debt

- None deferred; all findings F1–F4 were fixed in Phase R1.

## Doc sync

`none` — Phase R1 updated `tools/narrate/README.md` and
`docs/audio/narration.md` for digest preflight and publication rollback;
`spec.md`, `product.md`, `tech-stack.md`, and `product-guidelines.md` remain
accurate with no further post-review changes needed.

## History

| Round | Verdict | Critical | High | Medium | Low | Fixed |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | PASS WITH FINDINGS | 0 | 0 | 1 | 3 | 0 |
| 2 (delta re-review) | PASS | 0 | 0 | 0 | 0 | 4 |
