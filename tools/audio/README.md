# Story audio generator (local-only tooling)

Deterministic Python synthesis of the committed ambience and music beds
for `tortoise-and-hare`, plus the manifest that maps beds to pages.
Everything here is self-authored tooling output (MIT, see the generator
metadata in the manifest) generated locally; there is no runtime
dependency on Python, numpy, or ffmpeg. The app consumes only the
committed MP3s and the validated manifest
([`src/lib/book/audio-schema.ts`](../../src/lib/book/audio-schema.ts),
[`stories/tortoise-and-hare/audio.json`](../../stories/tortoise-and-hare/audio.json)).

## Prerequisites

- Python 3.13 (developed against 3.13.5) with numpy pinned in
  [`requirements.txt`](requirements.txt) — synthesis only.
- A locally installed `ffmpeg`/`ffprobe` for the MP3 encode and duration
  probe steps. ffmpeg is a GPLv3 build tool used locally only; it is
  never redistributed with the app, and the generator tests do not
  require it (encode/probe command construction uses a fake runner).

Install the Python dependency with:

```bash
python -m pip install -r tools/audio/requirements.txt
```

## Commands

Run from the repository root:

```bash
# Regenerate every bed + the manifest (deterministic).
python tools/audio/generate.py --story tortoise-and-hare

# Verify committed files exist, are non-empty, and match durations.
python tools/audio/generate.py --story tortoise-and-hare --check

# Synthesis/recipe tests (no ffmpeg required).
python -m unittest discover -s tools/audio/tests -v

# Manifest + schema + committed-asset tests.
pnpm exec vitest run tests/unit/story-audio.test.ts
```

## How synthesis stays loop-perfect and deterministic

- Seeds are derived from the bed id with SHA-256 and fed to a PCG64
  generator, so the same recipes produce identical sample arrays on
  every run (no salted `hash()`, no wall-clock, no unseeded randomness).
- Ambience breeze is Fourier-shaped noise: a random-phase spectrum with
  a low-pass shape inverse-transforms to an exactly periodic signal.
  The swell LFO always completes a whole number of cycles per bed and
  bird chirps are interior, zero-envelope FM glides, so the loop seam
  is continuous by construction.
- Music is scheduled on a bar/beat grid. For looping beds, note decays
  are wrap-added across the loop end so a repeat hears exactly the tail
  a continuous performance would produce. The end bed is the only
  non-loop: it is normalized, then faded to quiet over its final 45%.
- Encoding uses fixed libmp3lame settings (mono, 44.1 kHz, 64 kbps,
  metadata stripped). Re-encoding the same samples with the same
  ffmpeg/libmp3lame build reproduces identical bytes; SHA-256 hashes of
  all 13 beds and the manifest were verified identical across two
  consecutive generator runs for this inventory.

## Loudness

Beds are RMS-normalized in dBFS before encoding (full-file RMS on the
mono synthesis, peak ceiling 0.89 ≈ −1 dBFS). Ambience targets
−25…−31 dBFS (most beds −26; the page-5 bed is deliberately very quiet
at −31), music targets −22…−24 dBFS. The resolving end bed is
normalized to −22 dBFS before its fade, measuring ≈ −23.4 dBFS RMS
overall after the fade. The generator prints measured RMS and peak for
every bed on each run, and the Python tests assert the targets and the
peak ceiling. MP3 encoding can shift levels slightly; decoded-output
measurement belongs to the playback/verification phases.

## Listening review pack

[`listening_pack.py`](listening_pack.py) (standard library only)
generates the human listening-review pack at
[`docs/audio/listening-review.md`](../../docs/audio/listening-review.md):
the per-view journey, a hashed asset inventory, the live mix
constants extracted from `src/lib/reader/audio-mix.ts`, and the
unchecked human approval checklist. It prepares the approval gate
only; approval is recorded by a human on the merge pull request.

```bash
# Regenerate the pack, or fail if the committed pack is stale.
python tools/audio/listening_pack.py
python tools/audio/listening_pack.py --check
```

When a local `ffmpeg` is available the pack measures each bed's
mean volume with `volumedetect` (local-only measurement; nothing is
redistributed). Measure one bed manually with:

```bash
ffmpeg -i public/audio/tortoise-and-hare/ambience/morning-meadow.mp3 -af volumedetect -f null -
```

Read the `mean_volume` value from the stderr summary. Without
ffmpeg the pack records that loudness was not measured instead of
inventing numbers.

## Committed inventory

Total: **1,631,026 bytes (1.56 MiB)** across 13 beds; budget 2.5 MiB.

| Bed                     | Kind     | Pages          | Duration | Bytes   | Loop      | Mood                                                |
| ----------------------- | -------- | -------------- | -------- | ------- | --------- | --------------------------------------------------- |
| `morning-meadow`        | ambience | cover, page-1  | 20.000 s | 160,540 | yes       | morning meadow breeze with soft bird chirps         |
| `playful-woodland`      | ambience | page-2, page-3 | 20.000 s | 160,540 | yes       | grass and woodland breeze, playful and settling     |
| `hushed-oak`            | ambience | page-4         | 16.000 s | 128,566 | yes       | hushed oak breeze, sleepy and still                 |
| `quiet-distant-bird`    | ambience | page-5         | 16.000 s | 128,566 | yes       | very quiet breeze with a distant bird on long notes |
| `breezy-cheerful`       | ambience | page-6, page-7 | 20.000 s | 160,540 | yes       | breezy leaves with cheerful birdsong                |
| `soft-evening-breeze`   | ambience | page-8, end    | 20.000 s | 160,540 | yes       | soft evening breeze with a single distant bird      |
| `morning-melody`        | music    | cover, page-1  | 12.632 s | 101,608 | yes       | warm morning melody, gentle and unhurried           |
| `playful-pluck`         | music    | page-2, page-3 | 10.435 s | 84,053  | yes       | light playful plucked figure settling to calm       |
| `sleepy-long-notes`     | music    | page-4, page-5 | 16.000 s | 128,566 | yes       | thin slow sleepy notes over long calm chords        |
| `bouncy-light`          | music    | page-6         | 10.000 s | 80,501  | yes       | light bouncing rhythm, airy and unhurried           |
| `cheerful-full`         | music    | page-7         | 10.909 s | 87,815  | yes       | fuller happy version of the morning theme           |
| `morning-melody-slowed` | music    | page-8         | 15.000 s | 120,625 | yes       | calm morning melody slowed to a relaxed close       |
| `evening-resolve`       | music    | end            | 16.000 s | 128,566 | no (fade) | evening resolution fading to quiet                  |

## Changing a bed

1. Edit `RECIPES`/`VIEWS` in [`generate.py`](generate.py); keep bed ids
   unique and every view covered (tests enforce this).
2. Run the Python tests, then regenerate and run `--check`.
3. Update the inventory table above with the new measured sizes.
4. Commit the MP3s, the manifest, and the generator change together.

For the runtime narration pipeline this tooling mirrors, see
[`docs/audio/narration.md`](../../docs/audio/narration.md).
