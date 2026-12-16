## Summary

Adds an isolated local narration pipeline under `tools/narrate/` that turns the tortoise-and-hare manuscript into 32 deterministic sentence clips, measured word timings, and a validated `narration.json` manifest, plus three docs-only audition voices. Generates the full `af_heart` story narration (32 mono 44.1 kHz 128 kbps MP3s, 78.60 s, 1,292,888 bytes) with uniform loudness fitting to -16.3 LUFS integrated / -2.1 dBTP, and documents model/runtime provenance, licences, and the pending human voice-approval gate. No app runtime audio, UI, playback, PWA precache, or start-screen code is changed.

## Track

- **ID:** `20261216-kokoro-narration-pipeline`
- **Type:** `feature`
- **Spec:** [`conductor/archive/20261216-kokoro-narration-pipeline/spec.md`](conductor/archive/20261216-kokoro-narration-pipeline/spec.md)
- **Plan:** [`conductor/archive/20261216-kokoro-narration-pipeline/plan.md`](conductor/archive/20261216-kokoro-narration-pipeline/plan.md)
- **Review:** [`conductor/archive/20261216-kokoro-narration-pipeline/review.md`](conductor/archive/20261216-kokoro-narration-pipeline/review.md)

## What happened

| Phase | Goal | Result | Checkpoint | Notes |
| --- | --- | --- | --- | --- |
| 1: Tool Foundation, Runtime Selection, and Manuscript Parsing | Scaffold CLI, pin deps/runtime/model, parse manuscript into deterministic sentences | verified | `29c3f8f` | Uses pinned `kokoro-onnx==0.6.1` / `onnxruntime==1.32.0` on Python 3.13 because reference `kokoro` 0.9.4 requires Python <3.13; ONNX weights/voices from `kokoro-onnx` model-files-v1.1 release with pinned SHA-256s. |
| 2: Synthesis, Word Timings, Loudness, and Manifest Generation | Synthesize clips, estimate word timings, loudness-fit, validate manifest, generate story + auditions | verified | `ad2edf2` | 32 `af_heart` clips, `narration.json` checks=pass, 3 audition MP3s under `docs/audio/auditions/`; independent ebur128 measured -16.3 LUFS / -2.1 dBTP true peak (1.8 LU LRA) with uniform +10.20 dB gain and -2.00 dBFS limiter. |
| 3: Documentation, Licence Metadata, and Integrated Verification | Document pipeline, provenance, licences, status; run full verification | verified | `c5de55a` | Docs updated in `tools/narrate/README.md`, `docs/audio/narration.md`, `docs/dependency-licenses.md`, `conductor/product.md`, `conductor/tech-stack.md`, `README.md`; runtime licence pin corrected to MIT in `fbe55e7`. |
| R1: Review Fixes | Resolve review findings F1–F4 | verified | `d5a10a7` | Transactional clip/audition publication rollback, runtime SHA-256 digest enforcement, direct synthesis-layer unit tests, deferred audition publication; delta re-review PASS. |

## Requirements

- [x] `FR-1` — Isolated `tools/narrate/` CLI with pinned deps and gitignored venv/models (tests: `tools/narrate/tests/test_config.py`, `test_cli.py`)
- [x] `FR-2` — Pinned Kokoro-82M v1.0 model/runtime metadata recorded and enforced at runtime (tests: `test_config.py`, `test_synthesis.py`; manifest model metadata)
- [x] `FR-3` — Parse all 10 manuscript pages with clean narration text (tests: `test_manuscript.py`)
- [x] `FR-4` — Deterministic sentence IDs and exact single-space text reconstruction (tests: `test_sentences.py`, `test_manifest.py`)
- [x] `FR-5` — Synthesize sentence MP3 clips, prune stale owned clips, generate auditions (tests: `test_generate.py`, `test_audio.py`, committed clips/auditions)
- [x] `FR-6` — Word timings ordered, integer, monotonic, in-range, `timingSource: estimated` fallback (tests: `test_timing.py`, `test_manifest.py`)
- [x] `FR-7` — Uniform story gain/limiter targeting -16 LUFS ±1 / ≤ -1.5 dBTP, measured evidence (ffmpeg ebur128 audit: -16.3 LUFS / -2.1 dBTP)
- [x] `FR-8` — Atomic manifest validation and failure-safe publication/rollback (tests: `test_manifest.py`, `test_generate.py`; validate CLI pass)
- [x] `FR-9` — Three docs-only audition voices with deferred publication (3 MP3s, `test_generate.py`)
- [x] `FR-10` — Documentation, provenance, and licence metadata (README/docs/licences/product/tech-stack)
- [x] `FR-11` — Python unittest coverage including direct synthesis layer (9 test modules, 112 tests)
- [x] `NFR-1` — No app runtime audio/UI/PWA changes (app diff empty; E2E third-party/no-console checks pass)
- [x] `NFR-2` — Exact pins, model revision/digests, deterministic IDs/timings (`requirements.txt`, `config.py`, `test_synthesis.py`)
- [x] `NFR-3` — Shipped narration ≤ 2.5 MB (1,292,888 bytes); auditions docs-only; no tracked venv/models/cache
- [x] `NFR-4` — Provenance/licence docs, no secrets or tracked weights (docs + `git ls-files` audit)
- [x] `NFR-5` — Staging workspace, atomic manifest, transactional publication rollback (tests: `test_generate.py`, `test_manifest.py`)
- [x] `NFR-6` — Isolated module layout under `tools/narrate/` (README commands; no app imports)
- [x] `NFR-7` — Uniform story gain/limiter and clean parser text (loudness audit; manifest text)
- [x] `NFR-8` — App unchanged and `pnpm verify:full` green (integrated/phase-R1 evidence)
- [x] `AC-1` — 32 clips cover all 10 pages; manifest validates (validate CLI pass)
- [x] `AC-2` — Manifest contract fields, IDs/order, paths, durations, word timings validated (`test_manifest.py`, validate)
- [x] `AC-3` — Loudness target met and measured (-16.3 LUFS / -2.1 dBTP)
- [x] `AC-4` — Three audition voices exist for the same excerpt (`docs/audio/auditions/tortoise-and-hare/*.mp3`)
- [x] `AC-5` — README/docs/licences/product/tech-stack document pipeline, provenance, local-only GPL tools, pending human voice approval
- [x] `AC-6` — 112 narration tests pass; failure/atomicity tests pass; `pnpm verify:full` passes
- [x] `AC-7` — Git hygiene, shipped audio 1,292,888 bytes ≤ 2.5 MB, PWA precache unchanged (14 entries / 116.05 KiB)

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| narration unit tests | `python -m unittest discover -s tools/narrate/tests -p "test_*.py"` | pass (112 tests, exit 0) | `conductor/archive/20261216-kokoro-narration-pipeline/verification/phase-R1.md` |
| narration validation | `tools/narrate/.venv/Scripts/python.exe tools/narrate/narrate.py validate --story tortoise-and-hare` | pass (10 pages, 32 sentences, checks=pass, 78.60 s) | `conductor/archive/20261216-kokoro-narration-pipeline/verification/phase-R1.md` |
| static/unit/assets/build | `pnpm verify` (format:check, lint, check, test:coverage 36 tests 89.69%, validate:assets 7/7, build precache 14 entries 116.05 KiB) | pass | `conductor/archive/20261216-kokoro-narration-pipeline/verification/integrated.md` |
| e2e/a11y | `pnpm test:e2e` | pass (32 passed, 2 skipped, Chromium + WebKit) | `conductor/archive/20261216-kokoro-narration-pipeline/verification/integrated.md` |
| visual | `pnpm test:visual` | pass (1 passed) | `conductor/archive/20261216-kokoro-narration-pipeline/verification/integrated.md` |
| integrated full gate | `pnpm verify:full` on `d5a10a7` | pass (exit 0) | `conductor/archive/20261216-kokoro-narration-pipeline/verification/phase-R1.md`, `verification/integrated.md` |
| loudness/audio size | independent ffmpeg ebur128 audit of committed clips | pass (-16.3 LUFS, -2.1 dBTP, LRA 1.8 LU; 1,292,888 bytes) | `conductor/archive/20261216-kokoro-narration-pipeline/verification/phase-2.md` |

## Review

- **Verdict:** `PASS`
- **Rounds:** 1 review round + 1 fix round (delta re-review PASS)
- **Fixed:** 4 findings (F1 Medium, F2–F4 Low)
- **Accepted/deferred:** 0 (see `review.md`)

## Deviations and risks

- **Runtime choice:** reference `kokoro` 0.9.4 requires Python <3.13, so the pipeline uses pinned `kokoro-onnx==0.6.1` / `onnxruntime==1.32.0` with Kokoro-82M v1.0 ONNX weights/voices from the official `kokoro-onnx` `model-files-v1.1` release (HF model revision `f3ff3571791e39611d31c381e3a41a3af07b4987`; SHA-256 digests pinned and enforced at runtime). Recorded and accepted in Phase 1 and documented in `docs/dependency-licenses.md`.
- **Licence correction:** installed `kokoro-onnx==0.6.1` metadata ships MIT; `config.py` runtime licence pin and docs were aligned in `fbe55e7`.
- **Human-only voice approval remains pending:** three audition samples exist (`af_heart`, `af_bella`, `af_nicole`) and the story defaults to provisional `af_heart`; final voice selection requires human listening and is intentionally not claimed here.
- **Local-only tooling:** `ffmpeg`/`ffprobe` (GPLv3), `phonemizer` (GPLv3+), and eSpeak NG via `espeakng-loader` (GPLv3) are not redistributed and not app runtime.

## Follow-ups

- Human listening/approval of the final narration voice (choose `af_heart`, `af_bella`, `af_nicole`, or regenerate with `--voice`); reader playback/read-along UI and narration playback wiring are later tracks, not part of this PR.

## Rollback

```bash
# Merge commit
git revert --no-edit -m 1 <merge-commit>

# Squash commit
git revert --no-edit <squash-commit>
```

No migrations or runtime flags: reverting removes the isolated `tools/narrate/` pipeline, generated narration/manifest/audition files, and their documentation; app runtime is unaffected.
