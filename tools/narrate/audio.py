"""ffmpeg/ffprobe helpers for encoding, probing, and loudness checks.

All functions wrap command failures in ``AudioError`` so the CLI can report
actionable messages without tracebacks. The module depends only on the Python
standard library so tests can run under system Python.
"""

import array
from dataclasses import dataclass
import json
import math
from pathlib import Path
import re
import shutil
import subprocess
import sys
from typing import Callable, Sequence

import config


class AudioError(ValueError):
    """Raised when an audio tool or measurement fails."""


@dataclass(frozen=True)
class AudioInfo:
    """Measured audio stream and container properties."""

    codec_name: str
    sample_rate: int
    channels: int
    duration_ms: int


@dataclass(frozen=True)
class Loudness:
    """Measured EBU R128 integrated loudness and true peak."""

    lufs: float
    dbtp: float


Runner = Callable[..., subprocess.CompletedProcess[str]]

INTEGRATED_RE = re.compile(
    r"Integrated loudness:\s*\n\s*I:\s*(-?\d+(?:\.\d+)?)\s*LUFS"
)
TRUE_PEAK_RE = re.compile(
    r"True peak:\s*\n\s*Peak:\s*(-?\d+(?:\.\d+)?)\s*dBFS"
)


def _run(
    args: Sequence[str],
    runner: Runner,
) -> subprocess.CompletedProcess[str]:
    """Run an external command and raise a clear error on failure."""
    try:
        result = runner(
            list(args),
            capture_output=True,
            text=True,
            check=False,
        )
    except FileNotFoundError as exc:
        raise AudioError(
            f"cannot run '{args[0]}': executable not found on PATH. "
            "Install ffmpeg/ffprobe and retry."
        ) from exc
    except OSError as exc:
        raise AudioError(f"cannot run '{args[0]}': {exc}") from exc
    if result.returncode != 0:
        detail = (result.stderr or result.stdout or "").strip()
        if detail:
            detail = " ".join(detail.split())[-400:]
        else:
            detail = "no error output"
        raise AudioError(
            f"{args[0]} failed (exit {result.returncode}): {detail}"
        )
    return result


def check_audio_tools(
    ffmpeg: str = "ffmpeg",
    ffprobe: str = "ffprobe",
) -> None:
    """Verify ffmpeg and ffprobe are available on PATH.

    Args:
        ffmpeg: ffmpeg executable name or path.
        ffprobe: ffprobe executable name or path.

    Raises:
        AudioError: If either executable is missing.
    """
    missing = []
    if shutil.which(ffmpeg) is None:
        missing.append(ffmpeg)
    if shutil.which(ffprobe) is None:
        missing.append(ffprobe)
    if missing:
        names = ", ".join(missing)
        raise AudioError(
            f"missing required audio tool(s): {names}. Install ffmpeg "
            "(including ffprobe, libmp3lame, alimiter, and ebur128) and "
            "ensure both executables are on PATH."
        )


def probe_audio_info(
    path: Path,
    *,
    ffprobe: str = "ffprobe",
    runner: Runner = subprocess.run,
) -> AudioInfo:
    """Probe an encoded audio file with ffprobe.

    Args:
        path: Audio file to inspect.
        ffprobe: ffprobe executable name or path.
        runner: Subprocess runner (injectable for tests).

    Returns:
        Parsed codec, sample rate, channel count, and rounded duration.

    Raises:
        AudioError: If probing fails or the file has no usable audio stream.
    """
    args = [
        ffprobe,
        "-v",
        "error",
        "-show_entries",
        "format=duration:stream=codec_name,sample_rate,channels",
        "-of",
        "json",
        str(path),
    ]
    result = _run(args, runner)
    try:
        payload = json.loads(result.stdout or "")
    except json.JSONDecodeError as exc:
        raise AudioError(
            f"ffprobe returned invalid JSON for {path}: {exc}"
        ) from exc
    streams = payload.get("streams") or []
    if not streams:
        raise AudioError(f"no audio stream found in {path}.")
    stream = streams[0]
    format_info = payload.get("format") or {}
    duration_text = format_info.get("duration")
    if duration_text is None:
        duration_text = stream.get("duration")
    try:
        duration_seconds = float(duration_text)
        sample_rate = int(stream.get("sample_rate"))
        channels = int(stream.get("channels"))
    except (TypeError, ValueError) as exc:
        raise AudioError(
            f"ffprobe returned incomplete audio metadata for {path}."
        ) from exc
    if not math.isfinite(duration_seconds) or duration_seconds < 0:
        raise AudioError(f"ffprobe returned invalid duration for {path}.")
    codec_name = str(stream.get("codec_name", ""))
    duration_ms = int(round(duration_seconds * 1000.0))
    return AudioInfo(
        codec_name=codec_name,
        sample_rate=sample_rate,
        channels=channels,
        duration_ms=duration_ms,
    )


def parse_ebur128(output: str) -> Loudness:
    """Parse ffmpeg ``ebur128=peak=true`` summary output.

    Args:
        output: Combined ffmpeg stderr/stdout text.

    Returns:
        Integrated loudness in LUFS and true peak in dBTP/dBFS.

    Raises:
        AudioError: If the measurements cannot be parsed.
    """
    integrated_matches = INTEGRATED_RE.findall(output)
    peak_matches = TRUE_PEAK_RE.findall(output)
    if not integrated_matches or not peak_matches:
        raise AudioError(
            "could not parse ebur128 loudness summary from ffmpeg output."
        )
    lufs = float(integrated_matches[-1])
    dbtp = float(peak_matches[-1])
    if not math.isfinite(lufs) or not math.isfinite(dbtp):
        raise AudioError(
            "ffmpeg reported silent or non-finite loudness measurement."
        )
    return Loudness(lufs=lufs, dbtp=dbtp)


def measure_loudness(
    paths: Sequence[Path],
    *,
    ffmpeg: str = "ffmpeg",
    runner: Runner = subprocess.run,
) -> Loudness:
    """Measure integrated loudness and true peak of decoded clips in order.

    Args:
        paths: Clip paths in playback order.
        ffmpeg: ffmpeg executable name or path.
        runner: Subprocess runner (injectable for tests).

    Returns:
        Measured integrated loudness and true peak.

    Raises:
        AudioError: If no paths are given or measurement fails.
    """
    if not paths:
        raise AudioError("no audio files supplied for loudness measurement.")
    args = [ffmpeg, "-hide_banner", "-nostats"]
    for path in paths:
        args.extend(["-i", str(path)])
    if len(paths) == 1:
        filter_graph = "ebur128=peak=true"
    else:
        inputs = "".join(f"[{index}:a]" for index in range(len(paths)))
        filter_graph = (
            f"{inputs}concat=n={len(paths)}:v=0:a=1,ebur128=peak=true"
        )
    args.extend(["-filter_complex", filter_graph, "-f", "null", "-"])
    result = _run(args, runner)
    combined = f"{result.stderr or ''}\n{result.stdout or ''}"
    return parse_ebur128(combined)


def render_clip(
    raw_wav: Path,
    out_mp3: Path,
    gain_db: float,
    ceiling_db: float,
    *,
    ffmpeg: str = "ffmpeg",
    runner: Runner = subprocess.run,
) -> None:
    """Apply one gain/limiter setting and encode a clip to 44.1 kHz mono MP3.

    The same gain and limiter ceiling are passed for every story clip so the
    whole narration shares one uniform processing chain.

    Args:
        raw_wav: Raw synthesizer WAV input.
        out_mp3: Destination MP3 path.
        gain_db: Linear volume gain in decibels.
        ceiling_db: Limiter ceiling in decibels relative to full scale.
        ffmpeg: ffmpeg executable name or path.
        runner: Subprocess runner (injectable for tests).

    Raises:
        AudioError: If encoding fails or produces no output.
    """
    limit = min(1.0, 10.0 ** (ceiling_db / 20.0))
    limit = max(0.0625, limit)
    audio_filter = (
        f"aresample={config.MP3_SAMPLE_RATE},"
        f"volume={gain_db:.2f}dB,"
        f"alimiter=limit={limit:.5f}:level=disabled:attack=5:release=50"
    )
    args = [
        ffmpeg,
        "-y",
        "-hide_banner",
        "-loglevel",
        "error",
        "-i",
        str(raw_wav),
        "-af",
        audio_filter,
        "-ac",
        str(config.MP3_CHANNELS),
        "-ar",
        str(config.MP3_SAMPLE_RATE),
        "-codec:a",
        config.MP3_ENCODER,
        "-b:a",
        config.MP3_BITRATE,
        "-map_metadata",
        "-1",
        str(out_mp3),
    ]
    _run(args, runner)
    if not out_mp3.is_file() or out_mp3.stat().st_size == 0:
        raise AudioError(f"ffmpeg produced no audio output at {out_mp3}.")


def write_wav(path: Path, samples: object, sample_rate: int) -> None:
    """Write mono float samples as a 16-bit PCM WAV file.

    Args:
        path: Destination WAV path.
        samples: Iterable of floats in ``[-1, 1]`` (list or numpy array).
        sample_rate: Sample rate in Hz.

    Raises:
        AudioError: If the WAV cannot be written.
    """
    values = samples.tolist() if hasattr(samples, "tolist") else samples
    pcm = array.array("h")
    try:
        for value in values:
            clamped = max(-1.0, min(1.0, float(value)))
            pcm.append(int(round(clamped * 32767.0)))
    except (TypeError, ValueError) as exc:
        raise AudioError(f"invalid audio samples for {path}: {exc}") from exc
    if sys.byteorder == "big":
        pcm.byteswap()
    try:
        import wave

        with wave.open(str(path), "wb") as handle:
            handle.setnchannels(1)
            handle.setsampwidth(2)
            handle.setframerate(sample_rate)
            handle.writeframes(pcm.tobytes())
    except OSError as exc:
        raise AudioError(f"cannot write WAV file {path}: {exc}") from exc


class AudioProcessor:
    """Small wrapper around ffmpeg/ffprobe calls used by generation."""

    def __init__(
        self,
        ffmpeg: str = "ffmpeg",
        ffprobe: str = "ffprobe",
        runner: Runner = subprocess.run,
    ) -> None:
        """Store tool names and the subprocess runner."""
        self.ffmpeg = ffmpeg
        self.ffprobe = ffprobe
        self.runner = runner

    def check_tools(self) -> None:
        """Verify ffmpeg and ffprobe are available."""
        check_audio_tools(self.ffmpeg, self.ffprobe)

    def write_wav(
        self, path: Path, samples: object, sample_rate: int
    ) -> None:
        """Write raw samples to a WAV file."""
        write_wav(path, samples, sample_rate)

    def measure_loudness(self, paths: Sequence[Path]) -> Loudness:
        """Measure loudness and true peak of clips in playback order."""
        return measure_loudness(
            paths, ffmpeg=self.ffmpeg, runner=self.runner
        )

    def render_clip(
        self,
        raw_wav: Path,
        out_mp3: Path,
        gain_db: float,
        ceiling_db: float,
    ) -> None:
        """Apply uniform gain/limiter processing and encode one MP3 clip."""
        render_clip(
            raw_wav,
            out_mp3,
            gain_db,
            ceiling_db,
            ffmpeg=self.ffmpeg,
            runner=self.runner,
        )

    def probe(self, path: Path) -> AudioInfo:
        """Probe an encoded audio file."""
        return probe_audio_info(
            path, ffprobe=self.ffprobe, runner=self.runner
        )
