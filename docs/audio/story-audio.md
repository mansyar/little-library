# Story audio: ambience, music and tap sounds

**Status:** delivered in the `20261218-audio-sfx-music-ducking`
track (RM-14). Human listening approval is **pending**: the
[generated listening review pack](listening-review.md) prepares the
approval gate, but approval itself is recorded by a human reviewer
on the merge pull request. This page does not claim that approval
has been given.

_Related docs: [Narration audio](narration.md) ·
[Reader shell](../reader-shell.md) ·
[Listening review pack](listening-review.md) ·
[Story audio generator](../../tools/audio/README.md)_

The story soundscape sits underneath the existing read-aloud
narration. Ambience and music beds fade in gently, duck down while
the narrator is speaking and restore when narration pauses or ends.
Tap-to-discover sounds are synthesized live in the browser and play
only when a child taps a hotspot. Everything is optional: the story
is fully understandable with Sound off, and there is no sound at all
until a grown-up or child first taps **Start story** or **Listen**.

## What plays on each page

| View         | Ambience                                            | Music                                         | Tap sound                             |
| ------------ | --------------------------------------------------- | --------------------------------------------- | ------------------------------------- |
| Cover        | Morning meadow breeze with soft bird chirps         | Warm morning melody, gentle and unhurried     | No tap moment                         |
| Story Page 1 | Morning meadow breeze with soft bird chirps         | Warm morning melody, gentle and unhurried     | Soft wing-flick for the butterfly     |
| Story Page 2 | Grass and woodland breeze, playful and settling     | Light playful plucked figure settling to calm | Bluebird three-note tweet             |
| Story Page 3 | Grass and woodland breeze, playful and settling     | Light playful plucked figure settling to calm | Soft daisy rustle                     |
| Story Page 4 | Hushed oak breeze, sleepy and still                 | Thin, slow sleepy notes over long calm chords | Soft leaf rustle under the oak        |
| Story Page 5 | Very quiet breeze with a distant bird on long notes | Thin, slow sleepy notes over long calm chords | Soft chime for the snail              |
| Story Page 6 | Breezy leaves with cheerful birdsong                | Light bouncing rhythm, airy and unhurried     | Gentle ding for the bell flower       |
| Story Page 7 | Breezy leaves with cheerful birdsong                | Fuller, happy version of the morning theme    | Warm three-note cheer chime           |
| Story Page 8 | Soft evening breeze with a single distant bird      | Calm morning melody slowed to a relaxed close | Gentle bell-like chime for the clover |
| End          | Soft evening breeze with a single distant bird      | Evening resolution fading to quiet            | No tap moment                         |

The moods mirror the manuscript's per-page narration notes: sunny
and unhurried at the start, playful but never hurried through the
race, hushed and sleepy under the oak, bright again at the finish,
and quiet by the closing moral. No ticking, racing beat, fanfare or
startling sound is used anywhere.

## Controls and quiet handling

- **One Sound control.** The single persistent **Sound** toggle
  (`Sound On` / `Sound Off`) governs narration, ambience beds,
  music beds and tap sounds together. Turning Sound off stops
  everything; nothing restarts on its own when Sound is turned back
  on.
- **Gesture start.** Nothing plays before the first user gesture.
  **Start story** on the cover or an explicit **Listen** tap unlocks
  story audio; the cover bed and end narration never auto-play. The
  end bed starts on arrival only after a gesture unlock with Sound on.
- **Ducking.** While a narration sentence is playing, both beds
  duck down so the voice stays clear. When narration pauses, ends
  or is stopped, the beds restore gently — they do not cut back in
  suddenly. Tap sounds never pause, restart or duck the narration.
- **Hidden tabs pause.** Switching to a hidden tab pauses the
  story audio. Returning to a visible tab resumes the bed that was
  playing when hidden; narration stays paused.
- **Stopping.** Story audio stops and resets when Sound is turned
  off, when going back to the library, when navigating between
  pages or through browser history, and on **Read again**.
- **Silent failure.** If a bed or clip is missing or blocked, or if
  audio cannot start for any reason, the story still reads normally
  on screen. Beds and tap sounds fail silently; narration keeps its
  existing calm, retryable status messages.
- **Legacy browsers (known limitation).** Beds and tap sounds need
  the Web Audio API. The browser factories try only the standard
  global `AudioContext` and do not fall back to the legacy
  `webkitAudioContext` constructor, so an older browser that exposes
  only the prefixed constructor will play **no beds and no tap
  sounds**. Narration is unaffected because it uses a plain
  `HTMLAudioElement`. This is a known limitation, not a silent
  regression to fix in this track.

## The listening-approval gate

The mix can only be judged by listening, so this track ships a gate
rather than an automated claim:

1. Regenerate or check the pack with
   `python tools/audio/listening_pack.py --check`.
2. A human reviewer opens the
   [listening review pack](listening-review.md), listens through
   the files in journey order (headphones recommended), and works
   through the unchecked approval checklist at the end of the pack.
3. Approval is recorded by that human reviewer **on the merge pull
   request**. The generated pack never self-approves, and this
   track must not be described as listening-approved until a human
   records that decision.

The pack lists every bed and narration clip with durations, sizes
and full SHA-256 hashes, the measured loudness of each bed when a
local ffmpeg is available, the live mix constants extracted from
`src/lib/reader/audio-mix.ts`, and the checklist above. It is a
documentation artifact only: it is not shipped in the production
build and is not precached for offline use.

## Maintainers

### Regenerating beds and the pack

From the repository root:

```bash
# Regenerate every bed + stories/tortoise-and-hare/audio.json
# (deterministic; needs the pinned numpy + a local ffmpeg).
python tools/audio/generate.py --story tortoise-and-hare

# Regenerate docs/audio/listening-review.md (stdlib only; uses a
# local ffmpeg for loudness numbers when one is available).
python tools/audio/listening_pack.py

# Fail if the committed pack differs from a fresh generation.
python tools/audio/listening_pack.py --check

# Python generator + pack tests (no ffmpeg required).
python -m unittest discover -s tools/audio/tests -v
```

After changing a bed, regenerate the manifest and the pack in the
same commit, and update the inventory in
[`tools/audio/README.md`](../../tools/audio/README.md). If you
change a mix constant in `src/lib/reader/audio-mix.ts`, the pack
picks the new value up automatically and `--check` will tell you
the committed pack is stale.

### Budgets

- **Beds:** 13 beds totalling **1,631,026 bytes (1.56 MiB)**,
  inside the **≤ 2.5 MiB** budget enforced by the generator and
  recorded in the pack's asset inventory.
- **JavaScript:** unchanged and still inside the **≤ 100 KB gzip**
  shell budget (see [Reader shell](../reader-shell.md)).
- **Offline precache:** **70 entries, 5,250,006 bytes** (within the 5.5 MiB
  budget) — the app shell, the 11 painted WebPs and all 45 audio MP3s
  (32 narration clips plus these 13 beds) are precached, so beds and
  narration play offline after first load (RM-16 delivered). The listening
  review pack and these docs remain out of the production build and are
  never precached.
- **New dependencies:** none. The pack generator is Python standard
  library only, and the runtime adds no audio library.

### License and provenance

All 13 beds are locally generated, royalty-free synthesis committed
as MP3s with hashes in the pack; the generator metadata in
`stories/tortoise-and-hare/audio.json` records the MIT license.
As with narration, `ffmpeg`/`ffprobe` are GPLv3 **local-only build
tools**: they encode the beds and (optionally) measure loudness for
the pack on a developer machine, and neither the tools nor their
output beyond the committed MP3s and measured numbers in docs are
redistributed with the app. See
[Dependency licences](../dependency-licenses.md) and
[Narration audio](narration.md) for the matching narration entries.
