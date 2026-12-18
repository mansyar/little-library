"""Tests for the deterministic story audio generator.

These tests cover recipe/view consistency and numpy synthesis only;
encoding command construction is exercised with a fake subprocess
runner, so ffmpeg is never required here.
"""

import hashlib
import json
import math
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import unittest
import wave

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import generate  # noqa: E402
import numpy as np  # noqa: E402


def _full_synthesis():
    """Synthesize every recipe once for shared assertions."""
    return {
        recipe.bed_id: generate.synthesize_bed(recipe)
        for recipe in generate.RECIPES
    }


def _rms_db(samples):
    """Return the RMS level of samples in dBFS."""
    rms = float(np.sqrt(np.mean(np.square(samples))))
    return 20.0 * math.log10(rms) if rms > 0 else float("-inf")


class RecipeTableTest(unittest.TestCase):
    """Recipe/view table consistency."""

    def test_recipes_validate(self):
        generate.validate_recipes()

    def test_bed_ids_unique_and_kinds_valid(self):
        ids = [recipe.bed_id for recipe in generate.RECIPES]
        self.assertEqual(len(set(ids)), len(ids))
        for recipe in generate.RECIPES:
            self.assertIn(recipe.kind, ("ambience", "music"))

    def test_views_cover_expected_pages_in_order(self):
        pages = tuple(view.page_id for view in generate.VIEWS)
        self.assertEqual(pages, generate.EXPECTED_PAGE_IDS)

    def test_every_bed_is_referenced(self):
        referenced = set()
        for view in generate.VIEWS:
            referenced.add(view.ambience_id)
            if view.music_id is not None:
                referenced.add(view.music_id)
        self.assertEqual(
            referenced,
            {recipe.bed_id for recipe in generate.RECIPES},
        )

    def test_primary_pages(self):
        self.assertEqual(
            generate.primary_page_for_bed("morning-meadow"), "cover"
        )
        self.assertEqual(
            generate.primary_page_for_bed("sleepy-long-notes"), "page-4"
        )
        self.assertEqual(
            generate.primary_page_for_bed("soft-evening-breeze"), "page-8"
        )
        self.assertEqual(
            generate.primary_page_for_bed("evening-resolve"), "end"
        )

    def test_end_view_fades_and_only_resolving_bed_does_not_loop(self):
        end_view = generate.VIEWS[-1]
        self.assertEqual(end_view.page_id, "end")
        self.assertEqual(end_view.end_policy, "fade-to-quiet")
        by_id = {r.bed_id: r for r in generate.RECIPES}
        self.assertFalse(by_id["evening-resolve"].loop)
        self.assertTrue(by_id["evening-resolve"].resolve)
        for recipe in generate.RECIPES:
            if recipe.bed_id != "evening-resolve":
                self.assertTrue(recipe.loop, recipe.bed_id)

    def test_seed_is_stable_and_bed_specific(self):
        expected = int.from_bytes(
            hashlib.sha256(
                b"little-library-audio:morning-meadow"
            ).digest()[:8],
            "big",
        )
        self.assertEqual(generate.seed_for_bed("morning-meadow"), expected)
        self.assertNotEqual(
            generate.seed_for_bed("morning-meadow"),
            generate.seed_for_bed("playful-woodland"),
        )


class SynthesisTest(unittest.TestCase):
    """Deterministic synthesis properties (numpy only, no ffmpeg)."""

    @classmethod
    def setUpClass(cls):
        cls.samples_by_id = _full_synthesis()
        cls.by_id = {r.bed_id: r for r in generate.RECIPES}

    def test_synthesis_is_deterministic(self):
        for bed_id in ("morning-meadow", "morning-melody"):
            recipe = self.by_id[bed_id]
            again = generate.synthesize_bed(recipe)
            np.testing.assert_array_equal(
                self.samples_by_id[bed_id], again
            )

    def test_lengths_match_recipes(self):
        for recipe in generate.RECIPES:
            expected = int(
                round(
                    generate.recipe_duration_sec(recipe)
                    * generate.SAMPLE_RATE
                )
            )
            self.assertEqual(
                self.samples_by_id[recipe.bed_id].size,
                expected,
                recipe.bed_id,
            )

    def test_levels_within_target_and_peak_ceiling(self):
        for recipe in generate.RECIPES:
            samples = self.samples_by_id[recipe.bed_id]
            if recipe.resolve:
                head = samples[: int(0.5 * samples.size)]
                rms_db = _rms_db(head)
            else:
                rms_db = _rms_db(samples)
            self.assertGreaterEqual(
                rms_db, recipe.target_rms_db - 3.0, recipe.bed_id
            )
            self.assertLessEqual(
                rms_db, recipe.target_rms_db + 0.5, recipe.bed_id
            )
            peak = float(np.max(np.abs(samples)))
            self.assertLessEqual(peak, 0.89 + 1e-9, recipe.bed_id)

    def test_loop_seams_are_continuous(self):
        for recipe in generate.RECIPES:
            if not recipe.loop:
                continue
            samples = self.samples_by_id[recipe.bed_id]
            seam = abs(float(samples[-1]) - float(samples[0]))
            self.assertLess(seam, 0.02, recipe.bed_id)

    def test_beds_differ_from_each_other(self):
        morning = self.samples_by_id["morning-meadow"]
        playful = self.samples_by_id["playful-woodland"]
        self.assertFalse(np.allclose(morning, playful))

    def test_quiet_bed_is_quieter_than_morning_bed(self):
        quiet_db = _rms_db(self.samples_by_id["quiet-distant-bird"])
        morning_db = _rms_db(self.samples_by_id["morning-meadow"])
        self.assertLess(quiet_db, morning_db - 3.0)

    def test_slowed_melody_is_longer_than_morning_melody(self):
        self.assertGreater(
            generate.recipe_duration_sec(
                self.by_id["morning-melody-slowed"]
            ),
            generate.recipe_duration_sec(self.by_id["morning-melody"]),
        )

    def test_resolving_bed_ends_quiet(self):
        samples = self.samples_by_id["evening-resolve"]
        head_db = _rms_db(samples[: generate.SAMPLE_RATE])
        tail_db = _rms_db(samples[-generate.SAMPLE_RATE :])
        self.assertLess(tail_db, head_db - 12.0)
        self.assertLess(abs(float(samples[-1])), 0.01)


class ManifestBuildTest(unittest.TestCase):
    """Manifest construction from measured bed entries."""

    def test_build_manifest_shape_and_clips(self):
        entries = []
        for index, recipe in enumerate(generate.RECIPES):
            entries.append(
                generate.BedEntry(
                    bed_id=recipe.bed_id,
                    kind=recipe.kind,
                    page_id=generate.primary_page_for_bed(recipe.bed_id),
                    clip=generate.clip_relpath(
                        generate.SUPPORTED_STORY,
                        recipe.kind,
                        recipe.bed_id,
                    ),
                    duration_ms=1000 + index,
                    loop=recipe.loop,
                    mood=recipe.mood,
                )
            )
        manifest = generate.build_manifest(entries)
        self.assertEqual(manifest["schemaVersion"], 1)
        self.assertEqual(
            manifest["storyId"], generate.SUPPORTED_STORY
        )
        self.assertEqual(
            manifest["generator"],
            {
                "name": "little-library-audio",
                "version": "1.0.0",
                "license": "MIT",
                "sampleRate": 44100,
                "format": "mp3",
                "bitrateKbps": 64,
            },
        )
        self.assertEqual(len(manifest["beds"]), len(generate.RECIPES))
        self.assertEqual(len(manifest["views"]), 10)
        self.assertEqual(
            tuple(view["pageId"] for view in manifest["views"]),
            generate.EXPECTED_PAGE_IDS,
        )
        clip_pattern = re.compile(
            r"^audio/tortoise-and-hare/(ambience|music)/"
            r"[a-z0-9-]+\.mp3$"
        )
        for bed in manifest["beds"]:
            self.assertRegex(bed["clip"], clip_pattern)
            kind_segment = bed["clip"].split("/")[2]
            self.assertEqual(kind_segment, bed["kind"])
            self.assertEqual(
                bed["clip"],
                generate.clip_relpath(
                    generate.SUPPORTED_STORY, bed["kind"], bed["id"]
                ),
            )


class EncodeCommandTest(unittest.TestCase):
    """Encode/probe command construction with a fake runner."""

    def test_encode_mp3_command(self):
        calls = []

        def fake_runner(args, **kwargs):
            calls.append(list(args))
            wav_path = Path(args[args.index("-i") + 1])
            self.assertTrue(wav_path.is_file())
            with wave.open(str(wav_path), "rb") as handle:
                self.assertEqual(handle.getnchannels(), 1)
                self.assertEqual(handle.getframerate(), 44100)
                self.assertGreater(handle.getnframes(), 0)
            Path(args[-1]).write_bytes(b"fake-mp3")
            return subprocess.CompletedProcess(args, 0, "", "")

        samples = np.linspace(-0.1, 0.1, 4410)
        with tempfile.TemporaryDirectory() as temp_dir:
            out_path = Path(temp_dir) / "bed.mp3"
            generate.encode_mp3(samples, out_path, runner=fake_runner)
            self.assertEqual(out_path.read_bytes(), b"fake-mp3")
        self.assertEqual(len(calls), 1)
        args = calls[0]
        self.assertEqual(args[0], "ffmpeg")
        self.assertEqual(args[args.index("-codec:a") + 1], "libmp3lame")
        self.assertEqual(args[args.index("-b:a") + 1], "64k")
        self.assertEqual(args[args.index("-ac") + 1], "1")
        self.assertEqual(args[args.index("-ar") + 1], "44100")
        self.assertEqual(args[args.index("-map_metadata") + 1], "-1")

    def test_encode_mp3_failure_raises(self):
        def failing_runner(args, **kwargs):
            return subprocess.CompletedProcess(
                args, 1, "", "encoder exploded"
            )

        samples = np.zeros(4410)
        with tempfile.TemporaryDirectory() as temp_dir:
            with self.assertRaises(generate.AudioEncodeError):
                generate.encode_mp3(
                    samples,
                    Path(temp_dir) / "bed.mp3",
                    runner=failing_runner,
                )

    def test_probe_duration_ms_parses_ffprobe_json(self):
        def fake_runner(args, **kwargs):
            payload = json.dumps({"format": {"duration": "12.500"}})
            return subprocess.CompletedProcess(args, 0, payload, "")

        measured = generate.probe_duration_ms(
            Path("bed.mp3"), runner=fake_runner
        )
        self.assertEqual(measured, 12500)

    def test_probe_duration_ms_none_without_ffprobe(self):
        measured = generate.probe_duration_ms(
            Path("bed.mp3"),
            ffprobe="little-library-definitely-missing-ffprobe",
        )
        self.assertIsNone(measured)

    def test_write_wav_is_deterministic(self):
        samples = np.sin(np.linspace(0.0, 6.0, 2205)) * 0.25
        with tempfile.TemporaryDirectory() as temp_dir:
            first = Path(temp_dir) / "a.wav"
            second = Path(temp_dir) / "b.wav"
            generate.write_wav(first, samples)
            generate.write_wav(second, samples)
            self.assertEqual(first.read_bytes(), second.read_bytes())


if __name__ == "__main__":
    unittest.main()
