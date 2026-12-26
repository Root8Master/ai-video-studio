import { request } from "./apiBase";

export interface StoryBrief {
  id: number;
  project_id: number;
  production_id: number | null;
  title: string;
  premise: string;
  audience: string | null;
  platform: string | null;
  target_duration_seconds: number | null;
  aspect_ratio: string | null;
  language: string | null;
  genre: string | null;
  tone: string | null;
  mood: string | null;
  key_message: string | null;
  narration_preferences: string | null;
  dialogue_preferences: string | null;
  user_constraints: string | null;
  production_notes: string | null;
  brief_json: string;
  asset_references: string;
  status: string;
  version: number;
  created_at: string;
  updated_at: string;
}

export interface StoryBriefCreate {
  project_id: number;
  production_id?: number;
  title?: string;
  premise?: string;
  audience?: string | null;
  platform?: string | null;
  target_duration_seconds?: number | null;
  aspect_ratio?: string | null;
  language?: string | null;
  genre?: string | null;
  tone?: string | null;
  mood?: string | null;
  key_message?: string | null;
  narration_preferences?: string | null;
  dialogue_preferences?: string | null;
  user_constraints?: string | null;
  production_notes?: string | null;
  brief_json?: string;
  asset_references?: string;
  status?: string;
}

export const storyBriefApi = {
  list: (params?: { project_id?: number; production_id?: number; status?: string }) =>
    request<StoryBrief[]>(
      "/api/v1/story-briefs?" + new URLSearchParams(params as Record<string, string>).toString()
    ),
  create: (body: StoryBriefCreate) =>
    request<StoryBrief>("/api/v1/story-briefs", { method: "POST", body: JSON.stringify(body) }),
  get: (id: number) => request<StoryBrief>(`/api/v1/story-briefs/${id}`),
  update: (id: number, body: StoryBriefCreate) =>
    request<StoryBrief>(`/api/v1/story-briefs/${id}`, { method: "PUT", body: JSON.stringify(body) }),
};
