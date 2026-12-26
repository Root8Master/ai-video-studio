import { request } from "./apiBase";

export interface Render {
  id: number;
  production_id: number | null;
  storyboard_version_id: number | null;
  composition_id: string;
  output_filename: string;
  output_path: string | null;
  status: string;
  progress: number;
  duration_seconds: number | null;
  width: number | null;
  height: number | null;
  fps: number | null;
  codec: string | null;
  error_message: string | null;
  retry_count: number;
  max_retries: number;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
}

export interface RenderCreate {
  production_id?: number;
  composition_id?: string;
  output_filename?: string;
  max_retries?: number;
}

export const renderApi = {
  list: (params?: { production_id?: number; status?: string }) =>
    request<Render[]>(
      "/api/v1/renders?" + new URLSearchParams(params as Record<string, string>).toString()
    ),
  create: (body: RenderCreate) =>
    request<Render>("/api/v1/renders", { method: "POST", body: JSON.stringify(body) }),
  get: (id: number) => request<Render>(`/api/v1/renders/${id}`),
  update: (id: number, body: RenderCreate) =>
    request<Render>(`/api/v1/renders/${id}`, { method: "PUT", body: JSON.stringify(body) }),
};
