"""Tests for pinned configuration values (standard library only)."""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import config


class ConfigTest(unittest.TestCase):
    """Verify the committed runtime, model, and voice pins."""

    def test_model_and_runtime_pins(self) -> None:
        """Pins name Kokoro v1.0, the Hugging Face revision, and runtime."""
        self.assertEqual(config.MODEL_ID, "hexgrad/Kokoro-82M")
        self.assertEqual(config.MODEL_VERSION, "v1.0")
        self.assertEqual(config.MODEL_LICENSE, "Apache-2.0")
        self.assertEqual(
            config.MODEL_REVISION, "f3ff3571791e39611d31c381e3a41a3af07b4987"
        )
        self.assertEqual(config.RUNTIME_PACKAGE, "kokoro-onnx")
        self.assertEqual(config.RUNTIME_VERSION, "0.6.1")
        self.assertEqual(config.RUNTIME_LICENSE, "MIT")
        self.assertEqual(len(config.ONNX_MODEL_SHA256), 64)
        self.assertEqual(len(config.VOICES_SHA256), 64)

    def test_voice_defaults(self) -> None:
        """Default voice, audition voices, and speed match the spec."""
        self.assertEqual(config.DEFAULT_VOICE, "af_heart")
        self.assertEqual(
            config.AUDITION_VOICES, ("af_heart", "af_bella", "af_nicole")
        )
        self.assertEqual(config.DEFAULT_SPEED, 0.9)
        self.assertEqual(config.LANGUAGE, "en-US")
        self.assertEqual(config.KOKORO_LANG, "en-us")
        self.assertEqual(config.KOKORO_SAMPLE_RATE, 24000)

    def test_model_paths_live_under_gitignored_models_dir(self) -> None:
        """Model files resolve under tools/narrate/models."""
        self.assertEqual(config.ONNX_MODEL_PATH.parent, config.MODELS_DIR)
        self.assertEqual(config.VOICES_PATH.parent, config.MODELS_DIR)
        self.assertEqual(config.MODELS_DIR.name, "models")
        self.assertEqual(config.TOOL_DIR.name, "narrate")


if __name__ == "__main__":
    unittest.main()
