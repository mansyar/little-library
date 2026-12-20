# Narration audio

## Overview and current status

The narration for _The Sunny Meadow Race_ (`stories/tortoise-and-hare/`) is
produced by an isolated, local, build-time Python tool under
[`tools/narrate/`](../../tools/narrate/README.md). It parses the approved
manuscript, splits page read-aloud text into deterministic sentences,
synthesizes each sentence with Kokoro TTS v1.0, loudness-normalises the story
as one set, encodes mono MP3 clips and writes a typed timing manifest.

**Current status (2026-12-16):**

- Full story narration generated in the default voice `af_heart` at speed 0.9:
  32 sentence MP3 clips under `public/audio/tortoise-and-hare/` and
  `stories/tortoise-and-hare/narration.json`.
- Three docs-only voice audition samples generated under
  `docs/audio/auditions/tortoise-and-hare/` for `af_heart`, `af_bella` and
  `af_nicole`.
- **Voice approval is pending human listening.** The default `af_heart` is a
  provisional choice for this track; no final voice has been approved yet.
- **Reader playback and read-along are delivered (RM-9).** The reader
  `AudioController` streams the committed manifest clips on demand with
  gesture unlock, page/story lifecycle cleanup, Pause/Resume/Replay and
  read-along word highlighting; Sound persists under
  `little-library.reader.sound` (`{ "version": 1, "enabled": boolean }`,
  default on, safe fallback on corrupt/unavailable storage). Missing or
  blocked clips show a calm retry status via Listen. The app runtime still has
  no Python/TTS dependency and makes no third-party network requests.
- **PWA precache includes all narration and ambience/music audio (RM-16 delivered).** The 70-entry production precache (5,250,006 bytes, within the 5.5 MiB budget) contains the app shell (`**/*.{js,css,html,woff2,txt}` plus manifest/icons), the 11 painted WebPs and all 45 audio MP3s (32 narration clips plus 13 ambience/music beds), so narration plays offline after first load. The service worker registers only in production from the module entry (no inline script), with a calm `App update` notice for waiting updates.

## Reader playback integration (RM-9)

The reader resolves clips from `stories/<story-id>/narration.json` through
`src/lib/reader/audio.ts` (`AudioController`) and `narration-ui.ts`; there is
no Python/TTS code in the app bundle. Cover and end pages offer explicit-only
Listen; `Start story` or Listen unlocks audio inside the user gesture, and
story pages auto-play after unlock while Sound is on. Pause/Resume holds and
continues the current sentence/word, Replay restarts the page and resets the
highlight, navigation/Back/Forward/`Read again` stops and resets playback,
hidden tabs pause until resumed, and clip end does not auto-advance the page.
Sound defaults on and persists under `little-library.reader.sound`; turning it
off mutes/stops active narration and blocks auto-start on reload or unmute.
Missing, blocked or decode-failed clips show `Narration could not play right
now. Tap Listen to try again.` in a status element with no uncaught errors.
Playback consumes one native `HTMLAudioElement` per reader lifetime (no Web
Audio scheduler or third-party runtime dependency).

Story ambience/music beds and richer tap sounds complement this narration
under the same single Sound control; see [Story audio](story-audio.md) for the
beds, ducking behaviour and the pending human listening-approval gate.

## Model, runtime and local tool provenance

### Kokoro model

| Field                  | Value                                                                                                                                            |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Model id               | `hexgrad/Kokoro-82M`                                                                                                                             |
| Version                | `v1.0`                                                                                                                                           |
| Pinned revision        | `f3ff3571791e39611d31c381e3a41a3af07b4987`                                                                                                       |
| Licence                | Apache-2.0                                                                                                                                       |
| Official source        | [`https://huggingface.co/hexgrad/Kokoro-82M`](https://huggingface.co/hexgrad/Kokoro-82M)                                                         |
| Generated ONNX weights | `kokoro-v1.0.onnx` from the `kokoro-onnx` `model-files-v1.1` release, SHA-256 `beb0d1848dee9a49da392cc3df26958d46cfa35d321edf434f52949153f0df3a` |
| Generated voices file  | `voices-v1.0.bin` from the same release, SHA-256 `bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d`                              |

The ONNX files are downloaded locally into `tools/narrate/models/`, which is
gitignored; they are never committed or bundled. URLs and digests are pinned
in `tools/narrate/config.py`, and the runtime preflight enforces both pinned
SHA-256 digests before loading the model.

### Runtime choice

| Package       | Exact version | Licence (installed metadata)                  | Source                                                                                       |
| ------------- | ------------- | --------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `kokoro-onnx` | 0.6.1         | MIT (installed `LICENSE` in package metadata) | [`https://github.com/thewh1teagle/kokoro-onnx`](https://github.com/thewh1teagle/kokoro-onnx) |
| `onnxruntime` | 1.32.0        | MIT                                           | [`https://github.com/microsoft/onnxruntime`](https://github.com/microsoft/onnxruntime)       |

The reference `kokoro` PyPI package (0.9.4) requires Python `<3.13`, so this
Windows Python 3.13 environment uses the pinned ONNX CPU runtime instead:
`kokoro-onnx==0.6.1` with `onnxruntime==1.32.0`. The exact runtime string
recorded in the manifest is `kokoro-onnx 0.6.1 / onnxruntime 1.32.0`. All
runtime and transitive Python packages are exact-pinned in
`tools/narrate/requirements.txt`; see
[`docs/dependency-licenses.md`](../dependency-licenses.md) for the full
package-level licence table.

### Voice, speed and language

| Setting               | Value                                                     |
| --------------------- | --------------------------------------------------------- |
| Default voice         | `af_heart` (provisional, pending human audition approval) |
| Audition candidates   | `af_heart`, `af_bella`, `af_nicole`                       |
| Default speed         | `0.9` (calm pacing, configurable via `--speed`)           |
| Language              | `en-US` (Kokoro `en-us`)                                  |
| Synthesis sample rate | 24,000 Hz mono (encoded output 44.1 kHz mono MP3)         |

### Local-only tools (not redistributed, not app runtime)

- `ffmpeg` and `ffprobe` (local version 8.1.1) — audio resampling, gain,
  limiter, `libmp3lame` encoding, probing and `ebur128` loudness measurement.
  Local-only GPLv3 build tools; not redistributed, not in `dist/`, not required
  at app runtime.
- `espeakng-loader==0.2.4` loads eSpeak NG (GPLv3) for phonemization;
  `phonemizer==3.6.0` is GPLv3+ per its installed metadata. Used only inside
  the local Python venv by `kokoro-onnx`; not redistributed and not part of the
  app bundle. The installed `espeakng-loader` package metadata declares no
  licence field; it ships the eSpeak NG shared library and data.

No secrets, API keys or credentials are required or committed. After setup
the generation commands make no third-party network requests.

## Artifact contract and inventory

### Sentence clips

- **Location:** `public/audio/tortoise-and-hare/<sentence-id>.mp3`.
- **Sentence ids:** deterministic `<page-id>-<nn>` ids for the 10 canonical
  pages in order (`cover`, `page-1`..`page-8`, `end`).
- **Count:** 32 clips — cover 3, page-1 2, page-2 3, page-3 4, page-4 3,
  page-5 3, page-6 3, page-7 4, page-8 5, end 2.
- **Format:** MP3 (`libmp3lame`), mono, 44.1 kHz, 128 kbps.
- **Total size:** 1,292,888 bytes (≈ 1.23 MiB), within the 2.5 MB
  (2,621,440-byte) committed narration audio budget.
- **Total duration:** 78.60 s summed from manifest `durationMs`.

### Manifest

- **Location:** `stories/tortoise-and-hare/narration.json`, trailing newline,
  UTF-8, two-space indent.
- **Top-level fields:** `schemaVersion` (`1`), `storyId`
  (`"tortoise-and-hare"`), `language` (`"en-US"`), `voice`, `model`
  (`{id, version, revision, runtime, license}`), and `sentences[]`.
- **Sentence fields:** `id`, `pageId`, `text`, `clip`
  (`audio/tortoise-and-hare/<sentence-id>.mp3`), `durationMs`,
  `timingSource`, `words[]`.
- **Words:** whitespace-delimited tokens of the sentence text in order, each
  `{text, startMs, endMs}` with integer times inside `[0, durationMs]`,
  nondecreasing order.
- **Timing provenance:** all 32 sentences use `timingSource: "estimated"`
  deterministic character-weighted proportional fallback timings in the exact
  measured clip duration. `kokoro-onnx` 0.6.1 returns no model word timestamps;
  `model` is reserved for a future runtime that supplies them.
- **Duration tolerance:** `durationMs` is measured from the encoded MP3 with
  `ffprobe` and must match the probed clip duration within 10 ms (MP3 encoder
  delay/padding handled by probing the encoded file).
- **Validation:** `narrate.py validate --story tortoise-and-hare` checks
  unique ids, canonical page/sentence order, exact sentence-text
  reconstruction of every page, clip path rules, file existence/non-emptiness,
  MP3 format, duration tolerance, word coverage/order/monotonicity/ranges,
  `timingSource` values, and pinned model metadata.

### Atomic write and pruning behavior

Generation synthesizes and encodes all clips in a temporary workspace under
`tools/narrate/tmp/` (gitignored), validates the new manifest against the
rendered clips, backs up any existing destination clips in the workspace,
publishes clips atomically, writes `narration.json` via same-directory temp
file + replace, and only then prunes stale owned sentence clips
(`<page-id>-<nn>.mp3` not in the current sentence set). Unrelated files are
left in place and reported. If clip publication or the manifest write fails,
all destination clips are restored byte-for-byte (newly created clips are
removed) and stale clips are not pruned. Audition generation similarly renders
and probes all three voices in the workspace before publishing any audition
file, restoring prior files if a late publish fails. Any failure exits
non-zero with an actionable message and leaves the previous valid manifest,
clips, and audition files intact.

## Loudness

- **Target:** -16 LUFS integrated ± 1 LU and ≤ -1.5 dBTP true peak for the
  concatenated story.
- **Processing:** one uniform story-level gain and one limiter ceiling applied
  to every clip (`aresample=44100`, `volume=<gain>dB`,
  `alimiter=limit=<ceiling>:level=disabled:attack=5:release=50`), starting
  from a computed gain toward -16 LUFS and a -2.00 dBFS limiter ceiling.
- **Measured on the concatenated committed MP3s (32 clips in manifest order):**
  - Integrated loudness: **-16.3 LUFS** (target -16.0 ± 1.0 LUFS: pass)
  - True peak: **-2.1 dBTP** (target ≤ -1.5 dBTP: pass)
  - Loudness range (LRA): **1.8 LU**
  - Applied uniform gain: **+10.20 dB**; limiter ceiling: **-2.00 dBFS**.
- **Where reported:** `narrate.py generate` prints measured loudness/true peak,
  target status, gain/limiter settings, clip count, duration, size and pruning
  result. `narrate.py validate` prints page/sentence counts and the manifest
  summary; it does not re-measure loudness.

Re-measure from the repo root on Windows PowerShell after regenerating:

```powershell
$clips = (Get-Content stories/tortoise-and-hare/narration.json -Raw | ConvertFrom-Json).sentences | ForEach-Object { "public/" + $_.clip }
$inputs = $clips | ForEach-Object { @("-i", $_) }
$streams = (0..($clips.Count - 1) | ForEach-Object { "[${_}:a]" }) -join ""
& ffmpeg -hide_banner -nostats @inputs -filter_complex "${streams}concat=n=$($clips.Count):v=0:a=1,ebur128=peak=true" -f null -
```

Read the final `Integrated loudness`, `True peak` and `Loudness range`
summary values from the `ebur128` output.

## Regeneration workflow

Full setup, dependency pins, model downloads and automatic/manual SHA-256
verification live in [`tools/narrate/README.md`](../../tools/narrate/README.md).
From the repo root with the local venv and model files in place:

```powershell
# Unit tests (system Python; stdlib only)
python -m unittest discover -s tools/narrate/tests -p "test_*.py"

# Regenerate the full story with the default voice
tools/narrate/.venv/Scripts/python.exe tools/narrate/narrate.py generate --story tortoise-and-hare --voice af_heart --speed 0.9

# Regenerate audition samples (only when auditions change)
tools/narrate/.venv/Scripts/python.exe tools/narrate/narrate.py auditions --story tortoise-and-hare --speed 0.9

# Validate clips + manifest
tools/narrate/.venv/Scripts/python.exe tools/narrate/narrate.py validate --story tortoise-and-hare

# Full app gate (unchanged by narration)
pnpm verify:full
```

**What to update and commit after regeneration:**

- All sentence clips under `public/audio/tortoise-and-hare/` (including any
  stale owned clips pruned by the tool).
- `stories/tortoise-and-hare/narration.json`.
- Any changed audition MP3s under `docs/audio/auditions/tortoise-and-hare/`.
- Never commit `tools/narrate/.venv/`, `tools/narrate/models/`,
  `tools/narrate/tmp/` or `tools/narrate/.cache/` (all gitignored).

**Reproducibility pins:** exact Python requirements, pinned model revision
and ONNX/voices SHA-256 digests, deterministic ids and fallback timings, and
recorded voice/speed/runtime in the manifest. Re-running with the same
configuration yields the same sentence set, manifest structure and clip
paths. The proportional timings are deterministic; generated audio itself can
vary at the sample level if the runtime/model changes, so regenerate and
validate rather than hand-editing outputs.

## Voice audition and approval

> **Approval status: pending human listening.** The default voice `af_heart`
> is provisional. Nothing in this track claims final voice approval; the final
> selection is a human decision after listening to the samples below.

Audition samples use the same `page-1` excerpt at speed 0.9, docs-only under
`docs/audio/auditions/tortoise-and-hare/` (not referenced by app source, not
shipped in `dist/`, not precached):

| Voice                        | Path                                                   | Duration | Size          |
| ---------------------------- | ------------------------------------------------------ | -------- | ------------- |
| `af_heart` (current default) | `docs/audio/auditions/tortoise-and-hare/af_heart.mp3`  | 6.496 s  | 104,951 bytes |
| `af_bella`                   | `docs/audio/auditions/tortoise-and-hare/af_bella.mp3`  | 6.885 s  | 111,221 bytes |
| `af_nicole`                  | `docs/audio/auditions/tortoise-and-hare/af_nicole.mp3` | 10.006 s | 161,376 bytes |

Total audition size: 377,548 bytes. All three are mono 44.1 kHz 128 kbps MP3.

**How to apply a chosen voice after listening:**

1. Listen to the three audition MP3s and pick a voice.
2. Regenerate the full story and manifest with that voice:
   `tools/narrate/.venv/Scripts/python.exe tools/narrate/narrate.py generate --story tortoise-and-hare --voice <voice> --speed 0.9`
   (for example `--voice af_bella`). This rewrites all clips and the manifest
   `voice` field with no format changes and prunes stale owned clips.
3. Run `tools/narrate/.venv/Scripts/python.exe tools/narrate/narrate.py validate --story tortoise-and-hare`.
4. Record the human approval decision outside this phase and commit the
   regenerated clips + manifest. Until then, the manifest remains `af_heart`
   and approval stays **pending**.

## Licence metadata summary

| Item                                                                                            | Licence                          | Redistributed with app?                                              |
| ----------------------------------------------------------------------------------------------- | -------------------------------- | -------------------------------------------------------------------- |
| Kokoro-82M v1.0 weights/ONNX files                                                              | Apache-2.0                       | Weights: no (local only). Generated MP3s/JSON: yes, as story assets. |
| `kokoro-onnx` 0.6.1                                                                             | MIT (installed package metadata) | No — local tool only                                                 |
| `onnxruntime` 1.32.0                                                                            | MIT                              | No — local tool only                                                 |
| Transitive Python packages (numpy BSD-3-Clause, phonemizer GPLv3+, protobuf BSD-3-Clause, etc.) | See dependency licences          | No — local tool only                                                 |
| `ffmpeg` / `ffprobe` 8.1.1                                                                      | GPLv3 (local-only build)         | No — not redistributed                                               |
| eSpeak NG via `espeakng-loader`/`phonemizer`                                                    | GPLv3 / GPLv3+                   | No — local tool only, not redistributed                              |

Version pins and package-level details:
[`docs/dependency-licenses.md`](../dependency-licenses.md).
Implementation/setup guide: [`tools/narrate/README.md`](../../tools/narrate/README.md).
Product assumptions and open questions:
[`conductor/product.md`](../../conductor/product.md) and
[`conductor/tech-stack.md`](../../conductor/tech-stack.md).
