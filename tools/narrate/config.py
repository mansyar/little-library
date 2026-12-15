"""Configuration and pinned runtime/model details for the narration tool.

Heavy third-party runtime packages are intentionally not imported here so the
module (and its tests) depend only on the Python standard library.
"""

from pathlib import Path

TOOL_DIR = Path(__file__).resolve().parent
REPO_ROOT = TOOL_DIR.parents[1]

STORIES_DIR = REPO_ROOT / "stories"
PUBLIC_DIR = REPO_ROOT / "public"
AUDIO_DIR = PUBLIC_DIR / "audio"
DOCS_DIR = REPO_ROOT / "docs"
AUDITIONS_DIR = DOCS_DIR / "audio" / "auditions"
MODELS_DIR = TOOL_DIR / "models"
TMP_DIR = TOOL_DIR / "tmp"
DEFAULT_STORY_ID = "tortoise-and-hare"

# Kokoro model (official Hugging Face repository, Apache-2.0).
MODEL_ID = "hexgrad/Kokoro-82M"
MODEL_VERSION = "v1.0"
MODEL_REVISION = "f3ff3571791e39611d31c381e3a41a3af07b4987"
MODEL_LICENSE = "Apache-2.0"
MODEL_SOURCE = "https://huggingface.co/hexgrad/Kokoro-82M"

# Selected runtime: the reference `kokoro` PyPI package (0.9.4) requires
# Python <3.13, so this Windows Python 3.13 environment uses the pinned ONNX
# CPU runtime and the v1.0 ONNX weights published with its model-files release.
RUNTIME_PACKAGE = "kokoro-onnx"
RUNTIME_VERSION = "0.6.1"
ONNX_RUNTIME_PACKAGE = "onnxruntime"
ONNX_RUNTIME_VERSION = "1.32.0"
RUNTIME_LICENSE = "Apache-2.0"
RUNTIME_SOURCE = "https://github.com/thewh1teagle/kokoro-onnx"
RUNTIME_DISPLAY = (
    f"{RUNTIME_PACKAGE} {RUNTIME_VERSION} / "
    f"{ONNX_RUNTIME_PACKAGE} {ONNX_RUNTIME_VERSION}"
)

ONNX_MODEL_FILENAME = "kokoro-v1.0.onnx"
ONNX_MODEL_SHA256 = (
    "beb0d1848dee9a49da392cc3df26958d46"
    "cfa35d321edf434f52949153f0df3a"
)
VOICES_FILENAME = "voices-v1.0.bin"
VOICES_SHA256 = (
    "bca610b8308e8d99f32e6fe4197e7ec0"
    "1679264efed0cac9140fe9c29f1fbf7d"
)
MODEL_FILES_RELEASE = "model-files-v1.1"
MODEL_FILES_BASE_URL = (
    "https://github.com/thewh1teagle/kokoro-onnx/releases/download/"
    f"{MODEL_FILES_RELEASE}"
)
ONNX_MODEL_URL = f"{MODEL_FILES_BASE_URL}/{ONNX_MODEL_FILENAME}"
VOICES_URL = f"{MODEL_FILES_BASE_URL}/{VOICES_FILENAME}"
ONNX_MODEL_PATH = MODELS_DIR / ONNX_MODEL_FILENAME
VOICES_PATH = MODELS_DIR / VOICES_FILENAME

# Voice and synthesis defaults.
DEFAULT_VOICE = "af_heart"
AUDITION_VOICES = ("af_heart", "af_bella", "af_nicole")
DEFAULT_SPEED = 0.9
LANGUAGE = "en-US"
KOKORO_LANG = "en-us"
KOKORO_SAMPLE_RATE = 24000

# Audio output settings (mono 44.1 kHz MP3, 128 kbps).
MP3_SAMPLE_RATE = 44100
MP3_CHANNELS = 1
MP3_BITRATE = "128k"
MP3_CODEC = "mp3"
MP3_ENCODER = "libmp3lame"

# Story-level loudness targets and validation tolerances.
TARGET_LUFS = -16.0
LUFS_TOLERANCE = 1.0
TRUE_PEAK_MAX_DBTP = -1.5
LIMITER_CEILING_DB = -2.0
DURATION_TOLERANCE_MS = 10

# Audition excerpt source page and voice-name format.
AUDITION_EXCERPT_PAGE_ID = "page-1"
VOICE_PATTERN = "^[a-z]{2}_[a-z0-9_]+$"

PAGE_IDS = (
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

PAGE_HEADINGS = (
    "Cover",
    "Story Page 1",
    "Story Page 2",
    "Story Page 3",
    "Story Page 4",
    "Story Page 5",
    "Story Page 6",
    "Story Page 7",
    "Story Page 8",
    "End Page",
)


def story_dir(story_id: str = DEFAULT_STORY_ID) -> Path:
    """Return the directory for a story id."""
    return STORIES_DIR / story_id


def manuscript_path(story_id: str = DEFAULT_STORY_ID) -> Path:
    """Return the manuscript path for a story id."""
    return story_dir(story_id) / "manuscript.md"


def manifest_path(story_id: str = DEFAULT_STORY_ID) -> Path:
    """Return the narration manifest path for a story id."""
    return story_dir(story_id) / "narration.json"


def clip_dir(story_id: str = DEFAULT_STORY_ID) -> Path:
    """Return the shipped clip directory for a story id."""
    return AUDIO_DIR / story_id


def clip_relative_path(
    story_id: str, sentence_id: str
) -> str:
    """Return the manifest-relative clip path for a sentence."""
    return f"audio/{story_id}/{sentence_id}.mp3"


def audition_dir(story_id: str = DEFAULT_STORY_ID) -> Path:
    """Return the docs-only audition directory for a story id."""
    return AUDITIONS_DIR / story_id
