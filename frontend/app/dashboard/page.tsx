"use client";

import { useEffect, useState } from "react";
import { projectApi } from "../../sdk/projects";
import { productionApi } from "../../sdk/productions";
import { storyBriefApi } from "../../sdk/briefs";
import { scriptApi } from "../../sdk/scripts";
import { styleBibleApi } from "../../sdk/styleBibles";
import { characterApi } from "../../sdk/characters";
import { renderApi } from "../../sdk/renders";
import type { Production, ProductionOut } from "../../sdk/productions";
import type { Render } from "../../sdk/renders";

const api = {
  projectApi,
  productionApi,
  storyBriefApi,
  scriptApi,
  styleBibleApi,
  characterApi,
  renderApi,
};

function getStageNames(value: unknown): string[] {
  if (!value) return [];

  try {
    const parsed = typeof value === "string" ? JSON.parse(value) : value;

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return [];
    }

    return Object.keys(parsed as Record<string, unknown>);
  } catch {
    return [];
  }
}

export default function DashboardPage() {
  const [productions, setProductions] = useState<Production[]>([]);
  const [renders, setRenders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    try {
      setLoading(true);
      const [prods, rends] = await Promise.all([
        api.productionApi.list(),
        api.renderApi.list(),
      ]);
      setProductions(prods);
      setRenders(rends);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const statusColor = (status: string) => {
    switch (status) {
      case "CREATED": return "#91a4c7";
      case "RESEARCHING": return "#f5a623";
      case "STYLE_READY": return "#6b8cf2";
      case "SCRIPT_READY": return "#a78bfa";
      case "STORYBOARD_READY": return "#a5f3fc";
      case "ASSETS_READY": return "#4ade80";
      case "BUILDING": return "#fbbf24";
      case "DRAFT_READY": return "#34d399";
      case "FINAL_RENDERING": return "#f59e0b";
      case "COMPLETED": return "#22c55e";
      case "REVISING": return "#ef4444";
      case "FAILED": return "#ef4444";
      default: return "#64748b";
    }
  };

  const stageColor = (status: string) => {
    switch (status) {
      case "CREATED": return "#475569";
      case "RESEARCHING": return "#c2410c";
      case "STYLE_READY": return "#1d4ed8";
      case "SCRIPT_READY": return "#6366f1";
      case "STORYBOARD_READY": return "#0891b2";
      case "ASSETS_READY": return "#22c55e";
      case "BUILDING": return "#d97706";
      case "DRAFT_READY": return "#10b981";
      case "FINAL_RENDERING": return "#b45309";
      case "COMPLETED": return "#15803d";
      case "REVISING": return "#dc2626";
      case "FAILED": return "#ef4444";
      default: return "#64748b";
    }
  };

  if (loading) {
    return (
      <div style={{display: "flex", alignItems: "center", justifyContent: "center", height: "400px", color: "#91a4c7"}}>
        Loading...
      </div>
    );
  }

  if (error) {
    return (
      <div style={{padding: 24, color: "#ff6b6b"}}>
        <p>Error: {error}</p>
      </div>
    );
  }

  return (
    <div style={{maxWidth: 1400, margin: "0 auto"}}>
      <header style={{marginBottom: 24}}>
        <h1 style={{fontSize: 28, margin: 0, color: "#f4f6fb", marginBottom: 4}}>Studio Dashboard</h1>
        <p style={{color: "#91a4c7", margin: 0}}>Overview of your productions and recent renders</p>
      </header>

      <div style={{display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 16, marginBottom: 24}}>
        <div style={{background: "#1f2a36", border: "1px solid #26334d", borderRadius: 12, padding: 16}}>
          <div style={{fontSize: 11, color: "#91a4c7", textTransform: "uppercase", letterSpacing: "0.05em"}}>Total Productions</div>
          <div style={{fontSize: 32, fontWeight: 700, color: "#f4f6fb", marginTop: 8}}>{productions.length}</div>
        </div>
        <div style={{background: "#1f2a36", border: "1px solid #26334d", borderRadius: 12, padding: 16}}>
          <div style={{fontSize: 11, color: "#91a4c7", textTransform: "uppercase", letterSpacing: "0.05em"}}>Completed</div>
          <div style={{fontSize: 32, fontWeight: 700, color: "#22c55e", marginTop: 8}}>
            {productions.filter(p => p.status === "COMPLETED").length}
          </div>
        </div>
        <div style={{background: "#1f2a36", border: "1px solid #26334d", borderRadius: 12, padding: 16}}>
          <div style={{fontSize: 11, color: "#91a4c7", textTransform: "uppercase", letterSpacing: "0.05em"}}>In Progress</div>
          <div style={{fontSize: 32, fontWeight: 700, color: "#f5a623", marginTop: 8}}>
            {productions.filter(p => !["COMPLETED", "FAILED"].includes(p.status)).length}
          </div>
        </div>
        <div style={{background: "#1f2a36", border: "1px solid #26334d", borderRadius: 12, padding: 16}}>
          <div style={{fontSize: 11, color: "#91a4c7", textTransform: "uppercase", letterSpacing: "0.05em"}}>Recent Renders</div>
          <div style={{fontSize: 32, fontWeight: 700, color: "#a5f3fc", marginTop: 8}}>{renders.length}</div>
        </div>
      </div>

      <div style={{display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(400px, 1fr))", gap: 20}}>
        {/* Recent Productions */}
        <div style={{background: "#1f2a36", border: "1px solid #26334d", borderRadius: 12, padding: 20, gridColumn: "span 2"}}>
          <div style={{display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16}}>
            <h2 style={{margin: 0, fontSize: 18, color: "#f4f6fb"}}>Recent Productions</h2>
            <button
              onClick={() => {}}
              style={{padding: "6px 12px", background: "#26334d", border: "1px solid #34435f", borderRadius: 6, color: "#91a4c7", cursor: "pointer", fontSize: 12}}
            >
              View All
            </button>
          </div>
          {productions.length === 0 ? (
            <div style={{color: "#91a4c7", padding: 24, textAlign: "center"}}>No productions yet. Create one to get started.</div>
          ) : (
            <div style={{display: "flex", flexDirection: "column", gap: 12}}>
              {productions.slice(0, 6).map((p) => (
                <div key={p.id} style={{background: "#111a2d", border: "1px solid #26334d", borderRadius: 8, padding: 14}}>
                  <div style={{display: "flex", justifyContent: "space-between", alignItems: "start", marginBottom: 8}}>
                    <div style={{fontWeight: 600, color: "#f4f6fb", fontSize: 14}}>{p.title}</div>
                    <div style={{fontSize: 11, color: statusColor(p.status), fontWeight: 600}}>{p.status}</div>
                  </div>
                  <div style={{fontSize: 12, color: "#91a4c7", marginBottom: 8}}>{p.description || "No description"}</div>
                  <div style={{display: "flex", gap: 8, marginBottom: 8}}>
                    {getStageNames(p.stage_versions).length > 0 && (
                      <div style={{fontSize: 10, color: "#8a94a6"}}>
                        {getStageNames(p.stage_versions).map((stage) => (
                          <span
                            key={stage}
                            style={{
                              fontSize: 10,
                              color: stageColor(stage),
                              fontWeight: 500,
                              marginRight: 6,
                            }}
                          >
                            {stage.charAt(0).toUpperCase() + stage.slice(1).toLowerCase()}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div style={{fontSize: 11, color: "#91a4c7"}}>{new Date(p.created_at).toLocaleDateString()}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Renders */}
        <div style={{background: "#1f2a36", border: "1px solid #26334d", borderRadius: 12, padding: 20, gridColumn: "span 1"}}>
          <div style={{display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16}}>
            <h2 style={{margin: 0, fontSize: 18, color: "#f4f6fb"}}>Recent Renders</h2>
          </div>
          {renders.length === 0 ? (
            <div style={{color: "#91a4c7", padding: 24, textAlign: "center"}}>No renders yet.</div>
          ) : (
            <div style={{display: "flex", flexDirection: "column", gap: 10}}>
              {renders.slice(0, 5).map((r) => (
                <div key={r.id} style={{background: "#111a2d", border: "1px solid #26334d", borderRadius: 8, padding: 12}}>
                  <div style={{display: "flex", justifyContent: "space-between", alignItems: "start", marginBottom: 6}}>
                    <div style={{fontWeight: 600, color: "#f4f6fb", fontSize: 13}}>{r.output_filename}</div>
                    <div style={{fontSize: 11, color: statusColor(r.status), fontWeight: 600}}>{r.status}</div>
                  </div>
                  <div style={{fontSize: 11, color: "#91a4c7", marginBottom: 6}}>
                    {r.duration_seconds != null ? `${r.duration_seconds.toFixed(1)}s` : "—"} •
                    {r.width ? `${r.width}x${r.height}` : "—"} • {r.fps ? `${r.fps}fps` : "—"} • {r.codec || "—"}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}