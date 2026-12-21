import os
import hashlib
import shutil
import uuid
from pathlib import Path
from typing import List
from fastapi import FastAPI, HTTPException, UploadFile, File, Form, Query
from fastapi.responses import FileResponse
from backend.db import (
    connect,
    init_db,
    create_media_asset,
    get_media_asset,
    get_media_asset_by_sha256,
    list_media_assets,
    update_media_asset,
    create_media_processing_job,
    get_media_processing_job,
    get_media_processing_jobs_by_asset,
    update_media_processing_job,
    create_media_scene,
    list_media_scenes,
    create_media_transcript,
    list_media_transcripts,
)
from worker.tasks import (
    extract_metadata,
    generate_thumbnail,
    extract_audio,
    generate_proxy,
    detect_scenes,
    transcribe,
)
from backend.schemas import (
    ProjectCreate,
    ProjectOut,
    MediaAssetCreate,
    MediaAssetOut,
    MediaUploadResponse,
    MediaProcessingJobCreate,
    MediaProcessingJobOut,
    MediaSceneOut,
    MediaTranscriptOut,
    MediaAssetList,
)
import magic

APP_VERSION = "0.2.0"
MEDIA_ROOT = Path(os.getenv("MEDIA_ROOT", "./data/media"))

ALLOWED_EXTENSIONS = {
    ".mp4", ".mov", ".avi", ".mkv", ".webm", ".flv", ".wmv",
    ".mp3", ".wav", ".aac", ".flac", ".ogg",
    ".jpg", ".jpeg", ".png", ".gif", ".webp",
}

ALLOWED_MIME_TYPES = {
    "video/mp4", "video/quicktime", "video/x-msvideo", "video/x-matroska",
    "video/webm", "video/x-flv", "video/x-ms-wmv",
    "audio/mpeg", "audio/wav", "audio/aac", "audio/flac", "audio/ogg",
    "image/jpeg", "image/png", "image/gif", "image/webp",
}

MAX_FILE_SIZE = 2 * 1024 * 1024 * 1024  # 2 GB

app = FastAPI(title="AI Video Studio API", version=APP_VERSION)


@app.on_event("startup")
def startup():
    init_db()
    for folder in ("uploads", "proxies", "thumbnails", "renders", "exports", "audio"):
        (MEDIA_ROOT / folder).mkdir(parents=True, exist_ok=True)


@app.get("/health")
def health():
    return {"status": "ok", "version": APP_VERSION}


@app.get("/api/v1/system")
def system_status():
    return {
        "app": "ai-video-studio",
        "version": APP_VERSION,
        "database": "sqlite",
        "media_root": str(MEDIA_ROOT),
        "media_root_exists": MEDIA_ROOT.exists(),
    }


@app.post("/api/v1/projects", status_code=201)
def create_project(body: ProjectCreate):
    with connect() as conn:
        cur = conn.execute(
            "INSERT INTO projects(name, description) VALUES (?, ?)",
            (body.name.strip(), body.description.strip()),
        )
        row = conn.execute("SELECT * FROM projects WHERE id = ?", (cur.lastrowid,)).fetchone()
        return dict(row)


@app.get("/api/v1/projects")
def list_projects():
    with connect() as conn:
        rows = conn.execute("SELECT * FROM projects ORDER BY id DESC").fetchall()
        return [dict(row) for row in rows]


@app.get("/api/v1/projects/{project_id}")
def get_project(project_id: int):
    with connect() as conn:
        row = conn.execute("SELECT * FROM projects WHERE id = ?", (project_id,)).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Project not found")
        return dict(row)


def _validate_file(upload_file: UploadFile) -> None:
    """Validate file extension, MIME type, and size."""
    filename = upload_file.filename or ""
    ext = Path(filename).suffix.lower()

    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"File extension '{ext}' is not allowed. Allowed: {sorted(ALLOWED_EXTENSIONS)}",
        )

    # Read first chunk to detect MIME type from content
    chunk = upload_file.file.read(8192)
    upload_file.file.seek(0)

    detected_mime = magic.from_buffer(chunk, mime=True)

    if detected_mime not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=400,
            detail=f"MIME type '{detected_mime}' is not allowed.",
        )

    # Cross-check extension matches MIME type category
    ext_mime_map = {
        ".mp4": "video/mp4",
        ".mov": "video/quicktime",
        ".avi": "video/x-msvideo",
        ".mkv": "video/x-matroska",
        ".webm": "video/webm",
        ".flv": "video/x-flv",
        ".wmv": "video/x-ms-wmv",
        ".mp3": "audio/mpeg",
        ".wav": "audio/wav",
        ".aac": "audio/aac",
        ".flac": "audio/flac",
        ".ogg": "audio/ogg",
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".png": "image/png",
        ".gif": "image/gif",
        ".webp": "image/webp",
    }
    expected_mime = ext_mime_map.get(ext)
    if expected_mime and detected_mime != expected_mime:
        raise HTTPException(
            status_code=400,
            detail=f"File content ({detected_mime}) does not match extension ({ext} expects {expected_mime}).",
        )


def _safe_filename(filename: str) -> str:
    """Generate a safe, unique filename."""
    safe = "".join(c if c.isalnum() or c in "._-" else "_" for c in filename)
    return f"{uuid.uuid4().hex[:8]}_{safe}"


def _compute_sha256(file_obj) -> str:
    """Compute SHA-256 hash of file content, returning to start afterward."""
    sha256 = hashlib.sha256()
    file_obj.seek(0)
    while True:
        chunk = file_obj.read(65536)
        if not chunk:
            break
        sha256.update(chunk)
    file_obj.seek(0)
    return sha256.hexdigest()


@app.post("/api/v1/media/upload", status_code=201, response_model=List[MediaUploadResponse])
async def upload_media(
    files: List[UploadFile] = File(...),
    project_id: int | None = Form(None),
):
    if not files:
        raise HTTPException(status_code=400, detail="No files provided")

    results: List[MediaUploadResponse] = []

    for upload_file in files:
        _validate_file(upload_file)

        filename = _safe_filename(upload_file.filename or "unknown")
        size_bytes = 0

        # Compute SHA-256 and size
        sha256 = _compute_sha256(upload_file.file)

        # Check for duplicate
        existing = get_media_asset_by_sha256(sha256)
        if existing:
            results.append(
                MediaUploadResponse(
                    asset_id=existing["id"],
                    filename=existing["filename"],
                    sha256=existing["sha256"],
                    size_bytes=existing["size_bytes"],
                    message="File already exists (duplicate SHA-256)",
                )
            )
            continue

        # Save file
        dest_path = MEDIA_ROOT / "uploads" / filename
        with open(dest_path, "wb") as f_out:
            upload_file.file.seek(0)
            while True:
                chunk = upload_file.file.read(65536)
                if not chunk:
                    break
                f_out.write(chunk)
                size_bytes += len(chunk)

        if size_bytes > MAX_FILE_SIZE:
            dest_path.unlink(missing_ok=True)
            raise HTTPException(
                status_code=413,
                detail=f"File too large: {size_bytes} bytes (max {MAX_FILE_SIZE})",
            )

        # Detect MIME type from saved file
        mime_type = magic.from_file(str(dest_path), mime=True)

        # Create asset record
        asset_id = create_media_asset(
            filename=filename,
            original_filename=upload_file.filename or "",
            mime_type=mime_type,
            size_bytes=size_bytes,
            sha256=sha256,
            project_id=project_id,
        )

        results.append(
            MediaUploadResponse(
                asset_id=asset_id,
                filename=filename,
                sha256=sha256,
                size_bytes=size_bytes,
                message="Uploaded successfully",
            )
        )

    return results


@app.get("/api/v1/media", response_model=MediaAssetList)
def list_media(
    project_id: int | None = Query(None),
    status: str | None = Query(None),
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
):
    assets = list_media_assets(project_id=project_id, status=status, limit=limit, offset=offset)
    return MediaAssetList(assets=assets, total=len(assets))


@app.get("/api/v1/media/{asset_id}", response_model=MediaAssetOut)
def get_media(asset_id: int):
    asset = get_media_asset(asset_id)
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")
    return asset


@app.post("/api/v1/media/{asset_id}/process", response_model=MediaProcessingJobOut)
def process_media(asset_id: int, body: MediaProcessingJobCreate):
    asset = get_media_asset(asset_id)
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")

    valid_job_types = {"metadata", "thumbnail", "proxy", "audio", "scene", "transcript"}
    if body.job_type not in valid_job_types:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid job type '{body.job_type}'. Valid: {sorted(valid_job_types)}",
        )

    job_id = create_media_processing_job(
        asset_id=asset_id,
        job_type=body.job_type,
        max_retries=body.max_retries,
    )

    # Dispatch the Celery task
    task_map = {
        "metadata": extract_metadata,
        "thumbnail": generate_thumbnail,
        "proxy": generate_proxy,
        "audio": extract_audio,
        "scene": detect_scenes,
        "transcript": transcribe,
    }
    task_func = task_map[body.job_type]
    task_func.delay(asset_id, job_id)

    job = get_media_processing_job(job_id)
    if not job:
        raise HTTPException(status_code=500, detail="Failed to create processing job")

    return job


@app.get("/api/v1/media/{asset_id}/processing", response_model=List[MediaProcessingJobOut])
def list_media_processing_jobs(asset_id: int):
    asset = get_media_asset(asset_id)
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")
    return get_media_processing_jobs_by_asset(asset_id)


@app.get("/api/v1/media/{asset_id}/scenes", response_model=List[MediaSceneOut])
def list_media_scenes_endpoint(asset_id: int):
    asset = get_media_asset(asset_id)
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")
    return list_media_scenes(asset_id)


@app.get("/api/v1/media/{asset_id}/transcripts", response_model=List[MediaTranscriptOut])
def list_media_transcripts_endpoint(asset_id: int):
    asset = get_media_asset(asset_id)
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")
    return list_media_transcripts(asset_id)


@app.get("/api/v1/media/{asset_id}/file")
def serve_media_file(asset_id: int):
    asset = get_media_asset(asset_id)
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")
    file_path = MEDIA_ROOT / "uploads" / asset["filename"]
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="Media file not found on disk")
    return FileResponse(path=str(file_path), filename=asset["original_filename"])


@app.get("/api/v1/media/{asset_id}/thumbnail")
def serve_thumbnail(asset_id: int):
    asset = get_media_asset(asset_id)
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")
    thumb_path = MEDIA_ROOT / "thumbnails" / f"{asset['filename']}.jpg"
    if not thumb_path.exists():
        raise HTTPException(status_code=404, detail="Thumbnail not generated yet")
    return FileResponse(path=str(thumb_path), filename=f"{asset['filename']}.jpg")


@app.get("/api/v1/media/{asset_id}/proxy")
def serve_proxy(asset_id: int):
    asset = get_media_asset(asset_id)
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")
    proxy_path = MEDIA_ROOT / "proxies" / f"{asset['filename']}.mp4"
    if not proxy_path.exists():
        raise HTTPException(status_code=404, detail="Proxy not generated yet")
    return FileResponse(path=str(proxy_path), filename=f"{asset['filename']}.mp4")


@app.get("/api/v1/media/{asset_id}/audio")
def serve_audio(asset_id: int):
    asset = get_media_asset(asset_id)
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")
    audio_path = MEDIA_ROOT / "audio" / f"{asset['filename']}.mp3"
    if not audio_path.exists():
        raise HTTPException(status_code=404, detail="Audio not extracted yet")
    return FileResponse(path=str(audio_path), filename=f"{asset['filename']}.mp3")