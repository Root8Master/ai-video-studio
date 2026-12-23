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


# --- Creative Brief Schemas ---

class CreativeBriefCreate(BaseModel):
    project_id: int
    brief_json: str = Field(default="{}")
    status: str = Field(default="draft")


class CreativeBriefOut(BaseModel):
    id: int
    project_id: int
    brief_json: str
    status: str
    created_at: str
    updated_at: str


# --- Media Analysis Schemas ---

class MediaAnalysisCreate(BaseModel):
    project_id: int
    asset_id: int | None = None
    analysis_type: str


class MediaAnalysisOut(BaseModel):
    id: int
    project_id: int
    asset_id: int | None
    analysis_type: str
    analysis_json: str
    status: str
    error_message: str | None
    created_at: str
    updated_at: str


# --- Creative Concept Schemas ---

class CreativeConceptCreate(BaseModel):
    project_id: int
    concept_json: str
    version: int = Field(default=1)
    selected: bool = Field(default=False)


class CreativeConceptOut(BaseModel):
    id: int
    project_id: int
    concept_json: str
    version: int
    selected: bool
    created_at: str


# --- Storyboard Schemas ---

class StoryboardCreate(BaseModel):
    project_id: int
    storyboard_json: str = Field(default="{}")
    concept_id: int | None = None
    version: int = Field(default=1)
    status: str = Field(default="draft")
    total_duration: float | None = None
    change_summary: str | None = None


class StoryboardOut(BaseModel):
    id: int
    project_id: int
    concept_id: int | None
    version: int
    storyboard_json: str
    status: str
    total_duration: float | None
    created_at: str
    updated_at: str


class StoryboardSceneCreate(BaseModel):
    storyboard_id: int
    scene_order: int
    scene_json: str


class StoryboardSceneOut(BaseModel):
    id: int
    storyboard_id: int
    scene_order: int
    scene_json: str
    created_at: str
    updated_at: str


class StoryboardRevisionOut(BaseModel):
    id: int
    storyboard_id: int
    revision_number: int
    revision_json: str
    change_summary: str | None
    created_at: str


# --- Production Orchestrator Schemas (Phase 1) ---

class ProductionCreate(BaseModel):
    project_id: int
    title: str = Field(default="", max_length=200)
    description: str = Field(default="", max_length=2000)
    pipeline_type: str = Field(default="general", max_length=50)
    max_retries: int = Field(default=3, ge=0, le=10)


class ProductionOut(BaseModel):
    id: int
    project_id: int
    title: str
    description: str
    status: str
    current_stage: str
    pipeline_type: str
    approved_stages: str
    stage_versions: str
    inputs_json: str
    error_message: str | None
    retry_count: int
    max_retries: int
    created_at: str
    updated_at: str
    completed_at: str | None


class ProductionTransitionRequest(BaseModel):
    new_status: str
    approved: bool = Field(default=False)
    approval_gate: str | None = None
    error_message: str | None = None
    inputs_json: str = Field(default="{}")


class ProductionApprovalRequest(BaseModel):
    gate: str
    approved_by: str | None = None


class ProductionStageCreate(BaseModel):
    production_id: int
    stage_name: str
    stage_order: int
    status: str = Field(default="pending")
    version: int = Field(default=1)
    inputs_json: str = Field(default="{}")


class ProductionStageOut(BaseModel):
    id: int
    production_id: int
    stage_name: str
    stage_order: int
    status: str
    version: int
    inputs_json: str
    outputs_json: str
    error_message: str | None
    started_at: str | None
    completed_at: str | None
    approved_at: str | None
    approved_by: str | None
    created_at: str


# --- Render Job Schemas (Phase 2) ---

class RenderCreate(BaseModel):
    production_id: int | None = None
    composition_id: str = Field(default="DefaultComposition", max_length=100)
    output_filename: str = Field(default="output.mp4", max_length=255)
    max_retries: int = Field(default=3, ge=0, le=10)


class RenderOut(BaseModel):
    id: int
    production_id: int | None
    composition_id: str
    output_filename: str
    output_path: str | None
    status: str
    progress: int
    duration_seconds: float | None
    width: int | None
    height: int | None
    fps: float | None
    codec: str | None
    error_message: str | None
    retry_count: int
    max_retries: int
    created_at: str
    updated_at: str
    completed_at: str | None
