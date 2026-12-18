"""Build the deterministic human listening-review pack.

The generated Markdown lists every story bed and narration clip for
_The Sunny Meadow Race_ so a human reviewer can approve the story
audio mix at the merge gate. The generator is standard-library only.
When a local ``ffmpeg`` is available it measures each bed's mean
volume for information only; measurement is local-only and no audio
is redistributed by the pack itself.
"""

import argparse
import hashlib
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys


REPO_ROOT = Path(__file__).resolve().parents[2]
STORY_ID = "tortoise-and-hare"
AUDIO_MANIFEST_REL = "stories/tortoise-and-hare/audio.json"
NARRATION_MANIFEST_REL = "stories/tortoise-and-hare/narration.json"
MIX_SOURCE_REL = "src/lib/reader/audio-mix.ts"
DEFAULT_OUT_REL = "docs/audio/listening-review.md"
BED_BUDGET_BYTES = 2621440

MIX_CONSTANT_NAMES = (
    "AMBIENCE_BASE_GAIN",
    "MUSIC_BASE_GAIN",
    "MASTER_BASE_GAIN",
    "DUCK_FACTOR",
    "FADE_IN_MS",
    "CROSSFADE_MS",
    "DUCK_DOWN_MS",
    "DUCK_UP_MS",
    "END_FADE_MS",
)

# Human-readable tap-sound descriptions mirroring CUE_MOTIFS in
# src/lib/reader/cue-audio.ts. Prose only; coverage is enforced by
# manifest-driven tests, not by these strings.
TAP_SFX_BY_PAGE = {
    "cover": "no tap moment",
    "page-1": "soft wing-flick",
    "page-2": "bluebird three-note tweet",
    "page-3": "daisy rustle",
    "page-4": "soft leaf rustle",
    "page-5": "soft chime",
    "page-6": "gentle ding",
    "page-7": "warm three-note cheer chime",
    "page-8": "gentle bell-like chime",
    "end": "no tap moment",
}

LOUDNESS_NOT_MEASURED = (
    "Loudness not measured (ffmpeg unavailable in this environment) "
    "— measure with the command in tools/audio/README.md"
)


def repo_path(repo_root, relative):
    """Return the absolute path for a repo-relative path.

    Args:
        repo_root: Repository root directory.
        relative: Path relative to the repository root.

    Returns:
        The joined absolute path.
    """
    return Path(repo_root) / relative


def load_json(repo_root, relative):
    """Load a JSON manifest, failing loudly when it is missing.

    Args:
        repo_root: Repository root directory.
        relative: Manifest path relative to the repository root.

    Returns:
        The parsed JSON value.

    Raises:
        ValueError: If the file is missing or is not valid JSON.
    """
    path = repo_path(repo_root, relative)
    try:
        text = path.read_text(encoding="utf-8")
    except FileNotFoundError as error:
        raise ValueError(f"Required manifest missing: {relative}") from error
    try:
        return json.loads(text)
    except json.JSONDecodeError as error:
        raise ValueError(f"Manifest is not valid JSON: {relative}") from error


def extract_mix_constants(repo_root):
    """Extract numeric mix constants from the TypeScript source.

    Args:
        repo_root: Repository root directory.

    Returns:
        Ordered mapping of constant name to its raw literal text.

    Raises:
        ValueError: If the source or any constant is missing.
    """
    path = repo_path(repo_root, MIX_SOURCE_REL)
    try:
        source = path.read_text(encoding="utf-8")
    except FileNotFoundError as error:
        raise ValueError(
            f"Mix source missing: {MIX_SOURCE_REL}"
        ) from error
    constants = {}
    for name in MIX_CONSTANT_NAMES:
        pattern = (
            r"export\s+const\s+" + re.escape(name) + r"\s*=\s*([^;\s]+)\s*;"
        )
        match = re.search(pattern, source)
        if match is None:
            raise ValueError(
                f"Mix constant {name} not found in {MIX_SOURCE_REL}"
            )
        constants[name] = match.group(1)
    return constants


def sha256_of_file(path):
    """Return the full SHA-256 hex digest of a file.

    Args:
        path: File to hash.

    Returns:
        Lowercase SHA-256 hex digest.

    Raises:
        ValueError: If the file is missing.
    """
    try:
        digest = hashlib.sha256()
        with Path(path).open("rb") as handle:
            for chunk in iter(lambda: handle.read(65536), b""):
                digest.update(chunk)
        return digest.hexdigest()
    except FileNotFoundError as error:
        raise ValueError(f"Audio file missing: {path}") from error


def asset_record(repo_root, clip):
    """Measure one committed clip under public/.

    Args:
        repo_root: Repository root directory.
        clip: Manifest clip path, relative to public/.

    Returns:
        Mapping with path, size in bytes and SHA-256 digest.

    Raises:
        ValueError: If the clip file is missing.
    """
    path = repo_path(repo_root, Path("public") / clip)
    if not path.is_file():
        raise ValueError(f"Audio file missing: public/{clip}")
    return {
        "clip": clip,
        "path": path,
        "size": path.stat().st_size,
        "sha256": sha256_of_file(path),
    }


def public_link(clip):
    """Return the link from docs/audio/ to a clip under public/.

    Args:
        clip: Manifest clip path, relative to public/.

    Returns:
        Relative Markdown link target.
    """
    return "../../public/" + clip


def format_seconds(duration_ms):
    """Format a millisecond duration as seconds with three decimals.

    Args:
        duration_ms: Duration in milliseconds.

    Returns:
        Duration text such as ``20.000 s``.
    """
    return f"{duration_ms / 1000:.3f} s"


def format_mib(size_bytes):
    """Format a byte count as mebibytes with two decimals.

    Args:
        size_bytes: Size in bytes.

    Returns:
        Size text such as ``1.56 MiB``.
    """
    return f"{size_bytes / 1048576:.2f} MiB"


def md_table(headers, rows):
    """Format a Markdown table padded to the widest cell per column.

    The padding matches the repository formatter (oxfmt) so the
    generated pack passes format checks without post-processing.

    Args:
        headers: Column header strings.
        rows: Iterable of row sequences matching the headers.

    Returns:
        List of Markdown table lines.
    """
    rows = [list(row) for row in rows]
    widths = []
    for index, header in enumerate(headers):
        width = len(header)
        for row in rows:
            width = max(width, len(row[index]))
        widths.append(width)

    def format_row(cells):
        padded = [
            cell.ljust(widths[index]) for index, cell in enumerate(cells)
        ]
        return "| " + " | ".join(padded) + " |"

    separator = ["-" * width for width in widths]
    return (
        [format_row(headers), format_row(separator)]
        + [format_row(row) for row in rows]
    )


def measure_mean_volume(path, ffmpeg):
    """Measure mean volume with local ffmpeg volumedetect.

    Args:
        path: Audio file to measure.
        ffmpeg: Path or name of the local ffmpeg executable.

    Returns:
        Mean volume text such as ``-27.3 dB``.

    Raises:
        RuntimeError: If ffmpeg fails or reports no mean volume.
    """
    result = subprocess.run(
        [ffmpeg, "-i", str(path), "-af", "volumedetect",
         "-f", "null", "-"],
        capture_output=True,
        text=True,
        check=False,
    )
    output = (result.stderr or "") + "\n" + (result.stdout or "")
    match = re.search(r"mean_volume:\s*(-?inf|-?\d+(?:\.\d+)?)\s*dB", output)
    if result.returncode != 0 or match is None:
        raise RuntimeError(
            f"ffmpeg volumedetect failed for {path} "
            f"(exit {result.returncode})"
        )
    return f"{match.group(1)} dB"


def bed_link_cell(bed, records):
    """Format one journey-table bed cell with link, duration, size.

    Args:
        bed: Bed/view manifest entry, or None.
        records: Mapping of clip path to asset_record output.

    Returns:
        Markdown cell text.
    """
    if bed is None:
        return "—"
    record = records[bed["clip"]]
    link = f"[{bed['id']}]({public_link(bed['clip'])})"
    detail = (
        f"({format_seconds(bed['durationMs'])}, "
        f"{record['size']} bytes)"
    )
    return f"{link} {detail}"


def build_pack(repo_root=None, measure_loudness=True):
    """Build the listening-review pack as deterministic text.

    Args:
        repo_root: Repository root directory. Defaults to this
            file's repository.
        measure_loudness: When true, measure bed loudness with a
            local ffmpeg found on PATH; otherwise record that
            loudness was not measured.

    Returns:
        The complete pack Markdown with LF endings.

    Raises:
        RuntimeError: If local loudness measurement fails.
        ValueError: If a manifest, constant or clip is missing.
    """
    root = Path(repo_root) if repo_root is not None else REPO_ROOT
    audio = load_json(root, AUDIO_MANIFEST_REL)
    narration = load_json(root, NARRATION_MANIFEST_REL)
    constants = extract_mix_constants(root)

    beds = audio["beds"]
    views = audio["views"]
    sentences = narration["sentences"]
    beds_by_id = {bed["id"]: bed for bed in beds}
    clips_by_page = {}
    for sentence in sentences:
        clips_by_page.setdefault(sentence["pageId"], []).append(sentence)

    records = {}
    for bed in beds:
        records[bed["clip"]] = asset_record(root, bed["clip"])
    for sentence in sentences:
        records[sentence["clip"]] = asset_record(root, sentence["clip"])

    total_beds_bytes = sum(records[bed["clip"]]["size"] for bed in beds)
    total_narration_bytes = sum(
        records[sentence["clip"]]["size"] for sentence in sentences
    )

    lines = []
    lines.append("# Listening review pack — The Sunny Meadow Race")
    lines.append("")
    lines.append(
        "Generated by tools/audio/listening_pack.py — "
        "do not edit by hand."
    )
    lines.append("")
    lines.append(
        "This pack prepares the human listening-approval gate for "
        "the story ambience beds, music beds, ducking mix and tap "
        "sounds in `tortoise-and-hare`. It does not record approval "
        "itself."
    )
    lines.append("")
    lines.append("## How to listen")
    lines.append("")
    lines.append(
        "1. Open the MP3 files linked below directly from `public/` "
        "in any media player, or serve the built app with "
        "`pnpm preview` after `pnpm build` and listen in the reader."
    )
    lines.append(
        "2. Suggested order: cover, then Story Pages 1–8 in order, "
        "then the end page — the same order as the journey table."
    )
    lines.append(
        "3. Use headphones so the ducking under the narration voice "
        "and the quiet sleepy pages are easy to judge."
    )
    lines.append(
        "4. Check each loop seam by playing a looping bed for at "
        "least twice its duration and listening across the repeat."
    )
    lines.append(
        "5. Tap each page's hotspot while listening and compare the "
        "sound with the Tap SFX column and the page mood."
    )
    lines.append("")
    lines.append("## Per-view journey")
    lines.append("")
    journey_rows = []
    for view in views:
        page_id = view["pageId"]
        ambience = beds_by_id[view["ambienceId"]]
        music_entry = view.get("musicId")
        music = beds_by_id[music_entry] if music_entry else None
        page_sentences = clips_by_page.get(page_id, [])
        narration_cell = ", ".join(
            f"[{sentence['id']}]({public_link(sentence['clip'])})"
            for sentence in page_sentences
        ) or "—"
        tap_sfx = TAP_SFX_BY_PAGE.get(page_id, "no tap moment")
        journey_rows.append(
            (
                f"`{page_id}`",
                bed_link_cell(ambience, records),
                bed_link_cell(music, records),
                narration_cell,
                tap_sfx,
            )
        )
    lines.extend(
        md_table(
            [
                "View",
                "Ambience bed",
                "Music bed",
                "Narration clip",
                "Tap SFX expected",
            ],
            journey_rows,
        )
    )
    lines.append("")
    lines.append("## Asset inventory")
    lines.append("")
    inventory_rows = []
    for bed in beds:
        record = records[bed["clip"]]
        inventory_rows.append(
            (
                f"[{bed['id']}]({public_link(bed['clip'])})",
                bed["kind"],
                bed["pageId"],
                str(bed["durationMs"]),
                str(record["size"]),
                record["sha256"],
            )
        )
    for sentence in sentences:
        record = records[sentence["clip"]]
        inventory_rows.append(
            (
                f"[{sentence['id']}]({public_link(sentence['clip'])})",
                "narration",
                sentence["pageId"],
                str(sentence["durationMs"]),
                str(record["size"]),
                record["sha256"],
            )
        )
    lines.extend(
        md_table(
            [
                "Asset",
                "Kind",
                "Page",
                "Duration (ms)",
                "Size (bytes)",
                "SHA-256",
            ],
            inventory_rows,
        )
    )
    lines.append("")
    lines.append(
        f"Total beds: {total_beds_bytes} bytes "
        f"({format_mib(total_beds_bytes)}); "
        f"budget ≤ {BED_BUDGET_BYTES} bytes (2.5 MiB)."
    )
    lines.append(
        f"Total narration clips: {len(sentences)} clips, "
        f"{total_narration_bytes} bytes "
        f"({format_mib(total_narration_bytes)})."
    )
    lines.append("")
    lines.append("## Loudness summary")
    lines.append("")
    ffmpeg = shutil.which("ffmpeg") if measure_loudness else None
    if ffmpeg is None:
        lines.append(LOUDNESS_NOT_MEASURED)
    else:
        lines.append(
            "Mean volume per bed, measured locally with ffmpeg "
            "`volumedetect` (local-only measurement; nothing is "
            "redistributed). Values are for reviewer information."
        )
        lines.append("")
        loudness_rows = []
        for bed in beds:
            record = records[bed["clip"]]
            mean_volume = measure_mean_volume(record["path"], ffmpeg)
            loudness_rows.append((f"`{bed['id']}`", mean_volume))
        lines.extend(md_table(["Bed", "Mean volume"], loudness_rows))
    lines.append("")
    lines.append("## Mix summary")
    lines.append("")
    lines.append(
        "Constants extracted from `src/lib/reader/audio-mix.ts` "
        "at generation time:"
    )
    lines.append("")
    lines.extend(
        md_table(
            ["Constant", "Value"],
            [(name, constants[name]) for name in MIX_CONSTANT_NAMES],
        )
    )
    lines.append("")
    lines.append(
        "Beds fade in on entry, crossfade between views, duck "
        "under narration while it plays, restore when narration "
        "pauses or ends, and the end view fades to quiet."
    )
    lines.append("")
    lines.append("## Human approval checklist")
    lines.append("")
    lines.append(
        "A human reviewer listens to the files above and checks "
        "each item only when it is true:"
    )
    lines.append("")
    lines.append(
        "- [ ] Beds sit gently under the narration voice on "
        "every view."
    )
    lines.append(
        "- [ ] Ducking is clearly audible while narration plays "
        "and the beds restore gently when narration pauses, ends "
        "or stops."
    )
    lines.append(
        "- [ ] Loops are seamless, including when a looping bed "
        "plays for twice its duration."
    )
    lines.append(
        "- [ ] Tap SFX match each page mood; nothing sounds "
        "ticky, racing, startling or like a fanfare."
    )
    lines.append(
        "- [ ] The end page resolves to quiet."
    )
    lines.append(
        "- [ ] Sound off silences narration, beds and tap sounds "
        "together."
    )
    lines.append(
        "- [ ] Nothing plays before the first tap, Start story or "
        "Listen gesture."
    )
    lines.append(
        "- [ ] A hidden tab pauses all story audio."
    )
    lines.append("")
    lines.append(
        "Approval is recorded on the merge PR by the human "
        "reviewer; this pack does not self-approve."
    )
    lines.append("")
    generator = audio.get("generator", {})
    lines.append("## Generator provenance")
    lines.append("")
    provenance = (
        ("Story", f"`{audio.get('storyId', STORY_ID)}`"),
        ("Generator name", f"`{generator.get('name', '')}`"),
        ("Generator version", f"`{generator.get('version', '')}`"),
        ("License", f"`{generator.get('license', '')}`"),
        ("Sample rate", f"`{generator.get('sampleRate', '')}`"),
        ("Format", f"`{generator.get('format', '')}`"),
        ("Bitrate (kbps)", f"`{generator.get('bitrateKbps', '')}`"),
        (
            "Beds covered",
            f"{len(beds)} beds across {len(views)} views",
        ),
        (
            "Narration clips covered",
            f"{len(sentences)} sentence clips",
        ),
        (
            "Provenance",
            "locally generated royalty-free synthesis; ffmpeg "
            "encode and loudness measurement are local-only and "
            "never redistributed",
        ),
    )
    lines.extend(md_table(["Field", "Value"], provenance))
    lines.append("")

    return "\n".join(lines)


def main(argv=None):
    """Run the listening-pack CLI.

    Args:
        argv: Optional argument list; defaults to sys.argv.

    Returns:
        Process exit code: 0 on success, 1 on failure or drift.
    """
    parser = argparse.ArgumentParser(
        description="Generate the story audio listening review pack."
    )
    parser.add_argument(
        "--check",
        action="store_true",
        help="exit non-zero if the committed pack differs",
    )
    parser.add_argument(
        "--out",
        type=Path,
        default=None,
        help="output path (default: docs/audio/listening-review.md)",
    )
    args = parser.parse_args(argv)

    try:
        pack = build_pack()
    except (OSError, RuntimeError, ValueError) as error:
        print(f"listening_pack: {error}", file=sys.stderr)
        return 1

    out_path = args.out or (REPO_ROOT / DEFAULT_OUT_REL)
    pack_bytes = pack.encode("utf-8")
    if args.check:
        try:
            committed = out_path.read_bytes()
        except FileNotFoundError:
            print(
                f"listening_pack: {out_path} is missing; "
                "run without --check to generate it",
                file=sys.stderr,
            )
            return 1
        if committed != pack_bytes:
            print(
                f"listening_pack: {out_path} differs from the "
                "generated pack; regenerate with "
                "python tools/audio/listening_pack.py",
                file=sys.stderr,
            )
            return 1
        return 0

    try:
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_bytes(pack_bytes)
    except OSError as error:
        print(f"listening_pack: {error}", file=sys.stderr)
        return 1
    print(f"Wrote {out_path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
