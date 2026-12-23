import os
import hashlib
import json
import shutil
import uuid
from pathlib import Path
from typing import Any, List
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
    create_creative_brief,
    get_creative_brief,
    update_creative_brief,
    create_media_analysis,
    get_media_analysis,
    update_media_analysis,
    list_media_analyses,
    create_creative_concept,
    get_creative_concept,
    list_creative_concepts,
    select_creative_concept,
    create_storyboard,
    get_storyboard,
    list_storyboards,
    update_storyboard,
    create_storyboard_scene,
    list_storyboard_scenes,
    update_storyboard_scene,
    create_storyboard_revision,
    list_storyboard_revisions,
    # Production Orchestrator (Phase 1)
    create_production,
    get_production,
    list_productions,
    update_production,
    transition_production,
    approve_stage,
    create_production_stage,
    get_production_stage,
    list_production_stages,
    update_production_stage,
    # Render Jobs (Phase 2)
    create_render,
    get_render,
    list_renders,
    update_render,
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
    CreativeBriefCreate,
    CreativeBriefOut,
    MediaAnalysisCreate,
    MediaAnalysisOut,
    CreativeConceptCreate,
    CreativeConceptOut,
    StoryboardCreate,
    StoryboardOut,
    StoryboardSceneCreate,
    StoryboardSceneOut,
    StoryboardRevisionOut,
    # Production Orchestrator (Phase 1)
    ProductionCreate,
    ProductionOut,
    ProductionTransitionRequest,
    ProductionApprovalRequest,
    ProductionStageCreate,
    ProductionStageOut,
    # Render Jobs (Phase 2)
    RenderCreate,
    RenderOut,
)
from backend.ai_director.provider_router import ProviderRouter
from backend.ai_director.media_analyzer import analyze_project_media
from backend.ai_director.brief_analyzer import analyze_brief
from backend.ai_director.concept_generator import generate_concepts
from backend.ai_director.storyboard_generator import generate_storyboard, persist_storyboard
from backend.ai_director.quality_controller import validate_storyboard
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


# =========================================================================
# Creative Brief APIs (Phase 3A)
# =========================================================================


@app.post("/api/v1/projects/{project_id}/brief", response_model=CreativeBriefOut, status_code=201)
def create_brief(project_id: int, body: CreativeBriefCreate):
    """Create or replace a creative brief for a project."""
    # Verify project exists
    project = get_project(project_id) if False else None
    with connect() as conn:
        row = conn.execute("SELECT * FROM projects WHERE id = ?", (project_id,)).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Project not found")

    existing = get_creative_brief(project_id)
    if existing:
        update_creative_brief(project_id, body.brief_json, body.status)
        brief = get_creative_brief(project_id)
        return brief

    brief_id = create_creative_brief(
        project_id=project_id,
        brief_json=body.brief_json,
        status=body.status,
    )
    brief = get_creative_brief(project_id)
    return brief


@app.get("/api/v1/projects/{project_id}/brief", response_model=CreativeBriefOut)
def get_brief(project_id: int):
    """Get the creative brief for a project."""
    brief = get_creative_brief(project_id)
    if not brief:
        raise HTTPException(status_code=404, detail="Brief not found for project")
    return brief


@app.put("/api/v1/projects/{project_id}/brief", response_model=CreativeBriefOut)
def update_brief(project_id: int, body: CreativeBriefCreate):
    """Update the creative brief for a project."""
    brief = get_creative_brief(project_id)
    if not brief:
        raise HTTPException(status_code=404, detail="Brief not found for project")
    update_creative_brief(project_id, body.brief_json, body.status)
    return get_creative_brief(project_id)


# =========================================================================
# Media Intelligence APIs (Phase 3B)
# =========================================================================

_router = ProviderRouter()


@app.post("/api/v1/projects/{project_id}/analyze", response_model=List[MediaAnalysisOut])
def analyze_project(project_id: int):
    """Analyze all media assets in a project (Phase 3B).

    Reuses existing Phase 2 metadata, scenes, transcripts. Runs optional
    visual analysis on sampled frames. Does not reprocess unnecessarily.
    """
    # Verify project exists
    with connect() as conn:
        row = conn.execute("SELECT * FROM projects WHERE id = ?", (project_id,)).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Project not found")

    results = analyze_project_media(project_id, _router, force=True)

    out = []
    for r in results:
        asset_id = r.get("asset_id")
        # Find or create the analysis record
        analyses = list_media_analyses(project_id)
        existing = None
        for a in analyses:
            if a["asset_id"] == asset_id and a["analysis_type"] == "full":
                existing = a
                break
        status = "completed" if not r.get("missing_analysis") else "partial"
        if existing:
            update_media_analysis(
                existing["id"],
                analysis_json=json.dumps(r),
                status=status,
            )
            existing["analysis_json"] = json.dumps(r)
            existing["status"] = status
            out.append(MediaAnalysisOut(**existing))
        else:
            aid = create_media_analysis(project_id, "full", asset_id)
            update_media_analysis(
                aid,
                analysis_json=json.dumps(r),
                status=status,
            )
            rec = get_media_analysis(aid)
            out.append(MediaAnalysisOut(**rec))

    return out


@app.get("/api/v1/projects/{project_id}/analysis", response_model=List[MediaAnalysisOut])
def get_project_analysis(project_id: int):
    """Get all media analyses for a project."""
    analyses = list_media_analyses(project_id)
    return [MediaAnalysisOut(**a) for a in analyses]


@app.get("/api/v1/media/{asset_id}/analysis", response_model=List[MediaAnalysisOut])
def get_asset_analysis(asset_id: int):
    """Get all analyses for a specific asset."""
    asset = get_media_asset(asset_id)
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")
    with connect() as conn:
        rows = conn.execute(
            "SELECT * FROM media_analyses WHERE asset_id = ? ORDER BY created_at DESC",
            (asset_id,),
        ).fetchall()
    return [MediaAnalysisOut(**dict(r)) for r in rows]


# =========================================================================
# Creative Concept APIs (Phase 3C)
# =========================================================================


@app.post("/api/v1/projects/{project_id}/brief/analyze")
def analyze_brief_endpoint(project_id: int):
    """Analyze the creative brief for a project (Phase 3C).

    Extracts structured intention and constraints from the brief JSON.
    """
    brief = get_creative_brief(project_id)
    if not brief:
        raise HTTPException(status_code=404, detail="Brief not found for project")

    result = analyze_brief(brief["brief_json"], _router)
    return result


@app.post("/api/v1/projects/{project_id}/concepts/generate", response_model=List[CreativeConceptOut])
def generate_concepts_endpoint(project_id: int):
    """Generate up to three creative concepts for a project (Phase 3C).

    Requires a creative brief and media analysis to exist first.
    """
    # Verify project exists
    with connect() as conn:
        row = conn.execute("SELECT * FROM projects WHERE id = ?", (project_id,)).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Project not found")

    # Get brief analysis
    brief = get_creative_brief(project_id)
    if not brief:
        raise HTTPException(status_code=400, detail="No creative brief found. Create a brief first.")

    brief_analysis = analyze_brief(brief["brief_json"], _router)

    # Get media inventory (all analyses for this project)
    analyses = list_media_analyses(project_id)
    media_inventory = []
    for a in analyses:
        try:
            aj = json.loads(a["analysis_json"])
            media_inventory.append(aj)
        except Exception:
            media_inventory.append({"asset_id": a["asset_id"], "error": "unreadable"})

    # Generate concepts
    concepts = generate_concepts(project_id, brief_analysis, media_inventory, _router)

    # Persist concepts (clear existing ones for this project first)
    with connect() as conn:
        conn.execute("DELETE FROM creative_concepts WHERE project_id = ?", (project_id,))
        conn.commit()

    out = []
    for c in concepts:
        cid = create_creative_concept(
            project_id=project_id,
            concept_json=json.dumps(c),
            version=c.get("version", 1),
            selected=False,
        )
        rec = get_creative_concept(cid)
        out.append(CreativeConceptOut(**rec))

    return out


@app.get("/api/v1/projects/{project_id}/concepts", response_model=List[CreativeConceptOut])
def list_concepts(project_id: int):
    """List all creative concepts for a project."""
    concepts = list_creative_concepts(project_id)
    return [CreativeConceptOut(**c) for c in concepts]


@app.get("/api/v1/concepts/{concept_id}", response_model=CreativeConceptOut)
def get_concept(concept_id: int):
    """Get a specific creative concept."""
    concept = get_creative_concept(concept_id)
    if not concept:
        raise HTTPException(status_code=404, detail="Concept not found")
    return CreativeConceptOut(**concept)


@app.post("/api/v1/concepts/{concept_id}/select", response_model=CreativeConceptOut)
def select_concept(concept_id: int):
    """Select a creative concept for development."""
    success = select_creative_concept(concept_id)
    if not success:
        raise HTTPException(status_code=404, detail="Concept not found")
    concept = get_creative_concept(concept_id)
    return CreativeConceptOut(**concept)


# =========================================================================
# Storyboard APIs (Phase 3D)
# =========================================================================


@app.post("/api/v1/projects/{project_id}/storyboards/generate", response_model=StoryboardOut)
def generate_storyboard_endpoint(project_id: int):
    """Generate a storyboard for a project (Phase 3D).

    Requires a selected concept. Uses actual timestamps from available
    footage. Never invents source timestamps.
    """
    with connect() as conn:
        row = conn.execute("SELECT * FROM projects WHERE id = ?", (project_id,)).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Project not found")

    # Get selected concept
    concepts = list_creative_concepts(project_id)
    selected = None
    for c in concepts:
        if c.get("selected"):
            selected = c
            break
    if not selected:
        raise HTTPException(status_code=400, detail="No selected concept. Select a concept first.")

    concept_json = _safe_json_loads(selected["concept_json"], {})

    # Get brief analysis
    brief = get_creative_brief(project_id)
    brief_analysis = analyze_brief(brief["brief_json"], _router) if brief else {}
    concept_json["_brief_duration"] = brief_analysis.get("duration_seconds", 30)

    # Get media inventory
    analyses = list_media_analyses(project_id)
    media_inventory = []
    for a in analyses:
        try:
            aj = json.loads(a["analysis_json"])
            media_inventory.append(aj)
        except Exception:
            media_inventory.append({"asset_id": a["asset_id"], "error": "unreadable"})

    # Generate storyboard
    storyboard = generate_storyboard(project_id, concept_json, media_inventory, _router)

    # Persist
    result = persist_storyboard(project_id, storyboard, concept_id=selected["id"])

    rec = result["storyboard"]
    return StoryboardOut(**rec)


@app.get("/api/v1/projects/{project_id}/storyboards", response_model=List[StoryboardOut])
def list_storyboards_endpoint(project_id: int):
    """List all storyboards for a project."""
    storyboards = list_storyboards(project_id)
    return [StoryboardOut(**s) for s in storyboards]


@app.get("/api/v1/storyboards/{storyboard_id}", response_model=StoryboardOut)
def get_storyboard_endpoint(storyboard_id: int):
    """Get a specific storyboard."""
    sb = get_storyboard(storyboard_id)
    if not sb:
        raise HTTPException(status_code=404, detail="Storyboard not found")
    return StoryboardOut(**sb)


@app.put("/api/v1/storyboards/{storyboard_id}", response_model=StoryboardOut)
def update_storyboard_endpoint(storyboard_id: int, body: StoryboardCreate, change_summary: str | None = None):
    """Update a storyboard (edit scenes, duration, etc.)."""
    sb = get_storyboard(storyboard_id)
    if not sb:
        raise HTTPException(status_code=404, detail="Storyboard not found")

    # Create a revision record before updating
    current_version = sb["version"]
    revisions = list_storyboard_revisions(storyboard_id)
    next_revision = len(revisions) + 1
    create_storyboard_revision(
        storyboard_id=storyboard_id,
        revision_number=next_revision,
        revision_json=sb["storyboard_json"],
        change_summary=change_summary or f"Update to version {current_version + 1}",
    )

    new_version = current_version + 1
    update_storyboard(
        storyboard_id,
        storyboard_json=body.storyboard_json,
        status=body.status,
        total_duration=body.total_duration,
        version=new_version,
    )
    return StoryboardOut(**get_storyboard(storyboard_id))


@app.get("/api/v1/storyboards/{storyboard_id}/revisions", response_model=List[StoryboardRevisionOut])
def list_storyboard_revisions_endpoint(storyboard_id: int):
    """List all revisions for a storyboard."""
    sb = get_storyboard(storyboard_id)
    if not sb:
        raise HTTPException(status_code=404, detail="Storyboard not found")
    revisions = list_storyboard_revisions(storyboard_id)
    return [StoryboardRevisionOut(**r) for r in revisions]


@app.post("/api/v1/storyboards/{storyboard_id}/validate")
def validate_storyboard_endpoint(storyboard_id: int):
    """Validate a storyboard (Phase 3D quality control)."""
    sb = get_storyboard(storyboard_id)
    if not sb:
        raise HTTPException(status_code=404, detail="Storyboard not found")

    storyboard_json = _safe_json_loads(sb["storyboard_json"], {})

    # Get brief for validation context
    brief = get_creative_brief(sb["project_id"])
    brief_analysis = analyze_brief(brief["brief_json"], _router) if brief else {}

    report = validate_storyboard(storyboard_json, brief_analysis)

    # Update storyboard status based on validation
    if report["overall"] == "fail":
        update_storyboard(storyboard_id, status="needs_revision")

    return report


@app.post("/api/v1/storyboards/{storyboard_id}/approve")
def approve_storyboard_endpoint(storyboard_id: int):
    """Approve a storyboard for Phase 4 handoff."""
    sb = get_storyboard(storyboard_id)
    if not sb:
        raise HTTPException(status_code=404, detail="Storyboard not found")

    # Validate before approving
    storyboard_json = _safe_json_loads(sb["storyboard_json"], {})
    brief = get_creative_brief(sb["project_id"])
    brief_analysis = analyze_brief(brief["brief_json"], _router) if brief else {}
    report = validate_storyboard(storyboard_json, brief_analysis)

    if report["overall"] == "fail":
        raise HTTPException(
            status_code=400,
            detail="Storyboard has validation failures. Fix issues before approval.",
        )

    update_storyboard(storyboard_id, status="approved")
    return {"storyboard_id": storyboard_id, "status": "approved", "validation": report}


@app.post("/api/v1/storyboards/{storyboard_id}/export")
def export_storyboard_endpoint(storyboard_id: int):
    """Export a storyboard using the Phase 4 handoff schema."""
    sb = get_storyboard(storyboard_id)
    if not sb:
        raise HTTPException(status_code=404, detail="Storyboard not found")

    if sb["status"] != "approved":
        raise HTTPException(
            status_code=400,
            detail="Storyboard must be approved before export",
        )

    storyboard_json = _safe_json_loads(sb["storyboard_json"], {})
    scenes = list_storyboard_scenes(storyboard_id)

    # Build Phase 4 handoff schema
    handoff = {
        "version": "1.0",
        "project_id": sb["project_id"],
        "storyboard_id": sb["id"],
        "storyboard_version": sb["version"],
        "platform": storyboard_json.get("concept", {}).get("platform", "Custom"),
        "target_duration_seconds": storyboard_json.get("target_duration_seconds", 0),
        "total_duration_seconds": storyboard_json.get("total_duration_seconds", 0),
        "selected_concept": storyboard_json.get("concept", {}),
        "approval_status": sb["status"],
        "scenes": [],
        "missing_footage": storyboard_json.get("missing_footage_summary", []),
        "timing_validation": storyboard_json.get("timing_validation", {}),
    }

    for scene_row in scenes:
        scene = _safe_json_loads(scene_row["scene_json"], {})
        handoff["scenes"].append({
            "scene_order": scene_row["scene_order"],
            "title": scene.get("title", ""),
            "narrative_purpose": scene.get("narrative_purpose", ""),
            "timeline_start_seconds": scene.get("timeline_start_seconds"),
            "timeline_end_seconds": scene.get("timeline_end_seconds"),
            "planned_duration_seconds": scene.get("planned_duration_seconds"),
            "source_asset_id": scene.get("source_asset_id"),
            "source_footage_start_seconds": scene.get("source_footage_start_seconds"),
            "source_footage_end_seconds": scene.get("source_footage_end_seconds"),
            "visual_description": scene.get("visual_description", ""),
            "shot_type": scene.get("shot_type", ""),
            "camera_movement": scene.get("camera_movement", ""),
            "transition": scene.get("transition", ""),
            "on_screen_text": scene.get("on_screen_text"),
            "narration": scene.get("narration"),
            "audio_direction": scene.get("audio_direction", ""),
            "asset_requirement_status": scene.get("asset_requirement_status", ""),
            "evidence_references": scene.get("evidence_references", []),
        })

    return handoff


# =========================================================================
# Production Orchestrator APIs (Phase 1)
# =========================================================================


@app.post("/api/v1/productions", status_code=201, response_model=ProductionOut)
def create_production_endpoint(body: ProductionCreate):
    """Create a new production record for a project."""
    with connect() as conn:
        row = conn.execute("SELECT * FROM projects WHERE id = ?", (body.project_id,)).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Project not found")

    pid = create_production(
        project_id=body.project_id,
        title=body.title,
        description=body.description,
        pipeline_type=body.pipeline_type,
        max_retries=body.max_retries,
    )
    rec = get_production(pid)
    return rec


@app.get("/api/v1/productions", response_model=List[ProductionOut])
def list_productions_endpoint(
    project_id: int | None = Query(None),
    status: str | None = Query(None),
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
):
    """List productions, optionally filtered by project or status."""
    return list_productions(project_id=project_id, status=status, limit=limit, offset=offset)


@app.get("/api/v1/productions/{production_id}", response_model=ProductionOut)
def get_production_endpoint(production_id: int):
    """Get a specific production."""
    rec = get_production(production_id)
    if not rec:
        raise HTTPException(status_code=404, detail="Production not found")
    return rec


@app.put("/api/v1/productions/{production_id}", response_model=ProductionOut)
def update_production_endpoint(production_id: int, body: ProductionCreate):
    """Update production metadata (title, description, pipeline_type)."""
    rec = get_production(production_id)
    if not rec:
        raise HTTPException(status_code=404, detail="Production not found")
    update_production(
        production_id,
        {
            "title": body.title,
            "description": body.description,
            "pipeline_type": body.pipeline_type,
        },
    )
    return get_production(production_id)


@app.post("/api/v1/productions/{production_id}/transition", response_model=ProductionOut)
def transition_production_endpoint(production_id: int, body: ProductionTransitionRequest):
    """Transition a production to a new state.

    Enforces the state machine and approval gates. Certain transitions
    require prior approval via the /approve endpoint.
    """
    try:
        rec = transition_production(
            production_id=production_id,
            new_status=body.new_status,
            approved=body.approved,
            approval_gate=body.approval_gate,
            error_message=body.error_message,
            inputs_json=body.inputs_json,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    if rec is None:
        raise HTTPException(status_code=404, detail="Production not found")
    return rec


@app.post("/api/v1/productions/{production_id}/approve", response_model=ProductionOut)
def approve_production_endpoint(production_id: int, body: ProductionApprovalRequest):
    """Record an approval gate for a production.

    Approved gates are required before advancing past certain stages
    (style profile, script, storyboard, draft review, final export).
    """
    rec = get_production(production_id)
    if not rec:
        raise HTTPException(status_code=404, detail="Production not found")

    success = approve_stage(production_id, body.gate, body.approved_by)
    if not success:
        raise HTTPException(status_code=500, detail="Failed to record approval")
    return get_production(production_id)


@app.post("/api/v1/productions/{production_id}/revise", response_model=ProductionOut)
def revise_production_endpoint(production_id: int):
    """Request a revision, moving the production to the REVISING state.

    Approved upstream work is preserved; only downstream stages are
    affected by the revision.
    """
    rec = get_production(production_id)
    if not rec:
        raise HTTPException(status_code=404, detail="Production not found")

    try:
        result = transition_production(
            production_id=production_id,
            new_status="REVISING",
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    if result is None:
        raise HTTPException(status_code=404, detail="Production not found")
    return result


@app.get("/api/v1/productions/{production_id}/stages", response_model=List[ProductionStageOut])
def list_production_stages_endpoint(production_id: int):
    """List all stage records for a production."""
    rec = get_production(production_id)
    if not rec:
        raise HTTPException(status_code=404, detail="Production not found")
    return list_production_stages(production_id)


@app.post("/api/v1/productions/{production_id}/stages", response_model=ProductionStageOut, status_code=201)
def create_production_stage_endpoint(production_id: int, body: ProductionStageCreate):
    """Create a stage record for a production.

    The URL production_id is authoritative. A body production_id that
    does not match the URL is rejected.
    """
    if body.production_id is not None and body.production_id != production_id:
        raise HTTPException(
            status_code=400,
            detail=(
                f"Body production_id ({body.production_id}) does not match "
                f"URL production_id ({production_id})"
            ),
        )

    rec = get_production(production_id)
    if not rec:
        raise HTTPException(status_code=404, detail="Production not found")

    sid = create_production_stage(
        production_id=production_id,
        stage_name=body.stage_name,
        stage_order=body.stage_order,
        status=body.status,
        version=body.version,
        inputs_json=body.inputs_json,
    )
    srec = get_production_stage(sid)
    return srec


# =========================================================================
# Render Job APIs (Phase 2)
# =========================================================================


@app.post("/api/v1/renders", status_code=201, response_model=RenderOut)
def create_render_endpoint(body: RenderCreate):
    """Create a render job and dispatch it to the Celery worker.

    The render task runs Remotion + Chromium to produce an MP4 file.
    """
    from worker.tasks import render_video

    if body.production_id is not None:
        production = get_production(body.production_id)
        if not production:
            raise HTTPException(status_code=404, detail="Production not found")

    rid = create_render(
        production_id=body.production_id,
        composition_id=body.composition_id,
        output_filename=body.output_filename,
        max_retries=body.max_retries,
    )

    # Dispatch the render task asynchronously
    render_video.delay(rid)

    rec = get_render(rid)
    return rec


@app.get("/api/v1/renders", response_model=List[RenderOut])
def list_renders_endpoint(
    production_id: int | None = Query(None),
    status: str | None = Query(None),
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
):
    """List render jobs, optionally filtered by production or status."""
    return list_renders(production_id=production_id, status=status, limit=limit, offset=offset)


@app.get("/api/v1/renders/{render_id}", response_model=RenderOut)
def get_render_endpoint(render_id: int):
    """Get a specific render job and its status."""
    rec = get_render(render_id)
    if not rec:
        raise HTTPException(status_code=404, detail="Render not found")
    return rec


@app.put("/api/v1/renders/{render_id}", response_model=RenderOut)
def update_render_endpoint(render_id: int, body: RenderCreate):
    """Update render job metadata (composition, output filename)."""
    rec = get_render(render_id)
    if not rec:
        raise HTTPException(status_code=404, detail="Render not found")
    update_render(
        render_id,
        {
            "composition_id": body.composition_id,
            "output_filename": body.output_filename,
        },
    )
    return get_render(render_id)


def _safe_json_loads(text: str, default: Any = None) -> Any:
    try:
        return json.loads(text)
    except Exception:
        return default