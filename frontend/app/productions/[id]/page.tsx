"use client";

import { useParams, useSearchParams } from "next/navigation";
import { Suspense } from "react";

import { useEffect, useState, useCallback } from "react";
import { projectApi } from "../../../sdk/projects";
import { productionApi } from "../../../sdk/productions";
import { storyBriefApi } from "../../../sdk/briefs";
import { scriptApi } from "../../../sdk/scripts";
import { styleBibleApi } from "../../../sdk/styleBibles";
import { characterApi } from "../../../sdk/characters";
import { renderApi } from "../../../sdk/renders";

const api = {
  projectApi,
  productionApi,
  storyBriefApi,
  scriptApi,
  styleBibleApi,
  characterApi,
  renderApi,
};
import Link from "next/link";

type Production = {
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
};

type ProductionStage = {
  id: number;
  production_id: number;
  stage_name: string;
  stage_order: number;
  status: string;
  version: number;
  created_at: string;
};

const STAGE_ORDER: string[] = [
  "CREATED",
  "RESEARCHING",
  "STYLE_READY",
  "SCRIPT_READY",
  "STORYBOARD_READY",
  "ASSETS_READY",
  "BUILDING",
  "DRAFT_READY",
  "FINAL_RENDERING",
  "COMPLETED",
];

const STAGE_LABELS: Record<string, string> = {
  CREATED: "Created",
  RESEARCHING: "Researching",
  STYLE_READY: "Style Ready",
  SCRIPT_READY: "Script Ready",
  STORYBOARD_READY: "Storyboard Ready",
  ASSETS_READY: "Assets Ready",
  BUILDING: "Building",
  DRAFT_READY: "Draft Ready",
  FINAL_RENDERING: "Final Rendering",
  COMPLETED: "Completed",
  REVISING: "Revising",
  FAILED: "Failed",
};

const STAGE_COLORS: Record<string, string> = {
  CREATED: "#91a4c7",
  RESEARCHING: "#f5a623",
  STYLE_READY: "#6b8cf2",
  SCRIPT_READY: "#a78bfa",
  STORYBOARD_READY: "#a5f3fc",
  ASSETS_READY: "#4ade80",
  BUILDING: "#fbbf24",
  DRAFT_READY: "#34d399",
  FINAL_RENDERING: "#f59e0b",
  COMPLETED: "#22c55e",
  REVISING: "#ef4444",
  FAILED: "#ef4444",
};

function ProductionWorkspacePageContent() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const productionId = parseInt(params.id, 10);
  const projectIdFromUrl = parseInt(searchParams.get("projectId") || "", 10);

  const [projectId, setProjectId] = useState<number | null>(
    projectIdFromUrl || null
  );
  const [production, setProduction] = useState<Production | null>(null);
  const [stages, setStages] = useState<ProductionStage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadProduction = useCallback(async () => {
    if (!projectId) return;
    try {
      setLoading(true);
      const [prodRes, stagesRes] = await Promise.all([
        api.productionApi.get(productionId),
        api.productionApi.stages(productionId),
      ]);
      setProduction(prodRes);
      setStages(stagesRes || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load production");
    } finally {
      setLoading(false);
    }
  }, [projectId, productionId]);

  useEffect(() => {
    if (projectId) loadProduction();
  }, [projectId, productionId, loadProduction]);

  const transitionProduction = async (newStatus: string) => {
    if (!productionId) return;
    try {
      setLoading(true);
      const rec = await api.productionApi.transition(productionId, {
        new_status: newStatus,
        approved: false,
        approval_gate: undefined,
      });
      setProduction(rec);
      setSuccess(`Production advanced to ${newStatus}`);
      setTimeout(() => setSuccess(null), 3000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Transition failed");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div style={{ display: "flex", justifyContent: "center", padding: 40 }}>
        <div style={{ color: "#91a4c7" }}>Loading production...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ padding: 40, color: "#ff6b6b" }}>
        <p>Error: {error}</p>
        <button
          onClick={() => {
            setError(null);
            loadProduction();
          }}
          style={{
            padding: "8px 16px",
            background: "#26334d",
            border: "1px solid #34435f",
            borderRadius: 6,
            color: "#f4f6fb",
            cursor: "pointer",
          }}
        >
          Retry
        </button>
      </div>
    );
  }

  if (!production) {
    return (
      <div style={{ padding: 40, color: "#91a4c7" }}>
        <p>Production not found.</p>
        <button
          onClick={() => window.open("/productions", "_self")}
          style={{
            padding: "8px 16px",
            background: "#26334d",
            border: "1px solid #34435f",
            borderRadius: 6,
            color: "#f4f6fb",
            cursor: "pointer",
          }}
        >
          Back to Productions
        </button>
      </div>
    );
  }

  const activeStageIndex = STAGE_ORDER.indexOf(
    production.current_stage || "CREATED"
  );

  return (
    <div style={{ maxWidth: 1400, margin: "0 auto" }}>
      {/* Header */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 24,
        }}
      >
        <div>
          <h1 style={{ fontSize: 28, margin: 0, color: "#f4f6fb", marginBottom: 4 }}>
            {production.title}
          </h1>
          <div style={{ fontSize: 11, color: "#91a4c7", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 8 }}>
            Production #{production.id} &nbsp;•&nbsp; {production.pipeline_type}
          </div>
          <div style={{ fontSize: 13, color: "#f4f6fb" }}>
            {production.description || "No description"}
          </div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <Link href="/productions">
            <button
              style={{
                padding: "8px 16px",
                background: "#1f2a36",
                border: "1px solid #34435f",
                borderRadius: 6,
                color: "#f4f6fb",
                cursor: "pointer",
                fontSize: 13,
              }}
            >
              ← Back to Productions
            </button>
          </Link>
        </div>
      </div>

      {/* Workflow Stepper */}
      <div
        style={{
          background: "#1f2a36",
          border: "1px solid #26334d",
          borderRadius: 12,
          padding: 20,
          marginBottom: 24,
        }}
      >
        <div
          style={{
            fontSize: 11,
            color: "#91a4c7",
            textTransform: "uppercase",
            letterSpacing: "0.05em",
            marginBottom: 12,
          }}
        >
          Development Stages
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 4, flexWrap: "wrap" }}>
          {STAGE_ORDER.map((stage, idx) => (
            <div key={stage} style={{ display: "flex", alignItems: "center", gap: 4, marginBottom: 4 }}>
              {idx > 0 && (
                <div
                  style={{
                    width: 20,
                    height: 2,
                    background:
                      idx < activeStageIndex ? "#4ade80" : "#26334d",
                  }}
                />
              )}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "4px 8px",
                  borderRadius: 4,
                  background:
                    idx === activeStageIndex
                      ? "#26334d"
                      : idx < activeStageIndex
                      ? "#1a2d1a"
                      : "#0f172a",
                  border: `1px solid ${
                    idx === activeStageIndex
                      ? STAGE_COLORS[stage]
                      : idx < activeStageIndex
                      ? "#4ade80"
                      : "#26334d"
                  }`,
                }}
              >
                <div
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: "50%",
                    background:
                      idx === activeStageIndex
                        ? STAGE_COLORS[stage]
                        : idx < activeStageIndex
                        ? "#4ade80"
                        : "#475569",
                  }}
                />
                <div
                  style={{
                    fontSize: 11,
                    color:
                      idx === activeStageIndex
                        ? STAGE_COLORS[stage]
                        : idx < activeStageIndex
                        ? "#4ade80"
                        : "#64748b",
                    fontWeight: 600,
                  }}
                >
                  {STAGE_LABELS[stage]}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Tab Navigation */}
      <div style={{ display: "flex", gap: 8, marginBottom: 24 }}>
        {[
          { id: "overview", label: "Overview" },
          { id: "brief", label: "Creative Brief" },
          { id: "script", label: "Script" },
          { id: "style", label: "Style Bible" },
          { id: "characters", label: "Characters" },
          { id: "storyboard", label: "Storyboard" },
          { id: "renders", label: "Renders" },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => {
              const href = tabRoutes[tab.id](projectId, productionId);
              window.open(href, "_self");
            }}
            style={{
              padding: "8px 16px",
              background: "#26334d",
              border: "1px solid #34435f",
              borderRadius: 8,
              color: "#f4f6fb",
              cursor: "pointer",
              fontSize: 13,
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Production Details */}
      <div
        style={{
          background: "#1f2a36",
          border: "1px solid #26334d",
          borderRadius: 12,
          padding: 24,
        }}
      >
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16 }}>
          <div style={{ background: "#111a2d", border: "1px solid #26334d", borderRadius: 8, padding: 16 }}>
            <div style={{ fontSize: 11, color: "#91a4c7", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 8 }}>Project</div>
            <div style={{ fontSize: 14, color: "#f4f6fb" }}>{production.project_id}</div>
          </div>
          <div style={{ background: "#111a2d", border: "1px solid #26334d", borderRadius: 8, padding: 16 }}>
            <div style={{ fontSize: 11, color: "#91a4c7", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 8 }}>Pipeline Type</div>
            <div style={{ fontSize: 14, color: "#f4f6fb" }}>{production.pipeline_type}</div>
          </div>
          <div style={{ background: "#111a2d", border: "1px solid #26334d", borderRadius: 8, padding: 16 }}>
            <div style={{ fontSize: 11, color: "#91a4c7", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 8 }}>Current Stage</div>
            <div style={{ fontSize: 14, color: STAGE_COLORS[production.current_stage || "CREATED"], fontWeight: 600 }}>
              {STAGE_LABELS[production.current_stage || "CREATED"]}
            </div>
          </div>
          <div style={{ background: "#111a2d", border: "1px solid #26334d", borderRadius: 8, padding: 16 }}>
            <div style={{ fontSize: 11, color: "#91a4c7", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 8 }}>Created</div>
            <div style={{ fontSize: 14, color: "#f4f6fb" }}>{new Date(production.created_at).toLocaleDateString()}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ProductionWorkspacePage() {
  return (
    <Suspense>
      <ProductionWorkspacePageContent />
    </Suspense>
  );
}

// Tab route builders - each opens the corresponding page with project context
const tabRoutes: Record<string, (projectId: number | null, productionId: number) => string> = {
  overview: (_projectId: number | null, productionId: number) => `/productions/${productionId}`,
  brief: (projectId: number | null) => projectId ? `/brief?projectId=${projectId}` : "/brief",
  script: (projectId: number | null) => projectId ? `/scripts?projectId=${projectId}` : "/scripts",
  style: (projectId: number | null) => projectId ? `/style-bible?projectId=${projectId}` : "/style-bible",
  characters: (projectId: number | null) => projectId ? `/characters?projectId=${projectId}` : "/characters",
  storyboard: (projectId: number | null) => projectId ? `/storyboard?projectId=${projectId}` : "/storyboard",
  renders: (projectId: number | null) => projectId ? `/renders?projectId=${projectId}` : "/renders",
};