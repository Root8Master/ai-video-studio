"use client";

import { useEffect, useState, useCallback } from "react";

const API = process.env.NEXT_PUBLIC_API_BASE || "http://127.0.0.1:8000";

type Project = { id: number; name: string };
type Concept = {
  id: number;
  project_id: number;
  concept_json: string;
  version: number;
  selected: boolean;
  created_at: string;
};

export default function ConceptsPage() {
  const [projectId, setProjectId] = useState<number | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [concepts, setConcepts] = useState<Concept[]>([]);
  [concepts];
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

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

  const loadConcepts = useCallback(async (pid: number) => {
    try {
      setLoading(true);
      const r = await fetch(`${API}/api/v1/projects/${pid}/concepts`);
      if (!r.ok) throw new Error("Failed to load concepts");
      const data = await r.json();
      setConcepts(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load concepts");
    } finally {
      setLoading(false);
    }
  }, []);

  const generateConcepts = useCallback(async (pid: number) => {
    try {
      setLoading(true);
      const r = await fetch(`${API}/api/v1/projects/${pid}/concepts/generate`, {
        method: "POST",
      });
      if (!r.ok) throw new Error("Concept generation failed");
      const data = await r.json();
      setConcepts(data);
      setSuccess("Concepts generated");
      setTimeout(() => setSuccess(null), 3000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Concept generation failed");
    } finally {
      setLoading(false);
    }
  }, []);

  const selectConcept = useCallback(async (cid: number) => {
    try {
      const r = await fetch(`${API}/api/v1/concepts/${cid}/select`, {
        method: "POST",
      });
      if (!r.ok) throw new Error("Selection failed");
      const data = await r.json();
      setConcepts(prev => prev.map(c => {
        const cj = JSON.parse(c.concept_json);
        const isSelected = c.id === cid;
        return {...c, selected: isSelected, concept_json: JSON.stringify({...cj, selected: isSelected})};
      }));
      setSuccess("Concept selected");
      setTimeout(() => setSuccess(null), 3000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Selection failed");
    }
  }, []);

  const handleProjectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const pid = parseInt(e.target.value, 10);
    setProjectId(pid);
    setConcepts([]);
    setError(null);
    setSuccess(null);
    if (pid) loadConcepts(pid);
  };

  const parseConcept = (c: Concept) => {
    try {
      return JSON.parse(c.concept_json);
    } catch {
      return null;
    }
  };

  return (
    <div style={{maxWidth: 1000, margin: "0 auto"}}>
      <h1 style={{fontSize: 28, margin: "0 0 16px 0", color: "#f4f6fb"}}>Creative Concepts</h1>
      <p style={{color: "#91a4c7", marginBottom: 24}}>Generate up to three distinct concepts from your brief and media analysis.</p>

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
            onClick={() => projectId && generateConcepts(projectId)}
            disabled={loading || !projectId}
            style={{
              padding: "8px 16px", background: "#1f2a36", border: "1px solid #34435f",
              borderRadius: 8, color: "#9fe3bd", cursor: loading ? "not-allowed" : "pointer",
              fontSize: 13,
            }}
          >
            {loading ? "Generating..." : "Generate Concepts"}
          </button>
        </div>

        {!projectId && (
          <div style={{color: "#91a4c7", fontSize: 13}}>Select a project to view and generate concepts.</div>
        )}

        {projectId && concepts.length > 0 && (
          <div style={{marginTop: 16}}>
            {concepts.map((c) => {
              const parsed = parseConcept(c);
              return (
                <div key={c.id} style={{background: "#111a2d", border: "1px solid #26334d", borderRadius: 8, padding: 16, marginBottom: 12, borderLeft: c.selected ? "4px solid #9fe3bd" : "none"}}>
                  <div style={{display: "flex", justifyContent: "space-between", alignItems: "start", marginBottom: 10}}>
                    <div>
                      <div style={{fontWeight: 600, color: c.selected ? "#9fe3bd" : "#f4f6fb", fontSize: 16}}>
                        {parsed?.title || `Concept ${c.version}`}
                      </div>
                      <div style={{fontSize: 11, color: "#91a4c7"}}>Version {c.version} • Concept #{c.id}</div>
                    </div>
                    <button
                      onClick={() => c.selected ? null : selectConcept(c.id)}
                      disabled={c.selected}
                      style={{
                        padding: "6px 14px", background: c.selected ? "#2d4a2d" : "#1f2a36",
                        border: "none", borderRadius: 6, color: c.selected ? "#9fe3bd" : "#f4f6fb",
                        cursor: c.selected ? "not-allowed" : "pointer", fontSize: 12,
                      }}
                    >
                      {c.selected ? "Selected" : "Select"}
                    </button>
                  </div>
                  {parsed && (
                    <div style={{marginTop: 10}}>
                      <div style={{fontSize: 11, color: "#91a4c7", marginBottom: 6}}>Premise</div>
                      <div style={{color: "#f4f6fb", fontSize: 13, marginBottom: 8}}>{parsed.premise}</div>
                      <div style={{fontSize: 11, color: "#91a4c7", marginBottom: 6}}>Narrative Approach</div>
                      <div style={{color: "#f4f6fb", fontSize: 13, marginBottom: 8}}>{parsed.narrative_approach}</div>
                      <div style={{fontSize: 11, color: "#91a4c7", marginBottom: 6}}>Visual Direction</div>
                      <div style={{color: "#f4f6fb", fontSize: 13, marginBottom: 8}}>{parsed.visual_direction}</div>
                      <div style={{fontSize: 11, color: "#91a4c7", marginBottom: 6}}>Pacing</div>
                      <div style={{color: "#f4f6fb", fontSize: 13, marginBottom: 8}}>{parsed.suggested_pacing}</div>
                      <div style={{fontSize: 11, color: "#91a4c7", marginBottom: 6}}>Why It Serves Your Intention</div>
                      <div style={{color: "#f4f6fb", fontSize: 13, marginBottom: 8}}>{parsed.why_it_serves_intention}</div>
                      {parsed.missing_footage && parsed.missing_footage.length > 0 && (
                        <div style={{marginTop: 8, padding: 8, background: "#2d1a1a", borderRadius: 6, border: "1px solid #ff6b6b"}}>
                          <div style={{fontSize: 11, color: "#ff6b6b", marginBottom: 4}}>Missing Footage</div>
                          <div style={{color: "#f4f6fb", fontSize: 12}}>{parsed.missing_footage.join(", ")}</div>
                        </div>
                      )}
                      <div style={{fontSize: 11, color: "#91a4c7", marginTop: 8}}>Provider: {parsed.is_mock ? "mock (offline)" : parsed.provider}</div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
        {projectId && concepts.length === 0 && (
          <div style={{marginTop: 16, color: "#91a4c7"}}>No concepts yet. Click "Generate Concepts" to create concepts from your brief and media analysis.</div>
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
