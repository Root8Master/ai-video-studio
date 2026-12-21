"use client";

import { useEffect, useState, useCallback } from "react";

const API = process.env.NEXT_PUBLIC_API_BASE || "http://127.0.0.1:8000";

type Project = { id: number; name: string };
type Analysis = {
  id: number;
  project_id: number;
  asset_id: number | null;
  analysis_type: string;
  analysis_json: string;
  status: string;
  error_message: string | null;
  created_at: string;
  updated_at: string;
};

export default function AnalysisPage() {
  const [projectId, setProjectId] = useState<number | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [analyses, setAnalyses] = useState<Analysis[]>([]);
  [analyses];
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  const loadAnalyses = useCallback(async (pid: number) => {
    try {
      setLoading(true);
      const r = await fetch(`${API}/api/v1/projects/${pid}/analysis`);
      if (!r.ok) throw new Error("Failed to load analyses");
      const data = await r.json();
      setAnalyses(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load analyses");
    } finally {
      setLoading(false);
    }
  }, []);

  const runAnalysis = useCallback(async (pid: number) => {
    try {
      setLoading(true);
      const r = await fetch(`${API}/api/v1/projects/${pid}/analyze`, {
        method: "POST",
      });
      if (!r.ok) throw new Error("Analysis failed");
      const data = await r.json();
      setAnalyses(data);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Analysis failed");
    } finally {
      setLoading(false);
    }
  }, []);

  const handleProjectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const pid = parseInt(e.target.value, 10);
    setProjectId(pid);
    setAnalyses([]);
    setError(null);
    if (pid) loadAnalyses(pid);
  };

  const parseAnalysis = (a: Analysis) => {
    try {
      return JSON.parse(a.analysis_json);
    } catch {
      return null;
    }
  };

  return (
    <div style={{maxWidth: 1200, margin: "0 auto"}}>
      <h1 style={{fontSize: 28, margin: "0 0 16px 0", color: "#f4f6fb"}}>Media Analysis</h1>
      <p style={{color: "#91a4c7", marginBottom: 24}}>Analyze uploaded media assets. Reuses Phase 2 metadata, scenes, and transcripts.</p>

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
          <button
            onClick={() => projectId && runAnalysis(projectId)}
            disabled={loading || !projectId}
            style={{
              padding: "8px 16px", background: "#1f2a36", border: "1px solid #34435f",
              borderRadius: 8, color: "#9fe3bd", cursor: loading ? "not-allowed" : "pointer",
              fontSize: 13,
            }}
          >
            {loading ? "Analyzing..." : "Analyze Assets"}
          </button>
        </div>

        {!projectId && (
          <div style={{color: "#91a4c7", fontSize: 13}}>Select a project to view and analyze its media assets.</div>
        )}

        {projectId && analyses.length > 0 && (
          <div style={{marginTop: 16}}>
            {analyses.map((a) => {
              const parsed = parseAnalysis(a);
              return (
                <div key={a.id} style={{background: "#111a2d", border: "1px solid #26334d", borderRadius: 8, padding: 16, marginBottom: 12}}>
                  <div style={{display: "flex", justifyContent: "space-between", alignItems: "start", marginBottom: 10}}>
                    <div>
                      <div style={{fontWeight: 600, color: "#f4f6fb", fontSize: 15}}>
                        {parsed?.original_filename || `Asset ${a.asset_id}`}
                      </div>
                      <div style={{fontSize: 11, color: "#91a4c7"}}>Asset #{a.asset_id} • {a.analysis_type}</div>
                    </div>
                    <div style={{fontSize: 11, color: a.status === "completed" ? "#4ade80" : a.status === "failed" ? "#ff6b6b" : "#f5a623"}}>
                      {a.status}
                    </div>
                  </div>
                  {parsed && (
                    <div style={{display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12, marginTop: 10}}>
                      <div>
                        <div style={{fontSize: 11, color: "#91a4c7"}}>MIME Type</div>
                        <div style={{color: "#f4f6fb", fontSize: 13}}>{parsed.mime_type}</div>
                      </div>
                      <div>
                        <div style={{fontSize: 11, color: "#91a4c7"}}>Duration</div>
                        <div style={{color: "#f4f6fb", fontSize: 13}}>{parsed.duration_seconds != null ? parsed.duration_seconds.toFixed(1) + "s" : "—"}</div>
                      </div>
                      <div>
                        <div style={{fontSize: 11, color: "#91a4c7"}}>Resolution</div>
                        <div style={{color: "#f4f6fb", fontSize: 13}}>{parsed.width && parsed.height ? `${parsed.width}x${parsed.height}` : "—"}</div>
                      </div>
                      <div>
                        <div style={{fontSize: 11, color: "#91a4c7"}}>Status</div>
                        <div style={{color: "#f4f6fb", fontSize: 13}}>{parsed.status}</div>
                      </div>
                      <div>
                        <div style={{fontSize: 11, color: "#91a4c7"}}>Scenes</div>
                        <div style={{color: "#f4f6fb", fontSize: 13}}>{parsed.scenes?.length || 0}</div>
                      </div>
                      <div>
                        <div style={{fontSize: 11, color: "#91a4c7"}}>Transcript</div>
                        <div style={{color: "#f4f6fb", fontSize: 13}}>{parsed.transcript ? "yes" : "no"}</div>
                      </div>
                      <div>
                        <div style={{fontSize: 11, color: "#91a4c7"}}>Visual Frames</div>
                        <div style={{color: "#f4f6fb", fontSize: 13}}>{parsed.visual_frames?.length || 0}</div>
                      </div>
                      <div>
                        <div style={{fontSize: 11, color: "#91a4c7"}}>Missing Analysis</div>
                        <div style={{color: "#f4f6fb", fontSize: 13}}>{parsed.missing_analysis?.join(", ") || "none"}</div>
                      </div>
                    </div>
                  )}
                  {parsed?.observations && parsed.observations.length > 0 && (
                    <div style={{marginTop: 10, paddingTop: 10, borderTop: "1px solid #26334d"}}>
                      <div style={{fontSize: 11, color: "#91a4c7", marginBottom: 6}}>Observations</div>
                      <div style={{fontSize: 12, color: "#f4f6fb"}}>
                        {parsed.observations.map((o: any, i: number) => (
                          <div key={i} style={{marginBottom: 4, paddingLeft: 16, textIndent: -16}}>
                            ▪ {o.observation} <span style={{color: "#666", fontSize: 10}}>({o.method}, {o.status})</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {a.error_message && (
                    <div style={{marginTop: 8, color: "#ff6b6b", fontSize: 12}}>{a.error_message}</div>
                  )}
                </div>
              );
            })}
          </div>
        )}
        {projectId && analyses.length === 0 && (
          <div style={{marginTop: 16, color: "#91a4c7"}}>No analyses yet. Click "Analyze Assets" to analyze this project's media.</div>
        )}
      </div>

      {error && (
        <div style={{background: "#2d1a1a", border: "1px solid #ff6b6b", borderRadius: 8, padding: 12, color: "#ff6b6b", fontSize: 13, marginBottom: 16}}>{error}</div>
      )}
    </div>
  );
}
