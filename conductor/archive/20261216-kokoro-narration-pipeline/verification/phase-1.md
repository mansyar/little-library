# Phase 1 Verification — Tool Foundation, Runtime Selection, and Manuscript Parsing

- **Track:** 20261216-kokoro-narration-pipeline — Build the Kokoro narration pipeline with voice audition, sentence clips, word timings, loudness, and licence metadata
- **Phase:** 1 — Tool Foundation, Runtime Selection, and Manuscript Parsing
- **Date:** 2026-12-16
- **Branch:** `t3/kokoro-narration-pipeline` (worktree branch assigned to this track checkout; no branch switch performed)
- **Base commit:** `f811624bb53ffbc1f19e4a80a3a08410b5fa0897`
- **Head commit:** `979f28b183237d4f1c61dee2ab83fbac6249b18d`
- **Result:** verified

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| unit (system Python 3.13.5) | `python -m unittest discover -s tools/narrate/tests -p "test_*.py"` | 0 | 31 tests passed (config pins, manuscript parsing, sentence splitting/reconstruction, CLI validate) |
| phase gate | `pnpm verify` | 0 | format:check, lint, svelte-check, vitest coverage (36 tests, 89.69% statements), validate:assets 7/7, vite build all passed |
| exact phase verification | `python -m unittest discover -s tools/narrate/tests -p "test_*.py" && pnpm verify` | 0 | Combined command passed on head `979f28b` |
| runtime spike | `tools/narrate/.venv/Scripts/python.exe .conductor/evidence/kokoro-spike.py` | 0 | Real Kokoro v1.0 ONNX synthesis with `af_heart`, speed `0.9`; 5.283 s WAV, 126,799 samples, 24 kHz mono, peak 0.3760, no warnings |
| parser CLI (venv Python) | `tools/narrate/.venv/Scripts/python.exe tools/narrate/narrate.py validate --story tortoise-and-hare` | 0 | `validated tortoise-and-hare: 10 pages, 32 sentences`; per-page counts cover 3, page-1 2, page-2 3, page-3 4, page-4 3, page-5 3, page-6 3, page-7 4, page-8 5, end 2 |
| ffprobe spike check | `ffprobe -v error -show_entries format=duration,size -show_entries stream=codec_name,sample_rate,channels -of default=noprint_wrappers=1 .conductor/evidence/kokoro-spike.wav` | 0 | `pcm_s16le`, 24000 Hz, 1 channel, duration 5.283292 s, size 253642 bytes |

## Runtime and model provenance

- **Reference `kokoro` package rejected:** latest `kokoro` on PyPI is `0.9.4` with `Requires-Python: <3.13,>=3.10`; the environment is Python 3.13.5, so it cannot be installed reliably here.
- **Chosen runtime:** `kokoro-onnx==0.6.1` (Apache-2.0), ONNX CPU via `onnxruntime==1.32.0`; complete exact-pinned dependency set in `tools/narrate/requirements.txt`.
- **Model:** `hexgrad/Kokoro-82M` v1.0, Apache-2.0, source <https://huggingface.co/hexgrad/Kokoro-82M>, Hugging Face revision `f3ff3571791e39611d31c381e3a41a3af07b4987`.
- **ONNX weights/voices:** `kokoro-v1.0.onnx` and `voices-v1.0.bin` from the `model-files-v1.1` release of the pinned runtime project (<https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.1/>), stored locally under gitignored `tools/narrate/models/`.
  - `kokoro-v1.0.onnx` SHA-256: `beb0d1848dee9a49da392cc3df26958d46cfa35d321edf434f52949153f0df3a` (325,505,369 bytes)
  - `voices-v1.0.bin` SHA-256: `bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d` (28,214,398 bytes)
- **Voice/config defaults:** voice `af_heart`, speed `0.9`, language `en-US` (Kokoro lang `en-us`), sample rate 24,000 Hz; audition voices `af_heart`, `af_bella`, `af_nicole`. All recorded in `tools/narrate/config.py`.
- **Local environment:** `tools/narrate/.venv` created (Python 3.13.5) with the pinned manifest and left in place for Phase 2; it is gitignored. Model files are also gitignored and not committed.

## Acceptance criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| AC-1 | Documented pipeline for `tortoise-and-hare` with `af_heart` creates sentence MP3s for cover, pages 1–8, end plus `narration.json` | Phase 1 foundation complete: CLI scaffold + `validate` command, pinned runtime proven by real `af_heart` synthesis spike, deterministic 10-page/32-sentence parse; clip synthesis and manifest generation are Phase 2 tasks | partial (Phase 1 scope met; Phase 2 completes clips/manifest) |
| AC-6 | Python unit tests pass; expected failure modes exit non-zero with actionable messages and do not leave a half-written manifest; `pnpm verify:full` passes unchanged | 31 stdlib `unittest` tests pass under system Python; CLI returns exit 1 with error message for malformed/missing input; `pnpm verify` passes unchanged; manifest atomicity/failure tests are Phase 2 | partial (Phase 1 scope met; manifest failure modes Phase 2) |

## Requirements coverage (Phase 1)

| ID | Evidence | Status |
| --- | --- | --- |
| FR-1 | `tools/narrate/narrate.py`, exact-pinned `requirements.txt`, setup comments, gitignored `.venv`/models/caches | met |
| FR-2 | `tools/narrate/config.py` pins Kokoro-82M v1.0 revision `f3ff357...`, `kokoro-onnx==0.6.1`, Apache-2.0, spike synthesis exit 0 | met |
| FR-3 | `tools/narrate/manuscript.py` parses exactly 10 pages (`cover`, `page-1`..`page-8`, `end`), cover title/subtitle/credit, story `Read-aloud`, end closing + `Moral`, strips emphasis/normalizes whitespace, actionable errors | met |
| FR-4 | `tools/narrate/sentences.py` deterministic IDs and single-space reconstruction verified across all 10 pages (32 sentences) | met |
| FR-11 | `tools/narrate/tests/` 31 tests: parsing, splitting, reconstruction, edge cases, malformed inputs, CLI exit behavior; Phase 2/3 will add synthesis/manifest/failure-mode tests | partial (Phase 1 scope met) |
| NFR-1 | Narration tool isolated under `tools/narrate/`; only stdlib imported by tests; app code untouched | met |
| NFR-2 | Exact dependency pins, pinned model revision and file SHA-256s, voice/speed config, deterministic IDs | met |
| NFR-4 | Apache-2.0 model/runtime provenance, official Hugging Face revision and runtime release URLs/digests recorded; no secrets | met |
| NFR-6 | Modules `config.py`, `manuscript.py`, `sentences.py`, `narrate.py` with clear boundaries; setup path in `requirements.txt`/`config.py` (full README in Phase 3) | met |

## Evidence paths

- Runtime spike script: `.conductor/evidence/kokoro-spike.py` (gitignored)
- Runtime spike output: `.conductor/evidence/kokoro-spike.wav` (gitignored; 5.283 s, 24 kHz mono PCM WAV, 253,642 bytes)
- Phase code: `tools/narrate/config.py`, `tools/narrate/manuscript.py`, `tools/narrate/sentences.py`, `tools/narrate/narrate.py`, `tools/narrate/requirements.txt`
- Phase tests: `tools/narrate/tests/test_config.py`, `test_manuscript.py`, `test_sentences.py`, `test_cli.py`
- Ignore rules: `.gitignore` (`.venv/`, `models/`, `.cache/`, `tmp/`, Python bytecode caches)

## Deviations

- `tools/narrate/config.py` documents the ONNX model files from the `kokoro-onnx` model-files-v1.1 release because the official `hexgrad/Kokoro-82M` Hugging Face repository hosts `.pt` voices and `config.json` but no ONNX export, and the reference `kokoro` package does not support Python 3.13. The chosen runtime/model pair matches the brief's pinned ONNX fallback; exact SHA-256 digests are recorded.
- Checkout branch is `t3/kokoro-narration-pipeline` rather than `feat/20261216-kokoro-narration-pipeline`; the brief forbids switching branches, so all commits are on the current branch (base `f811624`).

## Notes

- `__pycache__` directories created by local Python runs were removed; `.gitignore` now ignores them under `tools/narrate/`.
- `tools/narrate/.venv` and `tools/narrate/models/` remain in place and gitignored for Phase 2.
- The parser preserves exact text, quoted dialogue, contractions, punctuation, and moral text; sentence splitting keeps lowercase dialogue attributions attached (`"...!" said Hare.`) and avoids splitting inside open quotes (`"You kept going! You're steady and true."`).

## Primary verification

- **Date:** 2026-12-16
- **Head verified:** `979f28b183237d4f1c61dee2ab83fbac6249b18d` (squashed to `29c3f8f`)
- **Command:** `python -m unittest discover -s tools/narrate/tests -p "test_*.py" && pnpm verify`
- **Exit code:** 0
- **Result:** verified — 31 narration unit tests passed; `pnpm verify` passed format:check, lint, svelte-check, 36 vitest tests at 89.69% statements, 7/7 asset checks, and production build.
- **Additional checks:** `tools/narrate/.venv/Scripts/python.exe tools/narrate/narrate.py validate --story tortoise-and-hare` exited 0 with 10 pages and 32 sentences; phase guard confirmed clean working tree and all changes within Touches (`.gitignore`, `tools/narrate/**`).
- **Accepted deviations:** ONNX fallback runtime (`kokoro-onnx==0.6.1`) with pinned official model-files-v1.1 weights/digests because reference `kokoro` 0.9.4 requires Python <3.13; checkout branch is `t3/kokoro-narration-pipeline` as assigned to the T3 worktree.
