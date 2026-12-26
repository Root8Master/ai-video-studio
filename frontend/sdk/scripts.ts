import { request } from "./apiBase";

export interface ScriptBeat {
  beat: string;
  title?: string;
  duration_seconds?: number;
  narration?: string;
  visual_intent?: string;
  emotional_intent?: string;
  transition_intent?: string;
}

export interface ScriptVersion {
  id: number;
  project_id: number;
  production_id: number | null;
  story_brief_id: number | null;
  title: string;
  version: number;
  is_current: number;
  beats_json: string;
  narration_json: string;
  dialogue_json: string;
  total_estimated_seconds: number | null;
  target_duration_seconds: number | null;
  timing_valid: number;
  script_json: string;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface ScriptVersionCreate {
  project_id: number;
  production_id?: number;
  story_brief_id?: number;
  title?: string;
  beats?: ScriptBeat[];
  narration_segments?: any[];
  dialogue_segments?: any[];
  total_estimated_seconds?: number | null;
  target_duration_seconds?: number | null;
  script_json?: string;
  status?: string;
}

export const scriptApi = {
  list: (params?: { project_id?: number; production_id?: number; story_brief_id?: number }) =>
    request<ScriptVersion[]>(
      "/api/v1/scripts?" + new URLSearchParams(params as Record<string, string>).toString()
    ),
  create: (body: ScriptVersionCreate) =>
    request<ScriptVersion>("/api/v1/scripts", { method: "POST", body: JSON.stringify(body) }),
  get: (id: number) => request<ScriptVersion>(`/api/v1/scripts/${id}`),
  getCurrent: (project_id: number) =>
    request<ScriptVersion>(`/api/v1/scripts/current?project_id=${project_id}`),
  update: (id: number, body: ScriptVersionCreate) =>
    request<ScriptVersion>(`/api/v1/scripts/${id}`, { method: "PUT", body: JSON.stringify(body) }),
};
