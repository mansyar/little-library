"""Deterministic local generator for story ambience and music beds.

Synthesis uses numpy only and is fully deterministic for a bed id: the
same recipes produce byte-identical sample arrays on every run. Encoding
to MP3 is a separate, CLI-only step that shells out to a local ``ffmpeg``
(plus ``ffprobe`` for measured durations when available). ffmpeg is a
local-only, GPLv3 build tool; it is never redistributed with the app and
the app runtime never invokes Python or ffmpeg. The generator tests
exercise synthesis and command construction only, so they never require
ffmpeg.

Run from the repository root:

    python tools/audio/generate.py --story tortoise-and-hare
    python tools/audio/generate.py --story tortoise-and-hare --check
"""

import argparse
from dataclasses import dataclass
import hashlib
import json
import math
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
from typing import Callable, Optional, Sequence
import wave

import numpy as np

SAMPLE_RATE = 44100
BITRATE_KBPS = 64
MAX_TOTAL_BYTES = 2_621_440  # 2.5 MiB of committed ambience/music audio.
PEAK_CEILING = 0.89
GENERATOR_NAME = "little-library-audio"
GENERATOR_VERSION = "1.0.0"
GENERATOR_LICENSE = "MIT"
SUPPORTED_STORY = "tortoise-and-hare"

EXPECTED_PAGE_IDS = (
    "cover",
    "page-1",
    "page-2",
    "page-3",
    "page-4",
    "page-5",
    "page-6",
    "page-7",
    "page-8",
    "end",
)


class AudioEncodeError(ValueError):
    """Raised when local ffmpeg/ffprobe encoding or probing fails."""


@dataclass(frozen=True)
class BedRecipe:
    """One synthesized ambience or music bed.

    Args:
        bed_id: Slug id; also the MP3 file name without extension.
        kind: Either ``"ambience"`` or ``"music"``.
        mood: Short manuscript soundscape description for the manifest.
        loop: Whether the bed is intended to loop seamlessly.
        duration_sec: Ambience length in seconds (music derives its
            length from ``tempo_bpm`` and ``bars`` instead).
        target_rms_db: Normalization target in dBFS RMS.
        breeze_cutoff_hz: Low-pass shape corner for generated breeze.
        lfo_hz: Slow breeze swell rate; rounded to whole cycles over
            the bed so the swell loops exactly.
        lfo_depth: Breeze swell depth in ``[0, 1]``.
        bird_count: Number of deterministic FM-glide chirps.
        bird_level: Chirp amplitude relative to the breeze.
        bird_freq_range_hz: Low/high chirp base frequencies.
        chirp_sec_range: Low/high chirp durations in seconds.
        tempo_bpm: Music tempo; one bar is four beats.
        bars: Number of bars in the music loop.
        chords: One tuple of MIDI notes per bar.
        melody: ``(midi, beat offset, beats)`` notes over the loop.
        pad_level: Pad chord amplitude.
        pluck_level: Melody amplitude.
        bass_level: Root-below-the-chord pad amplitude.
        resolve: Fade the final bed to quiet instead of looping it.
    """

    bed_id: str
    kind: str
    mood: str
    loop: bool
    duration_sec: float = 20.0
    target_rms_db: float = -26.0
    breeze_cutoff_hz: float = 500.0
    lfo_hz: float = 0.08
    lfo_depth: float = 0.45
    bird_count: int = 0
    bird_level: float = 0.5
    bird_freq_range_hz: tuple = (2400.0, 3400.0)
    chirp_sec_range: tuple = (0.18, 0.35)
    tempo_bpm: float = 76.0
    bars: int = 4
    chords: tuple = ()
    melody: tuple = ()
    pad_level: float = 0.5
    pluck_level: float = 0.5
    bass_level: float = 0.4
    resolve: bool = False


@dataclass(frozen=True)
class ViewRecipe:
    """Mapping from one story view to its ambience and music beds."""

    page_id: str
    ambience_id: str
    music_id: Optional[str]
    end_policy: str


# Chord voicings (MIDI): C, G, Am, F and friends around middle C.
_CHORD_C = (60, 64, 67)
_CHORD_G = (55, 59, 62)
_CHORD_AM = (57, 60, 64)
_CHORD_F = (53, 57, 60)

_MORNING_MELODY = (
    (76, 0, 1), (79, 1, 1), (81, 2, 2), (79, 4, 1), (76, 5, 1),
    (74, 6, 2), (72, 8, 2), (74, 10, 1), (76, 11, 1), (79, 12, 2),
    (76, 14, 2),
)
_PLAYFUL_MELODY = (
    (72, 0, 0.5), (76, 0.5, 0.5), (79, 1, 0.5), (76, 1.5, 0.5),
    (81, 2, 1), (79, 3, 1), (76, 4, 0.5), (79, 4.5, 0.5),
    (81, 5, 1), (84, 6, 1), (81, 8, 0.5), (79, 8.5, 0.5),
    (76, 9, 1), (74, 10, 1), (76, 12, 2), (79, 14, 2),
)
_SLEEPY_MELODY = (
    (69, 0, 4), (72, 4, 4), (74, 8, 4), (76, 12, 4),
)
_BOUNCY_MELODY = (
    (76, 0, 0.5), (74, 0.5, 0.5), (72, 1, 0.5), (74, 1.5, 0.5),
    (76, 2, 1), (79, 3, 1), (81, 4, 0.5), (79, 4.5, 0.5),
    (76, 5, 0.5), (74, 5.5, 0.5), (72, 6, 1), (74, 7, 1),
    (76, 8, 2), (74, 10, 1), (72, 11, 1), (74, 12, 2),
)
_CHEERFUL_MELODY = (
    (72, 0, 1), (76, 1, 1), (79, 2, 1), (84, 3, 1), (81, 4, 2),
    (79, 6, 1), (76, 7, 1), (79, 8, 2), (81, 10, 1), (84, 11, 1),
    (86, 12, 1), (84, 13, 1), (81, 14, 2),
)
_SLOWED_MELODY = (
    (76, 0, 2), (79, 4, 2), (81, 8, 4), (76, 12, 4),
)
_EVENING_MELODY = (
    (69, 0, 4), (72, 4, 4), (74, 8, 4), (72, 12, 4),
)

RECIPES = (
    BedRecipe(
        bed_id="morning-meadow",
        kind="ambience",
        mood="morning meadow breeze with soft bird chirps",
        loop=True,
        duration_sec=20.0,
        target_rms_db=-26.0,
        breeze_cutoff_hz=500.0,
        lfo_hz=0.08,
        lfo_depth=0.45,
        bird_count=7,
        bird_level=0.5,
        bird_freq_range_hz=(2400.0, 3400.0),
    ),
    BedRecipe(
        bed_id="playful-woodland",
        kind="ambience",
        mood="grass and woodland breeze, playful and settling",
        loop=True,
        duration_sec=20.0,
        target_rms_db=-26.0,
        breeze_cutoff_hz=650.0,
        lfo_hz=0.12,
        lfo_depth=0.5,
        bird_count=11,
        bird_level=0.55,
        bird_freq_range_hz=(2300.0, 3500.0),
    ),
    BedRecipe(
        bed_id="hushed-oak",
        kind="ambience",
        mood="hushed oak breeze, sleepy and still",
        loop=True,
        duration_sec=16.0,
        target_rms_db=-28.0,
        breeze_cutoff_hz=320.0,
        lfo_hz=0.06,
        lfo_depth=0.35,
        bird_count=2,
        bird_level=0.3,
        bird_freq_range_hz=(1800.0, 2600.0),
    ),
    BedRecipe(
        bed_id="quiet-distant-bird",
        kind="ambience",
        mood="very quiet breeze with a distant bird on long notes",
        loop=True,
        duration_sec=16.0,
        target_rms_db=-31.0,
        breeze_cutoff_hz=280.0,
        lfo_hz=0.05,
        lfo_depth=0.3,
        bird_count=2,
        bird_level=0.35,
        bird_freq_range_hz=(1700.0, 2400.0),
        chirp_sec_range=(0.4, 0.7),
    ),
    BedRecipe(
        bed_id="breezy-cheerful",
        kind="ambience",
        mood="breezy leaves with cheerful birdsong",
        loop=True,
        duration_sec=20.0,
        target_rms_db=-25.0,
        breeze_cutoff_hz=700.0,
        lfo_hz=0.14,
        lfo_depth=0.55,
        bird_count=12,
        bird_level=0.55,
        bird_freq_range_hz=(2300.0, 3600.0),
    ),
    BedRecipe(
        bed_id="soft-evening-breeze",
        kind="ambience",
        mood="soft evening breeze with a single distant bird",
        loop=True,
        duration_sec=20.0,
        target_rms_db=-27.0,
        breeze_cutoff_hz=420.0,
        lfo_hz=0.07,
        lfo_depth=0.4,
        bird_count=4,
        bird_level=0.35,
        bird_freq_range_hz=(2000.0, 2900.0),
    ),
    BedRecipe(
        bed_id="morning-melody",
        kind="music",
        mood="warm morning melody, gentle and unhurried",
        loop=True,
        target_rms_db=-22.0,
        tempo_bpm=76.0,
        chords=(_CHORD_C, _CHORD_G, _CHORD_AM, _CHORD_F),
        melody=_MORNING_MELODY,
        pad_level=0.5,
        pluck_level=0.5,
        bass_level=0.4,
    ),
    BedRecipe(
        bed_id="playful-pluck",
        kind="music",
        mood="light playful plucked figure settling to calm",
        loop=True,
        target_rms_db=-22.0,
        tempo_bpm=92.0,
        chords=(_CHORD_C, _CHORD_AM, _CHORD_F, _CHORD_G),
        melody=_PLAYFUL_MELODY,
        pad_level=0.35,
        pluck_level=0.7,
        bass_level=0.3,
    ),
    BedRecipe(
        bed_id="sleepy-long-notes",
        kind="music",
        mood="thin slow sleepy notes over long calm chords",
        loop=True,
        target_rms_db=-24.0,
        tempo_bpm=60.0,
        chords=(_CHORD_AM, _CHORD_F, _CHORD_C, _CHORD_G),
        melody=_SLEEPY_MELODY,
        pad_level=0.6,
        pluck_level=0.35,
        bass_level=0.35,
    ),
    BedRecipe(
        bed_id="bouncy-light",
        kind="music",
        mood="light bouncing rhythm, airy and unhurried",
        loop=True,
        target_rms_db=-22.0,
        tempo_bpm=96.0,
        chords=(_CHORD_C, _CHORD_G, _CHORD_AM, _CHORD_G),
        melody=_BOUNCY_MELODY,
        pad_level=0.3,
        pluck_level=0.65,
        bass_level=0.3,
    ),
    BedRecipe(
        bed_id="cheerful-full",
        kind="music",
        mood="fuller happy version of the morning theme",
        loop=True,
        target_rms_db=-22.0,
        tempo_bpm=88.0,
        chords=(_CHORD_C, _CHORD_F, _CHORD_G, _CHORD_C),
        melody=_CHEERFUL_MELODY,
        pad_level=0.65,
        pluck_level=0.6,
        bass_level=0.45,
    ),
    BedRecipe(
        bed_id="morning-melody-slowed",
        kind="music",
        mood="calm morning melody slowed to a relaxed close",
        loop=True,
        target_rms_db=-23.0,
        tempo_bpm=64.0,
        chords=(_CHORD_C, _CHORD_G, _CHORD_AM, _CHORD_F),
        melody=_SLOWED_MELODY,
        pad_level=0.5,
        pluck_level=0.45,
        bass_level=0.4,
    ),
    BedRecipe(
        bed_id="evening-resolve",
        kind="music",
        mood="evening resolution fading to quiet",
        loop=False,
        target_rms_db=-22.0,
        tempo_bpm=60.0,
        chords=(_CHORD_AM, _CHORD_F, _CHORD_G, _CHORD_C),
        melody=_EVENING_MELODY,
        pad_level=0.55,
        pluck_level=0.4,
        bass_level=0.35,
        resolve=True,
    ),
)

VIEWS = (
    ViewRecipe("cover", "morning-meadow", "morning-melody", "loop"),
    ViewRecipe("page-1", "morning-meadow", "morning-melody", "loop"),
    ViewRecipe("page-2", "playful-woodland", "playful-pluck", "loop"),
    ViewRecipe("page-3", "playful-woodland", "playful-pluck", "loop"),
    ViewRecipe("page-4", "hushed-oak", "sleepy-long-notes", "loop"),
    ViewRecipe("page-5", "quiet-distant-bird", "sleepy-long-notes", "loop"),
    ViewRecipe("page-6", "breezy-cheerful", "bouncy-light", "loop"),
    ViewRecipe("page-7", "breezy-cheerful", "cheerful-full", "loop"),
    ViewRecipe("page-8", "soft-evening-breeze", "morning-melody-slowed",
               "loop"),
    ViewRecipe("end", "soft-evening-breeze", "evening-resolve",
               "fade-to-quiet"),
)

Runner = Callable[..., subprocess.CompletedProcess]


def seed_for_bed(bed_id: str) -> int:
    """Derive a stable RNG seed from a bed id.

    Args:
        bed_id: Bed slug whose recipe is being synthesized.

    Returns:
        A non-negative integer seed stable across runs and processes
        (SHA-256 based, never Python's salted ``hash``).
    """
    digest = hashlib.sha256(
        f"little-library-audio:{bed_id}".encode("utf-8")
    ).digest()
    return int.from_bytes(digest[:8], "big")


def recipe_duration_sec(recipe: BedRecipe) -> float:
    """Return the synthesized length of a bed in seconds.

    Args:
        recipe: Bed recipe to measure.

    Returns:
        Ambience ``duration_sec``, or bars of four beats at the music
        tempo for music beds.
    """
    if recipe.kind == "music":
        return recipe.bars * 4 * 60.0 / recipe.tempo_bpm
    return recipe.duration_sec


def clip_relpath(story_id: str, kind: str, bed_id: str) -> str:
    """Return the manifest clip path for a bed.

    Args:
        story_id: Story slug used as the audio directory.
        kind: ``"ambience"`` or ``"music"``.
        bed_id: Bed slug; also the file name without extension.

    Returns:
        Path relative to ``public/``, e.g.
        ``audio/tortoise-and-hare/ambience/morning-meadow.mp3``.
    """
    return f"audio/{story_id}/{kind}/{bed_id}.mp3"


def primary_page_for_bed(bed_id: str) -> str:
    """Return the first view page served by a bed.

    Args:
        bed_id: Bed slug referenced by one or more views.

    Returns:
        The ``pageId`` recorded as the bed's primary page.

    Raises:
        ValueError: If no view references the bed.
    """
    for view in VIEWS:
        if view.ambience_id == bed_id or view.music_id == bed_id:
            return view.page_id
    raise ValueError(f"bed '{bed_id}' is not referenced by any view")


def validate_recipes() -> None:
    """Check recipe and view tables for internal consistency.

    Raises:
        ValueError: On duplicate ids, bad references, wrong kinds,
            wrong page coverage, or malformed music recipes.
    """
    bed_ids = [recipe.bed_id for recipe in RECIPES]
    if len(set(bed_ids)) != len(bed_ids):
        raise ValueError("duplicate bed id in RECIPES")
    by_id = {recipe.bed_id: recipe for recipe in RECIPES}
    for recipe in RECIPES:
        if recipe.kind not in ("ambience", "music"):
            raise ValueError(f"bed '{recipe.bed_id}' has bad kind")
        if recipe.kind == "music" and len(recipe.chords) != recipe.bars:
            raise ValueError(
                f"music bed '{recipe.bed_id}' must define one chord per bar"
            )
        if recipe.loop == recipe.resolve and recipe.kind == "music":
            if recipe.resolve and recipe.loop:
                raise ValueError(
                    f"resolving bed '{recipe.bed_id}' must not loop"
                )
    page_ids = [view.page_id for view in VIEWS]
    if tuple(page_ids) != EXPECTED_PAGE_IDS:
        raise ValueError("views must cover expected pages in order")
    for view in VIEWS:
        ambience = by_id.get(view.ambience_id)
        if ambience is None or ambience.kind != "ambience":
            raise ValueError(
                f"view '{view.page_id}' references a missing ambience bed"
            )
        if view.music_id is not None:
            music = by_id.get(view.music_id)
            if music is None or music.kind != "music":
                raise ValueError(
                    f"view '{view.page_id}' references a missing music bed"
                )
        if view.page_id == "end":
            if view.end_policy != "fade-to-quiet":
                raise ValueError("end view must fade to quiet")
        elif view.end_policy != "loop":
            raise ValueError(f"view '{view.page_id}' must loop")


def measure_levels(samples: np.ndarray) -> tuple:
    """Measure RMS level and peak amplitude of mono samples.

    Args:
        samples: Mono float samples in ``[-1, 1]``.

    Returns:
        ``(rms_dbfs, peak_amplitude)`` tuple.
    """
    rms = float(np.sqrt(np.mean(np.square(samples)))) if samples.size else 0.0
    peak = float(np.max(np.abs(samples))) if samples.size else 0.0
    rms_db = 20.0 * math.log10(rms) if rms > 0 else float("-inf")
    return rms_db, peak


def normalize_to_rms(
    samples: np.ndarray,
    target_rms_db: float,
    peak_ceiling: float = PEAK_CEILING,
) -> np.ndarray:
    """Scale samples to an RMS target without exceeding a peak ceiling.

    Args:
        samples: Mono float samples to scale.
        target_rms_db: Desired RMS level in dBFS.
        peak_ceiling: Maximum allowed absolute peak after scaling.

    Returns:
        Scaled copy of the samples.

    Raises:
        ValueError: If the input is silent.
    """
    rms = float(np.sqrt(np.mean(np.square(samples)))) if samples.size else 0.0
    if rms <= 0:
        raise ValueError("cannot normalize silent samples")
    scaled = samples * (10.0 ** (target_rms_db / 20.0) / rms)
    peak = float(np.max(np.abs(scaled))) if scaled.size else 0.0
    if peak > peak_ceiling:
        scaled = scaled * (peak_ceiling / peak)
    return scaled


def _add_wrapped(
    out: np.ndarray, segment: np.ndarray, start: int, wrap: bool
) -> None:
    """Add a segment into ``out`` at ``start``, optionally wrapping."""
    if segment.size == 0:
        return
    if wrap:
        indices = (start + np.arange(segment.size)) % out.size
        np.add.at(out, indices, segment)
        return
    end = min(out.size, start + segment.size)
    if end > start:
        out[start:end] += segment[: end - start]


def _pad_segment(freq: float, dur_sec: float, sample_rate: int) -> np.ndarray:
    """Build one soft pad tone with raised-cosine attack and release."""
    count = max(1, int(round(dur_sec * sample_rate)))
    t = np.arange(count) / sample_rate
    envelope = np.ones(count)
    edge = max(1, int(round(0.3 * count)))
    ramp = 0.5 - 0.5 * np.cos(np.pi * np.arange(edge) / edge)
    envelope[:edge] = ramp
    envelope[-edge:] = ramp[::-1]
    tone = (
        np.sin(2 * np.pi * freq * t)
        + 0.35 * np.sin(4 * np.pi * freq * t)
        + 0.10 * np.sin(6 * np.pi * freq * t)
    )
    return envelope * tone / 1.45


def _pluck_segment(
    freq: float,
    dur_sec: float,
    sample_rate: int,
    sustain: bool,
) -> np.ndarray:
    """Build one plucked tone, or a sustained tone for long notes."""
    count = max(1, int(round(dur_sec * sample_rate)))
    t = np.arange(count) / sample_rate
    if sustain:
        envelope = np.ones(count)
        edge = max(1, int(round(0.15 * count)))
        ramp = 0.5 - 0.5 * np.cos(np.pi * np.arange(edge) / edge)
        envelope[:edge] = ramp
        envelope[-edge:] = ramp[::-1]
    else:
        tau = max(dur_sec / 3.5, 1.0 / sample_rate)
        envelope = np.exp(-t / tau)
        attack = max(1, int(round(0.003 * sample_rate)))
        envelope[:attack] *= np.linspace(0.0, 1.0, attack)
    tone = (
        np.sin(2 * np.pi * freq * t)
        + 0.4 * np.sin(4 * np.pi * freq * t)
        + 0.15 * np.sin(6 * np.pi * freq * t)
        + 0.05 * np.sin(8 * np.pi * freq * t)
    )
    return envelope * tone / 1.6


def _midi_freq(midi: int) -> float:
    """Return the frequency in Hz of a MIDI note number."""
    return 440.0 * (2.0 ** ((midi - 69) / 12.0))


def synthesize_ambience(
    recipe: BedRecipe, sample_rate: int = SAMPLE_RATE
) -> np.ndarray:
    """Synthesize one looping ambience bed (numpy only, deterministic).

    The breeze is Fourier-shaped noise: a random-phase spectrum with a
    low-pass shape inverse-transforms to an exactly periodic signal.
    The swell LFO uses a whole number of cycles per bed and every bird
    chirp starts and ends inside the bed with a zero envelope, so the
    finished loop has no seam discontinuity.

    Args:
        recipe: Ambience recipe to synthesize.
        sample_rate: Samples per second.

    Returns:
        Mono float samples normalized to the recipe RMS target.
    """
    duration = recipe.duration_sec
    count = int(round(duration * sample_rate))
    t = np.arange(count) / sample_rate
    rng = np.random.default_rng(seed_for_bed(recipe.bed_id))

    freqs = np.fft.rfftfreq(count, d=1.0 / sample_rate)
    # 1/f^2 amplitude decay keeps the periodic breeze smooth at the seam.
    shape = 1.0 / (1.0 + (freqs / recipe.breeze_cutoff_hz) ** 2)
    shape[0] = 0.0
    phases = rng.uniform(0.0, 2.0 * np.pi, size=freqs.size)
    spectrum = shape * np.exp(1j * phases)
    spectrum[0] = 0.0
    breeze = np.fft.irfft(spectrum, n=count)
    breeze_rms = float(np.sqrt(np.mean(np.square(breeze))))
    if breeze_rms > 0:
        breeze = breeze / breeze_rms

    cycles = max(1, int(round(duration * recipe.lfo_hz)))
    phase0 = float(rng.uniform(0.0, 2.0 * np.pi))
    swell = (1.0 - recipe.lfo_depth) + recipe.lfo_depth * (
        0.5 + 0.5 * np.sin(2 * np.pi * cycles * t / duration + phase0)
    )
    samples = breeze * swell

    margin_sec = 0.75
    low_hz, high_hz = recipe.bird_freq_range_hz
    chirp_low, chirp_high = recipe.chirp_sec_range
    for _ in range(recipe.bird_count):
        chirp_sec = float(rng.uniform(chirp_low, chirp_high))
        latest = duration - margin_sec - chirp_sec
        if latest <= margin_sec:
            continue
        start_sec = float(rng.uniform(margin_sec, latest))
        base_hz = float(rng.uniform(low_hz, high_hz))
        glide = float(rng.uniform(1.08, 1.35))
        chirp_count = int(round(chirp_sec * sample_rate))
        progress = np.arange(chirp_count) / max(chirp_count - 1, 1)
        envelope = np.sin(np.pi * progress) ** 2
        inst_freq = base_hz * (
            1.0 + (glide - 1.0) * np.sin(np.pi * progress)
        )
        phase = 2.0 * np.pi * np.cumsum(inst_freq) / sample_rate
        segment = recipe.bird_level * envelope * np.sin(phase)
        start = int(round(start_sec * sample_rate))
        _add_wrapped(samples, segment, start, wrap=False)

    return normalize_to_rms(samples, recipe.target_rms_db)


def synthesize_music(
    recipe: BedRecipe, sample_rate: int = SAMPLE_RATE
) -> np.ndarray:
    """Synthesize one music bed (numpy only, deterministic).

    Pad chords and melody notes are scheduled on the bar/beat grid.
    For looping beds every segment is added with wrap-around, so decays
    that cross the loop end re-enter at the head exactly as they would
    on a repeat: the loop is periodic by construction. A resolving bed
    is normalized first and then faded to quiet over its final 45%.

    Args:
        recipe: Music recipe to synthesize.
        sample_rate: Samples per second.

    Returns:
        Mono float samples normalized to the recipe RMS target.
    """
    beat_sec = 60.0 / recipe.tempo_bpm
    bar_sec = 4.0 * beat_sec
    count = int(round(recipe.bars * bar_sec * sample_rate))
    samples = np.zeros(count)
    wrap = recipe.loop

    for bar_index, chord in enumerate(recipe.chords):
        bar_start = int(round(bar_index * bar_sec * sample_rate))
        note_amp = recipe.pad_level * 0.34
        for midi in chord:
            segment = _pad_segment(
                _midi_freq(midi), bar_sec, sample_rate
            )
            _add_wrapped(samples, note_amp * segment, bar_start, wrap)
        bass = _pad_segment(
            _midi_freq(chord[0] - 12), bar_sec, sample_rate
        )
        _add_wrapped(
            samples, recipe.bass_level * 0.3 * bass, bar_start, wrap
        )

    for midi, beat_offset, beats in recipe.melody:
        sustain = beats >= 3
        note_sec = beats * beat_sec
        seg_sec = note_sec + (0.5 if sustain else 2.0) * beat_sec
        segment = _pluck_segment(
            _midi_freq(int(midi)), seg_sec, sample_rate, sustain
        )
        amp = recipe.pluck_level * (0.55 if sustain else 0.5)
        start = int(round(beat_offset * beat_sec * sample_rate))
        _add_wrapped(samples, amp * segment, start, wrap)

    normalized = normalize_to_rms(samples, recipe.target_rms_db)
    if recipe.resolve:
        fade_count = int(round(0.45 * normalized.size))
        window = 0.5 + 0.5 * np.cos(
            np.pi * np.linspace(0.0, 1.0, fade_count)
        )
        normalized[-fade_count:] *= window
    return normalized


def synthesize_bed(
    recipe: BedRecipe, sample_rate: int = SAMPLE_RATE
) -> np.ndarray:
    """Synthesize any bed recipe to mono float samples.

    Args:
        recipe: Bed recipe to synthesize.
        sample_rate: Samples per second.

    Returns:
        Mono float samples in ``[-0.89, 0.89]``.

    Raises:
        ValueError: If the recipe kind is not supported.
    """
    if recipe.kind == "ambience":
        return synthesize_ambience(recipe, sample_rate)
    if recipe.kind == "music":
        return synthesize_music(recipe, sample_rate)
    raise ValueError(f"unsupported bed kind '{recipe.kind}'")


@dataclass(frozen=True)
class BedEntry:
    """Measured manifest data for one encoded bed."""

    bed_id: str
    kind: str
    page_id: str
    clip: str
    duration_ms: int
    loop: bool
    mood: str


def build_manifest(
    entries: Sequence[BedEntry], story_id: str = SUPPORTED_STORY
) -> dict:
    """Build the story audio manifest dictionary from measured beds.

    Args:
        entries: Encoded beds with measured durations.
        story_id: Story slug recorded in the manifest.

    Returns:
        Manifest mapping with ``beds`` in recipe order and ``views``
        in canonical page order.
    """
    beds = [
        {
            "id": entry.bed_id,
            "pageId": entry.page_id,
            "kind": entry.kind,
            "clip": entry.clip,
            "durationMs": entry.duration_ms,
            "loop": entry.loop,
            "mood": entry.mood,
        }
        for entry in entries
    ]
    views = [
        {
            "pageId": view.page_id,
            "ambienceId": view.ambience_id,
            "musicId": view.music_id,
            "endPolicy": view.end_policy,
        }
        for view in VIEWS
    ]
    return {
        "schemaVersion": 1,
        "storyId": story_id,
        "generator": {
            "name": GENERATOR_NAME,
            "version": GENERATOR_VERSION,
            "license": GENERATOR_LICENSE,
            "sampleRate": SAMPLE_RATE,
            "format": "mp3",
            "bitrateKbps": BITRATE_KBPS,
        },
        "beds": beds,
        "views": views,
    }


def write_wav(
    path: Path, samples: np.ndarray, sample_rate: int = SAMPLE_RATE
) -> None:
    """Write mono float samples as a deterministic 16-bit PCM WAV.

    Args:
        path: Destination WAV path.
        samples: Mono float samples in ``[-1, 1]``.
        sample_rate: Samples per second.

    Raises:
        OSError: If the WAV cannot be written.
    """
    pcm = np.clip(samples, -1.0, 1.0)
    pcm16 = np.round(pcm * 32767.0).astype("<i2")
    with wave.open(str(path), "wb") as handle:
        handle.setnchannels(1)
        handle.setsampwidth(2)
        handle.setframerate(sample_rate)
        handle.writeframes(pcm16.tobytes())


def _run_tool(args: Sequence[str], runner: Runner) -> None:
    """Run an external tool, raising a clear error on failure.

    Args:
        args: Command and arguments.
        runner: Subprocess runner (injectable for tests).

    Raises:
        AudioEncodeError: If the tool is missing or exits non-zero.
    """
    try:
        result = runner(
            list(args), capture_output=True, text=True, check=False
        )
    except FileNotFoundError as exc:
        raise AudioEncodeError(
            f"cannot run '{args[0]}': executable not found on PATH. "
            "Install ffmpeg/ffprobe locally and retry (local-only "
            "tools, never redistributed with the app)."
        ) from exc
    except OSError as exc:
        raise AudioEncodeError(f"cannot run '{args[0]}': {exc}") from exc
    if result.returncode != 0:
        detail = (result.stderr or result.stdout or "").strip()
        detail = " ".join(detail.split())[-400:] if detail else "no output"
        raise AudioEncodeError(
            f"{args[0]} failed (exit {result.returncode}): {detail}"
        )


def encode_mp3(
    samples: np.ndarray,
    out_path: Path,
    sample_rate: int = SAMPLE_RATE,
    bitrate_kbps: int = BITRATE_KBPS,
    ffmpeg: str = "ffmpeg",
    runner: Runner = subprocess.run,
) -> None:
    """Encode mono samples to a compact MP3 with local ffmpeg.

    Metadata is stripped and encoder settings are fixed, so re-encoding
    the same samples with the same ffmpeg/libmp3lame build reproduces
    identical bytes. This step is CLI-only; synthesis tests never call
    a real ffmpeg.

    Args:
        samples: Mono float samples to encode.
        out_path: Destination MP3 path.
        sample_rate: Samples per second.
        bitrate_kbps: Constant MP3 bitrate in kilobits per second.
        ffmpeg: ffmpeg executable name or path.
        runner: Subprocess runner (injectable for tests).

    Raises:
        AudioEncodeError: If encoding fails or produces no output.
    """
    out_path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as temp_dir:
        wav_path = Path(temp_dir) / "bed.wav"
        write_wav(wav_path, samples, sample_rate)
        args = [
            ffmpeg,
            "-y",
            "-hide_banner",
            "-loglevel",
            "error",
            "-i",
            str(wav_path),
            "-ac",
            "1",
            "-ar",
            str(sample_rate),
            "-codec:a",
            "libmp3lame",
            "-b:a",
            f"{bitrate_kbps}k",
            "-map_metadata",
            "-1",
            str(out_path),
        ]
        _run_tool(args, runner)
    if not out_path.is_file() or out_path.stat().st_size == 0:
        raise AudioEncodeError(
            f"ffmpeg produced no audio output at {out_path}."
        )


def probe_duration_ms(
    path: Path,
    ffprobe: str = "ffprobe",
    runner: Optional[Runner] = None,
) -> Optional[int]:
    """Measure a clip duration in milliseconds with ffprobe.

    Args:
        path: Audio file to probe.
        ffprobe: ffprobe executable name or path.
        runner: Subprocess runner; injectable for tests. When omitted
            the real ``subprocess.run`` is used and a missing ffprobe
            yields ``None`` instead of an error.

    Returns:
        Rounded duration in milliseconds, or ``None`` when ffprobe is
        unavailable and no runner was injected.

    Raises:
        AudioEncodeError: If probing runs and fails or returns no
            usable duration.
    """
    if runner is None:
        if shutil.which(ffprobe) is None:
            return None
        runner = subprocess.run
    args = [
        ffprobe,
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "json",
        str(path),
    ]
    # Capture stdout through a small shim around the shared runner.
    captured = {}

    def capturing_runner(*call_args, **call_kwargs):
        result = runner(*call_args, **call_kwargs)
        captured["stdout"] = result.stdout or ""
        return result

    _run_tool(args, capturing_runner)
    try:
        payload = json.loads(captured.get("stdout", ""))
    except json.JSONDecodeError as exc:
        raise AudioEncodeError(
            f"ffprobe returned invalid JSON for {path}: {exc}"
        ) from exc
    duration_text = (payload.get("format") or {}).get("duration")
    try:
        duration_sec = float(duration_text)
    except (TypeError, ValueError) as exc:
        raise AudioEncodeError(
            f"ffprobe returned no duration for {path}."
        ) from exc
    if not math.isfinite(duration_sec) or duration_sec < 0:
        raise AudioEncodeError(f"ffprobe returned invalid duration for {path}.")
    return int(round(duration_sec * 1000.0))


def check_committed(
    story_id: str,
    public_dir: Path,
    manifest_path: Path,
    ffprobe: str = "ffprobe",
) -> list:
    """Verify committed beds match the manifest without rewriting.

    Args:
        story_id: Story slug whose manifest is checked.
        public_dir: ``public/`` directory clips are resolved under.
        manifest_path: Path to ``stories/<story>/audio.json``.
        ffprobe: ffprobe executable name or path.

    Returns:
        List of human-readable problems; empty when everything matches.
        Durations are compared only when ffprobe is available.
    """
    errors = []
    try:
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        return [f"cannot read manifest {manifest_path}: {exc}"]
    if manifest.get("storyId") != story_id:
        errors.append(f"manifest storyId is not '{story_id}'")
    total_bytes = 0
    for bed in manifest.get("beds", []):
        clip = str(bed.get("clip", ""))
        path = public_dir / clip
        if not path.is_file():
            errors.append(f"missing clip {path}")
            continue
        size = path.stat().st_size
        total_bytes += size
        if size == 0:
            errors.append(f"empty clip {path}")
            continue
        declared = bed.get("durationMs")
        measured = probe_duration_ms(path, ffprobe=ffprobe)
        if measured is not None and isinstance(declared, int):
            if abs(measured - declared) > 150:
                errors.append(
                    f"duration mismatch for {clip}: manifest "
                    f"{declared} ms, probed {measured} ms"
                )
    if total_bytes > MAX_TOTAL_BYTES:
        errors.append(
            f"total audio size {total_bytes} bytes exceeds the "
            f"{MAX_TOTAL_BYTES}-byte budget"
        )
    return errors


def generate(
    story_id: str,
    out_dir: Path,
    repo_root: Path,
    ffmpeg: str = "ffmpeg",
    ffprobe: str = "ffprobe",
) -> dict:
    """Synthesize, encode, and publish one story's beds and manifest.

    Args:
        story_id: Supported story slug (``tortoise-and-hare``).
        out_dir: Directory receiving ``ambience/`` and ``music/`` MP3s.
        repo_root: Repository root holding ``stories/<story>/``.
        ffmpeg: ffmpeg executable name or path.
        ffprobe: ffprobe executable name or path.

    Returns:
        The written manifest mapping.

    Raises:
        ValueError: If the story is unsupported or recipes are invalid.
        AudioEncodeError: If encoding or probing fails, or the total
            encoded size exceeds the committed-audio budget. On any
            failure previously published files are left intact.
    """
    if story_id != SUPPORTED_STORY:
        raise ValueError(
            f"unsupported story '{story_id}'; expected '{SUPPORTED_STORY}'"
        )
    validate_recipes()

    entries = []
    staged = []  # (temp_path, destination_path, entry)
    with tempfile.TemporaryDirectory() as temp_dir:
        temp_root = Path(temp_dir)
        for recipe in RECIPES:
            samples = synthesize_bed(recipe)
            rms_db, peak = measure_levels(samples)
            peak_db = 20.0 * math.log10(peak) if peak > 0 else float("-inf")
            print(
                f"{recipe.bed_id}: rms={rms_db:.2f} dBFS "
                f"(target {recipe.target_rms_db:.1f}) "
                f"peak={peak_db:.2f} dBFS"
            )
            temp_mp3 = temp_root / recipe.kind / f"{recipe.bed_id}.mp3"
            encode_mp3(samples, temp_mp3, ffmpeg=ffmpeg)
            probed = probe_duration_ms(temp_mp3, ffprobe=ffprobe)
            if probed is None:
                probed = int(
                    round(recipe_duration_sec(recipe) * 1000.0)
                )
                print(
                    f"warning: ffprobe unavailable; using nominal "
                    f"duration for {recipe.bed_id}",
                    file=sys.stderr,
                )
            clip = clip_relpath(story_id, recipe.kind, recipe.bed_id)
            entry = BedEntry(
                bed_id=recipe.bed_id,
                kind=recipe.kind,
                page_id=primary_page_for_bed(recipe.bed_id),
                clip=clip,
                duration_ms=probed,
                loop=recipe.loop,
                mood=recipe.mood,
            )
            entries.append(entry)
            staged.append(
                (temp_mp3, out_dir / recipe.kind / f"{recipe.bed_id}.mp3")
            )

        total_bytes = sum(src.stat().st_size for src, _ in staged)
        if total_bytes > MAX_TOTAL_BYTES:
            raise AudioEncodeError(
                f"generated audio is {total_bytes} bytes, over the "
                f"{MAX_TOTAL_BYTES}-byte budget; nothing was published"
            )

        for src, dest in staged:
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(src, dest)

        manifest = build_manifest(entries, story_id)
        manifest_path = repo_root / "stories" / story_id / "audio.json"
        manifest_path.parent.mkdir(parents=True, exist_ok=True)
        text = json.dumps(manifest, indent=2, ensure_ascii=False) + "\n"
        fd, tmp_name = tempfile.mkstemp(
            dir=str(manifest_path.parent), suffix=".tmp"
        )
        try:
            with os.fdopen(fd, "w", encoding="utf-8", newline="\n") as fh:
                fh.write(text)
            os.replace(tmp_name, manifest_path)
        except BaseException:
            if os.path.exists(tmp_name):
                os.unlink(tmp_name)
            raise

    for entry in entries:
        size = (out_dir / entry.clip.split("/", 2)[2]).stat().st_size
        print(
            f"wrote {entry.clip}: {size} bytes, "
            f"{entry.duration_ms} ms, loop={entry.loop}"
        )
    print(
        f"total: {total_bytes} bytes across {len(entries)} beds "
        f"(budget {MAX_TOTAL_BYTES})"
    )
    print(f"wrote {manifest_path}")
    return manifest


def main(argv: Optional[Sequence[str]] = None) -> int:
    """Run the audio generator CLI.

    Args:
        argv: Optional argument list; defaults to ``sys.argv``.

    Returns:
        Process exit code: 0 on success, 1 on any failure.
    """
    parser = argparse.ArgumentParser(
        description="Generate deterministic story ambience/music beds."
    )
    parser.add_argument(
        "--story",
        default=SUPPORTED_STORY,
        help=f"story slug (only '{SUPPORTED_STORY}' is supported)",
    )
    parser.add_argument(
        "--out",
        default=None,
        help="output directory (default public/audio/<story>)",
    )
    parser.add_argument(
        "--check",
        action="store_true",
        help="verify committed assets against the manifest",
    )
    args = parser.parse_args(argv)

    repo_root = Path(__file__).resolve().parents[2]
    story_id = args.story
    out_dir = (
        Path(args.out)
        if args.out
        else repo_root / "public" / "audio" / story_id
    )
    manifest_path = repo_root / "stories" / story_id / "audio.json"

    try:
        if args.check:
            errors = check_committed(
                story_id, repo_root / "public", manifest_path
            )
            if errors:
                for error in errors:
                    print(f"error: {error}", file=sys.stderr)
                return 1
            print(f"checked {story_id}: committed audio matches manifest")
            return 0
        generate(story_id, out_dir, repo_root)
        return 0
    except (AudioEncodeError, ValueError, OSError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
