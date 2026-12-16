"""Deterministic parser for Little Library Markdown story manuscripts."""

from dataclasses import dataclass
from pathlib import Path
import re
from typing import Iterable

import config


class ManuscriptError(ValueError):
    """Raised when a manuscript is missing or has malformed structure."""


FIELD_RE = re.compile(r"^\*\*([^*:]+?)(?::\*\*|\*\*:)\s*(.*)$")
PAGE_HEADING_RE = re.compile(r"^##\s+(.+?)\s*$")
TITLE_RE = re.compile(r"^#\s+(.+?)\s*$")
SUBTITLE_RE = re.compile(r"^###\s+(.+?)\s*$")

REQUIRED_FIELDS = {
    "cover": ("Illustration brief", "Narration & sound"),
    "story": (
        "Read-aloud",
        "Illustration brief",
        "Tap moment",
        "Narration & sound",
    ),
    "end": ("Read-aloud", "Moral", "Illustration brief", "Narration & sound"),
}


@dataclass(frozen=True)
class Page:
    """A parsed manuscript page with its normalized fields."""

    page_id: str
    heading: str
    fields: dict[str, str]


@dataclass(frozen=True)
class Manuscript:
    """A parsed manuscript with title, subtitle, credit, and 10 pages."""

    title: str
    subtitle: str
    credit: str
    pages: tuple[Page, ...]

    def page(self, page_id: str) -> Page:
        """Return the page with the given page id."""
        for page in self.pages:
            if page.page_id == page_id:
                return page
        raise KeyError(page_id)

    @property
    def cover_text(self) -> str:
        """Return the composed, normalized cover narration text."""
        return " ".join(
            (
                _terminate(self.title),
                _terminate(self.subtitle),
                self.credit,
            )
        )

    def page_text(self, page_id: str) -> str:
        """Return the composed, normalized read-aloud text for a page."""
        if page_id == "cover":
            return self.cover_text
        page = self.page(page_id)
        if page_id == "end":
            return f"{page.fields['Read-aloud']} {page.fields['Moral']}"
        return page.fields["Read-aloud"]

    def composed_texts(self) -> dict[str, str]:
        """Return composed page texts in canonical page order."""
        return {
            page.page_id: self.page_text(page.page_id) for page in self.pages
        }


def normalize_whitespace(text: str) -> str:
    """Collapse runs of whitespace to single spaces and trim."""
    return re.sub(r"\s+", " ", text).strip()


def strip_markdown_emphasis(text: str) -> str:
    """Remove paired Markdown asterisk/underscore emphasis markers."""
    without_stars = re.sub(
        r"\*{1,3}(?=\S)(.+?)(?<=\S)\*{1,3}", r"\1", text
    )
    return re.sub(
        r"(?<!\w)_{1,3}(?=\S)(.+?)(?<=\S)_{1,3}(?!\w)",
        r"\1",
        without_stars,
    )


def _terminate(text: str) -> str:
    """Ensure a phrase ends with sentence punctuation."""
    if text and text[-1] not in ".?!":
        return f"{text}."
    return text


def _normalize_text(text: str) -> str:
    """Strip Markdown emphasis and normalize whitespace."""
    return normalize_whitespace(strip_markdown_emphasis(text))


def _flush_field(
    fields: dict[str, str],
    heading: str,
    label: str | None,
    lines: list[str],
) -> None:
    """Store one parsed field, rejecting duplicate labels."""
    if label is None:
        return
    if label in fields:
        raise ManuscriptError(
            f"Duplicate field '**{label}:**' in section '{heading}'."
        )
    fields[label] = _normalize_text(" ".join(lines))


def _parse_page_fields(
    heading: str, section_lines: list[str]
) -> dict[str, str]:
    """Parse bold-labeled fields from one page section."""
    fields: dict[str, str] = {}
    current_label: str | None = None
    current_lines: list[str] = []
    for raw_line in section_lines:
        line = raw_line.strip()
        if not line:
            continue
        match = FIELD_RE.match(line)
        if match:
            _flush_field(fields, heading, current_label, current_lines)
            label = match.group(1).strip()
            if label in fields:
                raise ManuscriptError(
                    f"Duplicate field '**{label}:**' in section '{heading}'."
                )
            current_label = label
            value = match.group(2).strip()
            current_lines = [value] if value else []
            continue
        if line.startswith("**"):
            raise ManuscriptError(
                f"Malformed field line in section '{heading}': {line!r}. "
                "Expected '**Label:** text'."
            )
        if current_label is None:
            raise ManuscriptError(
                "Unexpected text before the first field in section "
                f"'{heading}': {line!r}."
            )
        current_lines.append(line)
    _flush_field(fields, heading, current_label, current_lines)
    return fields


def _required_fields_for(page_id: str) -> tuple[str, ...]:
    """Return required field labels for a page id."""
    if page_id == "cover":
        return REQUIRED_FIELDS["cover"]
    if page_id == "end":
        return REQUIRED_FIELDS["end"]
    return REQUIRED_FIELDS["story"]


def _validate_page_fields(page: Page) -> None:
    """Raise a clear error when required fields are missing or empty."""
    for label in _required_fields_for(page.page_id):
        if label not in page.fields:
            raise ManuscriptError(
                f"Section '{page.heading}' is missing required field "
                f"'**{label}:**'."
            )
        if not page.fields[label]:
            raise ManuscriptError(
                f"Section '{page.heading}' has an empty required field "
                f"'**{label}:**'."
            )


def _parse_preamble(
    lines: list[str],
    first_page_index: int,
) -> tuple[str, str, str]:
    """Parse title, subtitle, and credit before the first page heading."""
    preamble = lines[:first_page_index]
    title: str | None = None
    title_index = -1
    for index, raw_line in enumerate(preamble):
        line = raw_line.strip()
        if not line:
            continue
        match = TITLE_RE.match(line)
        if match:
            title = _normalize_text(match.group(1))
            title_index = index
            break
        if line.startswith("#"):
            raise ManuscriptError(
                "Malformed title heading before '## Cover': expected "
                f"'# <title>', found {line!r}."
            )
        raise ManuscriptError(
            "Manuscript must begin with a single '# <title>' heading; "
            f"found {line!r}."
        )
    if not title or title_index < 0:
        raise ManuscriptError("Manuscript is missing the '# <title>' heading.")

    subtitle: str | None = None
    subtitle_index = -1
    for index in range(title_index + 1, len(preamble)):
        line = preamble[index].strip()
        match = SUBTITLE_RE.match(line)
        if match:
            subtitle = _normalize_text(match.group(1))
            subtitle_index = index
            break
    if not subtitle or subtitle_index < 0:
        raise ManuscriptError(
            "Manuscript is missing the '### <subtitle>' heading below the "
            "title."
        )

    credit_paragraphs: list[list[str]] = []
    current: list[str] = []
    for raw_line in preamble[subtitle_index + 1 :]:
        line = raw_line.strip()
        if not line:
            if current:
                credit_paragraphs.append(current)
                current = []
            continue
        if line.startswith("#"):
            raise ManuscriptError(
                "Unexpected heading before '## Cover': "
                f"{line!r}."
            )
        current.append(line)
    if current:
        credit_paragraphs.append(current)
    if not credit_paragraphs:
        raise ManuscriptError(
            "Manuscript is missing the plain-text credit paragraph below the "
            "subtitle."
        )
    if len(credit_paragraphs) != 1:
        raise ManuscriptError(
            "Manuscript must have exactly one plain-text credit paragraph "
            f"before '## Cover'; found {len(credit_paragraphs)}."
        )
    credit = _normalize_text(" ".join(credit_paragraphs[0]))
    if not credit:
        raise ManuscriptError(
            "Manuscript credit paragraph is empty after stripping emphasis."
        )
    return title, subtitle, credit


def parse_manuscript(text: str) -> Manuscript:
    """Parse manuscript Markdown into a validated Manuscript.

    Args:
        text: Raw Markdown manuscript content.

    Returns:
        Parsed manuscript with 10 pages in canonical order.

    Raises:
        ManuscriptError: If headings, fields, or required content are missing
            or malformed.
    """
    normalized = text.replace("\r\n", "\n").replace("\r", "\n")
    lines = normalized.split("\n")

    heading_indices: list[tuple[int, str]] = []
    for index, raw_line in enumerate(lines):
        match = PAGE_HEADING_RE.match(raw_line.strip())
        if match:
            heading_indices.append((index, match.group(1).strip()))

    actual_headings = [heading for _, heading in heading_indices]
    expected_headings = list(config.PAGE_HEADINGS)
    if actual_headings != expected_headings:
        raise ManuscriptError(
            "Page headings must be exactly these 10 headings in order: "
            f"{expected_headings}. Found: {actual_headings}."
        )
    if not heading_indices:
        raise ManuscriptError("Manuscript has no page headings.")

    title, subtitle, credit = _parse_preamble(lines, heading_indices[0][0])

    pages: list[Page] = []
    for position, (line_index, heading) in enumerate(heading_indices):
        page_id = config.PAGE_IDS[position]
        end_index = (
            heading_indices[position + 1][0]
            if position + 1 < len(heading_indices)
            else len(lines)
        )
        fields = _parse_page_fields(
            heading, lines[line_index + 1 : end_index]
        )
        page = Page(page_id=page_id, heading=heading, fields=fields)
        _validate_page_fields(page)
        pages.append(page)

    return Manuscript(
        title=title,
        subtitle=subtitle,
        credit=credit,
        pages=tuple(pages),
    )


def load_manuscript(path: Path) -> Manuscript:
    """Read and parse a manuscript Markdown file.

    Args:
        path: Path to the manuscript file.

    Returns:
        Parsed manuscript.

    Raises:
        ManuscriptError: If the file is missing or malformed.
    """
    try:
        text = path.read_text(encoding="utf-8")
    except OSError as exc:
        raise ManuscriptError(f"Cannot read manuscript {path}: {exc}") from exc
    return parse_manuscript(text)


def validate_manuscript_structure(manuscript: Manuscript) -> Iterable[Page]:
    """Yield pages after confirming canonical page order and ids."""
    page_ids = tuple(page.page_id for page in manuscript.pages)
    if page_ids != config.PAGE_IDS:
        raise ManuscriptError(
            f"Expected page ids {config.PAGE_IDS}; found {page_ids}."
        )
    return manuscript.pages
