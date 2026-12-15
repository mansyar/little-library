# Build the Kokoro narration pipeline with voice audition, sentence clips, word timings, loudness, and licence metadata — Specification

> Requirements are stable. Once an `FR`, `NFR`, or `AC` ID is approved, do not
> renumber it. If a requirement is removed, mark it `Withdrawn` instead of
> deleting it.

## Overview

This track adds an isolated, reproducible build-time narration pipeline under `tools/narrate/` that turns the approved manuscript into committed sentence audio clips and a typed timing manifest. Using Kokoro TTS v1.0, it produces short audition samples for three candidate voices, full-story narration in the default voice (`af_heart`), per-sentence MP3 clips, word-level timings for read-along highlighting, story-level loudness normalisation, and complete model/runtime/licence provenance. The app never runs Python or TTS at runtime; it only consumes static committed audio and JSON.

## Problem / Motivation

The storybook's read-along experience needs reliable sentence clips with accurate timing data and a calm, intelligible voice. Today there is no narration tooling and no audio. Ad-hoc generation would produce inconsistent loudness, missing word timings, untracked model/voice choices, or licence gaps. Because the typed book schema is being built in parallel, the narration output format must be pinned now so both tracks integrate without rework.

## Goals & Success Metrics

- **Goal:** Generate the complete narration for `stories/tortoise-and-hare/manuscript.md` reproducibly from the local Python tool, producing committed clips under `public/audio/tortoise-and-hare/` and `stories/tortoise-and-hare/narration.json` matching the agreed contract.
- **Metric:** All 10 pages are covered by deterministic sentence clips; the manifest validates; concatenated narration measures within `-16 LUFS ± 1 LU` integrated loudness and `≤ -1.5 dBTP` true peak.
- **Goal:** Make voice choice an audition-based, reversible decision.
- **Metric:** Audition MP3s exist for `af_heart`, `af_bella`, and `af_nicole`; full narration uses `af_heart`; changing `--voice` regenerates clips and manifest with no stale outputs.
- **Goal:** Provide readable word-timing data for highlighting and complete licence/provenance metadata.
- **Metric:** Every sentence has ordered word tokens with monotonic timings inside its clip duration and a `timingSource` value; docs record Kokoro-82M v1.0 revision/licence, runtime package versions, voice, and local-only dependencies.

## Scope

### In Scope

- Add `tools/narrate/` Python tooling with isolated local virtualenv instructions, pinned dependency manifest, and `unittest`-based tests.
- Parse `stories/tortoise-and-hare/manuscript.md` using the stable headings/field conventions in the story brief; cover = title, subtitle, plain-text credit; Story Pages 1–8 = `Read-aloud`; End Page = `Read-aloud` plus `Moral`.
- Split page read-aloud text into deterministic sentences, generate one Kokoro v1.0 audio clip per sentence, and transcode to mono 44.1 kHz MP3 at 128 kbps.
- Produce `stories/tortoise-and-hare/narration.json` conforming to the shared narration contract (`schemaVersion: 1`), with sentence IDs, page IDs, exact text, clip paths, durations, word timings, timing provenance, and model metadata.
- Apply story-level loudness normalisation with ffmpeg so every clip shares one gain/limiter, targeting -16 LUFS integrated (±1 LU) and ≤ -1.5 dBTP true peak; report measured values.
- Generate audition samples for `af_heart`, `af_bella`, and `af_nicole` under `docs/audio/auditions/tortoise-and-hare/` (docs-only, never shipped or precached).
- Support `--voice` (and documented options such as speed/story selection) to regenerate full narration; default voice is `af_heart`; prune stale clips owned by the tool when sentence sets change.
- Add documentation: `tools/narrate/README.md`, `docs/audio/narration.md`, updates to `docs/dependency-licenses.md`, and `conductor/product.md` open questions (default voice pending human audition approval).
- Add `.gitignore` entries for local venv, model cache, and temporary audio workspaces.

### Out of Scope

- Runtime TTS, browser speech synthesis, or runtime model downloads.
- `AudioController`, read-along UI, highlighting component, playback controls, or PWA precache changes (later tracks).
- Background music, ambience, sound effects, or mixing/ducking (RM-14).
- Recording human narration or building a full recording studio workflow; the manifest remains compatible with a future human clip set.
- Changing the manuscript text, story structure, app UI, or production bundle.
- Selecting and locking the final voice: the human audition approval remains a review gate; this track ships a complete default-voice narration plus audition samples.

## Functional Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | Provide a Python CLI under `tools/narrate/` runnable from a local `.venv` on Windows with Python 3.13, with exact-pinned dependencies and a documented setup/generation workflow. Venv, caches, and model weights are ignored by Git and never committed. | must |
| FR-2 | Use Kokoro TTS model `hexgrad/Kokoro-82M` v1.0 (Apache-2.0) with a pinned model revision. Prefer the reference Python `kokoro` package when it installs and runs reliably; otherwise use a pinned ONNX CPU Kokoro runtime producing the same artifacts. Record the chosen runtime package and exact version in the manifest and docs. | must |
| FR-3 | Parse the manuscript deterministically: exactly 10 pages in order (`cover`, `page-1`..`page-8`, `end`); cover text uses title + subtitle + plain-text credit; story pages use `Read-aloud`; end page uses closing `Read-aloud` + `Moral`. Strip Markdown emphasis and normalize whitespace while preserving punctuation and words. Fail with clear errors on missing/malformed sections. | must |
| FR-4 | Split each page's read-aloud text into ordered sentences with deterministic IDs (`cover-01`, `page-1-01`, ..., `end-01`). Concatenating sentence texts with single spaces must reproduce the normalized page read-aloud text (cover and end use the composed text defined in FR-3). | must |
| FR-5 | Synthesize each sentence with the default voice `af_heart` at a calm, consistent default speed (assumed `0.9`, configurable and documented), producing one MP3 per sentence at `public/audio/tortoise-and-hare/<sentence-id>.mp3` (mono, 44.1 kHz, 128 kbps). Re-running with `--voice` regenerates all clips and manifest; the tool removes stale owned clips when sentence IDs disappear. | must |
| FR-6 | Produce word-level timings for every sentence: word tokens are whitespace-delimited tokens of the sentence text in order, with integer `startMs`/`endMs` within `[0, durationMs]` and nondecreasing order. Use model timestamp output where reliable; otherwise compute deterministic proportional fallback timings and set `timingSource` to `estimated` (use `model` only when timestamps come from the model for that sentence). | must |
| FR-7 | Measure clip durations from the actual encoded audio (ffprobe) and write `durationMs` matching within tolerance (≤ 10 ms). Apply one story-level gain/limiter across all clips so concatenated narration measures -16 LUFS ± 1 LU integrated and ≤ -1.5 dBTP true peak; record measured loudness/peak and clip count in generation output and evidence. | must |
| FR-8 | Write `stories/tortoise-and-hare/narration.json` atomically after all clips succeed, matching the contract: `schemaVersion`, `storyId`, `language` (`en-US`), `voice`, `model: {id, version, revision, runtime, license}`, and `sentences[]` with `id`, `pageId`, `text`, `clip` (`audio/tortoise-and-hare/<sentence-id>.mp3`), `durationMs`, `timingSource`, `words[]`. Paths are relative, unique, and all clip files exist. | must |
| FR-9 | Generate short, comparable audition samples for `af_heart`, `af_bella`, and `af_nicole` under `docs/audio/auditions/tortoise-and-hare/<voice>.mp3` using the same excerpt; docs-only, not referenced by the app, not shipped or precached. Full story narration uses `af_heart` by default. | must |
| FR-10 | Document licence and provenance metadata: `tools/narrate/README.md` and `docs/audio/narration.md` record model id/version/revision/licence/source, runtime packages and versions/licences, voice and speed, regeneration commands, audition locations, and local-only status of ffmpeg/espeak-ng (GPLv3 not redistributed). Update `docs/dependency-licenses.md` and `conductor/product.md` open questions. | should |
| FR-11 | Add Python unit tests covering manuscript parsing, sentence splitting and reconstruction, deterministic word-timing fallback and validation, manifest writing, path/clip checks, stale-clip pruning, and failure behaviour (missing ffmpeg/model/input). Provide a documented verification command. | must |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | Runtime independence: the app never invokes Python or TTS and makes no third-party network requests; only static clips and JSON are consumed. |
| NFR-2 | Reproducibility: exact-pinned Python dependencies, pinned model revision, recorded voice/speed/runtime, deterministic IDs and fallback timings. A rerun with the same config produces the same sentence set, manifest structure, and clip paths. |
| NFR-3 | Size: committed shipped narration audio for one story is ≤ 2.5 MB total; audition samples are docs-only and small; model weights/venv never enter Git or the app bundle. |
| NFR-4 | Licensing and provenance: only permissively licensed model/runtime artifacts are redistributed; Apache-2.0 Kokoro-82M weights, runtime licences, and any local-only GPLv3 espeak-ng use are documented. No secrets or credentials are required or committed. |
| NFR-5 | Reliability and atomicity: a failed synthesis, transcode, or loudness step leaves the previous valid manifest/clips intact or the run exits non-zero with a clear error; no half-written `narration.json` is published. |
| NFR-6 | Maintainability: the tool is isolated under `tools/narrate/`, with clear module boundaries for parsing, timing, synthesis, audio processing, and manifest output; docs give copy-pasteable setup/generate/audition/test commands. |
| NFR-7 | Quality: narration is calm, clear, and consistent across clips; no clipping, no abrupt loudness jumps between sentences, no spoken stage directions; title/subtitle/credit and end moral are narrated naturally. |
| NFR-8 | No app code or dependency changes are required; existing `pnpm verify` and `pnpm verify:full` remain green, and production bundle/precache behavior is unchanged. |

## Acceptance Criteria

| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | Running the documented pipeline for `tortoise-and-hare` with `af_heart` creates sentence MP3s covering cover, pages 1–8, and end, plus `narration.json`; every clip path exists and is non-empty. | FR-1, FR-2, FR-3, FR-4, FR-5, FR-8 |
| AC-2 | `narration.json` passes the shared contract checks: unique IDs, page coverage, sentence text reconstruction, clip path rules, duration tolerance, word-token coverage/order, monotonic in-range timings, timingSource values, and model metadata. | FR-4, FR-6, FR-7, FR-8 |
| AC-3 | Concatenated narration measures within -16 LUFS ± 1 LU integrated and ≤ -1.5 dBTP true peak; one uniform story-level gain is applied; measurements are reported. | FR-7, NFR-7 |
| AC-4 | Audition files exist for `af_heart`, `af_bella`, and `af_nicole` under `docs/audio/auditions/tortoise-and-hare/`; regenerating with another voice produces consistent clips/manifest and prunes stale owned clips. | FR-5, FR-9 |
| AC-5 | Licence/provenance docs list model id/version/revision/licence/source, runtime versions/licences, voice/speed, commands, and local-only GPLv3 note; `docs/dependency-licenses.md` and product open questions are updated. | FR-10, NFR-4 |
| AC-6 | Python unit tests pass; expected failure modes exit non-zero with actionable messages and do not leave a half-written manifest; `pnpm verify:full` passes unchanged. | FR-11, NFR-5, NFR-8 |
| AC-7 | Git contains no venv, model cache, secrets, or temporary files; total shipped narration audio stays within budget and production app output is unchanged. | NFR-1, NFR-2, NFR-3, NFR-8 |

## Edge Cases

- Missing `ffmpeg`/`ffprobe`, missing Python packages, model download failure, or unavailable cache: fail early with actionable setup guidance; do not produce partial final output.
- Short fragments such as the title or credit: ensure synthesis produces audible, non-empty clips; reject empty/zero-duration output.
- Quoted dialogue and punctuation in sentence splitting: preserve exact text when reconstructing the page; tests cover every page of the real manuscript.
- No model word timestamps or partial timestamps: use deterministic fallback for the affected sentence and mark `timingSource: "estimated"`; never emit mixed ordering or out-of-range timings.
- Regeneration with fewer/changed sentences: remove stale sentence clip files owned by the tool; ignore or report unrelated files rather than deleting them.
- Re-running with another voice: deterministic paths overwrite cleanly; manifest `voice` and metadata update; no stale audition/full-story mismatches.
- MP3 encoder delay/padding: measure duration from the encoded file and keep word timings inside the measured duration; document tolerance.
- Model licence/source: use Hugging Face or GitHub official Kokoro sources only; record exact revision; do not fetch from unofficial mirror sites.
- Loudness: if a single uniform gain cannot meet both loudness and peak targets without clipping, choose a peak-safe limiter/no-clipping result and report actual measured values with a clear warning rather than silently missing the target.

## Dependencies

- **Tracks:** `20261215-scaffold-pwa-foundation` (complete), `20261216-fable-selection-manuscript` (complete). Both are merged into `main`. The parallel book-schema track defines the shared `narration.json` contract documented in this spec.
- **External:** Python 3.13 local venv, PyPI packages (exact-pinned), `hexgrad/Kokoro-82M` v1.0 weights from Hugging Face/GitHub (Apache-2.0), local ffmpeg/ffprobe (available on the machine). No credentials or paid services.

## Open Questions & Assumptions

- **Assumption:** Default full-story narration uses voice `af_heart`; the user's final voice approval happens after listening to the audition samples and can be applied with `--voice` without format changes.
- **Assumption:** Default calm speed is `0.9`, configurable; the same speed is used across the story and recorded in the manifest/docs.
- **Assumption:** Runtime library selection is resolved during Phase 1 (reference `kokoro` preferred; pinned ONNX fallback); exact package versions and model revision are recorded in generated metadata.
- **Assumption:** Cover narration text is `<title>. <subtitle>. <plain-text credit>`; end-page narration is closing read-aloud followed by the moral, matching the book schema contract.
- **Assumption:** Audition samples live under `docs/audio/auditions/` as docs-only review artifacts and are not shipped in the app bundle.
- **Question:** none blocking.

## References

- [Product definition](../../conductor/product.md)
- [Tech stack](../../conductor/tech-stack.md)
- [Manuscript](../../stories/tortoise-and-hare/manuscript.md)
- [Story brief](../../stories/tortoise-and-hare/story-brief.md)
- [Dependency licences](../../docs/dependency-licenses.md)
- Kokoro model: https://huggingface.co/hexgrad/Kokoro-82M
- Kokoro inference: https://github.com/hexgrad/kokoro
