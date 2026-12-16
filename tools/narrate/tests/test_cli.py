"""Tests for the narrate CLI validate command (standard library only)."""

import contextlib
import io
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import narrate


class CliValidateTest(unittest.TestCase):
    """Verify the validate command behavior and error handling."""

    def test_validate_real_story_succeeds(self) -> None:
        """Validating the real manuscript reports 10 pages, 32 sentences."""
        output = io.StringIO()
        with contextlib.redirect_stdout(output):
            code = narrate.main(["validate", "--story", "tortoise-and-hare"])
        self.assertEqual(code, 0)
        text = output.getvalue()
        self.assertIn(
            "validated tortoise-and-hare: 10 pages, 32 sentences", text
        )
        for page_id in ("cover", "page-1", "page-8", "end"):
            self.assertIn(f"{page_id}:", text)

    def test_validate_missing_story_fails_cleanly(self) -> None:
        """A missing story prints an error and exits non-zero."""
        errors = io.StringIO()
        with contextlib.redirect_stderr(errors):
            code = narrate.main(["validate", "--story", "missing-story"])
        self.assertEqual(code, 1)
        self.assertIn("error:", errors.getvalue())
        self.assertIn("missing-story", errors.getvalue())


if __name__ == "__main__":
    unittest.main()
