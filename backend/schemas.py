from pydantic import BaseModel, Field
from typing import Optional, List


class ProjectCreate(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    description: str = Field(default="", max_length=2000)


class ProjectOut(BaseModel):
    id: int
    name: str
    description: str
    status: str
    created_at: str


class MediaAssetCreate(BaseModel):
    filename: str
    original_filename: str
    mime_type: str
    size_bytes: int
    sha256: str
    project_id: int | None = None


class MediaAssetOut(BaseModel):
    id: int
    filename: str
    original_filename: str
    mime_type: str
    size_bytes: int
    sha256: str
    project_id: int | None
    duration_seconds: float | None
    width: int | None
    height: int | None
    fps: float | None
    codec: str | None
    audio_codec: str | None
    status: str
    error_message: str | None
    created_at: str
    updated_at: str


class MediaUploadResponse(BaseModel):
    asset_id: int
    filename: str
    sha256: str
    size_bytes: int
    message: str


class MediaProcessingJobCreate(BaseModel):
    job_type: str
    max_retries: int = 3


class MediaProcessingJobOut(BaseModel):
    id: int
    asset_id: int
    job_type: str
    status: str
    progress: int
    output_path: str | None
    error_message: str | None
    retry_count: int
    max_retries: int
    created_at: str
    updated_at: str
    completed_at: str | None


class MediaSceneOut(BaseModel):
    id: int
    asset_id: int
    start_time: float
    end_time: float
    score: float | None
    created_at: str


class MediaTranscriptOut(BaseModel):
    id: int
    asset_id: int
    language: str
    segments_json: str
    full_text: str | None
    created_at: str


class MediaAssetList(BaseModel):
    assets: List[MediaAssetOut]
    total: int
