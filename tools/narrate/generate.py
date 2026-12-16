"""Story narration generation, loudness fitting, audition, and pruning."""

from contextlib import contextmanager
from dataclasses import dataclass
from pathlib import Path
import re
import shutil
import tempfile
from typing import Iterator, Protocol, Sequence

import audio as audio_module
import config
from manifest import (
    ClipEntry,
    build_manifest,
    validate_manifest,
    write_manifest_atomic,
)
from manuscript import (
    Manuscript,
    load_manuscript,
    validate_manuscript_structure,
)
from sentences import (
    Sentence,
    build_sentences,
    verify_reconstruction,
)
from synthesis import (
    load_synthesizer,
    validate_speed,
    validate_voice,
)
from timing import estimate_word_timings


class GenerationError(ValueError):
    """Raised when narration generation or publishing fails."""


class Synthesizer(Protocol):
    """Minimal speech synthesis backend interface."""

    def synthesize(
        self, text: str, *, voice: str, speed: float
    ) -> object:
        """Return float mono samples for one sentence."""


OWNED_CLIP_RE = re.compile(
    r"^(?:"
    + "|".join(
        re.escape(page_id)
        for page_id in sorted(config.PAGE_IDS, key=len, reverse=True)
    )
    + r")-\d{2,}\.mp3$"
)


@dataclass(frozen=True)
class FitResult:
    """Outcome of the uniform story-level gain/limiter fitting loop."""

    loudness: audio_module.Loudness
    gain_db: float
    ceiling_db: float
    attempts: int
    target_met: bool
    warnings: tuple[str, ...]


@dataclass(frozen=True)
class GenerationSummary:
    """Result of a complete story generation run."""

    story_id: str
    voice: str
    speed: float
    clip_count: int
    total_duration_ms: int
    total_size_bytes: int
    manifest_path: Path
    loudness_lufs: float
    true_peak_dbtp: float
    target_met: bool
    gain_db: float
    ceiling_db: float
    removed_stale: tuple[str, ...]
    ignored_files: tuple[str, ...]
    warnings: tuple[str, ...]


@dataclass(frozen=True)
class AuditionEntry:
    """One generated audition sample."""

    voice: str
    path: Path
    duration_ms: int
    size_bytes: int


@dataclass(frozen=True)
class AuditionSummary:
    """Result of generating all voice audition samples."""

    story_id: str
    excerpt_page_id: str
    excerpt_text: str
    speed: float
    entries: tuple[AuditionEntry, ...]
    total_size_bytes: int
    warnings: tuple[str, ...]


def is_owned_clip_filename(name: str) -> bool:
    """Return True when a filename matches the owned sentence clip pattern."""
    return bool(OWNED_CLIP_RE.match(name))


def prune_stale_clips(
    clip_dir: Path,
    keep_names: set[str],
) -> tuple[list[str], list[str]]:
    """Remove stale owned sentence clips and report unrelated files.

    Args:
        clip_dir: Directory containing story clips.
        keep_names: Filenames belonging to the new sentence set.

    Returns:
        Tuple of removed owned clip names and ignored unrelated names.
    """
    directory = Path(clip_dir)
    if not directory.is_dir():
        return [], []
    removed: list[str] = []
    ignored: list[str] = []
    for entry in sorted(directory.iterdir(), key=lambda item: item.name):
        if entry.name in keep_names:
            continue
        if entry.is_file() and is_owned_clip_filename(entry.name):
            try:
                entry.unlink()
            except OSError as exc:
                raise GenerationError(
                    f"cannot remove stale clip {entry}: {exc}"
                ) from exc
            removed.append(entry.name)
        else:
            ignored.append(entry.name)
    return removed, ignored


def fit_render(
    raw_paths: Sequence[Path],
    out_paths: Sequence[Path],
    audio: audio_module.AudioProcessor,
    *,
    target_lufs: float = config.TARGET_LUFS,
    max_dbtp: float = config.TRUE_PEAK_MAX_DBTP,
    initial_ceiling_db: float = config.LIMITER_CEILING_DB,
    max_attempts: int = 8,
) -> FitResult:
    """Find one common gain/limiter setting and render all clips uniformly.

    The raw concatenated story is measured first to compute the initial gain
    to the loudness target. All clips are then rendered with the same gain
    and limiter ceiling and the encoded concat is re-measured; the single
    common gain/ceiling is adjusted iteratively until the final MP3s meet
    the loudness and true-peak targets or the attempt limit is reached.

    Args:
        raw_paths: Raw WAV clips in playback order.
        out_paths: Destination MP3 paths matching ``raw_paths``.
        audio: Audio processor providing measure/render calls.
        target_lufs: Target integrated loudness.
        max_dbtp: Maximum allowed true peak.
        initial_ceiling_db: Initial limiter ceiling in dBFS.
        max_attempts: Maximum render/measure iterations.

    Returns:
        Fit result with final measurements and a warning when targets miss.
    """
    if len(raw_paths) != len(out_paths) or not raw_paths:
        raise GenerationError("raw and output clip lists must match.")
    raw_loudness = audio.measure_loudness(raw_paths)
    gain_db = target_lufs - raw_loudness.lufs
    ceiling_db = initial_ceiling_db
    measured = raw_loudness
    attempts = 0
    for attempt in range(1, max_attempts + 1):
        attempts = attempt
        for raw_path, out_path in zip(raw_paths, out_paths):
            audio.render_clip(raw_path, out_path, gain_db, ceiling_db)
        measured = audio.measure_loudness(out_paths)
        loudness_ok = abs(measured.lufs - target_lufs) <= 0.35
        peak_ok = measured.dbtp <= max_dbtp - 0.05
        if loudness_ok and peak_ok:
            break
        delta = target_lufs - measured.lufs
        adjusted = False
        if abs(delta) > 0.1:
            gain_db += delta
            adjusted = True
        if measured.dbtp > max_dbtp - 0.05:
            overshoot = measured.dbtp - (max_dbtp - 0.2)
            ceiling_db -= max(0.2, overshoot)
            adjusted = True
        if not adjusted:
            break
    target_met = (
        abs(measured.lufs - target_lufs) <= config.LUFS_TOLERANCE
        and measured.dbtp <= max_dbtp
    )
    warnings: list[str] = []
    if not target_met:
        warnings.append(
            "loudness target not met after "
            f"{attempts} attempt(s): measured {measured.lufs:.2f} LUFS, "
            f"{measured.dbtp:.2f} dBTP (target {target_lufs:.1f} LUFS "
            f"±{config.LUFS_TOLERANCE:.1f} LU, <= {max_dbtp:.1f} dBTP); "
            "kept the peak-safe limiter result."
        )
    return FitResult(
        loudness=measured,
        gain_db=gain_db,
        ceiling_db=ceiling_db,
        attempts=attempts,
        target_met=target_met,
        warnings=tuple(warnings),
    )


def _publish_file(source: Path, destination: Path) -> None:
    """Copy a file next to its destination, then replace it atomically."""
    destination.parent.mkdir(parents=True, exist_ok=True)
    temp_destination = destination.parent / f".{destination.name}.tmp"
    try:
        shutil.copyfile(source, temp_destination)
        temp_destination.replace(destination)
    except OSError as exc:
        try:
            temp_destination.unlink()
        except OSError:
            pass
        raise GenerationError(
            f"failed to publish {destination}: {exc}"
        ) from exc


def _restore_file(backup: Path, destination: Path) -> None:
    """Restore a destination file from a backup via atomic replace."""
    destination.parent.mkdir(parents=True, exist_ok=True)
    temp_destination = destination.parent / f".{destination.name}.tmp"
    try:
        shutil.copyfile(backup, temp_destination)
        temp_destination.replace(destination)
    finally:
        if temp_destination.exists():
            try:
                temp_destination.unlink()
            except OSError:
                pass


@contextmanager
def _destination_transaction(
    destinations: Sequence[Path],
    workspace: Path,
) -> Iterator[None]:
    """Back up destination files and restore them when publication fails.

    Args:
        destinations: Destination file paths that may be replaced or created.
        workspace: Temporary workspace where backups are stored.

    Yields:
        None. If an exception escapes the block, every destination is restored
        byte-for-byte from its backup or removed when it did not exist before,
        then the original exception is re-raised.
    """
    backup_dir = Path(tempfile.mkdtemp(prefix="backup-", dir=workspace))
    backups: list[tuple[Path, Path | None]] = []
    for index, destination in enumerate(destinations):
        if destination.is_file():
            backup = backup_dir / f"{index}-{destination.name}"
            shutil.copyfile(destination, backup)
            backups.append((destination, backup))
        else:
            backups.append((destination, None))
    try:
        yield
    except BaseException:
        for destination, backup in backups:
            try:
                if backup is None:
                    if destination.exists():
                        destination.unlink()
                else:
                    _restore_file(backup, destination)
            except OSError:
                pass
        raise


def _load_and_validate_manuscript(
    story_id: str,
) -> tuple[Manuscript, list[Sentence]]:
    """Load the manuscript and canonical sentences."""
    manuscript = load_manuscript(config.manuscript_path(story_id))
    validate_manuscript_structure(manuscript)
    sentences = build_sentences(manuscript)
    verify_reconstruction(manuscript, sentences)
    return manuscript, sentences


def generate_story(
    story_id: str = config.DEFAULT_STORY_ID,
    voice: str = config.DEFAULT_VOICE,
    speed: float = config.DEFAULT_SPEED,
    *,
    clip_dir: Path | None = None,
    manifest_dest: Path | None = None,
    tmp_root: Path | None = None,
    synthesizer: Synthesizer | None = None,
    audio: audio_module.AudioProcessor | None = None,
    check_tools: bool = True,
) -> GenerationSummary:
    """Generate all sentence clips, loudness-fit them, and publish manifest.

    All synthesis and encoding happens in a temporary workspace first. Final
    clips are replaced only after the complete output validates, then the
    manifest is atomically written, and only then are stale owned clips
    pruned. Existing clips are backed up in the workspace and restored if clip
    publication or manifest writing fails.

    Args:
        story_id: Story id under stories/.
        voice: Kokoro voice id.
        speed: Synthesis speed multiplier.
        clip_dir: Optional override for the clip output directory.
        manifest_dest: Optional override for narration.json path.
        tmp_root: Optional override for the temporary workspace root.
        synthesizer: Optional injected synthesizer (tests/fakes).
        audio: Optional injected audio processor.
        check_tools: Whether to verify ffmpeg/ffprobe availability.

    Returns:
        Generation summary with measured loudness and pruning details.
    """
    validate_voice(voice)
    validate_speed(speed)
    manuscript, sentences = _load_and_validate_manuscript(story_id)
    destination_clips = (
        Path(clip_dir) if clip_dir is not None else config.clip_dir(story_id)
    )
    destination_manifest = (
        Path(manifest_dest)
        if manifest_dest is not None
        else config.manifest_path(story_id)
    )
    workspace_root = (
        Path(tmp_root) if tmp_root is not None else config.TMP_DIR
    )
    processor = audio if audio is not None else audio_module.AudioProcessor()
    if check_tools:
        processor.check_tools()
    backend = (
        synthesizer if synthesizer is not None else load_synthesizer()
    )
    try:
        workspace_root.mkdir(parents=True, exist_ok=True)
    except OSError as exc:
        raise GenerationError(
            f"cannot create temporary workspace {workspace_root}: {exc}"
        ) from exc
    workspace = Path(
        tempfile.mkdtemp(prefix=f"{story_id}-", dir=workspace_root)
    )
    try:
        raw_dir = workspace / "raw"
        render_dir = workspace / "clips"
        raw_dir.mkdir()
        render_dir.mkdir()
        raw_paths: list[Path] = []
        for sentence in sentences:
            samples = backend.synthesize(
                sentence.text, voice=voice, speed=speed
            )
            raw_path = raw_dir / f"{sentence.id}.wav"
            processor.write_wav(
                raw_path, samples, config.KOKORO_SAMPLE_RATE
            )
            raw_paths.append(raw_path)
        render_paths = [
            render_dir / f"{sentence.id}.mp3" for sentence in sentences
        ]
        fit = fit_render(raw_paths, render_paths, processor)
        probe_cache: dict[Path, audio_module.AudioInfo] = {}
        entries: list[ClipEntry] = []
        for sentence, rendered in zip(sentences, render_paths):
            info = processor.probe(rendered)
            probe_cache[rendered] = info
            if info.duration_ms <= 0:
                raise GenerationError(
                    f"sentence '{sentence.id}': encoded clip has zero "
                    "duration."
                )
            words = estimate_word_timings(
                sentence.text, info.duration_ms
            )
            entries.append(
                ClipEntry(
                    id=sentence.id,
                    page_id=sentence.page_id,
                    text=sentence.text,
                    duration_ms=info.duration_ms,
                    words=tuple(words),
                    timing_source="estimated",
                )
            )
        manifest = build_manifest(
            story_id=story_id,
            voice=voice,
            entries=entries,
        )

        def cached_probe(path: Path) -> audio_module.AudioInfo:
            resolved = Path(path)
            if resolved in probe_cache:
                return probe_cache[resolved]
            return processor.probe(resolved)

        validate_manifest(
            manifest,
            story_id=story_id,
            manuscript=manuscript,
            sentences=sentences,
            clip_dir=render_dir,
            probe=cached_probe,
        )

        destination_paths = [
            destination_clips / f"{sentence.id}.mp3"
            for sentence in sentences
        ]
        with _destination_transaction(destination_paths, workspace):
            for rendered, destination_path in zip(
                render_paths, destination_paths
            ):
                _publish_file(rendered, destination_path)
            write_manifest_atomic(destination_manifest, manifest)
        keep_names = {f"{sentence.id}.mp3" for sentence in sentences}
        removed, ignored = prune_stale_clips(
            destination_clips, keep_names
        )
        total_size = sum(
            (destination_clips / f"{sentence.id}.mp3").stat().st_size
            for sentence in sentences
        )
        return GenerationSummary(
            story_id=story_id,
            voice=voice,
            speed=speed,
            clip_count=len(sentences),
            total_duration_ms=sum(
                entry.duration_ms for entry in entries
            ),
            total_size_bytes=total_size,
            manifest_path=destination_manifest,
            loudness_lufs=fit.loudness.lufs,
            true_peak_dbtp=fit.loudness.dbtp,
            target_met=fit.target_met,
            gain_db=fit.gain_db,
            ceiling_db=fit.ceiling_db,
            removed_stale=tuple(removed),
            ignored_files=tuple(ignored),
            warnings=fit.warnings,
        )
    finally:
        shutil.rmtree(workspace, ignore_errors=True)


def generate_auditions(
    story_id: str = config.DEFAULT_STORY_ID,
    speed: float = config.DEFAULT_SPEED,
    *,
    audition_dir: Path | None = None,
    tmp_root: Path | None = None,
    synthesizer: Synthesizer | None = None,
    audio: audio_module.AudioProcessor | None = None,
    check_tools: bool = True,
) -> AuditionSummary:
    """Generate docs-only audition MP3s for the pinned candidate voices.

    Args:
        story_id: Story id whose manuscript supplies the shared excerpt.
        speed: Synthesis speed multiplier.
        audition_dir: Optional override for the audition output directory.
        tmp_root: Optional override for the temporary workspace root.
        synthesizer: Optional injected synthesizer (tests/fakes).
        audio: Optional injected audio processor.
        check_tools: Whether to verify ffmpeg/ffprobe availability.

    Returns:
        Summary of the three audition files and their measurements.
    """
    validate_speed(speed)
    manuscript = load_manuscript(config.manuscript_path(story_id))
    validate_manuscript_structure(manuscript)
    page_id = config.AUDITION_EXCERPT_PAGE_ID
    try:
        excerpt_text = manuscript.page_text(page_id)
    except KeyError as exc:
        raise GenerationError(
            f"audition excerpt page '{page_id}' is missing from manuscript."
        ) from exc
    destination = (
        Path(audition_dir)
        if audition_dir is not None
        else config.audition_dir(story_id)
    )
    workspace_root = (
        Path(tmp_root) if tmp_root is not None else config.TMP_DIR
    )
    processor = audio if audio is not None else audio_module.AudioProcessor()
    if check_tools:
        processor.check_tools()
    backend = (
        synthesizer if synthesizer is not None else load_synthesizer()
    )
    try:
        workspace_root.mkdir(parents=True, exist_ok=True)
    except OSError as exc:
        raise GenerationError(
            f"cannot create temporary workspace {workspace_root}: {exc}"
        ) from exc
    workspace = Path(
        tempfile.mkdtemp(prefix=f"auditions-{story_id}-", dir=workspace_root)
    )
    warnings: list[str] = []
    rendered_entries: list[tuple[str, Path, int]] = []
    try:
        raw_dir = workspace / "raw"
        render_dir = workspace / "clips"
        raw_dir.mkdir()
        render_dir.mkdir()
        staged: list[tuple[str, Path, int]] = []
        for voice in config.AUDITION_VOICES:
            samples = backend.synthesize(
                excerpt_text, voice=voice, speed=speed
            )
            raw_path = raw_dir / f"{voice}.wav"
            rendered_path = render_dir / f"{voice}.mp3"
            processor.write_wav(
                raw_path, samples, config.KOKORO_SAMPLE_RATE
            )
            fit = fit_render([raw_path], [rendered_path], processor)
            warnings.extend(fit.warnings)
            info = processor.probe(rendered_path)
            if info.duration_ms <= 0:
                raise GenerationError(
                    f"audition '{voice}' encoded to zero duration."
                )
            staged.append((voice, rendered_path, info.duration_ms))
        destination_paths = [
            destination / f"{voice}.mp3"
            for voice, _rendered_path, _duration_ms in staged
        ]
        with _destination_transaction(destination_paths, workspace):
            for (_voice, rendered_path, _duration_ms), destination_path in (
                zip(staged, destination_paths)
            ):
                _publish_file(rendered_path, destination_path)
        for (voice, _rendered_path, duration_ms), destination_path in zip(
            staged, destination_paths
        ):
            rendered_entries.append(
                (voice, destination_path, duration_ms)
            )
        entries = tuple(
            AuditionEntry(
                voice=voice,
                path=path,
                duration_ms=duration_ms,
                size_bytes=int(path.stat().st_size),
            )
            for voice, path, duration_ms in rendered_entries
        )
        return AuditionSummary(
            story_id=story_id,
            excerpt_page_id=page_id,
            excerpt_text=excerpt_text,
            speed=speed,
            entries=entries,
            total_size_bytes=sum(entry.size_bytes for entry in entries),
            warnings=tuple(warnings),
        )
    finally:
        shutil.rmtree(workspace, ignore_errors=True)
