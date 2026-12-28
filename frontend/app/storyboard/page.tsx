"use client";

import { useEffect, useState, useCallback } from "react";

const API = process.env.NEXT_PUBLIC_API_BASE || "http://127.0.0.1:8000";

type Project = { id: number; name: string };
type Storyboard = {
  id: number;
  project_id: number;
  concept_id: number | null;
  version: number;
  storyboard_json: string;
  status: string;
  total_duration: number | null;
  created_at: string;
  updated_at: string;
};
type Scene = {
  id: number;
  storyboard_id: number;
  scene_order: number;
  scene_json: string;
  created_at: string;
  updated_at: string;
};

export default function StoryboardPage() {
  const [projectId, setProjectId] = useState<number | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [storyboards, setStoryboards] = useState<Storyboard[]>([]);
  const [selectedSb, setSelectedSb] = useState<Storyboard | null>(null);
  const [scenes, setScenes] = useState<Scene[]>([]);
  [scenes];
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [validation, setValidation] = useState<any>(null);
  const [exportData, setExportData] = useState<any>(null);

  const loadProjects = useCallback(async () => {
    try {
      const r = await fetch(`${API}/api/v1/projects`);
      if (!r.ok) throw new Error("Failed to load projects");
      const data = await r.json();
      setProjects(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load projects");
    }
  }, []);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  // Read projectId from URL on mount
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const pid = urlParams.get("projectId");
    if (pid) {
      const pidNum = parseInt(pid, 10);
      if (!isNaN(pidNum)) {
        setProjectId(pidNum);
        loadStoryboards(pidNum);
      }
    }
  }, []);

  const loadStoryboards = useCallback(async (pid: number) => {
    try {
      setLoading(true);
      const r = await fetch(`${API}/api/v1/projects/${pid}/storyboards`);
      if (!r.ok) throw new Error("Failed to load storyboards");
      const data = await r.json();
      setStoryboards(data);
      setSelectedSb(null);
      setScenes([]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load storyboards");
    } finally {
      setLoading(false);
    }
  }, []);

  const generateStoryboard = useCallback(async (pid: number) => {
    try {
      setLoading(true);
      const r = await fetch(`${API}/api/v1/projects/${pid}/storyboards/generate`, {
        method: "POST",
      });
      if (!r.ok) throw new Error("Storyboard generation failed");
      const data = await r.json();
      setStoryboards(prev => [data, ...prev]);
      setSelectedSb(data);
      await loadScenes(data.id);
      setSuccess("Storyboard generated");
      setTimeout(() => setSuccess(null), 3000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Storyboard generation failed");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadScenes = useCallback(async (sbId: number) => {
    try {
      const r = await fetch(`${API}/api/v1/storyboards/${sbId}`);
      if (!r.ok) throw new Error("Failed to load storyboard");
      const data = await r.json();
      setSelectedSb(data);
      const parsed = JSON.parse(data.storyboard_json);
      setScenes(parsed.scenes || []);
      setValidation(parsed.timing_validation || null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load storyboard");
    }
  }, []);

  const handleProjectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const pid = parseInt(e.target.value, 10);
    if (isNaN(pid)) {
      setProjectId(null);
      const url = new URL(window.location.href);
      url.searchParams.delete("projectId");
      window.history.replaceState({}, "", url.toString());
      setStoryboards([]);
      setSelectedSb(null);
      setScenes([]);
      setError(null);
      setSuccess(null);
      setValidation(null);
    } else {
      setProjectId(pid);
      const url = new URL(window.location.href);
      url.searchParams.set("projectId", pid.toString());
      window.history.replaceState({}, "", url.toString());
      setStoryboards([]);
      setSelectedSb(null);
      setScenes([]);
      setError(null);
      setSuccess(null);
      setValidation(null);
      loadStoryboards(pid);
    }
  };

  const handleSbChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const id = parseInt(e.target.value, 10);
    if (id) loadScenes(id);
  };

  const parseSb = (sb: Storyboard) => {
    try {
      return JSON.parse(sb.storyboard_json);
    } catch {
      return null;
    }
  };

  const parseScene = (s: Scene) => {
    try {
      return JSON.parse(s.scene_json);
    } catch {
      return null;
    }
  };

  const validateStoryboard = async () => {
    if (!selectedSb) return;
    try {
      setLoading(true);
      const r = await fetch(`${API}/api/v1/storyboards/${selectedSb.id}/validate`, {
        method: "POST",
      });
      if (!r.ok) throw new Error("Validation failed");
      const data = await r.json();
      setValidation(data);
      setSuccess("Validation complete");
      setTimeout(() => setSuccess(null), 3000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Validation failed");
    } finally {
      setLoading(false);
    }
  };

  const approveStoryboard = async () => {
    if (!selectedSb) return;
    try {
      setLoading(true);
      const r = await fetch(`${API}/api/v1/storyboards/${selectedSb.id}/approve`, {
        method: "POST",
      });
      if (!r.ok) throw new Error("Approval failed");
      const data = await r.json();
      setSelectedSb(prev => prev ? {...prev, status: "approved"} : null);
      setSuccess("Storyboard approved");
      setTimeout(() => setSuccess(null), 3000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Approval failed");
    } finally {
      setLoading(false);
    }
  };

  const exportStoryboard = async () => {
    if (!selectedSb) return;
    try {
      setLoading(true);
      const r = await fetch(`${API}/api/v1/storyboards/${selectedSb.id}/export`, {
        method: "POST",
      });
      if (!r.ok) throw new Error("Export failed");
      const data = await r.json();
      setExportData(data);
      setSuccess("Exported for Phase 4");
      setTimeout(() => setSuccess(null), 3000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Export failed");
    } finally {
      setLoading(false);
    }
  };

  const updateScene = async (scene: Scene, updates: any) => {
    try {
      const parsed = parseScene(scene);
      const updated = {...parsed, ...updates};
      const r = await fetch(`${API}/api/v1/storyboards/${selectedSb!.id}`, {
        method: "PUT",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({
          project_id: selectedSb!.project_id,
          storyboard_json: JSON.stringify({
            ...parseSb(selectedSb!),
            scenes: scenes.map(s => s.id === scene.id ? {...parseScene(s), ...updated} : parseScene(s)),
          }),
          status: selectedSb!.status,
        }),
      });
      if (!r.ok) throw new Error("Update failed");
      await loadScenes(selectedSb!.id);
      setSuccess("Scene updated");
      setTimeout(() => setSuccess(null), 2000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Update failed");
    }
  };

  return (
    <div style={{maxWidth: 1200, margin: "0 auto"}}>
      <h1 style={{fontSize: 28, margin: "0 0 16px 0", color: "#f4f6fb"}}>Storyboard Editor</h1>
      <p style={{color: "#91a4c7", marginBottom: 24}}>Edit, reorder, and approve your storyboard before Phase 4 rendering.</p>

      <div style={{background: "#1f2a36", border: "1px solid #26334d", borderRadius: 12, padding: 20, marginBottom: 24}}>
        <div style={{display: "flex", gap: 12, alignItems: "center", marginBottom: 16}}>
          <label style={{fontSize: 13, color: "#91a4c7"}}>Project</label>
          <select
            value={projectId || ""}
            onChange={handleProjectChange}
            style={{
              padding: 10, background: "#111a2d", border: "1px solid #34435f",
              borderRadius: 8, color: "#f4f6fb", fontSize: 13,
            }}
          >
            <option value="">Select a project</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </div>

        {projectId && storyboards.length > 0 && (
          <div style={{marginTop: 12, display: "flex", gap: 10, alignItems: "center"}}>
            <label style={{fontSize: 13, color: "#91a4c7"}}>Storyboard</label>
            <select
              value={selectedSb?.id || ""}
              onChange={handleSbChange}
              style={{
                padding: 10, background: "#111a2d", border: "1px solid #34435f",
                borderRadius: 8, color: "#f4f6fb", fontSize: 13,
              }}
            >
              <option value="">Select a storyboard</option>
              {storyboards.map((sb) => (
                <option key={sb.id} value={sb.id}>
                  v{sb.version} • {sb.status} • {new Date(sb.created_at).toLocaleDateString()}
                </option>
              ))}
            </select>
            <button
              onClick={() => projectId && generateStoryboard(projectId)}
              disabled={loading}
              style={{
                padding: "8px 16px", background: "#1f2a36", border: "1px solid #34435f",
                borderRadius: 8, color: "#9fe3bd", cursor: loading ? "not-allowed" : "pointer",
                fontSize: 13,
              }}
            >
              {loading ? "Generating..." : "Generate Storyboard"}
            </button>
          </div>
        )}

        {!projectId && (
          <div style={{color: "#91a4c7", fontSize: 13}}>Select a project to view storyboards.</div>
        )}
      </div>

      {selectedSb && (
        <>
          <div style={{display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16}}>
            <div>
              <h2 style={{margin: "0 0 4px 0", color: "#f4f6fb"}}>Storyboard v{selectedSb.version}</h2>
              <div style={{fontSize: 12, color: "#91a4c7"}}>Status: {selectedSb.status}</div>
            </div>
            <div style={{display: "flex", gap: 8}}>
              {selectedSb.status !== "approved" && (
                <button
                  onClick={validateStoryboard}
                  disabled={loading}
                  style={{
                    padding: "8px 16px", background: "#1f2a36", border: "1px solid #34435f",
                    borderRadius: 6, color: "#f4f6fb", cursor: loading ? "not-allowed" : "pointer",
                    fontSize: 12,
                  }}
                >
                  Validate
                </button>
              )}
              {selectedSb.status !== "approved" && (
                <button
                  onClick={approveStoryboard}
                  disabled={loading}
                  style={{
                    padding: "8px 16px", background: "#2d4a2d", border: "1px solid #3d663d",
                    borderRadius: 6, color: "#9fe3bd", cursor: loading ? "not-allowed" : "pointer",
                    fontSize: 12,
                  }}
                >
                  Approve
                </button>
              )}
              {selectedSb.status === "approved" && (
                <button
                  onClick={exportStoryboard}
                  disabled={loading}
                  style={{
                    padding: "8px 16px", background: "#1f2a36", border: "1px solid #34435f",
                    borderRadius: 6, color: "#9fe3bd", cursor: loading ? "not-allowed" : "pointer",
                    fontSize: 12,
                  }}
                >
                  Export for Phase 4
                </button>
              )}
            </div>
          </div>

          {validation && (
            <div style={{background: "#111a2d", border: "1px solid #26334d", borderRadius: 8, padding: 12, marginBottom: 16}}>
              <div style={{fontSize: 11, color: "#91a4c7", marginBottom: 6}}>Validation: {validation.overall}</div>
              <div style={{fontSize: 12, color: "#f4f6fb"}}>
                {validation.summary?.total_scenes} scenes • {validation.summary?.available_scenes} with footage • {validation.summary?.missing_scenes} missing
              </div>
              {validation.findings && validation.findings.length > 0 && (
                <div style={{marginTop: 8, fontSize: 12, color: "#f4f6fb"}}>
                  {validation.findings.map((f: any, i: number) => (
                    <div key={i} style={{marginBottom: 4}}>
                      ▪ {f.category}: {f.finding}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div style={{marginBottom: 16}}>
            <h3 style={{margin: "0 0 8px 0", color: "#f4f6fb"}}>Scenes</h3>
            {scenes.length === 0 ? (
              <div style={{color: "#91a4c7"}}>No scenes yet. Generate a storyboard first.</div>
            ) : (
              <div style={{display: "grid", gap: 10}}>
                {scenes.map((s) => {
                  const parsed = parseScene(s);
                  return (
                    <div key={s.id} style={{background: "#111a2d", border: "1px solid #26334d", borderRadius: 8, padding: 14, marginBottom: 8}}>
                      <div style={{display: "flex", justifyContent: "space-between", alignItems: "start", marginBottom: 8}}>
                        <div>
                          <div style={{fontWeight: 600, color: "#f4f6fb", fontSize: 15}}>
                            Scene {parsed?.scene_order || s.scene_order}: {parsed?.title || "Untitled"}
                          </div>
                          <div style={{fontSize: 11, color: "#91a4c7"}}>#{parsed?.asset_requirement_status || "unknown"}</div>
                        </div>
                      </div>
                      <div style={{display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 10, marginBottom: 8}}>
                        <div>
                          <div style={{fontSize: 11, color: "#91a4c7"}}>Purpose</div>
                          <div style={{color: "#f4f6fb", fontSize: 13}}>{parsed?.narrative_purpose}</div>
                        </div>
                        <div>
                          <div style={{fontSize: 11, color: "#91a4c7"}}>Timeline</div>
                          <div style={{color: "#f4f6fb", fontSize: 13}}>
                            {parsed?.timeline_start_seconds != null && parsed?.timeline_end_seconds != null
                              ? `${parsed.timeline_start_seconds}s - ${parsed.timeline_end_seconds}s`
                              : "—"}
                          </div>
                        </div>
                        <div>
                          <div style={{fontSize: 11, color: "#91a4c7"}}>Duration</div>
                          <div style={{color: "#f4f6fb", fontSize: 13}}>{parsed?.planned_duration_seconds != null ? parsed.planned_duration_seconds + "s" : "—"}</div>
                        </div>
                        <div>
                          <div style={{fontSize: 11, color: "#91a4c7"}}>Source</div>
                          <div style={{color: "#f4f6fb", fontSize: 13}}>
                            {parsed?.source_asset_id != null ? `Asset ${parsed.source_asset_id}` : "New footage needed"}
                          </div>
                        </div>
                      </div>
                      <div style={{marginTop: 8, paddingTop: 8, borderTop: "1px solid #26334d"}}>
                        <div style={{fontSize: 11, color: "#91a4c7", marginBottom: 6}}>Visual Description</div>
                        <div style={{color: "#f4f6fb", fontSize: 13}}>{parsed?.visual_description || "—"}</div>
                      </div>
                      <div style={{display: "flex", gap: 8, marginTop: 8}}>
                        <input
                          type="text"
                          placeholder="Edit title..."
                          defaultValue={parsed?.title}
                          style={{padding: 6, background: "#111a2d", border: "1px solid #34435f", borderRadius: 6, color: "#f4f6fb", fontSize: 12}}
                        />
                        <input
                          type="text"
                          placeholder="Edit duration (s)..."
                          defaultValue={parsed?.planned_duration_seconds}
                          style={{padding: 6, background: "#111a2d", border: "1px solid #34435f", borderRadius: 6, color: "#f4f6fb", fontSize: 12, width: 120}}
                        />
                        <button
                          onClick={() => updateScene(s, {visual_description: (document.getElementById(`desc-${s.id}`) as HTMLInputElement)?.value || parsed?.visual_description})}
                          style={{
                            padding: "6px 12px", background: "#26334d", border: "1px solid #34435f",
                            borderRadius: 6, color: "#f4f6fb", cursor: "pointer", fontSize: 12,
                          }}
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {exportData && (
            <div style={{background: "#1a2d1a", border: "1px solid #4ade80", borderRadius: 8, padding: 16, marginTop: 16}}>
              <h3 style={{margin: "0 0 8px 0", color: "#4ade80"}}>Exported for Phase 4</h3>
              <div style={{fontSize: 12, color: "#f4f6fb", marginBottom: 8}}>
                Storyboard {exportData.storyboard_id} v{exportData.storyboard_version} ready for rendering.
              </div>
              <button
                onClick={() => window.open(`${API}/api/v1/storyboards/${selectedSb!.id}/export`, "_blank")}
                style={{
                  padding: "8px 16px", background: "#2d4a2d", border: "1px solid #3d663d",
                  borderRadius: 6, color: "#9fe3bd", cursor: "pointer", fontSize: 13,
                }}
              >
                Open Handoff JSON
              </button>
            </div>
          )}
        </>
      )}

      {!projectId && (
        <div style={{color: "#91a4c7"}}>Select a project to view storyboards.</div>
      )}

      {error && (
        <div style={{background: "#2d1a1a", border: "1px solid #ff6b6b", borderRadius: 8, padding: 12, color: "#ff6b6b", fontSize: 13, marginBottom: 16}}>{error}</div>
      )}
      {success && (
        <div style={{background: "#1a2d1a", border: "1px solid #4ade80", borderRadius: 8, padding: 12, color: "#4ade80", fontSize: 13, marginBottom: 16}}>{success}</div>
      )}
    </div>
  );
}
