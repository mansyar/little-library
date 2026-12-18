"""Tests for the deterministic listening-review pack generator.

Loudness measurement is optional: cases that need ffmpeg are
guarded with shutil.which, and the unmeasured-text cases force
measurement off so they pass in any environment.
"""

import json
from pathlib import Path
import re
import shutil
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import listening_pack  # noqa: E402


REPO_ROOT = Path(__file__).resolve().parents[3]


def _load_manifest(relative):
    return json.loads(
        (REPO_ROOT / relative).read_text(encoding="utf-8")
    )


class ListeningPackTest(unittest.TestCase):
    """Deterministic generation, coverage and CLI checks."""

    @classmethod
    def setUpClass(cls):
        cls.pack = listening_pack.build_pack(
            REPO_ROOT, measure_loudness=False
        )
        cls.audio = _load_manifest(listening_pack.AUDIO_MANIFEST_REL)
        cls.narration = _load_manifest(
            listening_pack.NARRATION_MANIFEST_REL
        )

    def test_generation_twice_is_identical(self):
        again = listening_pack.build_pack(
            REPO_ROOT, measure_loudness=False
        )
        self.assertEqual(self.pack, again)
        self.assertEqual(
            self.pack.encode("utf-8"), again.encode("utf-8")
        )

    def test_cli_writes_identical_bytes_twice(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            out_path = Path(temp_dir) / "listening-review.md"
            self.assertEqual(
                listening_pack.main(["--out", str(out_path)]), 0
            )
            first = out_path.read_bytes()
            self.assertEqual(
                listening_pack.main(["--out", str(out_path)]), 0
            )
            self.assertEqual(first, out_path.read_bytes())
            self.assertNotIn(b"\r\n", first)

    def test_every_bed_and_narration_clip_appears(self):
        for bed in self.audio["beds"]:
            self.assertIn(bed["clip"], self.pack)
            self.assertIn(bed["id"], self.pack)
        for sentence in self.narration["sentences"]:
            self.assertIn(sentence["clip"], self.pack)
            self.assertIn(sentence["id"], self.pack)
        for view in self.audio["views"]:
            self.assertIn(view["pageId"], self.pack)

    def test_no_production_build_references(self):
        self.assertNotIn("dist" + "/", self.pack)

    def test_mix_constants_match_audio_mix_source(self):
        extracted = listening_pack.extract_mix_constants(REPO_ROOT)
        source = (
            REPO_ROOT / listening_pack.MIX_SOURCE_REL
        ).read_text(encoding="utf-8")
        for name in listening_pack.MIX_CONSTANT_NAMES:
            match = re.search(
                r"export\s+const\s+" + re.escape(name)
                + r"\s*=\s*([^;\s]+)\s*;",
                source,
            )
            self.assertIsNotNone(match, name)
            self.assertEqual(extracted[name], match.group(1))
            self.assertRegex(
                self.pack,
                r"\|\s*" + re.escape(name) + r"\s*\|\s*"
                + re.escape(match.group(1)) + r"\s*\|",
            )

    def test_missing_mix_constant_fails_loudly(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            root = Path(temp_dir)
            source_path = root / listening_pack.MIX_SOURCE_REL
            source_path.parent.mkdir(parents=True)
            source_path.write_text(
                "export const AMBIENCE_BASE_GAIN = 0.3;\n",
                encoding="utf-8",
            )
            with self.assertRaises(ValueError):
                listening_pack.extract_mix_constants(root)

    def test_approval_checklist_present_and_unchecked(self):
        self.assertIn("## Human approval checklist", self.pack)
        self.assertIn("- [ ]", self.pack)
        self.assertNotIn("- [x]", self.pack)
        self.assertIn("does not self-approve", self.pack)

    def test_generated_header_present(self):
        self.assertIn("tools/audio/listening_pack.py", self.pack)
        self.assertIn("do not edit by hand", self.pack)

    def test_unmeasured_loudness_line_without_measurement(self):
        self.assertIn(listening_pack.LOUDNESS_NOT_MEASURED, self.pack)

    def test_check_passes_on_committed_pack(self):
        committed = (
            REPO_ROOT / listening_pack.DEFAULT_OUT_REL
        ).read_text(encoding="utf-8")
        if shutil.which("ffmpeg") is None:
            # A pack measured on another machine cannot be
            # rechecked byte-for-byte without ffmpeg here.
            if listening_pack.LOUDNESS_NOT_MEASURED not in committed:
                self.skipTest("ffmpeg unavailable for --check")
        self.assertEqual(listening_pack.main(["--check"]), 0)

    @unittest.skipUnless(
        shutil.which("ffmpeg"), "ffmpeg unavailable"
    )
    def test_measured_loudness_lists_every_bed(self):
        measured = listening_pack.build_pack(REPO_ROOT)
        self.assertNotIn(listening_pack.LOUDNESS_NOT_MEASURED, measured)
        for bed in self.audio["beds"]:
            self.assertRegex(
                measured,
                r"\|\s*`" + re.escape(bed["id"])
                + r"`\s*\|\s*-?[\d.]+ dB\s*\|",
            )


if __name__ == "__main__":
    unittest.main()
