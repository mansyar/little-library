"""Narration manifest building, atomic writing, loading, and validation."""

from dataclasses import dataclass
import json
import os
from pathlib import Path
import re
import tempfile
from typing import Callable, Mapping, Sequence

import audio
import config
from manuscript import Manuscript
from sentences import Sentence
from timing import validate_timing_source, validate_word_timings


class ManifestError(ValueError):
    """Raised when narration manifest data or files are invalid."""


TOP_LEVEL_KEYS = (
    "schemaVersion",
    "storyId",
    "language",
    "voice",
    "model",
    "sentences",
)
MODEL_KEYS = ("id", "version", "revision", "runtime", "license")
SENTENCE_KEYS = (
    "id",
    "pageId",
    "text",
    "clip",
    "durationMs",
    "timingSource",
    "words",
)
VOICE_RE = re.compile(config.VOICE_PATTERN)
Probe = Callable[[Path], audio.AudioInfo]


@dataclass(frozen=True)
class ClipEntry:
    """A generated sentence clip with measured timing data."""

    id: str
    page_id: str
    text: str
    duration_ms: int
    words: tuple[dict[str, object], ...]
    timing_source: str = "estimated"


@dataclass(frozen=True)
class ManifestSummary:
    """Summary returned after manifest validation succeeds."""

    voice: str
    clip_count: int
    total_duration_ms: int


def model_metadata() -> dict[str, str]:
    """Return the pinned model/runtime metadata block for the manifest."""
    return {
        "id": config.MODEL_ID,
        "version": config.MODEL_VERSION,
        "revision": config.MODEL_REVISION,
        "runtime": config.RUNTIME_DISPLAY,
        "license": config.MODEL_LICENSE,
    }


def build_manifest(
    *,
    story_id: str,
    voice: str,
    entries: Sequence[ClipEntry],
) -> dict[str, object]:
    """Build an ordered manifest dictionary matching the shared contract.

    Args:
        story_id: Story identifier.
        voice: Voice used for all clips.
        entries: Sentence clip entries in canonical order.

    Returns:
        Manifest dictionary with deterministic key order.
    """
    sentences = []
    for entry in entries:
        sentences.append(
            {
                "id": entry.id,
                "pageId": entry.page_id,
                "text": entry.text,
                "clip": config.clip_relative_path(story_id, entry.id),
                "durationMs": entry.duration_ms,
                "timingSource": entry.timing_source,
                "words": [
                    {
                        "text": word["text"],
                        "startMs": word["startMs"],
                        "endMs": word["endMs"],
                    }
                    for word in entry.words
                ],
            }
        )
    return {
        "schemaVersion": 1,
        "storyId": story_id,
        "language": config.LANGUAGE,
        "voice": voice,
        "model": model_metadata(),
        "sentences": sentences,
    }


def serialize_manifest(manifest: Mapping[str, object]) -> str:
    """Serialize a manifest as UTF-8 JSON with two-space indent and LF."""
    return json.dumps(manifest, indent=2, ensure_ascii=False) + "\n"


def write_manifest_atomic(
    path: Path,
    manifest: Mapping[str, object],
) -> None:
    """Atomically write ``narration.json`` via same-directory temp replace.

    Args:
        path: Destination manifest path.
        manifest: Manifest mapping to serialize.

    Raises:
        ManifestError: If the file cannot be written or replaced.
    """
    destination = Path(path)
    payload = serialize_manifest(manifest)
    try:
        destination.parent.mkdir(parents=True, exist_ok=True)
    except OSError as exc:
        raise ManifestError(
            f"cannot create manifest directory {destination.parent}: {exc}"
        ) from exc
    temp_path: Path | None = None
    try:
        with tempfile.NamedTemporaryFile(
            mode="w",
            encoding="utf-8",
            newline="\n",
            dir=destination.parent,
            prefix=f".{destination.name}.",
            suffix=".tmp",
            delete=False,
        ) as handle:
            temp_path = Path(handle.name)
            handle.write(payload)
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(temp_path, destination)
        temp_path = None
    except OSError as exc:
        raise ManifestError(
            f"failed to write manifest {destination}: {exc}"
        ) from exc
    finally:
        if temp_path is not None:
            try:
                temp_path.unlink()
            except OSError:
                pass


def load_manifest(path: Path) -> object:
    """Read and parse a narration manifest JSON file.

    Args:
        path: Manifest file path.

    Returns:
        Parsed JSON value.

    Raises:
        ManifestError: If the file is missing, unreadable, or malformed JSON.
    """
    try:
        text = Path(path).read_text(encoding="utf-8")
    except OSError as exc:
        raise ManifestError(f"cannot read manifest {path}: {exc}") from exc
    try:
        return json.loads(text)
    except json.JSONDecodeError as exc:
        raise ManifestError(
            f"manifest {path} is not valid JSON: {exc}"
        ) from exc


def _require_exact_keys(
    mapping: object,
    expected: Sequence[str],
    label: str,
) -> Mapping[str, object]:
    """Require an object with exactly the expected keys."""
    if not isinstance(mapping, Mapping):
        raise ManifestError(f"{label} must be a JSON object.")
    expected_set = set(expected)
    actual_set = set(mapping.keys())
    missing = sorted(expected_set - actual_set)
    extra = sorted(actual_set - expected_set)
    if missing or extra:
        raise ManifestError(
            f"{label} keys mismatch: missing={missing}, extra={extra}."
        )
    return mapping


def _validate_model(model: object) -> None:
    """Validate pinned model and runtime metadata."""
    if not isinstance(model, Mapping):
        raise ManifestError("manifest model metadata must be an object.")
    model = _require_exact_keys(model, MODEL_KEYS, "model metadata")
    expected = model_metadata()
    for key in MODEL_KEYS:
        if model[key] != expected[key]:
            raise ManifestError(
                f"manifest model.{key} mismatch: expected "
                f"{expected[key]!r}, got {model[key]!r}."
            )


def _validate_clip_format(
    info: object,
    *,
    sentence_id: str,
    expected_duration_ms: int,
) -> None:
    """Validate probed clip format and duration tolerance."""
    codec_name = getattr(info, "codec_name", None)
    sample_rate = getattr(info, "sample_rate", None)
    channels = getattr(info, "channels", None)
    measured_ms = getattr(info, "duration_ms", None)
    if codec_name != config.MP3_CODEC:
        raise ManifestError(
            f"sentence '{sentence_id}': clip codec is {codec_name!r}, "
            f"expected '{config.MP3_CODEC}'."
        )
    if sample_rate != config.MP3_SAMPLE_RATE:
        raise ManifestError(
            f"sentence '{sentence_id}': clip sample rate is {sample_rate}, "
            f"expected {config.MP3_SAMPLE_RATE} Hz."
        )
    if channels != config.MP3_CHANNELS:
        raise ManifestError(
            f"sentence '{sentence_id}': clip has {channels} channel(s), "
            f"expected mono ({config.MP3_CHANNELS})."
        )
    if isinstance(measured_ms, bool) or not isinstance(measured_ms, int):
        raise ManifestError(
            f"sentence '{sentence_id}': probed duration is invalid."
        )
    difference = abs(measured_ms - expected_duration_ms)
    if difference > config.DURATION_TOLERANCE_MS:
        raise ManifestError(
            f"sentence '{sentence_id}': durationMs {expected_duration_ms} "
            f"differs from measured {measured_ms} ms by {difference} ms "
            f"(tolerance {config.DURATION_TOLERANCE_MS} ms)."
        )


def validate_manifest(
    manifest: object,
    *,
    story_id: str,
    manuscript: Manuscript,
    sentences: Sequence[Sentence],
    clip_dir: Path,
    probe: Probe | None = None,
) -> ManifestSummary:
    """Validate a narration manifest against the shared contract.

    Performs schema metadata, ID uniqueness, page coverage and order,
    sentence reconstruction, clip path/file/format/duration checks, word
    token coverage, timing ranges/monotonicity, and timingSource checks.

    Args:
        manifest: Parsed manifest JSON value.
        story_id: Expected story id.
        manuscript: Parsed manuscript for the story.
        sentences: Canonical Phase 1 sentence list.
        clip_dir: Directory containing the sentence MP3 clips.
        probe: Optional audio probe function returning ``AudioInfo``.

    Returns:
        Summary with voice, clip count, and total duration.

    Raises:
        ManifestError: If any contract check fails.
        TimingError: If word timing data is invalid.
    """
    top = _require_exact_keys(manifest, TOP_LEVEL_KEYS, "manifest")
    if isinstance(top["schemaVersion"], bool) or top["schemaVersion"] != 1:
        raise ManifestError(
            f"manifest schemaVersion must be 1, got "
            f"{top['schemaVersion']!r}."
        )
    if top["storyId"] != story_id:
        raise ManifestError(
            f"manifest storyId mismatch: expected {story_id!r}, got "
            f"{top['storyId']!r}."
        )
    if top["language"] != config.LANGUAGE:
        raise ManifestError(
            f"manifest language mismatch: expected {config.LANGUAGE!r}, "
            f"got {top['language']!r}."
        )
    voice = top["voice"]
    if not isinstance(voice, str) or not VOICE_RE.match(voice):
        raise ManifestError(
            f"manifest voice {voice!r} is not a valid Kokoro voice id."
        )
    _validate_model(top["model"])

    raw_sentences = top["sentences"]
    if not isinstance(raw_sentences, list) or not raw_sentences:
        raise ManifestError("manifest sentences must be a non-empty list.")

    expected = [
        (sentence.id, sentence.page_id, sentence.text)
        for sentence in sentences
    ]
    actual_ids: list[str] = []
    validated_sentences: list[dict[str, object]] = []
    for index, raw in enumerate(raw_sentences):
        label = f"sentences[{index}]"
        sentence_obj = dict(
            _require_exact_keys(raw, SENTENCE_KEYS, label)
        )
        sentence_id = sentence_obj["id"]
        if not isinstance(sentence_id, str) or not sentence_id:
            raise ManifestError(f"{label}: id must be a non-empty string.")
        actual_ids.append(sentence_id)
        validated_sentences.append(sentence_obj)

    duplicates = sorted(
        {sid for sid in actual_ids if actual_ids.count(sid) > 1}
    )
    if duplicates:
        raise ManifestError(
            f"manifest contains duplicate sentence ids: {duplicates}."
        )
    if len(validated_sentences) != len(expected):
        raise ManifestError(
            f"manifest has {len(validated_sentences)} sentences; expected "
            f"{len(expected)}."
        )
    expected_ids = [item[0] for item in expected]
    expected_pages = [item[1] for item in expected]
    expected_texts = [item[2] for item in expected]
    actual_pages = [str(item["pageId"]) for item in validated_sentences]
    actual_texts = [str(item["text"]) for item in validated_sentences]
    if actual_ids != expected_ids:
        raise ManifestError(
            "manifest sentence ids/order do not match canonical sentence "
            f"ids: expected {expected_ids}, got {actual_ids}."
        )
    if actual_pages != expected_pages:
        raise ManifestError(
            "manifest pageId sequence does not cover the manuscript pages "
            "in canonical order."
        )
    if actual_texts != expected_texts:
        for sentence_id, exp_text, got_text in zip(
            actual_ids, expected_texts, actual_texts
        ):
            if exp_text != got_text:
                raise ManifestError(
                    f"sentence '{sentence_id}': text mismatch: expected "
                    f"{exp_text!r}, got {got_text!r}."
                )
        raise ManifestError("manifest sentence text mismatch.")

    page_texts: dict[str, list[str]] = {}
    for sentence_obj in validated_sentences:
        page_id = str(sentence_obj["pageId"])
        page_texts.setdefault(page_id, []).append(str(sentence_obj["text"]))
    for page_id, expected_text in manuscript.composed_texts().items():
        actual_text = " ".join(page_texts.get(page_id, []))
        if actual_text != expected_text:
            raise ManifestError(
                f"manifest sentence reconstruction mismatch for page "
                f"'{page_id}': expected {expected_text!r}, got "
                f"{actual_text!r}."
            )

    if probe is None:
        probe = audio.probe_audio_info
    clip_root = Path(clip_dir)
    seen_clips: set[str] = set()
    total_duration_ms = 0
    for sentence_obj in validated_sentences:
        sentence_id = str(sentence_obj["id"])
        clip = sentence_obj["clip"]
        expected_clip = config.clip_relative_path(story_id, sentence_id)
        if clip != expected_clip:
            raise ManifestError(
                f"sentence '{sentence_id}': clip path must be "
                f"{expected_clip!r}, got {clip!r}."
            )
        if clip in seen_clips:
            raise ManifestError(f"duplicate clip path {clip!r}.")
        seen_clips.add(str(clip))
        clip_path = clip_root / f"{sentence_id}.mp3"
        if not clip_path.is_file():
            raise ManifestError(
                f"sentence '{sentence_id}': clip file missing at "
                f"{clip_path}."
            )
        if clip_path.stat().st_size <= 0:
            raise ManifestError(
                f"sentence '{sentence_id}': clip file is empty at "
                f"{clip_path}."
            )
        duration_ms = sentence_obj["durationMs"]
        if (
            isinstance(duration_ms, bool)
            or not isinstance(duration_ms, int)
            or duration_ms <= 0
        ):
            raise ManifestError(
                f"sentence '{sentence_id}': durationMs must be a positive "
                "integer."
            )
        timing_source = sentence_obj["timingSource"]
        validate_timing_source(timing_source, sentence_id=sentence_id)
        validate_word_timings(
            sentence_obj["words"],
            str(sentence_obj["text"]),
            duration_ms,
            sentence_id=sentence_id,
        )
        try:
            info = probe(clip_path)
        except audio.AudioError as exc:
            raise ManifestError(
                f"sentence '{sentence_id}': cannot probe clip: {exc}"
            ) from exc
        _validate_clip_format(
            info,
            sentence_id=sentence_id,
            expected_duration_ms=duration_ms,
        )
        total_duration_ms += duration_ms

    return ManifestSummary(
        voice=voice,
        clip_count=len(validated_sentences),
        total_duration_ms=total_duration_ms,
    )
