import { request } from "./apiBase";

export interface StyleBibleVersion {
  id: number;
  project_id: number;
  production_id: number | null;
  title: string;
  version: number;
  is_current: number;
  is_approved: number;
  style_direction: string | null;
  color_palette_json: string;
  typography_json: string;
  background_rules_json: string;
  lighting_rules_json: string;
  composition_rules_json: string;
  character_design_rules_json: string;
  line_weight: string | null;
  shape_language: string | null;
  texture_detail_level: string | null;
  motion_transition_json: string;
  consistency_rules_json: string;
  exclusions_json: string;
  reference_asset_ids: string;
  bible_json: string;
  style_json: string;
  created_at: string;
  updated_at: string;
}

export interface StyleBibleVersionCreate {
  project_id: number;
  production_id?: number;
  title?: string;
  style_direction?: string | null;
  color_palette?: string[];
  typography?: Record<string, any>;
  background_rules?: Record<string, any>;
  lighting_rules?: Record<string, any>;
  composition_rules?: Record<string, any>;
  character_design_rules?: Record<string, any>;
  line_weight?: string | null;
  shape_language?: string | null;
  texture_detail_level?: string | null;
  motion_transition?: Record<string, any>;
  consistency_rules?: string[];
  exclusions?: string[];
  reference_asset_ids?: number[];
  bible_json?: string;
  style_json?: string;
  is_approved?: boolean;
}

export const styleBibleApi = {
  list: (params?: { project_id?: number; production_id?: number }) =>
    request<StyleBibleVersion[]>(
      "/api/v1/style-bibles?" + new URLSearchParams(params as Record<string, string>).toString()
    ),
  create: (body: StyleBibleVersionCreate) =>
    request<StyleBibleVersion>("/api/v1/style-bibles", { method: "POST", body: JSON.stringify(body) }),
  get: (id: number) => request<StyleBibleVersion>(`/api/v1/style-bibles/${id}`),
  getCurrent: (project_id: number) =>
    request<StyleBibleVersion>(`/api/v1/style-bibles/current?project_id=${project_id}`),
  getApproved: (project_id: number) =>
    request<StyleBibleVersion>(`/api/v1/style-bibles/approved?project_id=${project_id}`),
  update: (id: number, body: StyleBibleVersionCreate) =>
    request<StyleBibleVersion>(`/api/v1/style-bibles/${id}`, { method: "PUT", body: JSON.stringify(body) }),
};
