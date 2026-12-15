"""Tests for ffmpeg/ffprobe helpers with mocked subprocesses."""

import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import audio
import config


EBUR128_SAMPLE = """
[Parsed_ebur128_0] t: 1.0 TARGET:-23 LUFS M: -20.0 S: -20.0 I: -20.0 LUFS
Summary:

  Integrated loudness:
    I:         -16.1 LUFS
    Threshold: -26.1 LUFS

  Loudness range:
    LRA:         2.3 LU

  True peak:
    Peak:      -1.8 dBFS
"""


class FakeRunner:
    """Capture subprocess calls and return scripted results."""

    def __init__(self, result=None, *, create_output=False):
        self.calls = []
        self.result = result
        self.create_output = create_output

    def __call__(self, args, **kwargs):
        self.calls.append((args, kwargs))
        if self.create_output:
            Path(args[-1]).write_bytes(b"encoded")
        return self.result


class AudioToolsTest(unittest.TestCase):
    """Verify tool checks, probing, parsing, and rendering commands."""

    def test_check_audio_tools_reports_missing_executables(self) -> None:
        """Missing ffmpeg/ffprobe produce an actionable error."""
        with mock.patch("audio.shutil.which", return_value=None):
            with self.assertRaisesRegex(audio.AudioError, "ffmpeg"):
                audio.check_audio_tools()
        with mock.patch(
            "audio.shutil.which",
            side_effect=lambda name: "ffmpeg" if name == "ffmpeg" else None,
        ):
            with self.assertRaisesRegex(audio.AudioError, "ffprobe"):
                audio.check_audio_tools()
        with mock.patch("audio.shutil.which", return_value="found"):
            audio.check_audio_tools()

    def test_parse_ebur128_extracts_summary_values(self) -> None:
        """Integrated loudness and true peak parse from ffmpeg output."""
        loudness = audio.parse_ebur128(EBUR128_SAMPLE)
        self.assertAlmostEqual(loudness.lufs, -16.1)
        self.assertAlmostEqual(loudness.dbtp, -1.8)

    def test_parse_ebur128_rejects_missing_or_infinite(self) -> None:
        """Missing summaries and non-finite measurements fail."""
        with self.assertRaises(audio.AudioError):
            audio.parse_ebur128("no summary here")
        silent = """
  Integrated loudness:
    I:         -inf LUFS
  True peak:
    Peak:      -inf dBFS
"""
        with self.assertRaises(audio.AudioError):
            audio.parse_ebur128(silent)

    def test_probe_audio_info_parses_decimal_duration(self) -> None:
        """ffprobe JSON is normalized to rounded milliseconds."""
        payload = {
            "streams": [
                {
                    "codec_name": "mp3",
                    "sample_rate": "44100",
                    "channels": 1,
                }
            ],
            "format": {"duration": "5.283292"},
        }
        runner = FakeRunner(
            subprocess.CompletedProcess(
                ["ffprobe"], 0, stdout=json.dumps(payload), stderr=""
            )
        )
        info = audio.probe_audio_info(
            Path("clip.mp3"), ffprobe="ffprobe", runner=runner
        )
        self.assertEqual(info.codec_name, "mp3")
        self.assertEqual(info.sample_rate, 44100)
        self.assertEqual(info.channels, 1)
        self.assertEqual(info.duration_ms, 5283)
        args = runner.calls[0][0]
        self.assertIn("-show_entries", args)
        self.assertEqual(args[-1], "clip.mp3")

    def test_probe_audio_info_failures(self) -> None:
        """Non-zero exits, invalid JSON, and empty streams fail clearly."""
        failing = FakeRunner(
            subprocess.CompletedProcess(
                ["ffprobe"], 1, stdout="", stderr="No such file"
            )
        )
        with self.assertRaisesRegex(audio.AudioError, "No such file"):
            audio.probe_audio_info(Path("x.mp3"), runner=failing)
        bad_json = FakeRunner(
            subprocess.CompletedProcess(
                ["ffprobe"], 0, stdout="not json", stderr=""
            )
        )
        with self.assertRaisesRegex(audio.AudioError, "invalid JSON"):
            audio.probe_audio_info(Path("x.mp3"), runner=bad_json)
        no_streams = FakeRunner(
            subprocess.CompletedProcess(
                ["ffprobe"],
                0,
                stdout=json.dumps({"streams": []}),
                stderr="",
            )
        )
        with self.assertRaisesRegex(audio.AudioError, "no audio stream"):
            audio.probe_audio_info(Path("x.mp3"), runner=no_streams)

    def test_measure_loudness_builds_concat_filter(self) -> None:
        """Multiple clips are decoded and concatenated in playback order."""
        runner = FakeRunner(
            subprocess.CompletedProcess(
                ["ffmpeg"], 0, stdout="", stderr=EBUR128_SAMPLE
            )
        )
        loudness = audio.measure_loudness(
            [Path("a.mp3"), Path("b.mp3")],
            runner=runner,
        )
        self.assertAlmostEqual(loudness.lufs, -16.1)
        args = runner.calls[0][0]
        self.assertEqual(args.count("-i"), 2)
        filter_graph = args[args.index("-filter_complex") + 1]
        self.assertIn("concat=n=2:v=0:a=1", filter_graph)
        self.assertIn("ebur128=peak=true", filter_graph)

    def test_measure_loudness_single_file_and_empty_input(self) -> None:
        """Single clips skip concat; empty lists fail."""
        runner = FakeRunner(
            subprocess.CompletedProcess(
                ["ffmpeg"], 0, stdout="", stderr=EBUR128_SAMPLE
            )
        )
        audio.measure_loudness([Path("a.mp3")], runner=runner)
        args = runner.calls[0][0]
        self.assertEqual(
            args[args.index("-filter_complex") + 1],
            "ebur128=peak=true",
        )
        with self.assertRaises(audio.AudioError):
            audio.measure_loudness([])

    def test_measure_loudness_reports_ffmpeg_failure(self) -> None:
        """A failing ffmpeg call raises AudioError with detail."""
        runner = FakeRunner(
            subprocess.CompletedProcess(
                ["ffmpeg"], 1, stdout="", stderr="filter error"
            )
        )
        with self.assertRaisesRegex(audio.AudioError, "filter error"):
            audio.measure_loudness([Path("a.mp3")], runner=runner)

    def test_render_clip_uses_uniform_gain_limiter_and_mp3_flags(self) -> None:
        """Encoding applies resample, gain, limiter, and 128k mono MP3."""
        with tempfile.TemporaryDirectory() as temp:
            out_path = Path(temp) / "out.mp3"
            raw_path = Path(temp) / "in.wav"
            raw_path.write_bytes(b"raw")
            runner = FakeRunner(
                subprocess.CompletedProcess(
                    ["ffmpeg"], 0, stdout="", stderr=""
                ),
                create_output=True,
            )
            audio.render_clip(
                raw_path,
                out_path,
                gain_db=4.5,
                ceiling_db=-2.0,
                runner=runner,
            )
            args = runner.calls[0][0]
            audio_filter = args[args.index("-af") + 1]
            self.assertIn("aresample=44100", audio_filter)
            self.assertIn("volume=4.50dB", audio_filter)
            self.assertIn("alimiter=limit=0.79433", audio_filter)
            self.assertIn("level=disabled", audio_filter)
            self.assertIn("libmp3lame", args)
            self.assertEqual(args[args.index("-b:a") + 1], "128k")
            self.assertEqual(args[args.index("-ar") + 1], "44100")
            self.assertEqual(args[args.index("-ac") + 1], "1")
            self.assertTrue(out_path.is_file())

    def test_render_clip_errors_when_no_output(self) -> None:
        """Zero-byte or missing output is rejected."""
        with tempfile.TemporaryDirectory() as temp:
            out_path = Path(temp) / "out.mp3"
            runner = FakeRunner(
                subprocess.CompletedProcess(
                    ["ffmpeg"], 0, stdout="", stderr=""
                )
            )
            with self.assertRaisesRegex(audio.AudioError, "no audio output"):
                audio.render_clip(Path("raw.wav"), out_path, 0.0, -2.0,
                                  runner=runner)

    def test_write_wav_round_trip(self) -> None:
        """Samples are clamped and written as mono 16-bit PCM."""
        import wave

        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "raw.wav"
            audio.write_wav(path, [0.0, 0.5, -0.5, 2.0, -2.0], 24000)
            with wave.open(str(path), "rb") as handle:
                self.assertEqual(handle.getnchannels(), 1)
                self.assertEqual(handle.getframerate(), 24000)
                self.assertEqual(handle.getsampwidth(), 2)
                self.assertEqual(handle.getnframes(), 5)

    def test_processor_wrappers_delegate(self) -> None:
        """AudioProcessor forwards configured tool names."""
        processor = audio.AudioProcessor(ffmpeg="ff", ffprobe="fp")
        self.assertEqual(processor.ffmpeg, "ff")
        self.assertEqual(processor.ffprobe, "fp")
        with mock.patch("audio.check_audio_tools") as checked:
            processor.check_tools()
        checked.assert_called_once_with("ff", "fp")


if __name__ == "__main__":
    unittest.main()
