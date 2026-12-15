"""Kokoro speech synthesis backend with lazy heavy-runtime imports."""

import hashlib
import importlib.metadata
import importlib.util
import math
from pathlib import Path
import re

import config

HASH_CHUNK_SIZE = 1024 * 1024


class SynthesisError(ValueError):
    """Raised when synthesis prerequisites or Kokoro output are invalid."""


VOICE_RE = re.compile(config.VOICE_PATTERN)


def validate_voice(voice: object) -> None:
    """Validate a Kokoro voice identifier.

    Args:
        voice: Requested voice name.

    Raises:
        SynthesisError: If the voice is not a valid identifier.
    """
    if not isinstance(voice, str) or not VOICE_RE.match(voice):
        raise SynthesisError(
            f"invalid voice {voice!r}; expected a Kokoro voice id such as "
            f"'{config.DEFAULT_VOICE}' (lowercase letters, digits, "
            "underscore)."
        )


def validate_speed(speed: object) -> None:
    """Validate a synthesis speed multiplier.

    Args:
        speed: Requested speed.

    Raises:
        SynthesisError: If speed is not a finite positive number.
    """
    if isinstance(speed, bool) or not isinstance(speed, (int, float)):
        raise SynthesisError("speed must be a positive number.")
    if not math.isfinite(float(speed)) or float(speed) <= 0.0:
        raise SynthesisError("speed must be a finite positive number.")


def check_runtime_packages() -> None:
    """Verify the pinned Kokoro ONNX runtime packages are installed.

    Raises:
        SynthesisError: If a package is missing or its version differs from
            the pinned configuration.
    """
    requirements = (
        (
            "kokoro_onnx",
            config.RUNTIME_PACKAGE,
            config.RUNTIME_VERSION,
        ),
        (
            "onnxruntime",
            config.ONNX_RUNTIME_PACKAGE,
            config.ONNX_RUNTIME_VERSION,
        ),
    )
    for module_name, distribution, expected in requirements:
        if importlib.util.find_spec(module_name) is None:
            raise SynthesisError(
                f"missing Python package '{distribution}' {expected}. "
                "Create the local virtual environment and install pinned "
                "requirements:\n"
                "  python -m venv tools/narrate/.venv\n"
                "  tools/narrate/.venv/Scripts/python.exe -m pip install "
                "-r tools/narrate/requirements.txt"
            )
        try:
            installed = importlib.metadata.version(distribution)
        except importlib.metadata.PackageNotFoundError as exc:
            raise SynthesisError(
                f"missing Python package metadata for '{distribution}'; "
                "reinstall tools/narrate/requirements.txt."
            ) from exc
        if installed != expected:
            raise SynthesisError(
                f"Python package '{distribution}' version {installed} does "
                f"not match pinned {expected}; reinstall "
                "tools/narrate/requirements.txt."
            )


def _sha256_file(path: Path) -> str:
    """Compute the lowercase SHA-256 hex digest of a file in chunks.

    Args:
        path: File to hash.

    Returns:
        SHA-256 hex digest string.
    """
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(HASH_CHUNK_SIZE), b""):
            digest.update(chunk)
    return digest.hexdigest()


def check_model_files(
    model_path: Path | None = None,
    voices_path: Path | None = None,
) -> None:
    """Verify required Kokoro ONNX model files exist with pinned digests.

    Args:
        model_path: Optional override for the model path.
        voices_path: Optional override for the voices path.

    Raises:
        SynthesisError: If a model file is missing or its SHA-256 digest
            differs from the pinned configuration.
    """
    resolved_model = model_path or config.ONNX_MODEL_PATH
    resolved_voices = voices_path or config.VOICES_PATH
    files = (
        (
            resolved_model,
            config.ONNX_MODEL_URL,
            config.ONNX_MODEL_SHA256,
        ),
        (
            resolved_voices,
            config.VOICES_URL,
            config.VOICES_SHA256,
        ),
    )
    missing = [
        (path, url)
        for path, url, _expected in files
        if not path.is_file()
    ]
    if missing:
        lines = [
            f"missing required model file: {path} (download from {url})"
            for path, url in missing
        ]
        lines.append(
            "Place the files under tools/narrate/models/ as described in "
            "tools/narrate/config.py."
        )
        raise SynthesisError("\n".join(lines))
    mismatches = []
    for path, url, expected in files:
        try:
            actual = _sha256_file(path)
        except OSError as exc:
            raise SynthesisError(
                f"cannot read model file {path} for SHA-256 verification: "
                f"{exc}"
            ) from exc
        if actual != expected:
            mismatches.append(
                f"SHA-256 mismatch for {path}: expected {expected}, got "
                f"{actual}. Replace the file by re-downloading it from {url} "
                "as described in tools/narrate/README.md (Setup), then "
                "verify with Get-FileHash."
            )
    if mismatches:
        raise SynthesisError("\n".join(mismatches))


def _check_samples(samples: object, text: str) -> None:
    """Reject empty or silent synthesizer output."""
    try:
        size = int(getattr(samples, "size", len(samples)))
    except TypeError as exc:
        raise SynthesisError(
            "synthesizer returned no usable audio array."
        ) from exc
    if size <= 0:
        raise SynthesisError(
            f"synthesizer returned empty audio for text {text[:40]!r}."
        )
    try:
        peak = float(abs(samples).max())
    except (AttributeError, TypeError, ValueError):
        peak = 0.0
        try:
            for value in samples:
                magnitude = abs(float(value))
                if magnitude > peak:
                    peak = magnitude
        except (TypeError, ValueError) as exc:
            raise SynthesisError(
                "synthesizer returned non-numeric audio samples."
            ) from exc
    if not math.isfinite(peak) or peak <= 1e-6:
        raise SynthesisError(
            f"synthesizer produced silent audio for text {text[:40]!r}."
        )


class KokoroSynthesizer:
    """Thin wrapper that loads Kokoro once and synthesizes sentences."""

    def __init__(
        self,
        model_path: Path | None = None,
        voices_path: Path | None = None,
    ) -> None:
        """Validate files and load the Kokoro ONNX runtime."""
        resolved_model = model_path or config.ONNX_MODEL_PATH
        resolved_voices = voices_path or config.VOICES_PATH
        check_model_files(resolved_model, resolved_voices)
        try:
            from kokoro_onnx import Kokoro
        except ImportError as exc:
            raise SynthesisError(
                "missing Python package 'kokoro-onnx'; install pinned "
                "tools/narrate/requirements.txt in tools/narrate/.venv."
            ) from exc
        try:
            self._kokoro = Kokoro(str(resolved_model), str(resolved_voices))
        except Exception as exc:
            raise SynthesisError(
                f"failed to load Kokoro runtime from {resolved_model}: {exc}"
            ) from exc

    def synthesize(
        self,
        text: str,
        *,
        voice: str,
        speed: float,
    ) -> object:
        """Synthesize one sentence and return float mono samples.

        Args:
            text: Sentence text.
            voice: Kokoro voice id.
            speed: Speed multiplier.

        Returns:
            Float mono audio samples at the configured sample rate.

        Raises:
            SynthesisError: If synthesis fails or returns invalid audio.
        """
        try:
            samples, sample_rate = self._kokoro.create(
                text,
                voice=voice,
                speed=speed,
                lang=config.KOKORO_LANG,
            )
        except Exception as exc:
            raise SynthesisError(
                f"Kokoro synthesis failed for voice '{voice}': {exc}"
            ) from exc
        if int(sample_rate) != config.KOKORO_SAMPLE_RATE:
            raise SynthesisError(
                f"Kokoro returned sample rate {sample_rate}; expected "
                f"{config.KOKORO_SAMPLE_RATE}."
            )
        _check_samples(samples, text)
        return samples


def load_synthesizer() -> KokoroSynthesizer:
    """Check pinned runtime packages and load the Kokoro synthesizer."""
    check_runtime_packages()
    return KokoroSynthesizer()
