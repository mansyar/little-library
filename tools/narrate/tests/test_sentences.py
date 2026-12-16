"""Tests for deterministic sentence splitting (standard library only)."""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import config
from manuscript import load_manuscript
from sentences import (
    SentenceSplitError,
    build_sentences,
    reconstruct_page_text,
    split_sentences,
    verify_reconstruction,
)


class SentenceSplitTest(unittest.TestCase):
    """Verify sentence ids, reconstruction, and edge cases."""

    @classmethod
    def setUpClass(cls) -> None:
        cls.manuscript = load_manuscript(
            config.manuscript_path("tortoise-and-hare")
        )
        cls.sentences = build_sentences(cls.manuscript)

    def test_ids_are_ordered_and_zero_padded(self) -> None:
        """Sentence ids follow '<page-id>-NN' in canonical page order."""
        expected_prefixes = []
        for page_id in config.PAGE_IDS:
            page_sentences = [
                s for s in self.sentences if s.page_id == page_id
            ]
            self.assertTrue(page_sentences, page_id)
            self.assertEqual(
                [s.id for s in page_sentences],
                [
                    f"{page_id}-{index:02d}"
                    for index in range(1, len(page_sentences) + 1)
                ],
            )
            expected_prefixes.append(page_id)
        self.assertEqual(
            list(dict.fromkeys(s.page_id for s in self.sentences)),
            expected_prefixes,
        )
        unique_ids = {s.id for s in self.sentences}
        self.assertEqual(len(unique_ids), len(self.sentences))

    def test_reconstruction_matches_all_ten_pages(self) -> None:
        """Single-space joining reproduces every page's composed text."""
        verify_reconstruction(self.manuscript, self.sentences)
        for page_id, expected in self.manuscript.composed_texts().items():
            page_sentences = [
                s for s in self.sentences if s.page_id == page_id
            ]
            self.assertEqual(
                reconstruct_page_text(page_sentences), expected, page_id
            )

    def test_expected_sentence_counts(self) -> None:
        """Sentence counts are deterministic for the real manuscript."""
        counts = {}
        for sentence in self.sentences:
            counts[sentence.page_id] = counts.get(sentence.page_id, 0) + 1
        self.assertEqual(
            counts,
            {
                "cover": 3,
                "page-1": 2,
                "page-2": 3,
                "page-3": 4,
                "page-4": 3,
                "page-5": 3,
                "page-6": 3,
                "page-7": 4,
                "page-8": 5,
                "end": 2,
            },
        )

    def test_dialogue_and_punctuation_are_preserved(self) -> None:
        """Quoted dialogue, contractions, exclamations, and commas survive."""
        page1 = [s.text for s in self.sentences if s.page_id == "page-1"]
        self.assertEqual(
            page1,
            [
                "In a sunny meadow, Tortoise walked slowly and Hare hopped "
                "high.",
                '"Let\'s have a friendly race!" said Hare.',
            ],
        )
        page4 = [s.text for s in self.sentences if s.page_id == "page-4"]
        self.assertEqual(
            page4,
            [
                "Whoosh!",
                "Hare spotted a cozy spot beneath the big oak tree.",
                '"I\'ll rest just a minute," he yawned.',
            ],
        )
        page8 = [s.text for s in self.sentences if s.page_id == "page-8"]
        self.assertEqual(
            page8,
            [
                "Hare beamed.",
                '"You kept going! You\'re steady and true."',
                "Tortoise smiled.",
                '"And you hop like sunshine!"',
                "They shared sweet clover together.",
            ],
        )

    def test_dialogue_with_attribution_stays_together(self) -> None:
        """A closing quote followed by lowercase attribution stays attached."""
        sentences = split_sentences(
            "page-1", '"I\'m super speedy!" he called. Tortoise smiled.'
        )
        self.assertEqual(
            [s.text for s in sentences],
            ['"I\'m super speedy!" he called.', "Tortoise smiled."],
        )
        self.assertEqual(
            reconstruct_page_text(sentences),
            '"I\'m super speedy!" he called. Tortoise smiled.',
        )

    def test_exclamation_inside_quote_does_not_split(self) -> None:
        """A terminator inside open dialogue does not split mid-quote."""
        text = '"You kept going! You\'re steady and true." Tortoise smiled.'
        sentences = split_sentences("page-8", text)
        self.assertEqual(
            [s.text for s in sentences],
            ['"You kept going! You\'re steady and true."', "Tortoise smiled."],
        )
        self.assertEqual(reconstruct_page_text(sentences), text)

    def test_ellipsis_and_abbreviation_handling(self) -> None:
        """Ellipses split cleanly while common abbreviations stay intact."""
        sentences = split_sentences(
            "page-4", "Shh... Hare slept. Mr. Tortoise kept walking."
        )
        self.assertEqual(
            [s.text for s in sentences],
            ["Shh...", "Hare slept.", "Mr. Tortoise kept walking."],
        )
        self.assertEqual(
            reconstruct_page_text(sentences),
            "Shh... Hare slept. Mr. Tortoise kept walking.",
        )

    def test_decimals_and_repeated_punctuation(self) -> None:
        """Decimal points do not split; repeated terminators stay together."""
        text = "She counted 3.5 steps. Really?! Yes."
        sentences = split_sentences("page-6", text)
        self.assertEqual(
            [s.text for s in sentences],
            ["She counted 3.5 steps.", "Really?!", "Yes."],
        )
        self.assertEqual(reconstruct_page_text(sentences), text)

    def test_ten_plus_sentences_use_two_digit_ids(self) -> None:
        """Two-digit zero padding continues past nine sentences."""
        text = " ".join(f"Sentence number {i}." for i in range(1, 12))
        sentences = split_sentences("page-2", text)
        self.assertEqual(len(sentences), 11)
        self.assertEqual(sentences[9].id, "page-2-10")
        self.assertEqual(sentences[10].id, "page-2-11")
        self.assertEqual(reconstruct_page_text(sentences), text)

    def test_empty_text_fails(self) -> None:
        """Empty page text raises a clear splitter error."""
        with self.assertRaisesRegex(SentenceSplitError, "no text"):
            split_sentences("page-1", "   ")


if __name__ == "__main__":
    unittest.main()
