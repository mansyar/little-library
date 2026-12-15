"""Tests for deterministic manuscript parsing (standard library only)."""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import config
from manuscript import (
    ManuscriptError,
    load_manuscript,
    normalize_whitespace,
    parse_manuscript,
    strip_markdown_emphasis,
)


class ManuscriptTest(unittest.TestCase):
    """Verify parsing of the real manuscript and malformed variants."""

    @classmethod
    def setUpClass(cls) -> None:
        cls.path = config.manuscript_path("tortoise-and-hare")
        cls.raw = cls.path.read_text(encoding="utf-8")
        cls.manuscript = load_manuscript(cls.path)

    def test_exactly_ten_pages_in_order(self) -> None:
        """Manuscript parses to the 10 canonical pages in order."""
        page_ids = [page.page_id for page in self.manuscript.pages]
        headings = [page.heading for page in self.manuscript.pages]
        self.assertEqual(tuple(page_ids), config.PAGE_IDS)
        self.assertEqual(tuple(headings), config.PAGE_HEADINGS)
        self.assertEqual(len(self.manuscript.pages), 10)

    def test_cover_composition(self) -> None:
        """Cover narration is title, subtitle, and plain-text credit."""
        self.assertEqual(self.manuscript.title, "The Sunny Meadow Race")
        self.assertEqual(self.manuscript.subtitle, "A Tortoise and Hare Story")
        self.assertEqual(
            self.manuscript.credit,
            "An original retelling of Aesop's fable "
            "The Tortoise and the Hare.",
        )
        self.assertEqual(
            self.manuscript.page_text("cover"),
            "The Sunny Meadow Race. A Tortoise and Hare Story. "
            "An original retelling of Aesop's fable "
            "The Tortoise and the Hare.",
        )
        self.assertNotIn("_", self.manuscript.cover_text)

    def test_story_page_uses_read_aloud_only(self) -> None:
        """Story pages compose only the Read-aloud field text."""
        self.assertEqual(
            self.manuscript.page_text("page-1"),
            'In a sunny meadow, Tortoise walked slowly and Hare hopped high. '
            '"Let\'s have a friendly race!" said Hare.',
        )
        for page_id in ("page-1", "page-2", "page-3", "page-4", "page-5",
                        "page-6", "page-7", "page-8"):
            text = self.manuscript.page_text(page_id)
            self.assertTrue(text)
            self.assertNotIn("Illustration brief", text)
            self.assertNotIn("Narration & sound", text)
            self.assertNotIn("Tap moment", text)
            self.assertNotIn("**", text)
            self.assertEqual(text, normalize_whitespace(text))

    def test_end_page_includes_closing_and_moral(self) -> None:
        """End page narration joins closing read-aloud and moral."""
        page = self.manuscript.page("end")
        self.assertEqual(
            page.fields["Read-aloud"],
            "The sun dipped low over the meadow, and two friends walked "
            "home together: one steady step, one happy hop.",
        )
        self.assertEqual(
            page.fields["Moral"],
            "Move at your own pace, and cheer for your friends along the way.",
        )
        self.assertEqual(
            self.manuscript.page_text("end"),
            "The sun dipped low over the meadow, and two friends walked "
            "home together: one steady step, one happy hop. "
            "Move at your own pace, and cheer for your friends along the way.",
        )

    def test_every_page_text_is_present(self) -> None:
        """All 10 composed page texts are non-empty and normalized."""
        composed = self.manuscript.composed_texts()
        self.assertEqual(tuple(composed), config.PAGE_IDS)
        for page_id, text in composed.items():
            self.assertTrue(text, page_id)
            self.assertEqual(text, normalize_whitespace(text), page_id)

    def test_strip_emphasis_and_normalize_whitespace(self) -> None:
        """Markdown emphasis is stripped and whitespace is collapsed."""
        self.assertEqual(
            strip_markdown_emphasis(
                "An original retelling of _The Tortoise and the Hare_."
            ),
            "An original retelling of The Tortoise and the Hare.",
        )
        self.assertEqual(
            strip_markdown_emphasis("A *very* **bold** line."),
            "A very bold line.",
        )
        self.assertEqual(
            normalize_whitespace("  one\n\ttwo   three  "),
            "one two three",
        )

    def test_missing_title_fails(self) -> None:
        """A manuscript without a title heading fails clearly."""
        broken = self.raw.replace("# The Sunny Meadow Race\n", "", 1)
        with self.assertRaisesRegex(ManuscriptError, "title"):
            parse_manuscript(broken)

    def test_missing_subtitle_fails(self) -> None:
        """A manuscript without a subtitle heading fails clearly."""
        broken = self.raw.replace("### A Tortoise and Hare Story\n", "", 1)
        with self.assertRaisesRegex(ManuscriptError, "subtitle"):
            parse_manuscript(broken)

    def test_missing_credit_fails(self) -> None:
        """A manuscript without a credit paragraph fails clearly."""
        broken = self.raw.replace(
            "An original retelling of Aesop's fable _The Tortoise and the Hare_"
            ".\n",
            "",
            1,
        )
        with self.assertRaisesRegex(ManuscriptError, "credit"):
            parse_manuscript(broken)

    def test_missing_page_heading_fails(self) -> None:
        """Skipping a page heading is rejected with the expected list."""
        broken = self.raw.replace("## Story Page 4\n", "", 1)
        with self.assertRaisesRegex(ManuscriptError, "Page headings"):
            parse_manuscript(broken)

    def test_reordered_page_headings_fail(self) -> None:
        """Page headings out of order are rejected."""
        broken = self.raw.replace("## Story Page 1\n", "## Story Page X\n", 1)
        with self.assertRaisesRegex(ManuscriptError, "Page headings"):
            parse_manuscript(broken)

    def test_missing_read_aloud_fails(self) -> None:
        """A story page without Read-aloud fails clearly."""
        broken = self.raw.replace(
            "**Read-aloud:** In a sunny meadow",
            "**Other:** In a sunny meadow",
            1,
        )
        with self.assertRaisesRegex(ManuscriptError, "Read-aloud"):
            parse_manuscript(broken)

    def test_missing_moral_fails(self) -> None:
        """The end page without Moral fails clearly."""
        broken = self.raw.replace(
            "**Moral:** Move at your own pace, and cheer for your friends "
            "along the way.\n",
            "",
            1,
        )
        with self.assertRaisesRegex(ManuscriptError, "Moral"):
            parse_manuscript(broken)

    def test_duplicate_field_fails(self) -> None:
        """Duplicate fields in one section are rejected."""
        broken = self.raw.replace(
            "**Moral:** Move at your own pace",
            "**Read-aloud:** Duplicate.\n\n**Moral:** Move at your own pace",
            1,
        )
        with self.assertRaisesRegex(ManuscriptError, "Duplicate field"):
            parse_manuscript(broken)

    def test_malformed_field_line_fails(self) -> None:
        """A bold line without a valid field label fails clearly."""
        broken = self.raw.replace(
            "**Moral:** Move at your own pace",
            "**Moral** Move at your own pace",
            1,
        )
        with self.assertRaisesRegex(ManuscriptError, "Malformed field"):
            parse_manuscript(broken)

    def test_empty_required_field_fails(self) -> None:
        """An empty required field is rejected."""
        broken = self.raw.replace(
            "**Moral:** Move at your own pace, and cheer for your friends "
            "along the way.",
            "**Moral:**",
            1,
        )
        with self.assertRaisesRegex(ManuscriptError, "empty required field"):
            parse_manuscript(broken)


if __name__ == "__main__":
    unittest.main()
