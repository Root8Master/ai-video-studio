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


# =========================================================================
# Story Brief Schemas (Phase 3 Storytelling Pipeline)
# =========================================================================

from pydantic import field_validator, model_validator


class StoryBriefCreate(BaseModel):
    project_id: int
    production_id: int | None = None
    title: str = Field(default="", max_length=200, min_length=1)
    premise: str = Field(default="", max_length=2000, min_length=1)
    audience: str | None = None
    platform: str | None = None
    target_duration_seconds: int | None = Field(default=None, ge=1, le=3600)
    aspect_ratio: str | None = None
    language: str | None = None
    genre: str | None = None
    tone: str | None = None
    mood: str | None = None
    key_message: str | None = None
    narration_preferences: str | None = None
    dialogue_preferences: str | None = None
    user_constraints: str | None = None
    production_notes: str | None = None
    brief_json: str = Field(default="{}")
    asset_references: str = Field(default="[]")
    status: str = Field(default="draft", max_length=50)

    @field_validator("title", "premise")
    @classmethod
    def validate_not_whitespace_only(cls, v: str) -> str:
        """Strip whitespace and reject empty or whitespace-only values."""
        if v is None or v.strip() == "":
            raise ValueError("must not be empty or whitespace-only")
        return v.strip()


class StoryBriefOut(BaseModel):
    id: int
    project_id: int
    production_id: int | None
    title: str
    premise: str
    audience: str | None
    platform: str | None
    target_duration_seconds: int | None
    aspect_ratio: str | None
    language: str | None
    genre: str | None
    tone: str | None
    mood: str | None
    key_message: str | None
    narration_preferences: str | None
    dialogue_preferences: str | None
    user_constraints: str | None
    production_notes: str | None
    brief_json: str
    asset_references: str
    status: str
    version: int
    created_at: str
    updated_at: str


# =========================================================================
# Script Version Schemas (Phase 3 Storytelling Pipeline)
# =========================================================================

class ScriptBeat(BaseModel):
    beat: str
    title: str | None = None
    duration_seconds: float | None = None
    narration: str | None = None
    visual_intent: str | None = None
    emotional_intent: str | None = None
    transition_intent: str | None = None

    @field_validator("beat")
    @classmethod
    def validate_beat_not_empty(cls, v: str) -> str:
        """Reject empty or whitespace-only beat names."""
        if v is None or v.strip() == "":
            raise ValueError("beat must not be empty or whitespace-only")
        return v.strip()


class ScriptVersionCreate(BaseModel):
    project_id: int
    production_id: int | None = None
    story_brief_id: int | None = None
    title: str = Field(default="", max_length=200)
    beats: list[ScriptBeat] = Field(default_factory=list, min_length=1)
    narration_segments: list[dict] = Field(default_factory=list)
    dialogue_segments: list[dict] = Field(default_factory=list)
    total_estimated_seconds: float | None = Field(default=None, ge=0)
    target_duration_seconds: float | None = Field(default=None, ge=0)
    script_json: str = Field(default="{}")
    status: str = Field(default="draft", max_length=50)

    @model_validator(mode="after")
    def validate_beat_timing(self) -> "ScriptVersionCreate":
        """Reject invalid or inconsistent beat timing."""
        if self.target_duration_seconds is not None:
            total_beat_duration = sum(
                b.duration_seconds or 0 for b in self.beats if b.duration_seconds
            )
            if total_beat_duration > self.target_duration_seconds:
                raise ValueError(
                    f"Total beat duration ({total_beat_duration}s) exceeds "
                    f"target duration ({self.target_duration_seconds}s)"
                )
        return self


class ScriptVersionOut(BaseModel):
    id: int
    project_id: int
    production_id: int | None
    story_brief_id: int | None
    title: str
    version: int
    is_current: int
    beats_json: str
    narration_json: str
    dialogue_json: str
    total_estimated_seconds: float | None
    target_duration_seconds: float | None
    timing_valid: int
    script_json: str
    status: str
    created_at: str
    updated_at: str


# =========================================================================
# Style Bible Version Schemas (Phase 3 Storytelling Pipeline)
# =========================================================================

class StyleBibleVersionCreate(BaseModel):
    project_id: int
    production_id: int | None = None
    title: str = Field(default="", max_length=200)
    style_direction: str | None = None
    color_palette: list[str] = Field(default_factory=list)
    typography: dict = Field(default_factory=dict)
    background_rules: dict = Field(default_factory=dict)
    lighting_rules: dict = Field(default_factory=dict)
    composition_rules: dict = Field(default_factory=dict)
    character_design_rules: dict = Field(default_factory=dict)
    line_weight: str | None = None
    shape_language: str | None = None
    texture_detail_level: str | None = None
    motion_transition: dict = Field(default_factory=dict)
    consistency_rules: list[str] = Field(default_factory=list)
    exclusions: list[str] = Field(default_factory=list)
    reference_asset_ids: list[int] = Field(default_factory=list)
    bible_json: str = Field(default="{}")
    style_json: str = Field(default="{}")
    is_approved: bool = Field(default=False)


class StyleBibleVersionOut(BaseModel):
    id: int
    project_id: int
    production_id: int | None
    title: str
    version: int
    is_current: int
    is_approved: int
    style_direction: str | None
    color_palette_json: str
    typography_json: str
    background_rules_json: str
    lighting_rules_json: str
    composition_rules_json: str
    character_design_rules_json: str
    line_weight_json: str | None
    shape_language_json: str | None
    texture_detail_level: str | None
    motion_transition_json: str
    consistency_rules_json: str
    exclusions_json: str
    reference_asset_ids: str
    bible_json: str
    style_json: str
    created_at: str
    updated_at: str


# =========================================================================
# Character Definition Schemas (Phase 3 Storytelling Pipeline)
# =========================================================================

class CharacterDefinitionCreate(BaseModel):
    project_id: int
    production_id: int | None = None
    name: str = Field(min_length=1, max_length=100)
    description: str | None = None
    story_role: str | None = None
    visual_design: dict = Field(default_factory=dict)
    silhouette_rules: dict = Field(default_factory=dict)
    palette: list[str] = Field(default_factory=list)
    clothing_rules: dict = Field(default_factory=dict)
    accessory_rules: list[str] = Field(default_factory=list)
    expressions: list[str] = Field(default_factory=list)
    poses: list[str] = Field(default_factory=list)
    rig_component_refs: list[str] = Field(default_factory=list)
    asset_id: int | None = None
    status: str = Field(default="draft", max_length=50)


class CharacterDefinitionOut(BaseModel):
    id: int
    project_id: int
    production_id: int | None
    name: str
    description: str | None
    story_role: str | None
    visual_design_json: str
    silhouette_rules_json: str
    palette_json: str
    clothing_rules_json: str
    accessory_rules_json: str
    expressions_json: str
    poses_json: str
    rig_component_refs: str
    asset_id: int | None
    version: int
    is_current: int
    status: str
    created_at: str
    updated_at: str


# =========================================================================
# Storyboard Version Schemas (Phase 3 Storytelling Pipeline)
# =========================================================================

class StoryboardScene(BaseModel):
    scene_id: int
    order: int
    title: str
    narrative_purpose: str | None = None
    start_time_seconds: float | None = None
    duration_seconds: float | None = None
    narration: str | None = None
    dialogue: str | None = None
    character_refs: list[int] = Field(default_factory=list)
    character_expressions: dict = Field(default_factory=dict)
    character_poses: dict = Field(default_factory=dict)
    background_ref: int | None = None
    prop_refs: list[int] = Field(default_factory=list)
    shot_type: str | None = None
    framing: str | None = None
    camera_movement: str | None = None
    on_screen_text: str | None = None
    entry_transition: str | None = None
    exit_transition: str | None = None
    audio_cue: str | None = None
    visual_description: str | None = None
    production_notes: str | None = None


class StoryboardVersionCreate(BaseModel):
    project_id: int
    production_id: int | None = None
    story_brief_id: int | None = None
    script_version_id: int | None = None
    style_bible_version_id: int | None = None
    title: str = Field(default="", max_length=200)
    scenes: list[StoryboardScene] = Field(default_factory=list)
    total_duration_seconds: float | None = Field(default=None, ge=0)
    validation_status: str = Field(default="pending", max_length=50)
    validation_json: str = Field(default="{}")
    storyboard_json: str = Field(default="{}")
    status: str = Field(default="draft", max_length=50)


class StoryboardVersionOut(BaseModel):
    id: int
    project_id: int
    production_id: int | None
    story_brief_id: int | None
    script_version_id: int | None
    style_bible_version_id: int | None
    title: str
    version: int
    is_current: int
    is_approved: int
    scenes_json: str
    total_duration_seconds: float | None
    validation_status: str
    validation_json: str
    storyboard_json: str
    status: str
    created_at: str
    updated_at: str


# =========================================================================
# Storyboard Approval and Render Request Schemas (Phase 3)
# =========================================================================

class StoryboardApproveRequest(BaseModel):
    approved_by: str | None = None


class StoryboardRenderRequest(BaseModel):
    storyboard_version_id: int
    output_filename: str = Field(default="story_render.mp4", max_length=255)
    composition_id: str = Field(default="StoryComposition", max_length=100)
