import hashlib
import shutil
import tempfile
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
    get_media_asset,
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


# =========================================================================
# Render Jobs (Phase 2)
# =========================================================================


def _is_safe_output_filename(filename: str) -> bool:
    """Validate output_filename against path traversal.

    Rejects absolute paths, '..' components, and any path separators.
    Only a bare filename is allowed.
    """
    if not filename:
        return False
    if filename != os.path.basename(filename):
        return False
    if "/" in filename or "\\" in filename:
        return False
    if filename in (".", ".."):
        return False
    return True


@celery.task(name="studio.render.render_video", bind=True, max_retries=3)
def render_video(
    self,
    render_id: int,
    storyboard_version_id: int | None = None,
):
    """Render a video using Remotion + Chromium.

    Runs the Remotion CLI to render a composition to MP4, then validates
    the output with ffprobe and updates the render record.

    If storyboard_version_id is provided, renders the StoryboardComposition
    with the storyboard's scene data passed via --props JSON file.
    Otherwise renders DefaultComposition (Phase 2 baseline).
    """
    from backend.db import (
        get_render,
        get_render_with_storyboard,
        update_render,
        connect,
        get_storyboard_version,
    )
    import json
    import subprocess
    import os
    from pathlib import Path

    RENDERER_DIR = Path(os.getenv("RENDERER_DIR", "/app/renderer"))
    RENDERS_ROOT = Path(os.getenv("MEDIA_ROOT", "/app/data/media")) / "renders"

    try:
        render = get_render_with_storyboard(render_id)
        if not render:
            raise RuntimeError(f"Render {render_id} not found")

        output_filename = render["output_filename"]
        if not _is_safe_output_filename(output_filename):
            raise RuntimeError(
                f"Unsafe output filename: {output_filename!r}. "
                "Only a bare filename is allowed."
            )

        RENDERS_ROOT.mkdir(parents=True, exist_ok=True)

        output_path = RENDERS_ROOT / output_filename

        # Determine composition and entry point
        is_storyboard = storyboard_version_id is not None
        entry_point = RENDERER_DIR / "src" / "index.ts"
        comp_id = "StoryboardComposition" if is_storyboard else render["composition_id"]
        work_dir = Path(tempfile.mkdtemp(prefix=f"render-{render_id}-"))
        extra_args = []

        if is_storyboard:
            sb = get_storyboard_version(storyboard_version_id)
            if not sb:
                raise RuntimeError(f"Storyboard version {storyboard_version_id} not found")
            if sb["is_approved"] != 1:
                raise RuntimeError(f"Storyboard version {storyboard_version_id} is not approved")
            scenes = json.loads(sb["scenes_json"] or "[]")
            if not scenes:
                raise RuntimeError(f"Storyboard version {storyboard_version_id} has no scenes")

            # background_ref = media asset id. Copy image into a per-render public dir.
            public_dir = work_dir / "public"
            public_dir.mkdir()
            for i, scene in enumerate(scenes):
                scene.pop("image", None)
                asset = get_media_asset(scene["background_ref"]) if scene.get("background_ref") else None
                if asset and asset["mime_type"].startswith("image/"):
                    source = Path(os.getenv("MEDIA_ROOT", "/app/data/media")) / "uploads" / asset["filename"]
                    if not source.exists():
                        raise RuntimeError(f"Image file missing for asset {asset['id']}: {source}")
                    scene["image"] = f"{i}{source.suffix}"
                    shutil.copy(source, public_dir / scene["image"])

            props_file = work_dir / "props.json"
            props_file.write_text(json.dumps({"scenes": scenes}))
            extra_args = [f"--props={props_file}", f"--public-dir={public_dir}"]

        browser = os.getenv("CHROMIUM_EXECUTABLE_PATH")
        if browser:
            extra_args += [f"--browser-executable={browser}", "--chrome-mode=chrome-for-testing"]

        if not entry_point.exists():
            raise RuntimeError(f"Remotion entry point not found: {entry_point}")

        # Build the Remotion render command
        cmd = ["npx", "remotion", "render", str(entry_point), comp_id, str(output_path), *extra_args]

        # Run Remotion render
        result = subprocess.run(
            cmd,
            cwd=str(RENDERER_DIR),
            capture_output=True,
            text=True,
            timeout=600,
        )

        if result.returncode != 0:
            raise RuntimeError(f"Remotion render failed: {result.stderr}")

        if not output_path.exists():
            raise RuntimeError(f"Render output not found: {output_path}")

        # Validate output with ffprobe — must succeed before marking complete
        probe_cmd = [
            "ffprobe",
            "-v",
            "quiet",
            "-print_format",
            "json",
            "-show_format",
            "-show_streams",
            str(output_path),
        ]
        probe_result = subprocess.run(
            probe_cmd,
            capture_output=True,
            text=True,
            timeout=30,
        )

        if probe_result.returncode != 0:
            raise RuntimeError(
                f"FFprobe validation failed: {probe_result.stderr}"
            )

        probe_data = json.loads(probe_result.stdout)

        duration_seconds = None
        width = None
        height = None
        fps = None
        codec = None
        has_video_stream = False

        fmt = probe_data.get("format", {})
        if fmt.get("duration"):
            duration_seconds = float(fmt["duration"])
        for stream in probe_data.get("streams", []):
            if stream.get("codec_type") == "video":
                has_video_stream = True
                width = stream.get("width")
                height = stream.get("height")
                codec = stream.get("codec_name")
                if stream.get("r_frame_rate"):
                    parts = stream["r_frame_rate"].split("/")
                    if len(parts) == 2 and int(parts[1]) > 0:
                        fps = float(parts[0]) / float(parts[1])

        if not has_video_stream:
            raise RuntimeError(
                "FFprobe found no video stream in render output"
            )

        update_render(
            render_id,
            {
                "status": "completed",
                "progress": 100,
                "output_path": str(output_path),
                "duration_seconds": duration_seconds,
                "width": width,
                "height": height,
                "fps": fps,
                "codec": codec,
            },
            raw_fields=["completed_at = CURRENT_TIMESTAMP"],
        )

        return {
            "status": "completed",
            "render_id": render_id,
            "output_path": str(output_path),
            "duration_seconds": duration_seconds,
        }

    except subprocess.TimeoutExpired:
        retry_count = self.request.retries + 1
        if retry_count >= self.max_retries:
            with connect() as conn:
                conn.execute(
                    """
                    UPDATE renders SET status = 'failed', retry_count = ?,
                    error_message = ?, updated_at = CURRENT_TIMESTAMP
                    WHERE id = ?
                    """,
                    (retry_count, "Render timed out after 10 minutes", render_id),
                )
                conn.commit()
        else:
            raise self.retry(exc=subprocess.TimeoutExpired(), countdown=5 * retry_count)
    except Exception as e:
        # Use Celery's built-in retry mechanism
        retry_count = self.request.retries + 1
        max_retries = self.max_retries
        if retry_count >= max_retries:
            # All retries exhausted — mark as failed
            with connect() as conn:
                conn.execute(
                    """
                    UPDATE renders SET status = 'failed', retry_count = ?,
                    error_message = ?, updated_at = CURRENT_TIMESTAMP
                    WHERE id = ?
                    """,
                    (retry_count, str(e), render_id),
                )
                conn.commit()
        else:
            # Retry via Celery
            raise self.retry(exc=e, countdown=5 * retry_count)


# =========================================================================
# Production Orchestrator Tasks (Phase 1)
# =========================================================================


@celery.task(name="studio.production.transition")
def production_transition(
    production_id: int,
    new_status: str,
    approved: bool = False,
    approval_gate: str | None = None,
    error_message: str | None = None,
    inputs_json: str | None = None,
):
    """Asynchronously handle a production state transition."""
    from backend.db import (
        transition_production,
        get_production,
        list_production_stages,
        create_production_stage,
        update_production,
    )
    import json

    try:
        result = transition_production(
            production_id=production_id,
            new_status=new_status,
            approved=approved,
            approval_gate=approval_gate,
            error_message=error_message,
            inputs_json=inputs_json,
        )
        if result is None:
            raise RuntimeError(f"Production {production_id} not found")

        # Ensure a stage record exists for the new status
        production = get_production(production_id)
        if production:
            stages = list_production_stages(production_id)
            stage_orders = {
                "CREATED": 0, "RESEARCHING": 1, "STYLE_READY": 2, "SCRIPT_READY": 3,
                "STORYBOARD_READY": 4, "ASSETS_READY": 5, "BUILDING": 6,
                "DRAFT_READY": 7, "REVISING": 8, "FINAL_RENDERING": 9, "COMPLETED": 10,
            }
            order = stage_orders.get(new_status, 0)
            existing = [
                s for s in stages
                if s["stage_name"] == new_status and s["status"] != "completed"
            ]
            if not existing:
                create_production_stage(
                    production_id=production_id,
                    stage_name=new_status,
                    stage_order=order,
                    status="in_progress",
                    inputs_json=inputs_json or "{}",
                )

        return {
            "status": "completed",
            "production_id": production_id,
            "new_status": new_status,
        }

    except Exception as e:
        # Mark production as failed on unexpected error
        try:
            update_production(
                production_id,
                {"status": "FAILED", "error_message": str(e)},
            )
        except Exception:
            pass
        raise


@celery.task(name="studio.production.retry_stage")
def retry_production_stage(production_id: int, stage_name: str):
    """Retry a failed production stage.

    Resets the named stage to pending and transitions the production
    back to that stage, preserving approved upstream work.
    """
    from backend.db import (
        get_production,
        update_production,
        list_production_stages,
        update_production_stage,
    )

    try:
        production = get_production(production_id)
        if not production:
            raise RuntimeError(f"Production {production_id} not found")

        # Reset the failed stage to pending
        stages = list_production_stages(production_id)
        for s in stages:
            if s["stage_name"] == stage_name:
                update_production_stage(
                    s["id"],
                    {"status": "pending", "error_message": None},
                )

        # Transition production back to the stage for retry
        update_production(
            production_id,
            {
                "status": stage_name,
                "current_stage": stage_name,
                "error_message": None,
            },
        )

        return {
            "status": "completed",
            "production_id": production_id,
            "retried_stage": stage_name,
        }
    except Exception as e:
        raise