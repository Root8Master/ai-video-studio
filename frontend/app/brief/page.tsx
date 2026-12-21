"use client";

import { useEffect, useState, useCallback } from "react";

const API = process.env.NEXT_PUBLIC_API_BASE || "http://127.0.0.1:8000";

type Brief = {
  id: number;
  project_id: number;
  brief_json: string;
  status: string;
  created_at: string;
  updated_at: string;
};

export default function BriefPage() {
  const [projectId, setProjectId] = useState<number | null>(null);
  const [projects, setProjects] = useState<{id: number; name: string}[]>([]);
  const [brief, setBrief] = useState<Brief | null>(null);
  const [briefJson, setBriefJson] = useState("");
  const [status, setStatus] = useState("draft");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<any>(null);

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

  const loadBrief = useCallback(async (pid: number) => {
    try {
      setLoading(true);
      const r = await fetch(`${API}/api/v1/projects/${pid}/brief`);
      if (r.status === 404) {
        setBrief(null);
        setBriefJson("");
        setStatus("draft");
        setError(null);
        return;
      }
      if (!r.ok) throw new Error("Failed to load brief");
      const data = await r.json();
      setBrief(data);
      try {
        const parsed = JSON.parse(data.brief_json);
        setBriefJson(JSON.stringify(parsed, null, 2));
      } catch {
        setBriefJson(data.brief_json);
      }
      setStatus(data.status);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load brief");
    } finally {
      setLoading(false);
    }
  }, []);

  const saveBrief = async () => {
    if (!projectId) return;
    try {
      setLoading(true);
      JSON.parse(briefJson); // validate JSON
      let r;
      if (brief) {
        r = await fetch(`${API}/api/v1/projects/${projectId}/brief`, {
          method: "PUT",
          headers: {"Content-Type": "application/json"},
          body: JSON.stringify({project_id: projectId, brief_json: briefJson, status}),
        });
      } else {
        r = await fetch(`${API}/api/v1/projects/${projectId}/brief`, {
          method: "POST",
          headers: {"Content-Type": "application/json"},
          body: JSON.stringify({project_id: projectId, brief_json: briefJson, status}),
        });
      }
      if (!r.ok) {
        const err = await r.text();
        throw new Error(err || `Save failed: ${r.status}`);
      }
      const data = await r.json();
      setBrief(data);
      setSuccess("Brief saved successfully");
      setError(null);
      setTimeout(() => setSuccess(null), 3000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save brief");
    } finally {
      setLoading(false);
    }
  };

  const analyzeBrief = async () => {
    if (!projectId) return;
    try {
      setLoading(true);
      const r = await fetch(`${API}/api/v1/projects/${projectId}/brief/analyze`, {
        method: "POST",
      });
      if (!r.ok) throw new Error("Analysis failed");
      const data = await r.json();
      setAnalysis(data);
      setSuccess("Brief analyzed");
      setTimeout(() => setSuccess(null), 3000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Analysis failed");
    } finally {
      setLoading(false);
    }
  };

  const handleProjectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const pid = parseInt(e.target.value, 10);
    setProjectId(pid);
    setBrief(null);
    setBriefJson("");
    setStatus("draft");
    setError(null);
    setSuccess(null);
    setAnalysis(null);
    if (pid) loadBrief(pid);
  };

  return (
    <div style={{maxWidth: 1000, margin: "0 auto"}}>
      <h1 style={{fontSize: 28, margin: "0 0 16px 0", color: "#f4f6fb"}}>Creative Brief</h1>
      <p style={{color: "#91a4c7", marginBottom: 24}}>Define your creative intention before generating concepts.</p>

      <div style={{background: "#1f2a36", border: "1px solid #26334d", borderRadius: 12, padding: 20, marginBottom: 24}}>
        <div style={{marginBottom: 16}}>
          <label style={{display: "block", fontSize: 13, color: "#91a4c7", marginBottom: 6}}>Project</label>
          <select
            value={projectId || ""}
            onChange={handleProjectChange}
            style={{
              width: "100%", padding: 10, background: "#111a2d", border: "1px solid #34435f",
              borderRadius: 8, color: "#f4f6fb", fontSize: 13,
            }}
          >
            <option value="">Select a project</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </div>

        {!projectId && (
          <div style={{color: "#91a4c7", fontSize: 13}}>Select a project to create or edit a creative brief.</div>
        )}

        {projectId && (
          <>
            <div style={{marginTop: 16}}>
              <label style={{display: "block", fontSize: 13, color: "#91a4c7", marginBottom: 6}}>Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                style={{
                  width: 200, padding: 10, background: "#111a2d", border: "1px solid #34435f",
                  borderRadius: 8, color: "#f4f6fb", fontSize: 13,
                }}
              >
                <option value="draft">Draft</option>
                <option value="review">Review</option>
                <option value="approved">Approved</option>
              </select>
            </div>

            <div style={{marginTop: 16}}>
              <label style={{display: "block", fontSize: 13, color: "#91a4c7", marginBottom: 6}}>Brief JSON</label>
              <textarea
                value={briefJson}
                onChange={(e) => setBriefJson(e.target.value)}
                rows={12}
                style={{
                  width: "100%", padding: 12, background: "#111a2d", border: "1px solid #34435f",
                  borderRadius: 8, color: "#f4f6fb", fontFamily: "monospace", fontSize: 12,
                }}
                placeholder='{
  "intention": "Create a cinematic travel reel",
  "platform": "Instagram Reels",
  "duration": 30,
  "style": "cinematic",
  "narration": "AI-generated",
  ...
}'
              />
              <p style={{fontSize: 11, color: "#91a4c7", marginTop: 6}}>Edit the brief as JSON. Include intention, platform, duration, style, narration, required elements, and any constraints.</p>
            </div>

            <div style={{marginTop: 16, display: "flex", gap: 10}}>
              <button
                onClick={saveBrief}
                disabled={loading}
                style={{
                  padding: "10px 20px", background: "#26334d", border: "1px solid #34435f",
                  borderRadius: 8, color: "#f4f6fb", cursor: loading ? "not-allowed" : "pointer",
                  fontSize: 13,
                }}
              >
                {loading ? "Saving..." : "Save Brief"}
              </button>
              <button
                onClick={analyzeBrief}
                disabled={loading || !briefJson.trim()}
                style={{
                  padding: "10px 20px", background: "#1f2a36", border: "1px solid #34435f",
                  borderRadius: 8, color: "#9fe3bd", cursor: loading ? "not-allowed" : "pointer",
                  fontSize: 13,
                }}
              >
                Analyze Brief
              </button>
            </div>

            {analysis && (
              <div style={{marginTop: 20, background: "#111a2d", border: "1px solid #26334d", borderRadius: 8, padding: 16}}>
                <h3 style={{margin: "0 0 12px 0", color: "#9fe3bd", fontSize: 16}}>Brief Analysis</h3>
                <div style={{display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12}}>
                  <div>
                    <div style={{fontSize: 11, color: "#91a4c7"}}>Intention</div>
                    <div style={{color: "#f4f6fb", fontSize: 13}}>{analysis.intention || "—"}</div>
                  </div>
                  <div>
                    <div style={{fontSize: 11, color: "#91a4c7"}}>Platform</div>
                    <div style={{color: "#f4f6fb", fontSize: 13}}>{analysis.platform || "—"}</div>
                  </div>
                  <div>
                    <div style={{fontSize: 11, color: "#91a4c7"}}>Duration</div>
                    <div style={{color: "#f4f6fb", fontSize: 13}}>{analysis.duration_seconds || "—"}s</div>
                  </div>
                  <div>
                    <div style={{fontSize: 11, color: "#91a4c7"}}>Visual Style</div>
                    <div style={{color: "#f4f6fb", fontSize: 13}}>{analysis.visual_style || "—"}</div>
                  </div>
                  <div>
                    <div style={{fontSize: 11, color: "#91a4c7"}}>Narration</div>
                    <div style={{color: "#f4f6fb", fontSize: 13}}>{analysis.narration || "—"}</div>
                  </div>
                  <div>
                    <div style={{fontSize: 11, color: "#91a4c7"}}>Provider</div>
                    <div style={{color: "#91a4c7", fontSize: 12}}>{analysis.is_mock ? "mock (offline)" : analysis.provider}</div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {error && (
        <div style={{background: "#2d1a1a", border: "1px solid #ff6b6b", borderRadius: 8, padding: 12, color: "#ff6b6b", fontSize: 13, marginBottom: 16}}>{error}</div>
      )}
      {success && (
        <div style={{background: "#1a2d1a", border: "1px solid #4ade80", borderRadius: 8, padding: 12, color: "#4ade80", fontSize: 13, marginBottom: 16}}>{success}</div>
      )}
    </div>
  );
}
