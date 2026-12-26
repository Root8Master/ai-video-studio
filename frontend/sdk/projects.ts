import { request } from "./apiBase";

export interface Project {
  id: number;
  name: string;
  description: string;
  status: string;
  created_at: string;
}

export interface ProjectCreate {
  name: string;
  description?: string;
}

export interface MediaAsset {
  id: number;
  filename: string;
  original_filename: string;
  mime_type: string;
  size_bytes: number;
  sha256: string;
  project_id: number | null;
  duration_seconds: number | null;
  width: number | null;
  height: number | null;
  fps: number | null;
  codec: string | null;
  audio_codec: string | null;
  status: string;
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

export const projectApi = {
  list: () => request<Project[]>("/api/v1/projects"),
  create: (body: ProjectCreate) => request<Project>("/api/v1/projects", { method: "POST", body: JSON.stringify(body) }),
  get: (id: number) => request<Project>(`/api/v1/projects/${id}`),
};

export const mediaApi = {
  list: (params?: { project_id?: number; status?: string }) =>
    request<{ assets: MediaAsset[]; total: number }>(
      "/api/v1/media?" + new URLSearchParams(params as Record<string, string>).toString()
    ),
  get: (id: number) => request<MediaAsset>(`/api/v1/media/${id}`),
  upload: (file: File, projectId?: number) => {
    const formData = new FormData();
    formData.append("files", file);
    if (projectId) formData.append("project_id", projectId.toString());
    return request<MediaAsset[]>("/api/v1/media/upload", { method: "POST", headers: {}, body: formData });
  },
};
