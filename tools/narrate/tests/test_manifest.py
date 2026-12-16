"""Tests for narration manifest building and validation."""

import copy
import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import audio
import config
from manifest import (
    ClipEntry,
    ManifestError,
    build_manifest,
    load_manifest,
    model_metadata,
    serialize_manifest,
    validate_manifest,
    write_manifest_atomic,
)
from manuscript import load_manuscript
from sentences import build_sentences
from timing import estimate_word_timings

STORY_ID = "tortoise-and-hare"


class ManifestTestBase(unittest.TestCase):
    """Shared real-manuscript fixture and fake clip probe."""

    @classmethod
    def setUpClass(cls) -> None:
        cls.manuscript = load_manuscript(
            config.manuscript_path(STORY_ID)
        )
        cls.sentences = build_sentences(cls.manuscript)

    def make_entries(self, durations=None):
        entries = []
        for index, sentence in enumerate(self.sentences):
            duration = (
                durations[index]
                if durations is not None
                else 1000 + index * 10
            )
            entries.append(
                ClipEntry(
                    id=sentence.id,
                    page_id=sentence.page_id,
                    text=sentence.text,
                    duration_ms=duration,
                    words=tuple(
                        estimate_word_timings(sentence.text, duration)
                    ),
                )
            )
        return entries

    def make_fixture(self, temp_dir: Path, durations=None):
        clip_dir = temp_dir / "clips"
        clip_dir.mkdir(parents=True, exist_ok=True)
        manifest = build_manifest(
            story_id=STORY_ID,
            voice=config.DEFAULT_VOICE,
            entries=self.make_entries(durations),
        )
        for sentence in self.sentences:
            (clip_dir / f"{sentence.id}.mp3").write_bytes(b"mp3data")
        return manifest, clip_dir

    def fake_probe_for(self, manifest):
        durations = {
            sentence["id"]: sentence["durationMs"]
            for sentence in manifest["sentences"]
        }

        def probe(path: Path) -> audio.AudioInfo:
            sentence_id = path.stem
            return audio.AudioInfo(
                codec_name="mp3",
                sample_rate=44100,
                channels=1,
                duration_ms=durations[sentence_id],
            )

        return probe


class ManifestBuildTest(ManifestTestBase):
    """Verify manifest shape, key order, metadata, and serialization."""

    def test_metadata_matches_pinned_values(self) -> None:
        """Model metadata carries pinned id/version/revision/runtime."""
        metadata = model_metadata()
        self.assertEqual(
            list(metadata.keys()),
            ["id", "version", "revision", "runtime", "license"],
        )
        self.assertEqual(metadata["id"], "hexgrad/Kokoro-82M")
        self.assertEqual(metadata["version"], "v1.0")
        self.assertEqual(
            metadata["revision"], "f3ff3571791e39611d31c381e3a41a3af07b4987"
        )
        self.assertEqual(
            metadata["runtime"],
            "kokoro-onnx 0.6.1 / onnxruntime 1.32.0",
        )
        self.assertEqual(metadata["license"], "Apache-2.0")

    def test_manifest_key_order_and_clip_rule(self) -> None:
        """Top-level, sentence, and word keys keep stable contract order."""
        manifest = build_manifest(
            story_id=STORY_ID,
            voice=config.DEFAULT_VOICE,
            entries=self.make_entries(),
        )
        self.assertEqual(
            list(manifest.keys()),
            [
                "schemaVersion",
                "storyId",
                "language",
                "voice",
                "model",
                "sentences",
            ],
        )
        self.assertEqual(manifest["schemaVersion"], 1)
        self.assertEqual(manifest["storyId"], STORY_ID)
        self.assertEqual(manifest["language"], "en-US")
        self.assertEqual(manifest["voice"], "af_heart")
        first = manifest["sentences"][0]
        self.assertEqual(
            list(first.keys()),
            [
                "id",
                "pageId",
                "text",
                "clip",
                "durationMs",
                "timingSource",
                "words",
            ],
        )
        self.assertEqual(first["id"], "cover-01")
        self.assertEqual(
            first["clip"], "audio/tortoise-and-hare/cover-01.mp3"
        )
        self.assertEqual(first["timingSource"], "estimated")
        self.assertEqual(
            list(first["words"][0].keys()),
            ["text", "startMs", "endMs"],
        )
        self.assertEqual(len(manifest["sentences"]), 32)

    def test_serialization_is_stable_utf8_with_trailing_newline(self) -> None:
        """Serialization uses indent 2, LF newlines, and trailing newline."""
        manifest = build_manifest(
            story_id=STORY_ID,
            voice=config.DEFAULT_VOICE,
            entries=self.make_entries(),
        )
        text = serialize_manifest(manifest)
        self.assertTrue(text.endswith("\n"))
        self.assertNotIn("\r", text)
        self.assertEqual(text, serialize_manifest(manifest))
        self.assertEqual(json.loads(text), manifest)
        self.assertIn('\n  "schemaVersion": 1,', text)


class ManifestValidationTest(ManifestTestBase):
    """Verify AC-2 contract checks and actionable failure messages."""

    def test_valid_manifest_passes(self) -> None:
        """A complete fixture passes and returns a summary."""
        with tempfile.TemporaryDirectory() as temp:
            manifest, clip_dir = self.make_fixture(Path(temp))
            summary = validate_manifest(
                manifest,
                story_id=STORY_ID,
                manuscript=self.manuscript,
                sentences=self.sentences,
                clip_dir=clip_dir,
                probe=self.fake_probe_for(manifest),
            )
            self.assertEqual(summary.voice, "af_heart")
            self.assertEqual(summary.clip_count, 32)
            expected_total = sum(
                item["durationMs"] for item in manifest["sentences"]
            )
            self.assertEqual(summary.total_duration_ms, expected_total)

    def test_duration_tolerance_is_ten_ms(self) -> None:
        """Measured duration may differ by 10 ms but not 11 ms."""
        with tempfile.TemporaryDirectory() as temp:
            manifest, clip_dir = self.make_fixture(Path(temp))
            probe = self.fake_probe_for(manifest)
            shifted = copy.deepcopy(manifest)
            shifted["sentences"][0]["durationMs"] += 10
            validate_manifest(
                shifted,
                story_id=STORY_ID,
                manuscript=self.manuscript,
                sentences=self.sentences,
                clip_dir=clip_dir,
                probe=probe,
            )
            shifted["sentences"][0]["durationMs"] += 1
            with self.assertRaisesRegex(
                ManifestError, "tolerance 10 ms"
            ):
                validate_manifest(
                    shifted,
                    story_id=STORY_ID,
                    manuscript=self.manuscript,
                    sentences=self.sentences,
                    clip_dir=clip_dir,
                    probe=probe,
                )

    def test_metadata_violations_rejected(self) -> None:
        """Schema, story, language, voice, and model mismatches fail."""
        with tempfile.TemporaryDirectory() as temp:
            manifest, clip_dir = self.make_fixture(Path(temp))
            probe = self.fake_probe_for(manifest)
            mutations = []

            extra_top = copy.deepcopy(manifest)
            extra_top["extra"] = True
            mutations.append((extra_top, "keys mismatch"))

            bad_schema = copy.deepcopy(manifest)
            bad_schema["schemaVersion"] = 2
            mutations.append((bad_schema, "schemaVersion"))

            bool_schema = copy.deepcopy(manifest)
            bool_schema["schemaVersion"] = True
            mutations.append((bool_schema, "schemaVersion"))

            bad_story = copy.deepcopy(manifest)
            bad_story["storyId"] = "other"
            mutations.append((bad_story, "storyId"))

            bad_language = copy.deepcopy(manifest)
            bad_language["language"] = "en-GB"
            mutations.append((bad_language, "language"))

            bad_voice = copy.deepcopy(manifest)
            bad_voice["voice"] = "Bad Voice"
            mutations.append((bad_voice, "voice"))

            bad_model = copy.deepcopy(manifest)
            bad_model["model"]["runtime"] = "kokoro 0.9.4"
            mutations.append((bad_model, "model.runtime"))

            missing_model = copy.deepcopy(manifest)
            del missing_model["model"]["license"]
            mutations.append((missing_model, "model metadata keys"))

            for mutated, pattern in mutations:
                with self.subTest(pattern=pattern):
                    with self.assertRaisesRegex(ManifestError, pattern):
                        validate_manifest(
                            mutated,
                            story_id=STORY_ID,
                            manuscript=self.manuscript,
                            sentences=self.sentences,
                            clip_dir=clip_dir,
                            probe=probe,
                        )

    def test_sentence_structure_violations_rejected(self) -> None:
        """Duplicate ids, order, page, and text mismatches fail."""
        with tempfile.TemporaryDirectory() as temp:
            manifest, clip_dir = self.make_fixture(Path(temp))
            probe = self.fake_probe_for(manifest)

            duplicate = copy.deepcopy(manifest)
            duplicate["sentences"][1]["id"] = duplicate["sentences"][0]["id"]
            with self.assertRaisesRegex(ManifestError, "duplicate"):
                validate_manifest(
                    duplicate,
                    story_id=STORY_ID,
                    manuscript=self.manuscript,
                    sentences=self.sentences,
                    clip_dir=clip_dir,
                    probe=probe,
                )

            swapped = copy.deepcopy(manifest)
            swapped["sentences"][0], swapped["sentences"][1] = (
                swapped["sentences"][1],
                swapped["sentences"][0],
            )
            with self.assertRaisesRegex(ManifestError, "ids/order"):
                validate_manifest(
                    swapped,
                    story_id=STORY_ID,
                    manuscript=self.manuscript,
                    sentences=self.sentences,
                    clip_dir=clip_dir,
                    probe=probe,
                )

            missing = copy.deepcopy(manifest)
            missing["sentences"].pop()
            with self.assertRaisesRegex(ManifestError, "expected 32"):
                validate_manifest(
                    missing,
                    story_id=STORY_ID,
                    manuscript=self.manuscript,
                    sentences=self.sentences,
                    clip_dir=clip_dir,
                    probe=probe,
                )

            bad_page = copy.deepcopy(manifest)
            bad_page["sentences"][0]["pageId"] = "page-1"
            with self.assertRaisesRegex(
                ManifestError, "pageId sequence"
            ):
                validate_manifest(
                    bad_page,
                    story_id=STORY_ID,
                    manuscript=self.manuscript,
                    sentences=self.sentences,
                    clip_dir=clip_dir,
                    probe=probe,
                )

            bad_text = copy.deepcopy(manifest)
            bad_text["sentences"][0]["text"] = "Wrong text."
            with self.assertRaisesRegex(ManifestError, "text mismatch"):
                validate_manifest(
                    bad_text,
                    story_id=STORY_ID,
                    manuscript=self.manuscript,
                    sentences=self.sentences,
                    clip_dir=clip_dir,
                    probe=probe,
                )

            extra_field = copy.deepcopy(manifest)
            extra_field["sentences"][0]["speed"] = 0.9
            with self.assertRaisesRegex(ManifestError, "keys mismatch"):
                validate_manifest(
                    extra_field,
                    story_id=STORY_ID,
                    manuscript=self.manuscript,
                    sentences=self.sentences,
                    clip_dir=clip_dir,
                    probe=probe,
                )

    def test_clip_violations_rejected(self) -> None:
        """Clip path, existence, non-empty, format, and duration fail."""
        with tempfile.TemporaryDirectory() as temp:
            manifest, clip_dir = self.make_fixture(Path(temp))
            probe = self.fake_probe_for(manifest)

            bad_path = copy.deepcopy(manifest)
            bad_path["sentences"][0]["clip"] = "audio/other/cover-01.mp3"
            with self.assertRaisesRegex(ManifestError, "clip path"):
                validate_manifest(
                    bad_path,
                    story_id=STORY_ID,
                    manuscript=self.manuscript,
                    sentences=self.sentences,
                    clip_dir=clip_dir,
                    probe=probe,
                )

            clip_file = clip_dir / "cover-01.mp3"
            clip_file.write_bytes(b"")
            with self.assertRaisesRegex(ManifestError, "empty"):
                validate_manifest(
                    manifest,
                    story_id=STORY_ID,
                    manuscript=self.manuscript,
                    sentences=self.sentences,
                    clip_dir=clip_dir,
                    probe=probe,
                )
            clip_file.unlink()
            with self.assertRaisesRegex(ManifestError, "missing"):
                validate_manifest(
                    manifest,
                    story_id=STORY_ID,
                    manuscript=self.manuscript,
                    sentences=self.sentences,
                    clip_dir=clip_dir,
                    probe=probe,
                )
            clip_file.write_bytes(b"mp3data")

            def wrong_codec(path: Path) -> audio.AudioInfo:
                return audio.AudioInfo("wav", 44100, 1, 1000)

            with self.assertRaisesRegex(ManifestError, "codec"):
                validate_manifest(
                    manifest,
                    story_id=STORY_ID,
                    manuscript=self.manuscript,
                    sentences=self.sentences,
                    clip_dir=clip_dir,
                    probe=wrong_codec,
                )

            def wrong_rate(path: Path) -> audio.AudioInfo:
                return audio.AudioInfo("mp3", 48000, 1, 1000)

            with self.assertRaisesRegex(ManifestError, "sample rate"):
                validate_manifest(
                    manifest,
                    story_id=STORY_ID,
                    manuscript=self.manuscript,
                    sentences=self.sentences,
                    clip_dir=clip_dir,
                    probe=wrong_rate,
                )

            def wrong_channels(path: Path) -> audio.AudioInfo:
                return audio.AudioInfo("mp3", 44100, 2, 1000)

            with self.assertRaisesRegex(ManifestError, "channel"):
                validate_manifest(
                    manifest,
                    story_id=STORY_ID,
                    manuscript=self.manuscript,
                    sentences=self.sentences,
                    clip_dir=clip_dir,
                    probe=wrong_channels,
                )

    def test_timing_violations_rejected(self) -> None:
        """timingSource and word timings are validated."""
        with tempfile.TemporaryDirectory() as temp:
            manifest, clip_dir = self.make_fixture(Path(temp))
            probe = self.fake_probe_for(manifest)
            bad_source = copy.deepcopy(manifest)
            bad_source["sentences"][0]["timingSource"] = "guessed"
            with self.assertRaises(ValueError):
                validate_manifest(
                    bad_source,
                    story_id=STORY_ID,
                    manuscript=self.manuscript,
                    sentences=self.sentences,
                    clip_dir=clip_dir,
                    probe=probe,
                )
            bad_words = copy.deepcopy(manifest)
            bad_words["sentences"][0]["words"].pop()
            with self.assertRaisesRegex(ValueError, "word tokens"):
                validate_manifest(
                    bad_words,
                    story_id=STORY_ID,
                    manuscript=self.manuscript,
                    sentences=self.sentences,
                    clip_dir=clip_dir,
                    probe=probe,
                )
            bad_duration = copy.deepcopy(manifest)
            bad_duration["sentences"][0]["durationMs"] = 0
            with self.assertRaisesRegex(ManifestError, "durationMs"):
                validate_manifest(
                    bad_duration,
                    story_id=STORY_ID,
                    manuscript=self.manuscript,
                    sentences=self.sentences,
                    clip_dir=clip_dir,
                    probe=probe,
                )


class ManifestIoTest(ManifestTestBase):
    """Verify atomic manifest writing and loading."""

    def test_write_manifest_atomic_replaces_and_cleans_temp(self) -> None:
        """Writer uses a same-directory temp file and os.replace."""
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "stories" / "s" / "narration.json"
            manifest = build_manifest(
                story_id=STORY_ID,
                voice="af_heart",
                entries=self.make_entries(),
            )
            seen = {}
            real_replace = __import__("os").replace

            def spy_replace(src, dst):
                seen["src"] = Path(src)
                seen["dst"] = Path(dst)
                return real_replace(src, dst)

            with mock.patch("manifest.os.replace", side_effect=spy_replace):
                write_manifest_atomic(path, manifest)
            self.assertEqual(seen["dst"], path)
            self.assertEqual(seen["src"].parent, path.parent)
            self.assertTrue(seen["src"].name.endswith(".tmp"))
            self.assertEqual(list(path.parent.iterdir()), [path])
            self.assertEqual(load_manifest(path), manifest)

    def test_write_manifest_atomic_failure_preserves_previous(self) -> None:
        """A failed replace keeps the old manifest and removes temp files."""
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "narration.json"
            old_manifest = build_manifest(
                story_id=STORY_ID,
                voice="af_heart",
                entries=self.make_entries(),
            )
            new_manifest = copy.deepcopy(old_manifest)
            new_manifest["voice"] = "af_bella"
            write_manifest_atomic(path, old_manifest)
            original = path.read_bytes()
            with mock.patch(
                "manifest.os.replace", side_effect=OSError("disk full")
            ):
                with self.assertRaisesRegex(ManifestError, "disk full"):
                    write_manifest_atomic(path, new_manifest)
            self.assertEqual(path.read_bytes(), original)
            self.assertEqual(list(Path(temp).iterdir()), [path])

    def test_load_manifest_errors(self) -> None:
        """Missing and malformed manifest files raise ManifestError."""
        with tempfile.TemporaryDirectory() as temp:
            missing = Path(temp) / "missing.json"
            with self.assertRaisesRegex(ManifestError, "cannot read"):
                load_manifest(missing)
            broken = Path(temp) / "broken.json"
            broken.write_text("{not json", encoding="utf-8")
            with self.assertRaisesRegex(ManifestError, "not valid JSON"):
                load_manifest(broken)


if __name__ == "__main__":
    unittest.main()
