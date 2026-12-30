"use client";

import { useEffect, useState, useCallback } from "react";
import { projectApi } from "../../sdk/projects";
import { productionApi } from "../../sdk/productions";
import { storyBriefApi } from "../../sdk/briefs";
import { scriptApi } from "../../sdk/scripts";
import { styleBibleApi } from "../../sdk/styleBibles";
import { characterApi } from "../../sdk/characters";
import { renderApi } from "../../sdk/renders";
import type { RenderCreate } from "../../sdk/renders";

const api = {
  projectApi,
  productionApi,
  storyBriefApi,
  scriptApi,
  styleBibleApi,
  characterApi,
  renderApi,
};

const API = process.env.NEXT_PUBLIC_API_BASE || "http://127.0.0.1:8000";

export default function RendersPage() {
  const [projectId, setProjectId] = useState<number | null>(null);
  const [projects, setProjects] = useState<{id: number; name: string}[]>([]);
  const [renders, setRenders] = useState<any[]>([]);
  const [outputFilename, setOutputFilename] = useState("phase3_render.mp4");
  const [compositionId, setCompositionId] = useState("StoryboardComposition");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [selectedRender, setSelectedRender] = useState<any>(null);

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
        loadRenders(pidNum);
      }
    }
  }, []);

  const loadRenders = useCallback(async (projectId: number) => {
    try {
      setLoading(true);
      const data = await renderApi.list({ production_id: projectId });
      setRenders(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load renders");
    } finally {
      setLoading(false);
    }
  }, []);

  const createRender = async () => {
    if (!projectId) return;
    try {
      setLoading(true);
      const data: RenderCreate = {
        production_id: projectId,
        output_filename: outputFilename.trim(),
        composition_id: compositionId.trim(),
      };
      const rec = await renderApi.create(data);
      setRenders([rec, ...renders]);
      setOutputFilename("");
      setSuccess("Render job created successfully");
      setTimeout(() => setSuccess(null), 3000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create render");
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
      setRenders([]);
    } else {
      setProjectId(pid);
      const url = new URL(window.location.href);
      url.searchParams.set("projectId", pid.toString());
      window.history.replaceState({}, "", url.toString());
      setRenders([]);
      loadRenders(pid);
    }
  };

  return (
    <div style={{maxWidth: 1000, margin: "0 auto"}}>
      <header style={{marginBottom: 24}}>
        <h1 style={{fontSize: 28, margin: 0, color: "#f4f6fb", marginBottom: 4}}>Render Studio</h1>
        <p style={{color: "#91a4c7", margin: 0}}>Render storyboards into MP4 videos.</p>
      </header>

      {error && (
        <div style={{background: "#2d1a1a", border: "1px solid #ff6b6b", borderRadius: 8, padding: 12, color: "#ff6b6b", fontSize: 13, marginBottom: 16}}>{error}</div>
      )}
      {success && (
        <div style={{background: "#1a2d1a", border: "1px solid #4ade80", borderRadius: 8, padding: 12, color: "#4ade80", fontSize: 13, marginBottom: 16}}>{success}</div>
      )}

      {!projectId && (
        <div style={{background: "#1f2a36", border: "1px solid #26334d", borderRadius: 12, padding: 20, marginBottom: 20}}>
          <div style={{fontWeight: 600, color: "#f4f6fb", marginBottom: 12}}>Select a Project</div>
          <select
            value={projectId || ""}
            onChange={handleProjectChange}
            style={{padding: 10, background: "#111a2d", border: "1px solid #26334d", borderRadius: 8, color: "#f4f6fb", fontSize: 13}}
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
                <h2 style={{margin: 0, fontSize: 16, color: "#f4f6fb"}}>Create Render Job</h2>
              </div>
              <div style={{display: "flex", gap: 8}}>
                <button
                  onClick={createRender}
                  disabled={loading || !outputFilename}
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
                  {loading ? "Rendering..." : "Create Render Job"}
                </button>
              </div>
            </div>

            <div style={{display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 16, marginBottom: 16}}>
              <div style={{background: "#111a2d", padding: 12, borderRadius: 8, border: "1px solid #26334d"}}>
                <label style={{fontSize: 11, color: "#91a4c7", textTransform: "uppercase", letterSpacing: "0.05em", display: "block", marginBottom: 6}}>Output Filename</label>
                <input
                  value={outputFilename}
                  onChange={(e) => setOutputFilename(e.target.value)}
                  placeholder="output.mp4"
                  style={{width: "100%", padding: 10, background: "#111a2d", border: "1px solid #26334d", borderRadius: 6, color: "#f4f6fb", fontSize: 13}}
                />
              </div>
              <div style={{background: "#111a2d", padding: 12, borderRadius: 8, border: "1px solid #26334d"}}>
                <label style={{fontSize: 11, color: "#91a4c7", textTransform: "uppercase", letterSpacing: "0.05em", display: "block", marginBottom: 6}}>Composition</label>
                <input
                  value={compositionId}
                  onChange={(e) => setCompositionId(e.target.value)}
                  placeholder="StoryboardComposition"
                  style={{width: "100%", padding: 10, background: "#111a2d", border: "1px solid #26334d", borderRadius: 6, color: "#f4f6fb", fontSize: 13}}
                />
              </div>
            </div>
          </div>

          <div style={{background: "#1f2a36", border: "1px solid #26334d", borderRadius: 12, padding: 20, marginBottom: 20}}>
            <div style={{display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16}}>
              <h2 style={{margin: 0, fontSize: 16, color: "#f4f6fb"}}>Render Queue</h2>
            </div>
            {renders.length === 0 ? (
              <div style={{textAlign: "center", padding: 24, color: "#91a4c7"}}>
                <div style={{fontSize: 24, marginBottom: 8}}>🎬</div>
                <div style={{fontSize: 14, fontWeight: 600, color: "#f4f6fb", marginBottom: 4}}>No renders yet.</div>
                <div style={{fontSize: 11, color: "#91a4c7"}}>Create a render job to start rendering.</div>
              </div>
            ) : (
              <div style={{display: "flex", flexDirection: "column", gap: 12}}>
                {renders.map((r) => (
                  <div key={r.id} style={{background: "#111a2d", border: "1px solid #26334d", borderRadius: 8, padding: 14}}>
                    <div style={{display: "flex", justifyContent: "space-between", alignItems: "start", marginBottom: 8}}>
                      <div>
                        <div style={{fontWeight: 600, color: "#f4f6fb", fontSize: 14}}>{r.output_filename}</div>
                        <div style={{fontSize: 10, color: "#91a4c7"}}>Render ID: {r.id}</div>
                      </div>
                      <div style={{fontSize: 10, color: STATUS_COLOR[r.status] || "#64748b", fontWeight: 600}}>{r.status.replace(/_/g, " ").toUpperCase()}</div>
                    </div>
                    <div style={{fontSize: 11, color: "#91a4c7", marginBottom: 8}}>
                      {r.duration_seconds != null ? `${r.duration_seconds.toFixed(1)}s` : "—"} •
                      {r.width && r.height ? `${r.width}×${r.height}` : "—"} • {r.fps ? `${r.fps}fps` : "—"} • {r.codec || "—"}
                    </div>
                    <div style={{display: "flex", gap: 8, marginBottom: 8}}>
                      <button
                        onClick={() => setSelectedRender(r)}
                        style={{
                          padding: "6px 12px",
                          background: "#26334d",
                          border: "1px solid #34435f",
                          borderRadius: 6,
                          color: "#f4f6fb",
                          cursor: "pointer",
                          fontSize: 12,
                        }}
                      >
                        View Details
                      </button>
                      {r.output_path && (
                        <button
                          onClick={() => window.open(`${API}/api/v1/renders/${r.id}/file`, "_blank")}
                          style={{
                            padding: "6px 12px",
                            background: "#2d4a2d",
                            border: "1px solid #3d663d",
                            borderRadius: 6,
                            color: "#9fe3bd",
                            cursor: "pointer",
                            fontSize: 12,
                          }}
                        >
                          View Output
                        </button>
                      )}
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

const STATUS_COLOR: { [key: string]: string } = {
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