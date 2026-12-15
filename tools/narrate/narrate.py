"""Command-line entry point for the Little Library narration tool."""

import argparse
import sys
from typing import Sequence

import config
from manuscript import (
    ManuscriptError,
    load_manuscript,
    validate_manuscript_structure,
)
from sentences import build_sentences, verify_reconstruction


def build_parser() -> argparse.ArgumentParser:
    """Build the CLI argument parser."""
    parser = argparse.ArgumentParser(
        prog="narrate.py",
        description=(
            "Little Library narration pipeline (local build-time tool)."
        ),
    )
    subparsers = parser.add_subparsers(dest="command", required=True)
    validate = subparsers.add_parser(
        "validate",
        help="Parse the manuscript and validate page sentences.",
    )
    validate.add_argument(
        "--story",
        default=config.DEFAULT_STORY_ID,
        help="Story id under stories/ (default: %(default)s).",
    )
    return parser


def validate_story(story_id: str) -> int:
    """Validate manuscript structure and sentence reconstruction for a story."""
    path = config.manuscript_path(story_id)
    manuscript = load_manuscript(path)
    pages = list(validate_manuscript_structure(manuscript))
    sentences = build_sentences(manuscript)
    verify_reconstruction(manuscript, sentences)
    by_page: dict[str, int] = {page.page_id: 0 for page in pages}
    for sentence in sentences:
        by_page[sentence.page_id] += 1
    print(
        f"validated {story_id}: {len(pages)} pages, "
        f"{len(sentences)} sentences"
    )
    for page in pages:
        print(f"{page.page_id}: {by_page[page.page_id]} sentence(s)")
    return 0


def main(argv: Sequence[str] | None = None) -> int:
    """Run the CLI and return an exit code."""
    parser = build_parser()
    args = parser.parse_args(argv)
    if args.command == "validate":
        try:
            return validate_story(args.story)
        except (ManuscriptError, ValueError) as exc:
            print(f"error: {exc}", file=sys.stderr)
            return 1
    return 2


if __name__ == "__main__":
    sys.exit(main())
