import { request } from "./apiBase";

export interface Production {
  id: number;
  project_id: number;
  title: string;
  description: string;
  status: string;
  current_stage: string;
  pipeline_type: string;
  approved_stages: string;
  stage_versions: string;
  inputs_json: string;
  error_message: string | null;
  retry_count: number;
  max_retries: number;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
}

export interface ProductionCreate {
  project_id: number;
  title?: string;
  description?: string;
  pipeline_type?: string;
  max_retries?: number;
}

export interface ProductionTransitionRequest {
  new_status: string;
  approved?: boolean;
  approval_gate?: string | null;
  error_message?: string | null;
  inputs_json?: string;
}

export interface ProductionApprovalRequest {
  gate: string;
  approved_by?: string | null;
}

export interface ProductionStage {
  id: number;
  production_id: number;
  stage_name: string;
  stage_order: number;
  status: string;
  version: number;
  inputs_json: string;
  outputs_json: string;
  error_message: string | null;
  started_at: string | null;
  completed_at: string | null;
  approved_at: string | null;
  approved_by: string | null;
  created_at: string;
}

export interface ProductionStageCreate {
  production_id: number;
  stage_name: string;
  stage_order: number;
  status?: string;
  version?: number;
  inputs_json?: string;
}

export type ProductionOut = Production;

export const productionApi = {
  list: (params?: { project_id?: number; status?: string }) =>
    request<Production[]>(
      "/api/v1/productions?" + new URLSearchParams(params as Record<string, string>).toString()
    ),
  create: (body: ProductionCreate) =>
    request<Production>("/api/v1/productions", { method: "POST", body: JSON.stringify(body) }),
  get: (id: number) => request<Production>(`/api/v1/productions/${id}`),
  update: (id: number, body: ProductionCreate) =>
    request<Production>(`/api/v1/productions/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  transition: (id: number, body: ProductionTransitionRequest) =>
    request<Production>(
      `/api/v1/productions/${id}/transition`,
      { method: "POST", body: JSON.stringify(body) }
    ),
  approve: (id: number, body: ProductionApprovalRequest) =>
    request<Production>(
      `/api/v1/productions/${id}/approve`,
      { method: "POST", body: JSON.stringify(body) }
    ),
  revise: (id: number) =>
    request<Production>(
      `/api/v1/productions/${id}/revise`,
      { method: "POST", body: JSON.stringify({}) }
    ),
  stages: (id: number) => request<ProductionStage[]>(`/api/v1/productions/${id}/stages`),
  createStage: (production_id: number, body: ProductionStageCreate) =>
    request<ProductionStage>(
      `/api/v1/productions/${production_id}/stages`,
      { method: "POST", body: JSON.stringify({ ...body, production_id }) }
    ),
};
