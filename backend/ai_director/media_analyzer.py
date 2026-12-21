"""Media Intelligence Engine (Phase 3B).

Analyzes existing Phase 2 media assets, reusing metadata, thumbnails,
proxies, scene detections and transcripts. Avoids unnecessary
reprocessing. Every observation is evidence-grounded with source
asset ID, timestamp interval, and confidence where available.
"""

import os
import json
import subprocess
from pathlib import Path
from typing import Any, Dict, List, Optional

from backend.db import (
    get_media_asset,
    list_media_assets,
    list_media_analyses,
    list_media_scenes,
    list_media_transcripts,
    create_media_analysis,
    update_media_analysis,
)

MEDIA_ROOT = Path(os.getenv("MEDIA_ROOT", "/app/data/media"))


def _run_command(cmd: list) -> tuple:
    result = subprocess.run(cmd, capture_output=True, text=True)
    return result.returncode, result.stdout, result.stderr


def _sample_frames(file_path: Path, count: int = 4) -> list:
    """Sample evenly-spaced frames from a video for visual analysis.

    Returns list of (timestamp_seconds, frame_path) tuples. Frames are
    written to the thumbnails directory as temporary analysis frames.
    """
    try:
        # Get duration
        rc, out, err = _run_command([
            "ffprobe", "-v", "quiet", "-print_format", "json",
            "-show_format", str(file_path),
        ])
        if rc != 0:
            return []
        data = json.loads(out)
        duration = float(data.get("format", {}).get("duration", 0) or 0)
        if duration <= 0:
            return []

        timestamps = [duration * (i + 1) / (count + 1) for i in range(count)]
        frames = []
        thumb_dir = MEDIA_ROOT / "thumbnails"
        thumb_dir.mkdir(parents=True, exist_ok=True)

        for idx, ts in enumerate(timestamps):
            frame_path = thumb_dir / f"{file_path.stem}_analysis_{idx}.jpg"
            rc, _, err = _run_command([
                "ffmpeg", "-y",
                "-ss", str(ts),
                "-i", str(file_path),
                "-vframes", "1",
                "-s", "320x240",
                "-q:v", "2",
                str(frame_path),
                "-loglevel", "quiet",
            ])
            if rc == 0 and frame_path.exists():
                frames.append((round(ts, 2), str(frame_path)))
        return frames
    except Exception:
        return []


def analyze_asset(asset: dict, provider_router) -> dict:
    """Analyze a single media asset, reusing existing Phase 2 data.

    Returns an analysis dict with evidence-grounded observations.
    """
    asset_id = asset["id"]
    filename = asset["filename"]
    mime_type = asset["mime_type"]
    file_path = MEDIA_ROOT / "uploads" / filename

    analysis: Dict[str, Any] = {
        "asset_id": asset_id,
        "filename": filename,
        "original_filename": asset["original_filename"],
        "mime_type": mime_type,
        "size_bytes": asset["size_bytes"],
        "duration_seconds": asset.get("duration_seconds"),
        "width": asset.get("width"),
        "height": asset.get("height"),
        "fps": asset.get("fps"),
        "codec": asset.get("codec"),
        "audio_codec": asset.get("audio_codec"),
        "status": asset.get("status", "uploaded"),
        "file_exists": file_path.exists() if file_path else False,
        "observations": [],
        "scenes": [],
        "transcript": None,
        "visual_frames": [],
        "audio_analysis": None,
        "missing_analysis": [],
    }

    # --- Reuse existing metadata ---
    if asset.get("duration_seconds") is None and mime_type.startswith(("video/", "audio/")):
        analysis["missing_analysis"].append("metadata")
    else:
        analysis["observations"].append({
            "source_asset_id": asset_id,
            "timestamp": None,
            "observation": f"Metadata available: {mime_type}, {asset.get('size_bytes')} bytes",
            "confidence": 1.0,
            "method": "phase2_metadata_extraction",
            "status": "verified",
        })

    # --- Reuse existing scenes ---
    scenes = list_media_scenes(asset_id)
    for scene in scenes:
        analysis["scenes"].append({
            "scene_id": scene["id"],
            "start_time": scene["start_time"],
            "end_time": scene["end_time"],
            "duration": round(scene["end_time"] - scene["start_time"], 2),
            "thumbnail_reference": f"/api/v1/media/{asset_id}/thumbnail",
            "processing_status": "completed",
            "descriptive_metadata": {
                "source_asset_id": asset_id,
                "start_time": scene["start_time"],
                "end_time": scene["end_time"],
            },
        })
        analysis["observations"].append({
            "source_asset_id": asset_id,
            "timestamp": scene["start_time"],
            "observation": f"Scene detected from {scene['start_time']}s to {scene['end_time']}s",
            "confidence": scene.get("score"),
            "method": "phase2_scene_detection",
            "status": "verified",
        })

    if not scenes and mime_type.startswith("video/"):
        analysis["missing_analysis"].append("scene_detection")

    # --- Reuse existing transcript ---
    transcripts = list_media_transcripts(asset_id)
    if transcripts:
        t = transcripts[0]  # most recent
        segments = []
        try:
            segments = json.loads(t.get("segments_json", "[]"))
        except Exception:
            segments = []
        analysis["transcript"] = {
            "language": t.get("language"),
            "full_text": t.get("full_text"),
            "segment_count": len(segments),
            "segments": segments[:5],  # preview only
        }
        analysis["observations"].append({
            "source_asset_id": asset_id,
            "timestamp": None,
            "observation": f"Transcript available: {t.get('language')} language, {len(segments)} segments",
            "confidence": 1.0,
            "method": "phase2_transcription",
            "status": "verified",
        })
    elif mime_type.startswith(("video/", "audio/")):
        analysis["missing_analysis"].append("transcription")
        analysis["audio_analysis"] = {
            "speech_detected": None,
            "music_detected": None,
            "environmental_sound": None,
            "silence_detected": None,
            "note": "Transcription unavailable - audio content not analyzed",
        }

    # --- Optional visual understanding on sampled frames ---
    if mime_type.startswith("video/") and file_path.exists():
        frames = _sample_frames(file_path, count=4)
        for ts, frame_path in frames:
            try:
                vision = provider_router.describe_frame(frame_path)
                analysis["visual_frames"].append({
                    "timestamp": ts,
                    "frame_path": frame_path,
                    "description": vision.description,
                    "objects": vision.objects,
                    "confidence": vision.confidence,
                    "provider": vision.provider,
                    "model": vision.model,
                })
                analysis["observations"].append({
                    "source_asset_id": asset_id,
                    "timestamp": ts,
                    "observation": vision.description,
                    "confidence": vision.confidence if vision.confidence else None,
                    "method": f"vision_{vision.provider}",
                    "status": "interpretation",
                })
            except Exception as e:
                analysis["visual_frames"].append({
                    "timestamp": ts,
                    "frame_path": frame_path,
                    "description": None,
                    "objects": [],
                    "confidence": 0.0,
                    "provider": "error",
                    "model": "",
                    "error": str(e),
                })
                analysis["observations"].append({
                    "source_asset_id": asset_id,
                    "timestamp": ts,
                    "observation": f"Visual analysis failed: {str(e)}",
                    "confidence": 0.0,
                    "method": "vision_error",
                    "status": "failed",
                })

    return analysis


def analyze_project_media(project_id: int, provider_router, force: bool = False) -> list:
    """Analyze all media assets in a project.

    Returns list of analysis results per asset.
    """
    assets = list_media_assets(project_id=project_id)
    results = []

    for asset in assets:
        asset_id = asset["id"]

        # Check if analysis already exists (skip unless force)
        if not force:
            existing = None
            for a in list_media_analyses(project_id):
                if a["asset_id"] == asset_id and a["analysis_type"] == "full":
                    existing = a
                    break
            if existing:
                try:
                    results.append(json.loads(existing["analysis_json"]))
                except Exception:
                    results.append({"asset_id": asset_id, "error": "cached analysis unreadable"})
                continue

        analysis = analyze_asset(asset, provider_router)

        # Determine overall status
        status = "completed"
        if analysis["missing_analysis"]:
            status = "partial"
        if not analysis["file_exists"]:
            status = "failed"

        # Upsert: update existing or create new
        analysis_id = None
        for a in list_media_analyses(project_id):
            if a["asset_id"] == asset_id and a["analysis_type"] == "full":
                analysis_id = a["id"]
                break

        if analysis_id:
            update_media_analysis(
                analysis_id,
                analysis_json=json.dumps(analysis),
                status=status,
            )
        else:
            analysis_id = create_media_analysis(
                project_id=project_id,
                asset_id=asset_id,
                analysis_type="full",
            )
            update_media_analysis(
                analysis_id,
                analysis_json=json.dumps(analysis),
                status=status,
            )

        results.append(analysis)

    return results
