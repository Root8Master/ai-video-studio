import { request } from "./apiBase";

export interface CharacterDefinition {
  id: number;
  project_id: number;
  production_id: number | null;
  name: string;
  description: string | null;
  story_role: string | null;
  visual_design_json: string;
  silhouette_rules_json: string;
  palette_json: string;
  clothing_rules_json: string;
  accessory_rules_json: string;
  expressions_json: string;
  poses_json: string;
  rig_component_refs: string;
  asset_id: number | null;
  version: number;
  is_current: number;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface CharacterDefinitionCreate {
  project_id: number;
  production_id?: number;
  name: string;
  description?: string | null;
  story_role?: string | null;
  visual_design?: Record<string, any>;
  silhouette_rules?: Record<string, any>;
  palette?: string[];
  clothing_rules?: Record<string, any>;
  accessory_rules?: string[];
  expressions?: string[];
  poses?: string[];
  rig_component_refs?: string[];
  asset_id?: number | null;
  status?: string;
}

export const characterApi = {
  list: (params?: { project_id?: number; production_id?: number; name?: string }) =>
    request<CharacterDefinition[]>(
      "/api/v1/characters?" + new URLSearchParams(params as Record<string, string>).toString()
    ),
  create: (body: CharacterDefinitionCreate) =>
    request<CharacterDefinition>("/api/v1/characters", { method: "POST", body: JSON.stringify(body) }),
  get: (id: number) => request<CharacterDefinition>(`/api/v1/characters/${id}`),
  getCurrent: (project_id: number, name: string) =>
    request<CharacterDefinition>(
      `/api/v1/characters/current?project_id=${project_id}&name=${encodeURIComponent(name)}`
    ),
  update: (id: number, body: CharacterDefinitionCreate) =>
    request<CharacterDefinition>(`/api/v1/characters/${id}`, { method: "PUT", body: JSON.stringify(body) }),
};
