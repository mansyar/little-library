"""Command-line entry point for the Little Library narration tool."""

import argparse
import sys
from typing import Sequence

import config
from generate import generate_auditions, generate_story
from manifest import (
    ManifestError,
    load_manifest,
    validate_manifest,
)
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
        help="Parse the manuscript, manifest, and sentence clips.",
    )
    validate.add_argument(
        "--story",
        default=config.DEFAULT_STORY_ID,
        help="Story id under stories/ (default: %(default)s).",
    )
    generate = subparsers.add_parser(
        "generate",
        help="Synthesize sentence clips and write narration.json.",
    )
    generate.add_argument(
        "--story",
        default=config.DEFAULT_STORY_ID,
        help="Story id under stories/ (default: %(default)s).",
    )
    generate.add_argument(
        "--voice",
        default=config.DEFAULT_VOICE,
        help="Kokoro voice id (default: %(default)s).",
    )
    generate.add_argument(
        "--speed",
        type=float,
        default=config.DEFAULT_SPEED,
        help="Synthesis speed multiplier (default: %(default)s).",
    )
    auditions = subparsers.add_parser(
        "auditions",
        help="Generate docs-only voice audition MP3s.",
    )
    auditions.add_argument(
        "--story",
        default=config.DEFAULT_STORY_ID,
        help="Story id under stories/ (default: %(default)s).",
    )
    auditions.add_argument(
        "--speed",
        type=float,
        default=config.DEFAULT_SPEED,
        help="Synthesis speed multiplier (default: %(default)s).",
    )
    return parser


def validate_story(story_id: str) -> int:
    """Validate manuscript, sentences, manifest, and clips for a story."""
    path = config.manuscript_path(story_id)
    manuscript = load_manuscript(path)
    pages = list(validate_manuscript_structure(manuscript))
    sentences = build_sentences(manuscript)
    verify_reconstruction(manuscript, sentences)
    manifest_dest = config.manifest_path(story_id)
    if not manifest_dest.is_file():
        raise ManifestError(
            f"missing narration manifest {manifest_dest}; generate it "
            f"with: tools/narrate/.venv/Scripts/python.exe "
            f"tools/narrate/narrate.py generate --story {story_id}"
        )
    manifest = load_manifest(manifest_dest)
    summary = validate_manifest(
        manifest,
        story_id=story_id,
        manuscript=manuscript,
        sentences=sentences,
        clip_dir=config.clip_dir(story_id),
    )
    by_page: dict[str, int] = {page.page_id: 0 for page in pages}
    for sentence in sentences:
        by_page[sentence.page_id] += 1
    print(
        f"validated {story_id}: {len(pages)} pages, "
        f"{len(sentences)} sentences"
    )
    for page in pages:
        print(f"{page.page_id}: {by_page[page.page_id]} sentence(s)")
    print(
        f"manifest {manifest_dest.name}: voice={summary.voice}, "
        f"clips={summary.clip_count}, "
        f"duration={summary.total_duration_ms / 1000.0:.2f}s, checks=pass"
    )
    return 0


def _run_generate(args: argparse.Namespace) -> int:
    """Run the generate subcommand and print a measurement summary."""
    summary = generate_story(
        story_id=args.story,
        voice=args.voice,
        speed=args.speed,
    )
    target_status = "pass" if summary.target_met else "fail"
    print(
        f"generated {summary.story_id}: voice={summary.voice}, "
        f"speed={summary.speed}, clips={summary.clip_count}, "
        f"duration={summary.total_duration_ms / 1000.0:.2f}s, "
        f"size={summary.total_size_bytes} bytes"
    )
    print(
        f"loudness: {summary.loudness_lufs:.2f} LUFS integrated, "
        f"{summary.true_peak_dbtp:.2f} dBTP true peak "
        f"(target {config.TARGET_LUFS:.1f} LUFS "
        f"±{config.LUFS_TOLERANCE:.1f} LU, "
        f"<= {config.TRUE_PEAK_MAX_DBTP:.1f} dBTP: {target_status})"
    )
    print(
        f"processing: uniform gain {summary.gain_db:+.2f} dB, "
        f"limiter ceiling {summary.ceiling_db:.2f} dBFS"
    )
    if summary.removed_stale:
        print(
            "pruned stale clips: "
            + ", ".join(summary.removed_stale)
        )
    else:
        print("pruned stale clips: none")
    if summary.ignored_files:
        print(
            "ignored unrelated files: "
            + ", ".join(summary.ignored_files)
        )
    print(f"manifest: {summary.manifest_path}")
    for warning in summary.warnings:
        print(f"warning: {warning}", file=sys.stderr)
    return 0


def _run_auditions(args: argparse.Namespace) -> int:
    """Run the auditions subcommand and print sample details."""
    summary = generate_auditions(
        story_id=args.story,
        speed=args.speed,
    )
    print(
        f"auditions {summary.story_id}: excerpt={summary.excerpt_page_id}, "
        f"speed={summary.speed}, total_size={summary.total_size_bytes} "
        "bytes"
    )
    for entry in summary.entries:
        print(
            f"audition {entry.voice}: {entry.path} "
            f"({entry.duration_ms / 1000.0:.2f}s, "
            f"{entry.size_bytes} bytes)"
        )
    for warning in summary.warnings:
        print(f"warning: {warning}", file=sys.stderr)
    return 0


def main(argv: Sequence[str] | None = None) -> int:
    """Run the CLI and return an exit code."""
    parser = build_parser()
    args = parser.parse_args(argv)
    try:
        if args.command == "validate":
            return validate_story(args.story)
        if args.command == "generate":
            return _run_generate(args)
        if args.command == "auditions":
            return _run_auditions(args)
    except (ManuscriptError, ValueError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1
    return 2


if __name__ == "__main__":
    sys.exit(main())
