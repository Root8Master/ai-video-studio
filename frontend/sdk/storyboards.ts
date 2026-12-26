import { request } from "./apiBase";

export interface StoryboardScene {
  scene_id: number;
  order: number;
  title: string;
  narrative_purpose?: string;
  start_time_seconds?: number;
  duration_seconds?: number;
  narration?: string;
  dialogue?: string;
  character_refs?: number[];
  character_expressions?: Record<string, string>;
  character_poses?: Record<string, string>;
  background_ref?: number | null;
  prop_refs?: number[];
  shot_type?: string | null;
  framing?: string | null;
  camera_movement?: string | null;
  on_screen_text?: string | null;
  entry_transition?: string | null;
  exit_transition?: string | null;
  audio_cue?: string | null;
  visual_description?: string | null;
  production_notes?: string | null;
}

export interface StoryboardVersion {
  id: number;
  project_id: number;
  production_id: number | null;
  story_brief_id: number | null;
  script_version_id: number | null;
  style_bible_version_id: number | null;
  title: string;
  version: number;
  is_current: number;
  is_approved: number;
  scenes_json: string;
  total_duration_seconds: number | null;
  validation_status: string;
  validation_json: string;
  storyboard_json: string;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface StoryboardVersionCreate {
  project_id: number;
  production_id?: number;
  story_brief_id?: number;
  script_version_id?: number;
  style_bible_version_id?: number;
  title?: string;
  scenes?: StoryboardScene[];
  total_duration_seconds?: number | null;
  validation_status?: string;
  validation_json?: string;
  storyboard_json?: string;
  status?: string;
}

export interface StoryboardApproveRequest {
  gate: string;
  approved_by?: string | null;
}

export interface StoryboardRenderRequest {
  storyboard_version_id: number;
  output_filename?: string;
  composition_id?: string;
}

export const storyboardApi = {
  list: (params?: { project_id?: number; production_id?: number }) =>
    request<StoryboardVersion[]>(
      "/api/v1/storyboard-versions?" + new URLSearchParams(params as Record<string, string>).toString()
    ),
  create: (body: StoryboardVersionCreate) =>
    request<StoryboardVersion>("/api/v1/storyboard-versions", { method: "POST", body: JSON.stringify(body) }),
  get: (id: number) => request<StoryboardVersion>(`/api/v1/storyboard-versions/${id}`),
  getCurrent: (project_id: number) =>
    request<StoryboardVersion>(`/api/v1/storyboard-versions/current?project_id=${project_id}`),
  getApproved: (project_id: number) =>
    request<StoryboardVersion>(`/api/v1/storyboard-versions/approved?project_id=${project_id}`),
  update: (id: number, body: StoryboardVersionCreate) =>
    request<StoryboardVersion>(`/api/v1/storyboard-versions/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  approve: (id: number, body: StoryboardApproveRequest) =>
    request<{ storyboard_version_id: number; is_approved: number; approved_by: string | null; message: string }>(
      `/api/v1/storyboard-versions/${id}/approve`,
      { method: "POST", body: JSON.stringify(body) }
    ),
  render: (body: StoryboardRenderRequest) =>
    request<any>(
      `/api/v1/storyboard-versions/${body.storyboard_version_id}/render`,
      { method: "POST", body: JSON.stringify({ composition_id: body.composition_id, output_filename: body.output_filename }) }
    ),
};
