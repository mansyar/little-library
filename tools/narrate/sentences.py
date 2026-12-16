"""Deterministic sentence splitting for normalized page narration text."""

from dataclasses import dataclass
import re

from manuscript import Manuscript, ManuscriptError, normalize_whitespace


class SentenceSplitError(ValueError):
    """Raised when page text cannot be split into usable sentences."""


@dataclass(frozen=True)
class Sentence:
    """A deterministic sentence clip source."""

    id: str
    page_id: str
    text: str


ABBREVIATIONS = frozenset(
    {
        "mr",
        "mrs",
        "ms",
        "dr",
        "prof",
        "sr",
        "jr",
        "st",
        "vs",
        "etc",
        "no",
        "mt",
        "capt",
        "col",
        "gen",
        "lt",
        "sgt",
        "rev",
    }
)

TERMINATOR_RE = re.compile(r"[.!?]+")
CLOSING_QUOTES = '"”'
CLOSERS = '"\u201d)]'


def _quote_depths(text: str) -> list[int]:
    """Return quote depth before each character index."""
    depths = [0] * (len(text) + 1)
    depth = 0
    for index, char in enumerate(text):
        depths[index] = depth
        if char == '"':
            depth = 1 - depth
        elif char == "\u201c":
            depth += 1
        elif char == "\u201d":
            depth = max(0, depth - 1)
    depths[len(text)] = depth
    return depths


def _is_abbreviation(text: str, sentence_start: int, period_index: int) -> bool:
    """Return True when a period ends a known abbreviation."""
    prefix = text[sentence_start:period_index]
    match = re.search(r"([A-Za-z]+)$", prefix)
    if not match:
        return False
    return match.group(1).lower() in ABBREVIATIONS


def split_sentences(page_id: str, text: str) -> list[Sentence]:
    """Split normalized page text into numbered sentences.

    Sentence texts joined with single spaces reproduce the input text exactly.

    Args:
        page_id: Canonical page id such as 'cover' or 'page-1'.
        text: Normalized read-aloud text.

    Returns:
        Ordered Sentence objects with ids '<page_id>-01', ...

    Raises:
        SentenceSplitError: If the text is empty.
    """
    normalized = normalize_whitespace(text)
    if not normalized:
        raise SentenceSplitError(f"Page '{page_id}' has no text to split.")

    depths = _quote_depths(normalized)
    length = len(normalized)
    start = 0
    boundaries: list[tuple[int, int]] = []
    for match in TERMINATOR_RE.finditer(normalized):
        punct_start, punct_end = match.span()
        terminator = match.group(0)

        if depths[punct_start] > 0:
            # Inside quoted dialogue: only a terminator right before the
            # closing quote(s) can end a sentence.
            pass

        cursor = punct_end
        while cursor < length and normalized[cursor] in CLOSERS:
            cursor += 1
        if depths[cursor] > 0:
            continue
        if cursor >= length or normalized[cursor] != " ":
            continue

        if (
            terminator == "."
            and _is_abbreviation(normalized, start, punct_start)
        ):
            continue

        next_index = cursor + 1
        while next_index < length and normalized[next_index] == " ":
            next_index += 1
        if next_index >= length:
            continue
        if normalized[next_index].islower():
            continue

        boundaries.append((start, cursor))
        start = next_index

    segments = [normalized[begin:end].strip() for begin, end in boundaries]
    if start < length:
        segments.append(normalized[start:].strip())
    sentences = [segment for segment in segments if segment]
    if not sentences:
        raise SentenceSplitError(f"Page '{page_id}' produced no sentences.")
    if " ".join(sentences) != normalized:
        raise SentenceSplitError(
            f"Sentence split for page '{page_id}' lost or changed text."
        )
    return [
        Sentence(id=f"{page_id}-{index:02d}", page_id=page_id, text=sentence)
        for index, sentence in enumerate(sentences, start=1)
    ]


def build_sentences(manuscript: Manuscript) -> list[Sentence]:
    """Split every composed page text into deterministic sentences."""
    result: list[Sentence] = []
    for page_id, text in manuscript.composed_texts().items():
        result.extend(split_sentences(page_id, text))
    return result


def reconstruct_page_text(sentences: list[Sentence]) -> str:
    """Join sentence texts with single spaces."""
    return " ".join(sentence.text for sentence in sentences)


def verify_reconstruction(
    manuscript: Manuscript,
    sentences: list[Sentence],
) -> None:
    """Ensure sentence texts reproduce every page's composed text exactly."""
    by_page: dict[str, list[str]] = {}
    for sentence in sentences:
        by_page.setdefault(sentence.page_id, []).append(sentence.text)
    for page_id, expected in manuscript.composed_texts().items():
        actual = " ".join(by_page.get(page_id, []))
        if actual != expected:
            raise ManuscriptError(
                f"Sentence reconstruction mismatch for page '{page_id}': "
                f"expected {expected!r}, got {actual!r}."
            )
