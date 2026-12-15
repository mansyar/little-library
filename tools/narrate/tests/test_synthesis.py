"""Tests for synthesis validation, runtime checks, and model digests."""

import hashlib
import importlib.metadata
import math
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import config
import synthesis
from synthesis import SynthesisError


class StubArray:
    """Minimal array-like object exposing a size and max peak."""

    def __init__(self, peak, *, size=1):
        self.peak = peak
        self.size = size

    def __abs__(self):
        return self

    def __len__(self):
        return self.size

    def __iter__(self):
        return iter([self.peak] * self.size)

    def max(self):
        return self.peak


class CheckSamplesTest(unittest.TestCase):
    """Verify synthesizer output validation."""

    def test_empty_or_zero_size_rejected(self) -> None:
        """Empty arrays and non-sized objects are rejected."""
        with self.assertRaisesRegex(SynthesisError, "empty audio"):
            synthesis._check_samples([], "Hello.")
        with self.assertRaisesRegex(SynthesisError, "empty audio"):
            synthesis._check_samples(StubArray(1.0, size=0), "Hello.")
        with self.assertRaisesRegex(SynthesisError, "no usable audio"):
            synthesis._check_samples(object(), "Hello.")

    def test_silent_output_rejected(self) -> None:
        """All-zero and tiny outputs are rejected as silent."""
        with self.assertRaisesRegex(SynthesisError, "silent audio"):
            synthesis._check_samples([0.0, 0.0], "Hello.")
        with self.assertRaisesRegex(SynthesisError, "silent audio"):
            synthesis._check_samples([1e-9, -1e-9], "Hello.")

    def test_non_finite_output_rejected(self) -> None:
        """NaN and infinite peaks are rejected."""
        for peak in (math.nan, math.inf, -math.inf):
            with self.subTest(peak=peak):
                with self.assertRaisesRegex(
                    SynthesisError, "silent audio"
                ):
                    synthesis._check_samples(StubArray(peak), "Hello.")
        with self.assertRaisesRegex(SynthesisError, "silent audio"):
            synthesis._check_samples([math.nan, math.nan], "Hello.")

    def test_non_numeric_output_rejected(self) -> None:
        """Non-numeric samples fail with a clear error."""
        with self.assertRaisesRegex(SynthesisError, "non-numeric"):
            synthesis._check_samples(["loud", "audio"], "Hello.")
        with self.assertRaisesRegex(SynthesisError, "non-numeric"):
            synthesis._check_samples(StubArray("loud"), "Hello.")

    def test_valid_samples_accepted(self) -> None:
        """Audible finite samples pass validation."""
        synthesis._check_samples([0.0, 0.25, -0.5], "Hello.")
        synthesis._check_samples(StubArray(0.5), "Hello.")


class ValidateArgumentsTest(unittest.TestCase):
    """Verify voice and speed validation."""

    def test_valid_voices_accepted(self) -> None:
        """Lowercase Kokoro voice ids are accepted."""
        for voice in ("af_heart", "af_bella", "am_adam", "bf_emma"):
            with self.subTest(voice=voice):
                synthesis.validate_voice(voice)

    def test_invalid_voices_rejected(self) -> None:
        """Malformed or non-string voices are rejected."""
        for voice in (
            "",
            "af_",
            "AF_HEART",
            "../bad",
            "af-heart",
            None,
            42,
        ):
            with self.subTest(voice=voice):
                with self.assertRaisesRegex(
                    SynthesisError, "invalid voice"
                ):
                    synthesis.validate_voice(voice)

    def test_valid_speeds_accepted(self) -> None:
        """Finite positive speeds are accepted."""
        for speed in (0.5, 0.9, 1, 2.0):
            with self.subTest(speed=speed):
                synthesis.validate_speed(speed)

    def test_invalid_speeds_rejected(self) -> None:
        """Zero, negative, non-finite, bool, and non-numeric fail."""
        for speed in (
            0,
            0.0,
            -0.5,
            math.nan,
            math.inf,
            -math.inf,
            True,
            False,
            "0.9",
            None,
        ):
            with self.subTest(speed=speed):
                with self.assertRaisesRegex(SynthesisError, "speed"):
                    synthesis.validate_speed(speed)


class CheckRuntimePackagesTest(unittest.TestCase):
    """Verify pinned package presence and exact versions."""

    @staticmethod
    def _versions(mapping):
        def version(distribution):
            return mapping[distribution]

        return version

    def test_missing_package_reports_setup_steps(self) -> None:
        """Missing package reports its distribution and setup commands."""
        with mock.patch(
            "synthesis.importlib.util.find_spec", return_value=None
        ):
            with self.assertRaisesRegex(
                SynthesisError, "missing Python package"
            ) as context:
                synthesis.check_runtime_packages()
        message = str(context.exception)
        self.assertIn(config.RUNTIME_PACKAGE, message)
        self.assertIn("requirements.txt", message)

    def test_missing_metadata_reports_reinstall(self) -> None:
        """Missing distribution metadata reports reinstall guidance."""
        with mock.patch(
            "synthesis.importlib.util.find_spec", return_value=object()
        ), mock.patch(
            "synthesis.importlib.metadata.version",
            side_effect=importlib.metadata.PackageNotFoundError(
                config.RUNTIME_PACKAGE
            ),
        ):
            with self.assertRaisesRegex(
                SynthesisError, "missing Python package metadata"
            ):
                synthesis.check_runtime_packages()

    def test_version_mismatch_reports_pinned_version(self) -> None:
        """Installed version differing from the pin fails."""
        with mock.patch(
            "synthesis.importlib.util.find_spec", return_value=object()
        ), mock.patch(
            "synthesis.importlib.metadata.version",
            side_effect=self._versions(
                {
                    config.RUNTIME_PACKAGE: "0.0.1",
                    config.ONNX_RUNTIME_PACKAGE:
                        config.ONNX_RUNTIME_VERSION,
                }
            ),
        ):
            with self.assertRaisesRegex(
                SynthesisError, "does not match pinned"
            ) as context:
                synthesis.check_runtime_packages()
        message = str(context.exception)
        self.assertIn("0.0.1", message)
        self.assertIn(config.RUNTIME_VERSION, message)

    def test_matching_versions_pass(self) -> None:
        """Exactly pinned versions pass preflight."""
        versions = {
            config.RUNTIME_PACKAGE: config.RUNTIME_VERSION,
            config.ONNX_RUNTIME_PACKAGE: config.ONNX_RUNTIME_VERSION,
        }
        with mock.patch(
            "synthesis.importlib.util.find_spec", return_value=object()
        ) as find_spec, mock.patch(
            "synthesis.importlib.metadata.version",
            side_effect=self._versions(versions),
        ):
            synthesis.check_runtime_packages()
        self.assertEqual(find_spec.call_count, 2)


class FakeRuntime:
    """Fake Kokoro runtime returning scripted results or raising."""

    def __init__(self, result=None, *, error=None):
        self.result = result
        self.error = error
        self.calls = []

    def create(self, text, *, voice, speed, lang):
        self.calls.append((text, voice, speed, lang))
        if self.error is not None:
            raise self.error
        return self.result


class KokoroSynthesizeTest(unittest.TestCase):
    """Verify KokoroSynthesizer.synthesize without the real runtime."""

    @staticmethod
    def _synthesizer(runtime):
        synth = synthesis.KokoroSynthesizer.__new__(
            synthesis.KokoroSynthesizer
        )
        synth._kokoro = runtime
        return synth

    def test_valid_output_passed_through(self) -> None:
        """Valid samples are returned and runtime arguments forwarded."""
        samples = [0.0, 0.25, -0.5]
        runtime = FakeRuntime((samples, config.KOKORO_SAMPLE_RATE))
        synth = self._synthesizer(runtime)
        result = synth.synthesize("Hello.", voice="af_heart", speed=0.9)
        self.assertIs(result, samples)
        self.assertEqual(
            runtime.calls,
            [("Hello.", "af_heart", 0.9, config.KOKORO_LANG)],
        )

    def test_wrong_sample_rate_rejected(self) -> None:
        """An unexpected sample rate fails with expected/actual values."""
        runtime = FakeRuntime(([0.5], config.KOKORO_SAMPLE_RATE + 1))
        synth = self._synthesizer(runtime)
        with self.assertRaisesRegex(
            SynthesisError, "sample rate"
        ) as context:
            synth.synthesize("Hello.", voice="af_heart", speed=0.9)
        message = str(context.exception)
        self.assertIn(str(config.KOKORO_SAMPLE_RATE), message)
        self.assertIn(str(config.KOKORO_SAMPLE_RATE + 1), message)

    def test_runtime_exception_wrapped(self) -> None:
        """A runtime failure is wrapped with voice and cause details."""
        runtime = FakeRuntime(error=RuntimeError("runtime boom"))
        synth = self._synthesizer(runtime)
        with self.assertRaisesRegex(
            SynthesisError, "Kokoro synthesis failed"
        ) as context:
            synth.synthesize("Hello.", voice="af_bella", speed=0.9)
        message = str(context.exception)
        self.assertIn("af_bella", message)
        self.assertIn("runtime boom", message)
        self.assertIsInstance(
            context.exception.__cause__, RuntimeError
        )

    def test_invalid_audio_rejected(self) -> None:
        """Empty or silent runtime output is rejected."""
        for samples in ([], [0.0, 0.0]):
            with self.subTest(samples=samples):
                runtime = FakeRuntime(
                    (samples, config.KOKORO_SAMPLE_RATE)
                )
                synth = self._synthesizer(runtime)
                with self.assertRaises(SynthesisError):
                    synth.synthesize(
                        "Hello.", voice="af_heart", speed=0.9
                    )


class ModelFileDigestTest(unittest.TestCase):
    """Verify model-file existence and pinned SHA-256 enforcement."""

    @staticmethod
    def _write_pair(root):
        model = root / config.ONNX_MODEL_FILENAME
        voices = root / config.VOICES_FILENAME
        model_bytes = b"fake-model-weights"
        voices_bytes = b"fake-voice-weights"
        model.write_bytes(model_bytes)
        voices.write_bytes(voices_bytes)
        return model, voices, model_bytes, voices_bytes

    @staticmethod
    def _digest(payload):
        return hashlib.sha256(payload).hexdigest()

    def test_matching_digests_pass(self) -> None:
        """Files matching the pinned digests pass preflight."""
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            model, voices, model_bytes, voices_bytes = self._write_pair(
                root
            )
            with mock.patch.object(
                config,
                "ONNX_MODEL_SHA256",
                self._digest(model_bytes),
            ), mock.patch.object(
                config,
                "VOICES_SHA256",
                self._digest(voices_bytes),
            ):
                synthesis.check_model_files(model, voices)

    def test_model_digest_mismatch_raises_actionable_error(self) -> None:
        """A bad model digest names path, digests, URL, and README."""
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            model, voices, model_bytes, voices_bytes = self._write_pair(
                root
            )
            expected_model = "0" * 64
            with mock.patch.object(
                config, "ONNX_MODEL_SHA256", expected_model
            ), mock.patch.object(
                config,
                "VOICES_SHA256",
                self._digest(voices_bytes),
            ):
                with self.assertRaisesRegex(
                    SynthesisError, "SHA-256 mismatch"
                ) as context:
                    synthesis.check_model_files(model, voices)
            message = str(context.exception)
            self.assertIn(str(model), message)
            self.assertIn(expected_model, message)
            self.assertIn(self._digest(model_bytes), message)
            self.assertIn("README.md", message)
            self.assertIn(config.ONNX_MODEL_URL, message)

    def test_voices_digest_mismatch_raises_actionable_error(self) -> None:
        """A bad voices digest names path, digests, and URL."""
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            model, voices, model_bytes, voices_bytes = self._write_pair(
                root
            )
            expected_voices = "f" * 64
            with mock.patch.object(
                config,
                "ONNX_MODEL_SHA256",
                self._digest(model_bytes),
            ), mock.patch.object(
                config, "VOICES_SHA256", expected_voices
            ):
                with self.assertRaisesRegex(
                    SynthesisError, "SHA-256 mismatch"
                ) as context:
                    synthesis.check_model_files(model, voices)
            message = str(context.exception)
            self.assertIn(str(voices), message)
            self.assertIn(expected_voices, message)
            self.assertIn(self._digest(voices_bytes), message)
            self.assertIn("README.md", message)
            self.assertIn(config.VOICES_URL, message)

    def test_missing_file_is_not_hashed(self) -> None:
        """Missing files fail before any SHA-256 hashing occurs."""
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            missing = root / config.ONNX_MODEL_FILENAME
            voices = root / config.VOICES_FILENAME
            voices.write_bytes(b"voices")
            with mock.patch.object(
                synthesis,
                "_sha256_file",
                side_effect=AssertionError("must not hash"),
            ) as hasher:
                with self.assertRaisesRegex(
                    SynthesisError, "missing required model file"
                ) as context:
                    synthesis.check_model_files(missing, voices)
            hasher.assert_not_called()
            message = str(context.exception)
            self.assertIn(str(missing), message)
            self.assertIn(config.ONNX_MODEL_URL, message)


if __name__ == "__main__":
    unittest.main()
