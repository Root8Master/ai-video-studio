"use client";

import { useEffect, useState, useCallback } from "react";
import { projectApi } from "../../sdk/projects";
import { productionApi } from "../../sdk/productions";
import { storyBriefApi } from "../../sdk/briefs";
import { scriptApi } from "../../sdk/scripts";
import { styleBibleApi } from "../../sdk/styleBibles";
import { characterApi } from "../../sdk/characters";
import { renderApi } from "../../sdk/renders";
import type { ProductionCreate } from "../../sdk/productions";

const api = {
  projectApi,
  productionApi,
  storyBriefApi,
  scriptApi,
  styleBibleApi,
  characterApi,
  renderApi,
};

const STAGE_COLOR: Record<string, string> = {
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

export default function ProductionsPage() {
  const [projectId, setProjectId] = useState<number | null>(null);
  const [projects, setProjects] = useState<{id: number; name: string}[]>([]);
  const [productions, setProductions] = useState<any[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [pipelineType, setPipelineType] = useState("storytelling");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadProjects = useCallback(async () => {
    try {
      const data = await api.projectApi.list();
      setProjects(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load projects");
    }
  }, []);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  // Read projectId from URL on mount
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const pid = urlParams.get("projectId");
    if (pid) {
      const pidNum = parseInt(pid, 10);
      if (!isNaN(pidNum)) {
        setProjectId(pidNum);
        loadProductions(pidNum);
      }
    }
  }, []);

  const loadProductions = useCallback(async (projectId: number) => {
    try {
      setLoading(true);
      const data = await api.productionApi.list({ project_id: projectId });
      setProductions(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load productions");
    } finally {
      setLoading(false);
    }
  }, []);

  const createProduction = async () => {
    if (!projectId) return;
    try {
      setLoading(true);
      const data: ProductionCreate = {
        project_id: projectId,
        title: title.trim(),
        description: description.trim(),
        pipeline_type: pipelineType,
      };
      const rec = await api.productionApi.create(data);
      setProductions([rec, ...productions]);
      setTitle("");
      setDescription("");
      setSuccess("Production created successfully");
      setTimeout(() => setSuccess(null), 3000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create production");
    } finally {
      setLoading(false);
    }
  };

  const transitionProduction = async (productionId: number, newStatus: string) => {
    try {
      setLoading(true);
      const rec = await api.productionApi.transition(productionId, { new_status: newStatus, approved: false, approval_gate: undefined });
      setProductions(productions.map((p) => p.id === productionId ? rec : p));
      setSuccess(`Production advanced to ${newStatus}`);
      setTimeout(() => setSuccess(null), 3000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Transition failed");
    } finally {
      setLoading(false);
    }
  };

  const handleProjectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const pid = parseInt(e.target.value, 10);
    if (isNaN(pid)) {
      setProjectId(null);
      const url = new URL(window.location.href);
      url.searchParams.delete("projectId");
      window.history.replaceState({}, "", url.toString());
      setProductions([]);
    } else {
      setProjectId(pid);
      const url = new URL(window.location.href);
      url.searchParams.set("projectId", pid.toString());
      window.history.replaceState({}, "", url.toString());
      setProductions([]);
      loadProductions(pid);
    }
  };

  return (
    <div style={{maxWidth: 1200, margin: "0 auto"}}>
      <header style={{marginBottom: 24}}>
        <h1 style={{fontSize: 28, margin: 0, color: "#f4f6fb", marginBottom: 4}}>Production Orchestrator</h1>
        <p style={{color: "#91a4c7", margin: 0}}>Manage productions and their development stages.</p>
      </header>

      {error && (
        <div style={{background: "#2d1a1a", border: "1px solid #ff6b6b", borderRadius: 8, padding: 12, color: "#ff6b6b", fontSize: 13, marginBottom: 16}}>
          {error}
        </div>
      )}
      {success && (
        <div style={{background: "#1a2d1a", border: "1px solid #4ade80", borderRadius: 8, padding: 12, color: "#4ade80", fontSize: 13, marginBottom: 16}}>
          {success}
        </div>
      )}

      {!projectId && (
        <div style={{background: "#1f2a36", border: "1px solid #26334d", borderRadius: 12, padding: 20, marginBottom: 20}}>
          <div style={{fontWeight: 600, color: "#f4f6fb", marginBottom: 12}}>Select a Project</div>
          <select
            value={projectId || ""}
            onChange={handleProjectChange}
            style={{padding: 10, background: "#111a2d", border: "1px solid #34435f", borderRadius: 8, color: "#f4f6fb", fontSize: 13}}
          >
            <option value="">Select a project</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </div>
      )}

      {projectId && (
        <>
          <div style={{background: "#1f2a36", border: "1px solid #26334d", borderRadius: 12, padding: 20, marginBottom: 20}}>
            <div style={{display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16}}>
              <div>
                <h2 style={{margin: 0, fontSize: 18, color: "#f4f6fb"}}>Create Production</h2>
              </div>
            </div>

            <div style={{display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 16, marginBottom: 16}}>
              <div style={{background: "#111a2d", padding: 12, borderRadius: 8, border: "1px solid #26334d"}}>
                <label style={{fontSize: 11, color: "#91a4c7", textTransform: "uppercase", letterSpacing: "0.05em", display: "block", marginBottom: 6}}>Title</label>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  style={{width: "100%", padding: 10, background: "#111a2d", border: "1px solid #26334d", borderRadius: 6, color: "#f4f6fb", fontSize: 13}}
                />
              </div>
              <div style={{background: "#111a2d", padding: 12, borderRadius: 8, border: "1px solid #26334d", gridColumn: "span 2"}}>
                <label style={{fontSize: 11, color: "#91a4c7", textTransform: "uppercase", letterSpacing: "0.05em", display: "block", marginBottom: 6}}>Description</label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                  style={{width: "100%", padding: 10, background: "#111a2d", border: "1px solid #26334d", borderRadius: 6, color: "#f4f6fb", fontSize: 13}}
                />
              </div>
              <div style={{background: "#111a2d", padding: 12, borderRadius: 8, border: "1px solid #26334d"}}>
                <label style={{fontSize: 11, color: "#91a4c7", textTransform: "uppercase", letterSpacing: "0.05em", display: "block", marginBottom: 6}}>Pipeline Type</label>
                <select
                  value={pipelineType}
                  onChange={(e) => setPipelineType(e.target.value)}
                  style={{width: "100%", padding: 10, background: "#111a2d", border: "1px solid #26334d", borderRadius: 6, color: "#f4f6fb", fontSize: 13}}
                >
                  <option value="general">General Purpose</option>
                  <option value="storytelling">Storytelling</option>
                </select>
              </div>
            </div>
            <div style={{display: "flex", justifyContent: "flex-end", marginTop: 16}}>
              <button
                onClick={createProduction}
                disabled={loading || !title}
                style={{
                  padding: "10px 20px",
                  background: loading ? "#26334d" : "#26334d",
                  border: "1px solid #34435f",
                  borderRadius: 8,
                  color: loading ? "#91a4c7" : "#f4f6fb",
                  cursor: loading ? "not-allowed" : "pointer",
                  fontSize: 13,
                }}
              >
                {loading ? "Creating..." : "Create Production"}
              </button>
            </div>
          </div>

          <div style={{display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 20, marginBottom: 24}}>
            {productions.length === 0
              ? (
                <div style={{gridColumn: "1 / -1", textAlign: "center", padding: 40, color: "#91a4c7"}}>
                  <div style={{fontSize: 24, marginBottom: 8}}>🎬</div>
                  <div style={{fontSize: 14, fontWeight: 600, color: "#f4f6fb", marginBottom: 4}}>No productions yet.</div>
                  <div style={{fontSize: 11, color: "#91a4c7"}}>Create your first production to get started.</div>
                </div>
              )
              : (
                <div style={{display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 20}}>
                  {productions.map((p) => (
                    <div
                      key={p.id}
                      style={{
                        background: "#1f2a36",
                        border: "1px solid #26334d",
                        borderRadius: 12,
                        padding: 16,
                        marginBottom: 16,
                      }}
                    >
                      <div style={{display: "flex", justifyContent: "space-between", alignItems: "start", marginBottom: 12}}>
                        <div style={{flex: 1}}>
                          <div style={{fontWeight: 600, color: "#f4f6fb", fontSize: 15, marginBottom: 4}}>{p.title}</div>
                          <div style={{fontSize: 12, color: "#91a4c7"}}>{p.description || "No description"}</div>
                        </div>
                        <div style={{display: "flex", alignItems: "center", gap: 8}}>
                          <span style={{fontSize: 10, fontWeight: 600, color: STAGE_COLOR[p.status] || "#64748b", padding: "4px 8px", borderRadius: 4, background: "#111a2d", border: "1px solid #26334d", textTransform: "capitalize"}}>
                            {p.status.replace(/_/g, " ").toLowerCase()}
                          </span>
                        </div>
                      </div>
                      <div style={{fontSize: 12, color: "#91a4c7", marginBottom: 8}}>{p.pipeline_type} • {new Date(p.created_at).toLocaleDateString()}</div>
                      <div style={{display: "flex", gap: 8, marginTop: 12}}>
                        <button
                          onClick={() => transitionProduction(p.id, "RESEARCHING")}
                          disabled={p.status === "CREATED" ? false : p.status !== "CREATED"}
                          style={{
                            padding: "6px 12px",
                            background: p.status === "CREATED" ? "#2d4a2d" : "#26334d",
                            border: "1px solid #3d663d",
                            borderRadius: 6,
                            color: "#9fe3bd",
                            cursor: p.status === "CREATED" ? "pointer" : "not-allowed",
                            fontSize: 12,
                          }}
                        >
                          Start Researching
                        </button>
                        <button
                          onClick={() => transitionProduction(p.id, "STORYBOARD_READY")}
                          disabled={p.status !== "STYLE_READY"}
                          style={{
                            padding: "6px 12px",
                            background: p.status === "STYLE_READY" ? "#6b8cf2" : "#26334d",
                            border: "1px solid #34435f",
                            borderRadius: 6,
                            color: "#f4f6fb",
                            cursor: p.status === "STYLE_READY" ? "pointer" : "not-allowed",
                            fontSize: 12,
                          }}
                        >
                          Storyboard Ready
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
          </div>
        </>
      )}
    </div>
  );
}
