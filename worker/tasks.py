import hashlib
import subprocess
import json
import os
import sys
from pathlib import Path

sys.path.insert(0, "/app")
from datetime import datetime

from worker.celery_app import celery

# Add app to path for imports
sys.path.insert(0, "/app")

from backend.db import (
    connect,
    update_media_asset,
    update_media_processing_job,
    create_media_scene,
    list_media_scenes,
    create_media_transcript,
)
from backend.schemas import (
    MediaProcessingJobOut,
)

MEDIA_ROOT = Path(os.getenv("MEDIA_ROOT", "/app/data/media"))


def _run_command(cmd: list[str]) -> tuple[int, str, str]:
    """Run a command and return (returncode, stdout, stderr)."""
    result = subprocess.run(cmd, capture_output=True, text=True)
    return result.returncode, result.stdout, result.stderr


def _get_video_metadata(file_path: str) -> dict:
    """Get video metadata using ffprobe."""
    cmd = [
        "ffprobe",
        "-v",
        "quiet",
        "-print_format",
        "json",
        "-show_format",
        "-show_streams",
        str(file_path),
    ]
    rc, stdout, stderr = _run_command(cmd)
    if rc != 0:
        raise RuntimeError(f"ffprobe failed: {stderr}")
    data = json.loads(stdout)

    info = {
        "duration_seconds": None,
        "width": None,
        "height": None,
        "fps": None,
        "codec": None,
        "audio_codec": None,
    }

    # Get format info
    fmt = data.get("format", {})
    if fmt.get("duration"):
        info["duration_seconds"] = float(fmt["duration"])

    # Get stream info
    for stream in data.get("streams", []):
        if stream.get("codec_type") == "video":
            info["width"] = stream.get("width")
            info["height"] = stream.get("height")
            info["codec"] = stream.get("codec_name")
            if stream.get("r_frame_rate"):
                parts = stream["r_frame_rate"].split("/")
                if len(parts) == 2 and int(parts[1]) > 0:
                    info["fps"] = float(parts[0]) / float(parts[1])
        elif stream.get("codec_type") == "audio":
            info["audio_codec"] = stream.get("codec_name")

    return info


@celery.task(name="studio.media.extract_metadata")
def extract_metadata(asset_id: int, job_id: int | None = None):
    """Extract metadata from a media file using ffprobe."""
    from backend.db import get_media_asset

    try:
        asset = get_media_asset(asset_id)
        if not asset:
            raise RuntimeError(f"Asset {asset_id} not found")

        file_path = MEDIA_ROOT / "uploads" / asset["filename"]
        if not file_path.exists():
            raise RuntimeError(f"Media file not found: {asset['filename']}")

        metadata = _get_video_metadata(str(file_path))

        update_media_asset(
            asset_id,
            {
                "duration_seconds": metadata["duration_seconds"],
                "width": metadata["width"],
                "height": metadata["height"],
                "fps": metadata["fps"],
                "codec": metadata["codec"],
                "audio_codec": metadata["audio_codec"],
                "status": "processed",
            },
        )

        if job_id is not None:
            update_media_processing_job(
                job_id,
                {"status": "completed", "progress": 100, "completed_at": datetime.now().isoformat()},
            )

        return {"status": "completed", "asset_id": asset_id, "metadata": metadata}

    except Exception as e:
        if job_id is not None:
            update_media_processing_job(
                job_id,
                {
                    "status": "failed",
                    "error_message": str(e),
                    "completed_at": datetime.now().isoformat(),
                },
            )
        raise


@celery.task(name="studio.media.generate_thumbnail")
def generate_thumbnail(asset_id: int, job_id: int | None = None):
    """Generate a thumbnail from a video file using ffmpeg."""
    from backend.db import get_media_asset

    try:
        asset = get_media_asset(asset_id)
        if not asset:
            raise RuntimeError(f"Asset {asset_id} not found")

        file_path = MEDIA_ROOT / "uploads" / asset["filename"]
        if not file_path.exists():
            raise RuntimeError(f"Media file not found: {asset['filename']}")

        thumb_path = MEDIA_ROOT / "thumbnails" / f"{asset['filename']}.jpg"
        thumb_path.parent.mkdir(parents=True, exist_ok=True)

        cmd = [
            "ffmpeg",
            "-y",
            "-i",
            str(file_path),
            "-ss",
            "00:00:01",
            "-vframes",
            "1",
            "-s",
            "320x240",
            "-q:v",
            "2",
            str(thumb_path),
            "-loglevel",
            "quiet",
        ]
        rc, stdout, stderr = _run_command(cmd)
        if rc != 0:
            raise RuntimeError(f"Thumbnail generation failed: {stderr}")

        if job_id is not None:
            update_media_processing_job(
                job_id,
                {
                    "status": "completed",
                    "progress": 100,
                    "completed_at": datetime.now().isoformat(),
                },
            )

        return {"status": "completed", "asset_id": asset_id, "thumbnail_path": str(thumb_path)}

    except Exception as e:
        if job_id is not None:
            update_media_processing_job(
                job_id,
                {
                    "status": "failed",
                    "error_message": str(e),
                    "completed_at": datetime.now().isoformat(),
                },
            )
        raise


@celery.task(name="studio.media.extract_audio")
def extract_audio(asset_id: int, job_id: int | None = None):
    """Extract audio from a video file using ffmpeg."""
    from backend.db import get_media_asset

    try:
        asset = get_media_asset(asset_id)
        if not asset:
            raise RuntimeError(f"Asset {asset_id} not found")

        file_path = MEDIA_ROOT / "uploads" / asset["filename"]
        if not file_path.exists():
            raise RuntimeError(f"Media file not found: {asset['filename']}")

        audio_path = MEDIA_ROOT / "audio" / f"{asset['filename']}.mp3"
        audio_path.parent.mkdir(parents=True, exist_ok=True)

        cmd = [
            "ffmpeg",
            "-y",
            "-i",
            str(file_path),
            "-vn",
            "-c:a",
            "libmp3lame",
            "-q:a",
            "2",
            str(audio_path),
            "-loglevel",
            "quiet",
        ]
        rc, stdout, stderr = _run_command(cmd)
        if rc != 0:
            raise RuntimeError(f"Audio extraction failed: {stderr}")

        if job_id is not None:
            update_media_processing_job(
                job_id,
                {
                    "status": "completed",
                    "progress": 100,
                    "completed_at": datetime.now().isoformat(),
                },
            )

        return {"status": "completed", "asset_id": asset_id, "audio_path": str(audio_path)}

    except Exception as e:
        if job_id is not None:
            update_media_processing_job(
                job_id,
                {
                    "status": "failed",
                    "error_message": str(e),
                    "completed_at": datetime.now().isoformat(),
                },
            )
        raise


@celery.task(name="studio.media.generate_proxy")
def generate_proxy(asset_id: int, job_id: int | None = None):
    """Generate a proxy (low-res) version of a video using ffmpeg."""
    from backend.db import get_media_asset

    try:
        asset = get_media_asset(asset_id)
        if not asset:
            raise RuntimeError(f"Asset {asset_id} not found")

        file_path = MEDIA_ROOT / "uploads" / asset["filename"]
        if not file_path.exists():
            raise RuntimeError(f"Media file not found: {asset['filename']}")

        proxy_path = MEDIA_ROOT / "proxies" / f"{asset['filename']}.mp4"
        proxy_path.parent.mkdir(parents=True, exist_ok=True)

        cmd = [
            "ffmpeg",
            "-y",
            "-i",
            str(file_path),
            "-c:v",
            "libx264",
            "-preset",
            "fast",
            "-crf",
            "28",
            "-s",
            "640x360",
            "-c:a",
            "aac",
            "-b:a",
            "128k",
            str(proxy_path),
            "-loglevel",
            "quiet",
        ]
        rc, stdout, stderr = _run_command(cmd)
        if rc != 0:
            raise RuntimeError(f"Proxy generation failed: {stderr}")

        if job_id is not None:
            update_media_processing_job(
                job_id,
                {
                    "status": "completed",
                    "progress": 100,
                    "completed_at": datetime.now().isoformat(),
                },
            )

        return {"status": "completed", "asset_id": asset_id, "proxy_path": str(proxy_path)}

    except Exception as e:
        if job_id is not None:
            update_media_processing_job(
                job_id,
                {
                    "status": "failed",
                    "error_message": str(e),
                    "completed_at": datetime.now().isoformat(),
                },
            )
        raise


@celery.task(name="studio.media.detect_scenes")
def detect_scenes(asset_id: int, job_id: int | None = None):
    """Detect scenes in a video using PySceneDetect (optional)."""
    from backend.db import get_media_asset

    try:
        asset = get_media_asset(asset_id)
        if not asset:
            raise RuntimeError(f"Asset {asset_id} not found")

        file_path = MEDIA_ROOT / "uploads" / asset["filename"]
        if not file_path.exists():
            raise RuntimeError(f"Media file not found: {asset['filename']}")

        try:
            from scenedetect import detect, ContentDetector
        except ImportError:
            raise RuntimeError("PySceneDetect not installed")

        scenes = detect(file_path, ContentDetector())

        scene_records = []
        for scene in scenes:
            start_time = scene[0].get_seconds()
            end_time = scene[1].get_seconds()
            scene_id = create_media_scene(
                asset_id=asset_id,
                start_time=start_time,
                end_time=end_time,
            )
            scene_records.append({"id": scene_id, "start_time": start_time, "end_time": end_time})

        if job_id is not None:
            update_media_processing_job(
                job_id,
                {
                    "status": "completed",
                    "progress": 100,
                    "completed_at": datetime.now().isoformat(),
                },
            )

        return {"status": "completed", "asset_id": asset_id, "scenes": scene_records}

    except Exception as e:
        if job_id is not None:
            update_media_processing_job(
                job_id,
                {
                    "status": "failed",
                    "error_message": str(e),
                    "completed_at": datetime.now().isoformat(),
                },
            )
        raise


@celery.task(name="studio.media.transcribe")
def transcribe(asset_id: int, job_id: int | None = None):
    """Transcribe audio from a video using faster-whisper (optional)."""
    from backend.db import get_media_asset

    try:
        asset = get_media_asset(asset_id)
        if not asset:
            raise RuntimeError(f"Asset {asset_id} not found")

        file_path = MEDIA_ROOT / "uploads" / asset["filename"]
        if not file_path.exists():
            raise RuntimeError(f"Media file not found: {asset['filename']}")

        try:
            from faster_whisper import WhisperModel
        except ImportError:
            raise RuntimeError("faster-whisper not installed")

        model = WhisperModel("base", device="cpu", compute_type="int8")
        segments, info = model.transcribe(str(file_path))

        segments_list = []
        full_text_parts = []
        for segment in segments:
            segments_list.append(
                {
                    "start": segment.start,
                    "end": segment.end,
                    "text": segment.text,
                }
            )
            full_text_parts.append(segment.text)

        full_text = " ".join(full_text_parts)

        segments_json = json.dumps(segments_list)

        create_media_transcript(
            asset_id=asset_id,
            language=info.language,
            segments_json=segments_json,
            full_text=full_text,
        )

        if job_id is not None:
            update_media_processing_job(
                job_id,
                {
                    "status": "completed",
                    "progress": 100,
                    "completed_at": datetime.now().isoformat(),
                },
            )

        return {"status": "completed", "asset_id": asset_id, "language": info.language}

    except Exception as e:
        if job_id is not None:
            update_media_processing_job(
                job_id,
                {
                    "status": "failed",
                    "error_message": str(e),
                    "completed_at": datetime.now().isoformat(),
                },
            )
        raise