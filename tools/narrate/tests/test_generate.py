"""Tests for generation flow, pruning, atomicity, auditions, and CLI."""

import contextlib
import io
import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import audio
import config
import generate
import narrate
from manifest import ManifestError, load_manifest, validate_manifest
from manuscript import load_manuscript
from sentences import build_sentences
from synthesis import SynthesisError


class FakeSynth:
    """Deterministic synth backend that tags samples with voice and text."""

    def __init__(self, *, fail_on_call=None, sample_rate=24000):
        self.calls = []
        self.fail_on_call = fail_on_call
        self.sample_rate = sample_rate

    def synthesize(self, text, *, voice, speed):
        self.calls.append((text, voice, speed))
        if self.fail_on_call is not None and (
            len(self.calls) == self.fail_on_call
        ):
            raise SynthesisError("simulated synthesis failure")
        return f"{voice}|{speed}|{text}".encode("utf-8")


class FakeAudio:
    """In-memory audio processor with scripted loudness measurements."""

    def __init__(
        self,
        *,
        raw_lufs=-20.0,
        rendered_loudness=None,
        duration_ms=1200,
        render_histories=None,
        fail_on_render_call=None,
        probe_override=None,
    ):
        self.checked = False
        self.raw_lufs = raw_lufs
        self.rendered_loudness = list(rendered_loudness or [])
        self.duration_ms = duration_ms
        self.render_histories = render_histories
        self.fail_on_render_call = fail_on_render_call
        self.probe_override = probe_override
        self.render_calls = []
        self.measure_calls = []
        self.render_count = 0

    def check_tools(self):
        self.checked = True

    def write_wav(self, path, samples, sample_rate):
        path.write_bytes(b"WAV" + bytes(samples))

    def measure_loudness(self, paths):
        self.measure_calls.append([Path(path) for path in paths])
        suffix = Path(paths[0]).suffix
        if suffix == ".wav":
            return audio.Loudness(self.raw_lufs, -6.0)
        if self.rendered_loudness:
            return self.rendered_loudness.pop(0)
        return audio.Loudness(config.TARGET_LUFS, -2.0)

    def render_clip(self, raw_wav, out_mp3, gain_db, ceiling_db):
        self.render_count += 1
        if (
            self.fail_on_render_call is not None
            and self.render_count == self.fail_on_render_call
        ):
            raise audio.AudioError("simulated transcode failure")
        raw_path = Path(raw_wav)
        payload = raw_path.read_bytes() if raw_path.exists() else b"raw"
        out_mp3.write_bytes(payload)
        self.render_calls.append((Path(raw_wav), Path(out_mp3),
                                  gain_db, ceiling_db))

    def probe(self, path):
        if self.probe_override is not None:
            return self.probe_override(path)
        return audio.AudioInfo(
            "mp3", 44100, 1, self.duration_ms
        )


class GenerateTest(unittest.TestCase):
    """End-to-end generation with injected fake synthesis/audio."""

    @classmethod
    def setUpClass(cls) -> None:
        cls.manuscript = load_manuscript(
            config.manuscript_path(config.DEFAULT_STORY_ID)
        )
        cls.sentences = build_sentences(cls.manuscript)

    def test_generate_story_writes_clips_and_manifest(self) -> None:
        """All 32 clips, measured timings, metadata, and manifest are made."""
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            synth = FakeSynth()
            fake_audio = FakeAudio(duration_ms=1500)
            summary = generate.generate_story(
                clip_dir=root / "clips",
                manifest_dest=root / "narration.json",
                tmp_root=root / "tmp",
                synthesizer=synth,
                audio=fake_audio,
            )
            self.assertEqual(summary.clip_count, 32)
            self.assertEqual(summary.voice, "af_heart")
            self.assertEqual(summary.speed, 0.9)
            self.assertTrue(fake_audio.checked)
            self.assertTrue(summary.target_met)
            self.assertEqual(summary.loudness_lufs, config.TARGET_LUFS)
            self.assertEqual(summary.true_peak_dbtp, -2.0)
            self.assertEqual(summary.total_duration_ms, 32 * 1500)
            self.assertEqual(len(synth.calls), 32)
            self.assertEqual(len(list((root / "clips").glob("*.mp3"))), 32)
            self.assertEqual(list((root / "tmp").iterdir()), [])
            manifest = load_manifest(root / "narration.json")
            self.assertEqual(manifest["voice"], "af_heart")
            self.assertEqual(len(manifest["sentences"]), 32)
            self.assertTrue(
                all(
                    item["timingSource"] == "estimated"
                    for item in manifest["sentences"]
                )
            )
            self.assertEqual(
                manifest["sentences"][0]["durationMs"], 1500
            )
            summary_check = validate_manifest(
                manifest,
                story_id=config.DEFAULT_STORY_ID,
                manuscript=self.manuscript,
                sentences=self.sentences,
                clip_dir=root / "clips",
                probe=fake_audio.probe,
            )
            self.assertEqual(summary_check.clip_count, 32)
            # Uniform gain/limiter across all clips.
            first_attempt = fake_audio.render_calls[:32]
            gains = {call[2] for call in first_attempt}
            ceilings = {call[3] for call in first_attempt}
            self.assertEqual(len(gains), 1)
            self.assertEqual(len(ceilings), 1)

    def test_generation_is_deterministic_for_same_config(self) -> None:
        """Rerun with same inputs yields identical manifest bytes/clips."""
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            first_manifest = None
            first_clips = None
            for run in ("a", "b"):
                run_dir = root / run
                generate.generate_story(
                    clip_dir=run_dir / "clips",
                    manifest_dest=run_dir / "narration.json",
                    tmp_root=root / "tmp",
                    synthesizer=FakeSynth(),
                    audio=FakeAudio(duration_ms=1234),
                )
                manifest_bytes = (run_dir / "narration.json").read_bytes()
                clips = {
                    path.name: path.read_bytes()
                    for path in sorted((run_dir / "clips").iterdir())
                }
                if first_manifest is None:
                    first_manifest = manifest_bytes
                    first_clips = clips
                else:
                    self.assertEqual(manifest_bytes, first_manifest)
                    self.assertEqual(clips, first_clips)

    def test_alternate_voice_regeneration_updates_manifest_and_clips(self) -> None:
        """--voice overwrites all clips consistently and updates metadata."""
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            clip_dir = root / "clips"
            manifest_path = root / "narration.json"
            generate.generate_story(
                voice="af_heart",
                clip_dir=clip_dir,
                manifest_dest=manifest_path,
                tmp_root=root / "tmp",
                synthesizer=FakeSynth(),
                audio=FakeAudio(),
            )
            generate.generate_story(
                voice="af_bella",
                clip_dir=clip_dir,
                manifest_dest=manifest_path,
                tmp_root=root / "tmp",
                synthesizer=FakeSynth(),
                audio=FakeAudio(),
            )
            manifest = load_manifest(manifest_path)
            self.assertEqual(manifest["voice"], "af_bella")
            self.assertEqual(
                manifest["model"]["runtime"],
                "kokoro-onnx 0.6.1 / onnxruntime 1.32.0",
            )
            for sentence in self.sentences:
                clip_bytes = (clip_dir / f"{sentence.id}.mp3").read_bytes()
                self.assertTrue(clip_bytes.startswith(b"WAVaf_bella|0.9|"))
            self.assertEqual(len(list(clip_dir.glob("*.mp3"))), 32)

    def test_stale_owned_clips_pruned_and_unrelated_files_kept(self) -> None:
        """Stale owned MP3s are removed; unrelated files survive and report."""
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            clip_dir = root / "clips"
            generate.generate_story(
                clip_dir=clip_dir,
                manifest_dest=root / "narration.json",
                tmp_root=root / "tmp",
                synthesizer=FakeSynth(),
                audio=FakeAudio(),
            )
            (clip_dir / "cover-99.mp3").write_bytes(b"stale")
            (clip_dir / "page-7-09.mp3").write_bytes(b"stale")
            (clip_dir / "title-theme.mp3").write_bytes(b"unrelated")
            (clip_dir / "notes.txt").write_text("keep", encoding="utf-8")
            summary = generate.generate_story(
                clip_dir=clip_dir,
                manifest_dest=root / "narration.json",
                tmp_root=root / "tmp",
                synthesizer=FakeSynth(),
                audio=FakeAudio(),
            )
            self.assertEqual(
                list(summary.removed_stale),
                ["cover-99.mp3", "page-7-09.mp3"],
            )
            self.assertEqual(
                list(summary.ignored_files),
                ["notes.txt", "title-theme.mp3"],
            )
            self.assertFalse((clip_dir / "cover-99.mp3").exists())
            self.assertFalse((clip_dir / "page-7-09.mp3").exists())
            self.assertTrue((clip_dir / "title-theme.mp3").is_file())
            self.assertTrue((clip_dir / "notes.txt").is_file())
            self.assertEqual(len(list(clip_dir.glob("*.mp3"))), 33)

    def test_synthesis_failure_leaves_previous_output_untouched(self) -> None:
        """A mid-run synthesis failure preserves manifest, clips, stale clips."""
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            clip_dir = root / "clips"
            manifest_path = root / "narration.json"
            generate.generate_story(
                clip_dir=clip_dir,
                manifest_dest=manifest_path,
                tmp_root=root / "tmp",
                synthesizer=FakeSynth(),
                audio=FakeAudio(),
                voice="af_heart",
            )
            stale = clip_dir / "cover-99.mp3"
            stale.write_bytes(b"stale")
            old_manifest = manifest_path.read_bytes()
            old_clips = {
                path.name: path.read_bytes()
                for path in sorted(clip_dir.iterdir())
            }
            with self.assertRaisesRegex(
                SynthesisError, "simulated synthesis failure"
            ):
                generate.generate_story(
                    voice="af_bella",
                    clip_dir=clip_dir,
                    manifest_dest=manifest_path,
                    tmp_root=root / "tmp",
                    synthesizer=FakeSynth(fail_on_call=5),
                    audio=FakeAudio(),
                )
            self.assertEqual(manifest_path.read_bytes(), old_manifest)
            self.assertEqual(
                {
                    path.name: path.read_bytes()
                    for path in sorted(clip_dir.iterdir())
                },
                old_clips,
            )
            self.assertTrue(stale.exists())
            self.assertEqual(list((root / "tmp").iterdir()), [])

    def test_transcode_failure_leaves_previous_output_untouched(self) -> None:
        """A render failure before publish leaves old manifest/clips intact."""
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            clip_dir = root / "clips"
            manifest_path = root / "narration.json"
            generate.generate_story(
                clip_dir=clip_dir,
                manifest_dest=manifest_path,
                tmp_root=root / "tmp",
                synthesizer=FakeSynth(),
                audio=FakeAudio(),
            )
            old_manifest = manifest_path.read_bytes()
            old_clips = {
                path.name: path.read_bytes()
                for path in sorted(clip_dir.iterdir())
            }
            with self.assertRaisesRegex(
                audio.AudioError, "simulated transcode failure"
            ):
                generate.generate_story(
                    clip_dir=clip_dir,
                    manifest_dest=manifest_path,
                    tmp_root=root / "tmp",
                    synthesizer=FakeSynth(),
                    audio=FakeAudio(fail_on_render_call=3),
                )
            self.assertEqual(manifest_path.read_bytes(), old_manifest)
            self.assertEqual(
                {
                    path.name: path.read_bytes()
                    for path in sorted(clip_dir.iterdir())
                },
                old_clips,
            )
            self.assertEqual(list((root / "tmp").iterdir()), [])

    def test_manifest_write_failure_keeps_old_manifest_and_skips_prune(
        self,
    ) -> None:
        """Pruning happens only after manifest commit succeeds."""
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            clip_dir = root / "clips"
            manifest_path = root / "narration.json"
            generate.generate_story(
                clip_dir=clip_dir,
                manifest_dest=manifest_path,
                tmp_root=root / "tmp",
                synthesizer=FakeSynth(),
                audio=FakeAudio(),
            )
            stale = clip_dir / "cover-99.mp3"
            stale.write_bytes(b"stale")
            old_manifest = manifest_path.read_bytes()
            old_clips = {
                path.name: path.read_bytes()
                for path in sorted(clip_dir.iterdir())
            }
            with mock.patch(
                "generate.write_manifest_atomic",
                side_effect=ManifestError("simulated write failure"),
            ):
                with self.assertRaisesRegex(
                    ManifestError, "simulated write failure"
                ):
                    generate.generate_story(
                        voice="af_bella",
                        clip_dir=clip_dir,
                        manifest_dest=manifest_path,
                        tmp_root=root / "tmp",
                        synthesizer=FakeSynth(),
                        audio=FakeAudio(),
                    )
            self.assertEqual(manifest_path.read_bytes(), old_manifest)
            self.assertEqual(
                {
                    path.name: path.read_bytes()
                    for path in sorted(clip_dir.iterdir())
                },
                old_clips,
            )
            self.assertTrue(stale.exists())
            self.assertEqual(list((root / "tmp").iterdir()), [])

    def test_publish_failure_midway_rolls_back_published_clips(self) -> None:
        """A mid-publication failure restores already-replaced clips."""
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            clip_dir = root / "clips"
            manifest_path = root / "narration.json"
            generate.generate_story(
                voice="af_heart",
                clip_dir=clip_dir,
                manifest_dest=manifest_path,
                tmp_root=root / "tmp",
                synthesizer=FakeSynth(),
                audio=FakeAudio(),
            )
            stale = clip_dir / "cover-99.mp3"
            stale.write_bytes(b"stale")
            old_manifest = manifest_path.read_bytes()
            old_clips = {
                path.name: path.read_bytes()
                for path in sorted(clip_dir.iterdir())
            }
            original_publish = generate._publish_file
            calls = {"count": 0}

            def failing_publish(source, destination):
                calls["count"] += 1
                if calls["count"] == 3:
                    raise generate.GenerationError(
                        "simulated publish failure"
                    )
                original_publish(source, destination)

            with mock.patch(
                "generate._publish_file", side_effect=failing_publish
            ):
                with self.assertRaisesRegex(
                    generate.GenerationError,
                    "simulated publish failure",
                ):
                    generate.generate_story(
                        voice="af_bella",
                        clip_dir=clip_dir,
                        manifest_dest=manifest_path,
                        tmp_root=root / "tmp",
                        synthesizer=FakeSynth(),
                        audio=FakeAudio(),
                    )
            self.assertEqual(calls["count"], 3)
            self.assertEqual(manifest_path.read_bytes(), old_manifest)
            self.assertEqual(
                {
                    path.name: path.read_bytes()
                    for path in sorted(clip_dir.iterdir())
                },
                old_clips,
            )
            self.assertTrue(stale.exists())
            self.assertEqual(list((root / "tmp").iterdir()), [])

    def test_first_run_manifest_failure_removes_published_clips(
        self,
    ) -> None:
        """With no prior clips, a manifest failure removes all new clips."""
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            clip_dir = root / "clips"
            manifest_path = root / "narration.json"
            with mock.patch(
                "generate.write_manifest_atomic",
                side_effect=ManifestError("simulated write failure"),
            ):
                with self.assertRaisesRegex(
                    ManifestError, "simulated write failure"
                ):
                    generate.generate_story(
                        clip_dir=clip_dir,
                        manifest_dest=manifest_path,
                        tmp_root=root / "tmp",
                        synthesizer=FakeSynth(),
                        audio=FakeAudio(),
                    )
            self.assertFalse(manifest_path.exists())
            self.assertEqual(list(clip_dir.iterdir()), [])
            self.assertEqual(list((root / "tmp").iterdir()), [])

    def test_first_run_publish_failure_removes_partial_clips(self) -> None:
        """With no prior clips, a mid-publish failure removes new clips."""
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            clip_dir = root / "clips"
            manifest_path = root / "narration.json"
            original_publish = generate._publish_file
            calls = {"count": 0}

            def failing_publish(source, destination):
                calls["count"] += 1
                if calls["count"] == 2:
                    raise generate.GenerationError(
                        "simulated publish failure"
                    )
                original_publish(source, destination)

            with mock.patch(
                "generate._publish_file", side_effect=failing_publish
            ):
                with self.assertRaisesRegex(
                    generate.GenerationError,
                    "simulated publish failure",
                ):
                    generate.generate_story(
                        clip_dir=clip_dir,
                        manifest_dest=manifest_path,
                        tmp_root=root / "tmp",
                        synthesizer=FakeSynth(),
                        audio=FakeAudio(),
                    )
            self.assertEqual(calls["count"], 2)
            self.assertFalse(manifest_path.exists())
            self.assertEqual(list(clip_dir.iterdir()), [])
            self.assertEqual(list((root / "tmp").iterdir()), [])

    def test_prune_stale_clips_reports_unrelated(self) -> None:
        """Helper ignores non-owned names and removes stale owned clips."""
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            (root / "cover-01.mp3").write_bytes(b"keep")
            (root / "end-09.mp3").write_bytes(b"stale")
            (root / "other.mp3").write_bytes(b"other")
            (root / "sub").mkdir()
            removed, ignored = generate.prune_stale_clips(
                root, {"cover-01.mp3"}
            )
            self.assertEqual(removed, ["end-09.mp3"])
            self.assertEqual(ignored, ["other.mp3", "sub"])
            self.assertTrue((root / "cover-01.mp3").exists())
            self.assertTrue((root / "other.mp3").exists())

    def test_owned_clip_pattern(self) -> None:
        """Owned filename pattern matches sentence clip ids only."""
        for name in (
            "cover-01.mp3",
            "page-1-02.mp3",
            "page-8-05.mp3",
            "end-02.mp3",
            "cover-100.mp3",
        ):
            self.assertTrue(generate.is_owned_clip_filename(name), name)
        for name in (
            "cover-1.mp3",
            "page-9-01.mp3",
            "theme.mp3",
            "cover-01.wav",
            "notes.txt",
        ):
            self.assertFalse(generate.is_owned_clip_filename(name), name)


class LoudnessFitTest(unittest.TestCase):
    """Verify the uniform gain/limiter fitting loop."""

    def test_fit_render_converges_with_uniform_processing(self) -> None:
        """Gain and ceiling change together for all clips across attempts."""
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            raw = [root / f"r{i}.wav" for i in range(3)]
            out = [root / f"o{i}.mp3" for i in range(3)]
            fake = FakeAudio(
                raw_lufs=-20.0,
                rendered_loudness=[
                    audio.Loudness(-19.0, -1.0),
                    audio.Loudness(-16.0, -2.0),
                ],
            )
            result = generate.fit_render(raw, out, fake)
            self.assertTrue(result.target_met)
            self.assertEqual(result.attempts, 2)
            self.assertAlmostEqual(result.gain_db, 7.0)
            self.assertLess(result.ceiling_db, -2.0)
            self.assertEqual(result.warnings, ())
            attempt_one = fake.render_calls[:3]
            attempt_two = fake.render_calls[3:6]
            self.assertEqual({call[2] for call in attempt_one}, {4.0})
            self.assertEqual(
                {call[3] for call in attempt_one},
                {config.LIMITER_CEILING_DB},
            )
            # Second attempt applies adjusted common gain and lower ceiling.
            self.assertEqual(len({call[2] for call in attempt_two}), 1)
            self.assertEqual(len({call[3] for call in attempt_two}), 1)
            self.assertGreater(attempt_two[0][2], 4.0)
            self.assertLess(
                attempt_two[0][3], config.LIMITER_CEILING_DB
            )

    def test_fit_render_reports_warning_when_target_misses(self) -> None:
        """Non-converging loudness returns a warning with measured values."""
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            raw = [root / "r.wav"]
            out = [root / "o.mp3"]
            fake = FakeAudio(
                raw_lufs=-20.0,
                rendered_loudness=[
                    audio.Loudness(-24.0, -2.0),
                    audio.Loudness(-24.0, -2.0),
                ],
            )
            result = generate.fit_render(
                raw, out, fake, max_attempts=2
            )
            self.assertFalse(result.target_met)
            self.assertEqual(result.attempts, 2)
            self.assertTrue(result.warnings)
            self.assertIn("-24.00 LUFS", result.warnings[0])
            self.assertIn("peak-safe limiter", result.warnings[0])

    def test_fit_render_rejects_mismatched_lists(self) -> None:
        """Mismatched raw/output lists fail clearly."""
        fake = FakeAudio()
        with self.assertRaises(generate.GenerationError):
            generate.fit_render([Path("a.wav")], [], fake)


class AuditionsTest(unittest.TestCase):
    """Verify audition generation uses one excerpt for all three voices."""

    def test_auditions_generate_three_docs_only_files(self) -> None:
        """af_heart, af_bella, and af_nicole use the same excerpt."""
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            synth = FakeSynth()
            out_dir = root / "auditions"
            summary = generate.generate_auditions(
                audition_dir=out_dir,
                tmp_root=root / "tmp",
                synthesizer=synth,
                audio=FakeAudio(duration_ms=4000),
            )
            self.assertEqual(
                [entry.voice for entry in summary.entries],
                ["af_heart", "af_bella", "af_nicole"],
            )
            excerpt = self.manuscript_excerpt()
            self.assertEqual(summary.excerpt_text, excerpt)
            self.assertEqual(len(synth.calls), 3)
            for text, voice, speed in synth.calls:
                self.assertEqual(text, excerpt)
                self.assertEqual(speed, 0.9)
            self.assertEqual(
                [call[1] for call in synth.calls],
                ["af_heart", "af_bella", "af_nicole"],
            )
            for entry in summary.entries:
                self.assertTrue(entry.path.is_file())
                self.assertEqual(entry.duration_ms, 4000)
                self.assertGreater(entry.size_bytes, 0)
                data = entry.path.read_bytes()
                self.assertTrue(
                    data.startswith(f"WAV{entry.voice}|0.9|".encode())
                )
            self.assertEqual(
                summary.total_size_bytes,
                sum(entry.size_bytes for entry in summary.entries),
            )
            self.assertEqual(list((root / "tmp").iterdir()), [])

    def test_audition_third_voice_failure_leaves_existing_files(
        self,
    ) -> None:
        """A late voice failure leaves prior audition files unchanged."""
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            out_dir = root / "auditions"
            generate.generate_auditions(
                audition_dir=out_dir,
                tmp_root=root / "tmp",
                synthesizer=FakeSynth(),
                audio=FakeAudio(duration_ms=4000),
            )
            old_files = {
                path.name: path.read_bytes()
                for path in sorted(out_dir.iterdir())
            }
            with self.assertRaisesRegex(
                SynthesisError, "simulated synthesis failure"
            ):
                generate.generate_auditions(
                    speed=1.0,
                    audition_dir=out_dir,
                    tmp_root=root / "tmp",
                    synthesizer=FakeSynth(fail_on_call=3),
                    audio=FakeAudio(duration_ms=4000),
                )
            self.assertEqual(
                {
                    path.name: path.read_bytes()
                    for path in sorted(out_dir.iterdir())
                },
                old_files,
            )
            self.assertEqual(list((root / "tmp").iterdir()), [])

    def test_audition_publish_failure_rolls_back_existing_files(
        self,
    ) -> None:
        """A late audition publish failure restores earlier auditions."""
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            out_dir = root / "auditions"
            generate.generate_auditions(
                audition_dir=out_dir,
                tmp_root=root / "tmp",
                synthesizer=FakeSynth(),
                audio=FakeAudio(duration_ms=4000),
            )
            old_files = {
                path.name: path.read_bytes()
                for path in sorted(out_dir.iterdir())
            }
            original_publish = generate._publish_file
            calls = {"count": 0}

            def failing_publish(source, destination):
                calls["count"] += 1
                if calls["count"] == 2:
                    raise generate.GenerationError(
                        "simulated audition publish failure"
                    )
                original_publish(source, destination)

            with mock.patch(
                "generate._publish_file", side_effect=failing_publish
            ):
                with self.assertRaisesRegex(
                    generate.GenerationError,
                    "simulated audition publish failure",
                ):
                    generate.generate_auditions(
                        speed=1.0,
                        audition_dir=out_dir,
                        tmp_root=root / "tmp",
                        synthesizer=FakeSynth(),
                        audio=FakeAudio(duration_ms=4000),
                    )
            self.assertEqual(calls["count"], 2)
            self.assertEqual(
                {
                    path.name: path.read_bytes()
                    for path in sorted(out_dir.iterdir())
                },
                old_files,
            )
            self.assertEqual(list((root / "tmp").iterdir()), [])

    def manuscript_excerpt(self) -> str:
        """Return the shared audition excerpt from the real manuscript."""
        manuscript = load_manuscript(
            config.manuscript_path(config.DEFAULT_STORY_ID)
        )
        return manuscript.page_text(config.AUDITION_EXCERPT_PAGE_ID)


class CliFailureTest(unittest.TestCase):
    """Verify expected CLI failures exit non-zero without tracebacks."""

    def run_cli(self, argv):
        stdout = io.StringIO()
        stderr = io.StringIO()
        with contextlib.redirect_stdout(stdout), \
                contextlib.redirect_stderr(stderr):
            code = narrate.main(argv)
        return code, stdout.getvalue(), stderr.getvalue()

    def test_generate_missing_audio_tools_fails_actionably(self) -> None:
        """Missing ffmpeg exits 1 with installation guidance."""
        with mock.patch("shutil.which", return_value=None):
            code, _, err = self.run_cli(["generate"])
        self.assertEqual(code, 1)
        self.assertIn("error:", err)
        self.assertIn("ffmpeg", err)
        self.assertIn("PATH", err)
        self.assertNotIn("Traceback", err)

    def test_generate_missing_ffprobe_fails_actionably(self) -> None:
        """Missing ffprobe names the missing tool."""
        def which(name):
            return "ffmpeg" if name == "ffmpeg" else None

        with mock.patch("shutil.which", side_effect=which):
            code, _, err = self.run_cli(["generate"])
        self.assertEqual(code, 1)
        self.assertIn("ffprobe", err)

    def test_generate_missing_model_files_fails_actionably(self) -> None:
        """Missing model weights report expected path and download URL."""
        with tempfile.TemporaryDirectory() as temp:
            missing_model = Path(temp) / "kokoro-v1.0.onnx"
            missing_voices = Path(temp) / "voices-v1.0.bin"
            with mock.patch("shutil.which", return_value="tool"), \
                    mock.patch(
                        "synthesis.check_runtime_packages", return_value=None
                    ), \
                    mock.patch.object(
                        config,
                        "ONNX_MODEL_PATH",
                        missing_model,
                    ), \
                    mock.patch.object(
                        config,
                        "VOICES_PATH",
                        missing_voices,
                    ):
                code, _, err = self.run_cli(["generate"])
            self.assertEqual(code, 1)
            self.assertIn("missing required model file", err)
            self.assertIn("kokoro-v1.0.onnx", err)
            self.assertIn("releases/download", err)

    def test_generate_missing_runtime_package_fails_actionably(self) -> None:
        """Missing kokoro-onnx reports venv setup commands."""
        with mock.patch(
            "importlib.util.find_spec", return_value=None
        ):
            with mock.patch("shutil.which", return_value="tool"):
                code, _, err = self.run_cli(["generate"])
        self.assertEqual(code, 1)
        self.assertIn("missing Python package", err)
        self.assertIn("kokoro-onnx", err)
        self.assertIn("requirements.txt", err)

    def test_generate_missing_manuscript_fails_cleanly(self) -> None:
        """A missing story manuscript exits 1 without traceback."""
        code, _, err = self.run_cli(
            ["generate", "--story", "missing-story"]
        )
        self.assertEqual(code, 1)
        self.assertIn("error:", err)
        self.assertIn("missing-story", err)
        self.assertNotIn("Traceback", err)

    def test_generate_invalid_voice_or_speed_fails_cleanly(self) -> None:
        """Invalid voice/speed arguments fail with actionable errors."""
        code, _, err = self.run_cli(["generate", "--voice", "../bad"])
        self.assertEqual(code, 1)
        self.assertIn("invalid voice", err)
        code, _, err = self.run_cli(["generate", "--speed", "0"])
        self.assertEqual(code, 1)
        self.assertIn("speed", err)

    def test_validate_missing_manifest_fails_cleanly(self) -> None:
        """Missing narration.json fails with a generate hint."""
        with tempfile.TemporaryDirectory() as temp:
            missing = Path(temp) / "narration.json"
            with mock.patch.object(
                config, "manifest_path", return_value=missing
            ):
                code, _, err = self.run_cli(
                    ["validate", "--story", "tortoise-and-hare"]
                )
        self.assertEqual(code, 1)
        self.assertIn("missing narration manifest", err)
        self.assertIn("generate --story tortoise-and-hare", err)
        self.assertNotIn("Traceback", err)

    def test_validate_malformed_manifest_fails_cleanly(self) -> None:
        """Malformed manifest JSON fails with a clear parse error."""
        with tempfile.TemporaryDirectory() as temp:
            broken = Path(temp) / "narration.json"
            broken.write_text("{broken", encoding="utf-8")
            with mock.patch.object(
                config, "manifest_path", return_value=broken
            ):
                code, _, err = self.run_cli(
                    ["validate", "--story", "tortoise-and-hare"]
                )
        self.assertEqual(code, 1)
        self.assertIn("not valid JSON", err)
        self.assertNotIn("Traceback", err)

    def test_validate_missing_clip_fails_cleanly(self) -> None:
        """Missing clips fail validation with the sentence id."""
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            generate.generate_story(
                clip_dir=root / "clips",
                manifest_dest=root / "narration.json",
                tmp_root=root / "tmp",
                synthesizer=FakeSynth(),
                audio=FakeAudio(),
            )
            (root / "clips" / "page-3-02.mp3").unlink()

            def fake_probe(path):
                return audio.AudioInfo("mp3", 44100, 1, 1200)

            with mock.patch.object(
                config, "manifest_path", return_value=root / "narration.json"
            ), mock.patch.object(
                config, "clip_dir", return_value=root / "clips"
            ), mock.patch(
                "audio.probe_audio_info", side_effect=fake_probe
            ):
                code, _, err = self.run_cli(
                    ["validate", "--story", "tortoise-and-hare"]
                )
        self.assertEqual(code, 1)
        self.assertIn("page-3-02", err)
        self.assertIn("missing", err)


if __name__ == "__main__":
    unittest.main()
