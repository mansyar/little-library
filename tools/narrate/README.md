# Little Library narration tool

Local, build-time Python CLI that turns a story manuscript into committed
sentence MP3 clips and a typed word-timing manifest using Kokoro TTS v1.0. It
is **not** an app runtime dependency: the web app only consumes static clips
and JSON and never invokes Python or TTS.

For artifact contract, licence/provenance details, loudness measurements and
voice audition status, see [docs/audio/narration.md](../../docs/audio/narration.md).

## Prerequisites (Windows, run from repo root)

- Python 3.13 (the reference `kokoro` package requires Python <3.13, so this
  tool uses the pinned ONNX CPU runtime instead).
- `ffmpeg` and `ffprobe` on `PATH` (verified locally with 8.1.1), including
  `libmp3lame`, `alimiter` and `ebur128`. These are local-only build tools and
  are not redistributed with the app.
- Node 24 / pnpm 12 only if you also run the app gates (`pnpm verify`,
  `pnpm verify:full`). The unit tests need only system Python 3.13 and the
  standard library.

No credentials, API keys or third-party network requests are needed at run
time after setup. Model weights are downloaded once from the official URLs
below.

## Setup

### 1. Create the local virtual environment and install exact pins

```powershell
python -m venv tools/narrate/.venv
tools/narrate/.venv/Scripts/python.exe -m pip install -r tools/narrate/requirements.txt
```

`tools/narrate/requirements.txt` pins `kokoro-onnx==0.6.1`,
`onnxruntime==1.32.0`, `numpy==2.5.5`, `phonemizer==3.6.0`,
`espeakng-loader==0.2.4` and their transitive Python dependencies exactly.

### 2. Download the Kokoro v1.0 ONNX model files

Place both files in `tools/narrate/models/`:

| File               | Source URL                                                                                        | SHA-256                                                            |
| ------------------ | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `kokoro-v1.0.onnx` | `https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.1/kokoro-v1.0.onnx` | `beb0d1848dee9a49da392cc3df26958d46cfa35d321edf434f52949153f0df3a` |
| `voices-v1.0.bin`  | `https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.1/voices-v1.0.bin`  | `bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d` |

The URLs and digests are also recorded in `tools/narrate/config.py`. The tool
enforces both pinned SHA-256 digests at runtime before loading the model; a
mismatch fails with the file path, expected and actual digest, and
re-download instructions. You can also verify the download manually from the
repo root:

```powershell
Get-FileHash tools/narrate/models/kokoro-v1.0.onnx -Algorithm SHA256
Get-FileHash tools/narrate/models/voices-v1.0.bin -Algorithm SHA256
```

### 3. Keep local-only files out of Git

`.gitignore` already excludes `tools/narrate/.venv/`, `tools/narrate/models/`,
`tools/narrate/.cache/`, `tools/narrate/tmp/`, and Python bytecode caches.
Never commit the venv or model weights.

## Commands

Run all commands from the repo root with the venv interpreter.

### Generate full story narration (default `af_heart`, speed 0.9)

```powershell
tools/narrate/.venv/Scripts/python.exe tools/narrate/narrate.py generate --story tortoise-and-hare
```

Equivalent explicit invocation:

```powershell
tools/narrate/.venv/Scripts/python.exe tools/narrate/narrate.py generate --story tortoise-and-hare --voice af_heart --speed 0.9
```

Regenerate the whole story with another voice (for example after auditioning):

```powershell
tools/narrate/.venv/Scripts/python.exe tools/narrate/narrate.py generate --story tortoise-and-hare --voice af_bella --speed 0.9
```

`generate` rewrites all sentence clips for the story and the manifest with the
chosen voice, updates `voice` and metadata in the manifest, and prunes stale
owned sentence clips. Unrelated files in the clip directory are preserved and
reported.

### Generate voice audition samples

```powershell
tools/narrate/.venv/Scripts/python.exe tools/narrate/narrate.py auditions --story tortoise-and-hare --speed 0.9
```

Writes the same `page-1` excerpt at speed 0.9 for `af_heart`, `af_bella` and
`af_nicole` under `docs/audio/auditions/tortoise-and-hare/<voice>.mp3`. These
are docs-only review artifacts, never referenced by the app or precache. All
three voices are rendered and probed in the temporary workspace before any
audition file is published; a late failure leaves existing audition files
unchanged.

### Validate committed narration

```powershell
tools/narrate/.venv/Scripts/python.exe tools/narrate/narrate.py validate --story tortoise-and-hare
```

Expected summary (current `af_heart` output):

```text
validated tortoise-and-hare: 10 pages, 32 sentences
cover: 3 sentence(s)
page-1: 2 sentence(s)
page-2: 3 sentence(s)
page-3: 4 sentence(s)
page-4: 3 sentence(s)
page-5: 3 sentence(s)
page-6: 3 sentence(s)
page-7: 4 sentence(s)
page-8: 5 sentence(s)
end: 2 sentence(s)
manifest narration.json: voice=af_heart, clips=32, duration=78.60s, checks=pass
```

### Run unit tests

```powershell
python -m unittest discover -s tools/narrate/tests -p "test_*.py"
```

The suite is 112 stdlib-only unit tests; it does not require the venv, model
files or `ffmpeg` for unit tests (external tools are injected/faked in tests).

## Outputs

| Output           | Location                                                                                  |
| ---------------- | ----------------------------------------------------------------------------------------- |
| Sentence clips   | `public/audio/tortoise-and-hare/<sentence-id>.mp3` (32 files, mono 44.1 kHz 128 kbps MP3) |
| Manifest         | `stories/tortoise-and-hare/narration.json` (`schemaVersion: 1`)                           |
| Audition samples | `docs/audio/auditions/tortoise-and-hare/{af_heart,af_bella,af_nicole}.mp3`                |

Manifest clip paths are relative (`audio/tortoise-and-hare/<sentence-id>.mp3`).
The app serves `public/audio/...` as `/audio/...`; the manifest does not
reference the docs-only auditions.

## Architecture and module map

| Module                        | Responsibility                                                                                                                                                                |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tools/narrate/narrate.py`    | CLI entry point: `generate`, `auditions`, `validate` subcommands and summary output.                                                                                          |
| `tools/narrate/config.py`     | Paths, story/page ids, pinned model/runtime metadata and file URLs/SHA-256 digests, voice/speed defaults, MP3 and loudness settings.                                          |
| `tools/narrate/manuscript.py` | Deterministic Markdown manuscript parser for title/subtitle/credit and 10 pages (`cover`, `page-1`..`page-8`, `end`); validates required fields and composes read-aloud text. |
| `tools/narrate/sentences.py`  | Deterministic sentence splitter (`<page-id>-01`, ...) and exact reconstruction check.                                                                                         |
| `tools/narrate/synthesis.py`  | Lazy Kokoro ONNX backend: checks pinned package versions, verifies model-file existence and pinned SHA-256 digests, rejects empty/silent synthesis.                           |
| `tools/narrate/timing.py`     | Deterministic proportional fallback word timings (`estimated`) and timing validation.                                                                                         |
| `tools/narrate/audio.py`      | `ffmpeg`/`ffprobe` wrappers: probing, WAV writing, uniform gain + `alimiter` MP3 encoding, `ebur128` loudness/true-peak measurement.                                          |
| `tools/narrate/manifest.py`   | Manifest build, atomic JSON writing, contract validation.                                                                                                                     |
| `tools/narrate/generate.py`   | Story/audition generation orchestration, loudness fitting loop, atomic publish, stale-clip pruning.                                                                           |

### Loudness and timing approach

- Every sentence is synthesized to a raw WAV at 24 kHz, then all clips are
  encoded through one uniform story-level chain: resample to 44.1 kHz, apply
  one common gain, apply one limiter ceiling (`alimiter`, level disabled), and
  encode mono 128 kbps MP3. The gain/ceiling are fitted by measuring the
  concatenated encoded clips with `ffmpeg ebur128=peak=true` until integrated
  loudness is within `-16 LUFS ± 1 LU` and true peak is `<= -1.5 dBTP`
  (target window -16.0 ± 1.0 LUFS, <= -1.5 dBTP; limiter ceiling starts at
  -2.00 dBFS).
- Clip durations are probed from the encoded MP3 with `ffprobe` and must
  match `durationMs` within 10 ms. Word timings are deterministic,
  character-weighted proportional spans across the measured clip; all current
  sentences use `timingSource: "estimated"` because `kokoro-onnx` 0.6.1 does
  not expose model word timestamps.

### Failure, atomicity and pruning behavior

- Missing `ffmpeg`/`ffprobe`, missing packages, version mismatches, missing
  model files, SHA-256 digest mismatches or malformed manuscripts fail early
  with actionable messages and a non-zero exit code; no partial manifest is
  published.
- Synthesis, loudness fitting, probing and manifest validation all happen in a
  temporary workspace under `tools/narrate/tmp/` (gitignored) before any final
  clip is replaced. Existing destination clips are backed up in the workspace,
  clips are copied into place atomically, `narration.json` is written via a
  same-directory temp file + replace, and stale owned sentence clips are pruned
  only after success. If any clip publication or manifest write fails, all
  destination clips are restored byte-for-byte (newly created clips are
  removed), stale clips are not pruned, and the original error is re-raised.
- Stale-clip pruning deletes only files matching owned sentence patterns
  (`<page-id>-<nn>.mp3` for the canonical page ids) that are not in the new
  sentence set; unrelated files are left untouched and reported.
- A failed run leaves the previous valid manifest and clips intact.

## Troubleshooting

| Symptom                                                        | Fix                                                                                                                                                                     |
| -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `missing required audio tool(s): ffmpeg, ffprobe`              | Install ffmpeg (with `libmp3lame`, `alimiter`, `ebur128`) and put both executables on `PATH`.                                                                           |
| `missing Python package 'kokoro-onnx' ...` or version mismatch | Recreate/install the venv with `tools/narrate/requirements.txt` as shown above.                                                                                         |
| `missing required model file: ...`                             | Download the two ONNX files from the URLs in the table and place them in `tools/narrate/models/`.                                                                       |
| `SHA-256 mismatch for ...` (model file digest mismatch)        | Delete the mismatched file, re-download it from the URL in the model-files table, and re-run; the tool enforces the pinned digest automatically.                        |
| `missing narration manifest ... generate it with ...`          | Run `validate` after `generate` for that story.                                                                                                                         |
| Manifest check fails on duration or clip format                | Regenerate the story with `generate`; do not hand-edit `narration.json` or clips.                                                                                       |
| Word timings are `estimated`                                   | Expected with `kokoro-onnx` 0.6.1: it returns audio without model word timestamps, so the deterministic proportional fallback is used.                                  |
| Reference `kokoro` package will not install on Python 3.13     | Expected: it requires Python <3.13. Use the pinned ONNX runtime (`kokoro-onnx==0.6.1` + `onnxruntime==1.32.0`) on Python 3.13 as documented; do not change pins ad hoc. |

## Licensing note

Kokoro-82M v1.0 weights are Apache-2.0. Local-only tools include `ffmpeg` /
`ffprobe` (GPLv3), eSpeak NG (GPLv3 via `espeakng-loader`/`phonemizer`) and
GPLv3+ `phonemizer`; they are used only by this local build-time tool, are not
redistributed and are not part of the app bundle. Full package-level details
are in [`docs/dependency-licenses.md`](../../docs/dependency-licenses.md) and
[`docs/audio/narration.md`](../../docs/audio/narration.md).
