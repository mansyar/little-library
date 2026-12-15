# Phase 2 Verification — Synthesis, Word Timings, Loudness, and Manifest Generation

- **Track:** 20261216-kokoro-narration-pipeline — Build the Kokoro narration pipeline with voice audition, sentence clips, word timings, loudness, and licence metadata
- **Phase:** 2 — Synthesis, Word Timings, Loudness, and Manifest Generation
- **Date:** 2026-12-16
- **Branch:** `t3/kokoro-narration-pipeline` (worktree branch assigned to this track checkout; no branch switch performed)
- **Base commit:** `9662bc733dcc421d65221e79a4de683a3659cc4b`
- **Head commit:** `e41dcc27213de6b0a1d492b5c4365ed3dab3aced`
- **Result:** verified

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| exact phase verification | `python -m unittest discover -s tools/narrate/tests -p "test_*.py" && tools/narrate/.venv/Scripts/python.exe tools/narrate/narrate.py validate --story tortoise-and-hare && pnpm verify` | 0 | Combined gate passed on head `e41dcc2`: 86 narration tests, real manifest/clip validation, and all `pnpm verify` layers |
| unit (system Python 3.13.5) | `python -m unittest discover -s tools/narrate/tests -p "test_*.py"` | 0 | 86 tests passed (31 existing + 55 new standard-library tests for timing, audio/loudness, manifest/atomicity, generation/pruning, alternate voice, CLI failures) |
| real generation (venv) | `tools/narrate/.venv/Scripts/python.exe tools/narrate/narrate.py generate --story tortoise-and-hare --voice af_heart --speed 0.9` | 0 | 32 clips, 78.60 s, 1,292,888 bytes; measured -16.30 LUFS, -2.10 dBTP, target pass; uniform gain +10.20 dB, limiter ceiling -2.00 dBFS; pruned stale clips: none |
| auditions (venv) | `tools/narrate/.venv/Scripts/python.exe tools/narrate/narrate.py auditions --story tortoise-and-hare --speed 0.9` | 0 | `page-1` excerpt at speed 0.9; 3 docs-only MP3s (`af_heart`, `af_bella`, `af_nicole`), total 377,548 bytes |
| validation (venv) | `tools/narrate/.venv/Scripts/python.exe tools/narrate/narrate.py validate --story tortoise-and-hare` | 0 | `validated tortoise-and-hare: 10 pages, 32 sentences`; per-page counts cover 3, page-1 2, page-2 3, page-3 4, page-4 3, page-5 3, page-6 3, page-7 4, page-8 5, end 2; `manifest narration.json: voice=af_heart, clips=32, duration=78.60s, checks=pass` |
| phase gate | `pnpm verify` | 0 | format:check, lint, svelte-check (0 errors/warnings), vitest coverage (36 tests, 89.69% statements), validate:assets 7/7, vite build, PWA precache 14 entries (116.05 KiB) all passed |
| independent loudness measurement | `ffmpeg -hide_banner -nostats -i cover-01.mp3 ... -i end-02.mp3 -filter_complex "[0:a]...[31:a]concat=n=32:v=0:a=1,ebur128=peak=true" -f null -` on the 32 committed clips in manifest order | 0 | Integrated loudness -16.3 LUFS, true peak -2.1 dBFS, LRA 1.8 LU; target -16.0 ± 1.0 LUFS and ≤ -1.5 dBTP: pass |
| inventory and hygiene | PowerShell clip size/count audit, `ffprobe` on sample/audition files, `git status --porcelain` | 0 | 32 MP3 clips, 1,292,888 bytes (budget 2,621,440 bytes); no unrelated files in `public/audio/tortoise-and-hare/`; `tools/narrate/tmp/` empty; no `.venv`, `models/`, `tmp/`, or cache entries tracked or shown by `git status` |

## Loudness and size measurements

- **Shipped story clips:** 32 MP3 files under `public/audio/tortoise-and-hare/` covering cover (3), page-1 (2), page-2 (3), page-3 (4), page-4 (3), page-5 (3), page-6 (3), page-7 (4), page-8 (5), end (2).
- **Total shipped audio size:** 1,292,888 bytes (≈ 1.23 MiB), within the 2,621,440-byte (2.5 MB) budget (49.3% of budget).
- **Total narration duration:** 78.60 s (78,600 ms summed from manifest `durationMs`; 32/32 clips probed as MP3, 44,100 Hz, mono, 128,000 bps, each `durationMs` within the 10 ms tolerance).
- **Uniform story-level processing:** one common gain of +10.20 dB applied to every clip, one consistent limiter with -2.00 dBFS ceiling (`alimiter`, attack 5 ms, release 50 ms, level disabled). No clipping.
- **Measured loudness on concatenated final encoded MP3s:**
  - Integrated loudness: **-16.3 LUFS** (tool output: -16.30 LUFS); target -16.0 LUFS ± 1.0 LU: **pass**.
  - True peak: **-2.1 dBTP** (tool output: -2.10 dBTP); target ≤ -1.5 dBTP: **pass**.
  - Loudness range (LRA): 1.8 LU.
- **Word timings:** all 32 sentences use deterministic proportional fallback timings with `timingSource: "estimated"` (no model timestamps are returned by `kokoro-onnx` 0.6.1); exact token coverage/order, integer `startMs`/`endMs`, monotonic and within `durationMs` validated.
- **Audition MP3s (docs-only, same `page-1` excerpt, speed 0.9, MP3 44.1 kHz mono 128 kbps):**

  | File | Duration | Size |
  | --- | --- | --- |
  | `docs/audio/auditions/tortoise-and-hare/af_heart.mp3` | 6.496 s | 104,951 bytes |
  | `docs/audio/auditions/tortoise-and-hare/af_bella.mp3` | 6.885 s | 111,221 bytes |
  | `docs/audio/auditions/tortoise-and-hare/af_nicole.mp3` | 10.006 s | 161,376 bytes |

  Audition total: 377,548 bytes. They are not referenced by app source or precache.

## Runtime and model provenance

- **Model:** `hexgrad/Kokoro-82M` v1.0 (Apache-2.0), pinned revision `f3ff3571791e39611d31c381e3a41a3af07b4987`.
- **Runtime:** `kokoro-onnx==0.6.1` (Apache-2.0) with `onnxruntime==1.32.0` (MIT), exact-pinned in `tools/narrate/requirements.txt`; runtime string in manifest: `kokoro-onnx 0.6.1 / onnxruntime 1.32.0`.
- **Voice and language:** `af_heart` (default), `en-US` (Kokoro `en-us`), speed `0.9`.
- **Manifest:** `stories/tortoise-and-hare/narration.json`, `schemaVersion: 1`, `storyId: "tortoise-and-hare"`, `language: "en-US"`, `voice: "af_heart"`, 32 sentences, canonical page/sentence order, all clip paths `audio/tortoise-and-hare/<sentence-id>.mp3`, trailing newline.
- **Model files and venv:** local gitignored `tools/narrate/models/` and `tools/narrate/.venv/`; the Phase 1 ONNX weight/voices SHA-256 pins are unchanged and not committed.

## Acceptance criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| AC-1 | Running the documented pipeline for `tortoise-and-hare` with `af_heart` creates sentence MP3s covering cover, pages 1–8, and end, plus `narration.json`; every clip path exists and is non-empty. | Real `generate --story tortoise-and-hare --voice af_heart --speed 0.9` exited 0 and produced 32 MP3 clips and `stories/tortoise-and-hare/narration.json`; `validate` confirmed all clip paths exist, are non-empty, and probe as MP3 44.1 kHz mono; total 1,292,888 bytes. | met |
| AC-2 | `narration.json` passes shared contract checks: unique IDs, page coverage, sentence text reconstruction, clip path rules, duration tolerance, word-token coverage/order, monotonic in-range timings, `timingSource`, and model metadata. | `tools/narrate/narrate.py validate --story tortoise-and-hare` exited 0 with `manifest narration.json: voice=af_heart, clips=32, duration=78.60s, checks=pass`; `test_manifest.py` and `test_timing.py` cover rejection cases and atomic writes. | met |
| AC-3 | Concatenated narration measures within -16 LUFS ± 1 LU integrated and ≤ -1.5 dBTP true peak; one uniform story-level gain is applied; measurements are reported. | Independent `ffmpeg` `ebur128=peak=true` on the 32 committed clips measured -16.3 LUFS integrated and -2.1 dBTP true peak (generation output: -16.30 LUFS, -2.10 dBTP, pass) with one uniform +10.20 dB gain and -2.00 dBFS limiter ceiling. | met |
| AC-4 | Audition files exist for `af_heart`, `af_bella`, and `af_nicole` under `docs/audio/auditions/tortoise-and-hare/`; regenerating with another voice produces consistent clips/manifest and prunes stale owned clips. | Real `auditions` command produced all three MP3s from the same `page-1` excerpt (total 377,548 bytes); `test_generate.py` covers alternate-voice regeneration updating manifest voice and consistent clip overwrite, stale owned clip pruning, preservation/reporting of unrelated files, and pruning only after successful publish. | met |
| AC-6 | Python unit tests pass; expected failure modes exit non-zero with actionable messages and do not leave a half-written manifest; `pnpm verify:full` passes unchanged. | 86 stdlib `unittest` tests passed under system Python; failure-mode/atomicity tests cover missing ffmpeg/ffprobe/model/manifest/clip, synthesis/transcode failure, and prior manifest/clip preservation; `pnpm verify` exited 0 unchanged. | met |
| NFR-2 | Reproducibility: exact-pinned dependencies, pinned model revision, recorded voice/speed/runtime, deterministic IDs/fallback timings, same config produces same sentence set/manifest structure/clip paths. | Exact pins in `requirements.txt`; model metadata in manifest; all `timingSource` values `"estimated"`; deterministic IDs and fallback timings covered by unit tests and real validate. | met |
| NFR-3 | Committed shipped narration audio ≤ 2.5 MB total; auditions small and docs-only; model weights/venv never in Git/app bundle. | 32 clips total 1,292,888 bytes ≤ 2,621,440 bytes; auditions 377,548 bytes docs-only; `git status` clean with `.venv`, `models/`, `tmp/` ignored and not committed; precache unchanged. | met |
| NFR-5 | A failed synthesis, transcode, or loudness step leaves previous valid manifest/clips intact or exits non-zero with a clear error; no half-written manifest. | Temp workspace cleanup, atomic publication (clips then manifest then prune), and `write_manifest_atomic` temp+`os.replace`; `test_generate.py` and `test_manifest.py` verify failure leaves prior manifest/clips intact and no partial final output. | met |
| NFR-7 | Narration calm, clear, consistent; no clipping, no abrupt loudness jumps, no spoken stage directions; title/subtitle/credit and moral narrated naturally. | One uniform story gain/limiter across all 32 clips; measured LRA 1.8 LU, true peak -2.1 dBTP (no clipping); manuscript-derived sentence text reaches all cover/end/moral content; `validate` reconstructs exact page text. | met |

## Evidence paths

- `.conductor/evidence/phase-2-generate.log` (gitignored) — real generation output with clip count, duration, size, loudness/peak pass, gain/limiter settings
- `.conductor/evidence/phase-2-auditions.log` (gitignored) — real audition output with excerpt, durations, sizes, paths
- `.conductor/evidence/phase-2-validate.log` (gitignored) — real validation output
- `.conductor/evidence/phase-2-loudness.txt` (gitignored) — raw ffmpeg `ebur128` summary/measurement on committed clips
- Generated assets: `public/audio/tortoise-and-hare/*.mp3` (32 files), `stories/tortoise-and-hare/narration.json`, `docs/audio/auditions/tortoise-and-hare/*.mp3` (3 files)
- Implementation: `tools/narrate/config.py`, `tools/narrate/timing.py`, `tools/narrate/audio.py`, `tools/narrate/synthesis.py`, `tools/narrate/manifest.py`, `tools/narrate/generate.py`, `tools/narrate/narrate.py`
- Tests: `tools/narrate/tests/test_timing.py`, `tools/narrate/tests/test_audio.py`, `tools/narrate/tests/test_manifest.py`, `tools/narrate/tests/test_generate.py`

## Deviations

- Checkout branch is `t3/kokoro-narration-pipeline` rather than the brief's `feat/20261216-kokoro-narration-pipeline`; the brief forbids switching branches, so all Phase 2 commits remain on the assigned worktree branch (base `9662bc7`).
- ONNX runtime remains the Phase 1 pinned fallback (`kokoro-onnx==0.6.1`, `onnxruntime==1.32.0`) because the reference `kokoro` package is incompatible with Python 3.13; all timings are marked `"estimated"` as no model word timestamps are available from this runtime.

## Notes

- Commits: `165b441` (implementation), `263637d` (generated narration, auditions, manifest), `e41dcc2` (tests). Binary assets were committed in a dedicated asset commit; evidence file left uncommitted for the conductor state commit.
- `validate` preserves the Phase 1 line `validated tortoise-and-hare: 10 pages, 32 sentences`, appends per-page counts and manifest validation details, and still fails cleanly on missing/malformed manifests or clips.
- No app source, package/PWA/precache files, other track files, plan/spec/metadata files, or Phase 3 documentation deliverables were modified. `pnpm verify` production build/precache stayed green and unchanged.
- Real generation and auditions were run synchronously with the local venv; no network access or subagents were used.

## Primary verification

- **Date:** 2026-12-16
- **Head verified:** `e41dcc27213de6b0a1d492b5c4365ed3dab3aced` (squashed to `ad2edf2`)
- **Command:** `python -m unittest discover -s tools/narrate/tests -p "test_*.py" && tools/narrate/.venv/Scripts/python.exe tools/narrate/narrate.py validate --story tortoise-and-hare && pnpm verify`
- **Exit code:** 0
- **Result:** verified — 86 narration unit tests passed; `validate --story tortoise-and-hare` reported 10 pages / 32 sentences and `manifest narration.json: voice=af_heart, clips=32, duration=78.60s, checks=pass`; `pnpm verify` passed format:check, lint, svelte-check, 36 vitest tests at 89.69% statements, 7/7 asset checks, and production build/precache.
- **Additional checks:** independent ffmpeg `ebur128=peak=true` over the 32 committed clips in manifest order measured -16.3 LUFS integrated, -2.1 dBTP true peak, 1.8 LU LRA (within -16 ±1 LUFS and ≤ -1.5 dBTP); shipped audio total 1,292,888 bytes ≤ 2,621,440 bytes; auditions total 377,548 bytes; phase guard confirmed clean working tree and all changes within Touches.
- **Accepted deviations:** checkout branch is `t3/kokoro-narration-pipeline` as assigned to the T3 worktree; ONNX runtime (`kokoro-onnx==0.6.1`) with deterministic `estimated` word timings remains necessary because the reference package requires Python <3.13 and the runtime exposes no word timestamps.
