"""Tests for deterministic word timing fallback (standard library only)."""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from timing import (
    TimingError,
    estimate_word_timings,
    validate_timing_source,
    validate_word_timings,
    word_tokens,
)


class WordTimingTest(unittest.TestCase):
    """Verify fallback estimation and timing validation."""

    def test_tokens_preserve_contractions_and_punctuation(self) -> None:
        """Whitespace splitting keeps quotes, contractions, and marks."""
        text = '"Let\'s have a friendly race!" said Hare.'
        self.assertEqual(
            word_tokens(text),
            ['"Let\'s', "have", "a", "friendly", 'race!"', "said", "Hare."],
        )

    def test_estimate_is_deterministic_and_covers_duration(self) -> None:
        """Fallback timings are stable, contiguous, and fill the clip."""
        text = "Tortoise took one steady step, then another."
        first = estimate_word_timings(text, 4200)
        second = estimate_word_timings(text, 4200)
        self.assertEqual(first, second)
        self.assertEqual(
            [word["text"] for word in first], text.split()
        )
        self.assertEqual(first[0]["startMs"], 0)
        self.assertEqual(first[-1]["endMs"], 4200)
        previous_end = 0
        for word in first:
            self.assertIs(type(word["startMs"]), int)
            self.assertIs(type(word["endMs"]), int)
            self.assertEqual(word["startMs"], previous_end)
            self.assertLess(word["startMs"], word["endMs"])
            self.assertLessEqual(word["endMs"], 4200)
            previous_end = word["endMs"]

    def test_longer_tokens_receive_at_least_as_much_time(self) -> None:
        """Proportional weighting gives longer tokens more duration."""
        words = estimate_word_timings("a enormously", 1000)
        first_span = words[0]["endMs"] - words[0]["startMs"]
        second_span = words[1]["endMs"] - words[1]["startMs"]
        self.assertLess(first_span, second_span)

    def test_short_duration_stays_in_bounds(self) -> None:
        """Durations shorter than the token count stay ordered and bounded."""
        words = estimate_word_timings("one two three four", 2)
        self.assertEqual(len(words), 4)
        previous = 0
        for word in words:
            self.assertGreaterEqual(word["startMs"], previous)
            self.assertLessEqual(word["endMs"], 2)
            self.assertLessEqual(word["startMs"], word["endMs"])
            previous = word["endMs"]

    def test_invalid_duration_raises(self) -> None:
        """Non-integer and negative durations fail clearly."""
        with self.assertRaises(TimingError):
            estimate_word_timings("Hi.", -1)
        with self.assertRaises(TimingError):
            estimate_word_timings("Hi.", 10.5)  # type: ignore[arg-type]
        with self.assertRaises(TimingError):
            estimate_word_timings("Hi.", True)

    def test_validate_accepts_estimated_timings(self) -> None:
        """Generated timings pass validation."""
        text = "Hare hopped high."
        duration = 1500
        words = estimate_word_timings(text, duration)
        validate_word_timings(words, text, duration, sentence_id="page-1-01")

    def test_validate_rejects_bad_word_data(self) -> None:
        """Token coverage, types, ranges, and order are enforced."""
        text = "Hare hopped high."
        duration = 1500
        good = estimate_word_timings(text, duration)
        cases = []

        missing = [dict(word) for word in good[:-1]]
        cases.append(missing)

        wrong_text = [dict(word) for word in good]
        wrong_text[1]["text"] = "jumped"
        cases.append(wrong_text)

        float_start = [dict(word) for word in good]
        float_start[0]["startMs"] = 0.0
        cases.append(float_start)

        bool_end = [dict(word) for word in good]
        bool_end[0]["endMs"] = True
        cases.append(bool_end)

        negative = [dict(word) for word in good]
        negative[0]["startMs"] = -1
        cases.append(negative)

        beyond = [dict(word) for word in good]
        beyond[-1]["endMs"] = duration + 1
        cases.append(beyond)

        inverted = [dict(word) for word in good]
        inverted[0]["startMs"] = 100
        inverted[0]["endMs"] = 50
        cases.append(inverted)

        non_monotonic = [dict(word) for word in good]
        non_monotonic[0]["startMs"] = 100
        non_monotonic[0]["endMs"] = 200
        non_monotonic[1]["startMs"] = 50
        non_monotonic[1]["endMs"] = 300
        cases.append(non_monotonic)

        extra_key = [dict(word) for word in good]
        extra_key[0]["confidence"] = 1
        cases.append(extra_key)

        for words in cases:
            with self.assertRaises(TimingError):
                validate_word_timings(words, text, duration)

    def test_validate_requires_list(self) -> None:
        """Non-list word collections are rejected."""
        with self.assertRaises(TimingError):
            validate_word_timings("Hare", "Hare", 100)

    def test_timing_source_values(self) -> None:
        """Only estimated and model are accepted timing sources."""
        validate_timing_source("estimated")
        validate_timing_source("model")
        for bad in ("approx", "", None, "MODEL"):
            with self.assertRaises(TimingError):
                validate_timing_source(bad)


if __name__ == "__main__":
    unittest.main()
