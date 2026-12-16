"""Word-level timing estimation and validation for sentence clips.

The pinned ONNX runtime used by this project does not expose word timestamps,
so timings are a deterministic proportional fallback marked as ``estimated``.
"""

from typing import Iterable, Mapping, Sequence

TIMING_SOURCES = ("estimated", "model")
WORD_KEYS = ("text", "startMs", "endMs")


class TimingError(ValueError):
    """Raised when word timing data is malformed or inconsistent."""


def word_tokens(text: str) -> list[str]:
    """Return the exact whitespace-delimited word tokens of a sentence.

    Args:
        text: Sentence text.

    Returns:
        Tokens in order, preserving contractions and punctuation exactly.
    """
    return text.split()


def estimate_word_timings(text: str, duration_ms: int) -> list[dict[str, object]]:
    """Compute deterministic, proportional word timings for one clip.

    Tokens are weighted by their character length and fill the clip duration
    exactly. When the clip is long enough, every token receives at least one
    millisecond; timings stay nondecreasing and inside ``[0, duration_ms]``.

    Args:
        text: Sentence text.
        duration_ms: Measured clip duration in integer milliseconds.

    Returns:
        Ordered word dictionaries with ``text``, ``startMs`` and ``endMs``.

    Raises:
        TimingError: If the duration or text is invalid.
    """
    if isinstance(duration_ms, bool) or not isinstance(duration_ms, int):
        raise TimingError("durationMs must be an integer.")
    if duration_ms < 0:
        raise TimingError("durationMs must be non-negative.")
    tokens = word_tokens(text)
    if not tokens:
        return []
    count = len(tokens)
    weights = [max(1, len(token)) for token in tokens]
    total_weight = sum(weights)
    cumulative: list[int] = []
    running = 0
    for weight in weights:
        running += weight
        cumulative.append(running)

    words: list[dict[str, object]] = []
    if duration_ms >= count:
        spare = duration_ms - count
        previous_end = 0
        for index, (token, cumulative_weight) in enumerate(
            zip(tokens, cumulative)
        ):
            end_ms = (index + 1) + round(
                cumulative_weight * spare / total_weight
            )
            end_ms = min(duration_ms, end_ms)
            if end_ms < previous_end:
                end_ms = previous_end
            words.append(
                {
                    "text": token,
                    "startMs": previous_end,
                    "endMs": end_ms,
                }
            )
            previous_end = end_ms
    else:
        previous_end = 0
        for token, cumulative_weight in zip(tokens, cumulative):
            end_ms = round(cumulative_weight * duration_ms / total_weight)
            end_ms = min(duration_ms, max(previous_end, end_ms))
            words.append(
                {
                    "text": token,
                    "startMs": previous_end,
                    "endMs": end_ms,
                }
            )
            previous_end = end_ms
    return words


def validate_word_timings(
    words: object,
    text: str,
    duration_ms: int,
    *,
    sentence_id: str = "",
) -> None:
    """Validate ordered word timings against sentence text and duration.

    Args:
        words: Word timing list from the manifest.
        text: Expected sentence text.
        duration_ms: Sentence clip duration in milliseconds.
        sentence_id: Optional sentence identifier for error messages.

    Raises:
        TimingError: If coverage, order, or timing ranges are invalid.
    """
    label = f"sentence '{sentence_id}'" if sentence_id else "sentence"
    if not isinstance(words, list):
        raise TimingError(f"{label}: words must be a list.")
    tokens = word_tokens(text)
    if len(words) != len(tokens):
        raise TimingError(
            f"{label}: expected {len(tokens)} word tokens, "
            f"found {len(words)}."
        )
    previous_start = 0
    previous_end = 0
    for index, (word, token) in enumerate(zip(words, tokens)):
        if not isinstance(word, Mapping):
            raise TimingError(
                f"{label}: word #{index + 1} must be an object."
            )
        keys = set(word.keys())
        expected_keys = set(WORD_KEYS)
        if keys != expected_keys:
            missing = sorted(expected_keys - keys)
            extra = sorted(keys - expected_keys)
            raise TimingError(
                f"{label}: word #{index + 1} keys mismatch "
                f"(missing={missing}, extra={extra})."
            )
        if word["text"] != token:
            raise TimingError(
                f"{label}: word #{index + 1} token mismatch: expected "
                f"{token!r}, got {word['text']!r}."
            )
        start_ms = word["startMs"]
        end_ms = word["endMs"]
        for field_name, value in (("startMs", start_ms), ("endMs", end_ms)):
            if isinstance(value, bool) or not isinstance(value, int):
                raise TimingError(
                    f"{label}: word #{index + 1} {field_name} must be an "
                    "integer."
                )
        if start_ms < 0 or end_ms < 0:
            raise TimingError(
                f"{label}: word #{index + 1} has negative timing."
            )
        if start_ms > end_ms:
            raise TimingError(
                f"{label}: word #{index + 1} startMs exceeds endMs."
            )
        if end_ms > duration_ms:
            raise TimingError(
                f"{label}: word #{index + 1} endMs {end_ms} exceeds "
                f"durationMs {duration_ms}."
            )
        if start_ms < previous_start or end_ms < previous_end:
            raise TimingError(
                f"{label}: word #{index + 1} timings are not monotonic."
            )
        previous_start = start_ms
        previous_end = end_ms


def validate_timing_source(
    timing_source: object,
    *,
    sentence_id: str = "",
) -> None:
    """Validate a manifest sentence ``timingSource`` value.

    Args:
        timing_source: Value from the manifest.
        sentence_id: Optional sentence identifier for error messages.

    Raises:
        TimingError: If the value is not an accepted timing source.
    """
    if timing_source not in TIMING_SOURCES:
        label = f"sentence '{sentence_id}'" if sentence_id else "sentence"
        raise TimingError(
            f"{label}: invalid timingSource {timing_source!r}; expected one "
            f"of {TIMING_SOURCES}."
        )
