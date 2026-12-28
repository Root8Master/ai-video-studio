"use client";

import { useEffect, useState, useCallback } from "react";
import { projectApi } from "../../sdk/projects";
import { productionApi } from "../../sdk/productions";
import { storyBriefApi } from "../../sdk/briefs";
import { scriptApi } from "../../sdk/scripts";
import { styleBibleApi } from "../../sdk/styleBibles";
import { characterApi } from "../../sdk/characters";
import { renderApi } from "../../sdk/renders";
import type { ScriptVersionCreate } from "../../sdk/scripts";

const api = {
  projectApi,
  productionApi,
  storyBriefApi,
  scriptApi,
  styleBibleApi,
  characterApi,
  renderApi,
};

export default function ScriptPage() {
  const [projectId, setProjectId] = useState<number | null>(null);
  const [projects, setProjects] = useState<{id: number; name: string}[]>([]);
  const [scripts, setScripts] = useState<any[]>([]);
  const [currentScript, setCurrentScript] = useState<any>(null);
  const [title, setTitle] = useState("");
  const [beats, setBeats] = useState<any[]>([]);
  const [narrationSegments, setNarrationSegments] = useState<any[]>([]);
  const [dialogueSegments, setDialogueSegments] = useState<any[]>([]);
  const [totalEstimatedSeconds, setTotalEstimatedSeconds] = useState<number | null>(null);
  const [targetDurationSeconds, setTargetDurationSeconds] = useState<number | null>(null);
  const [scriptJson, setScriptJson] = useState("");
  const [status, setStatus] = useState("draft");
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
        loadScripts(pidNum);
      }
    }
  }, []);

  const loadScripts = useCallback(async (pid: number) => {
    try {
      setLoading(true);
      const data = await api.scriptApi.list({ project_id: pid });
      setScripts(data);
      setCurrentScript(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load scripts");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadScript = async (id: number) => {
    try {
      setLoading(true);
      const data = await api.scriptApi.get(id);
      setCurrentScript(data);
      setTitle(data.title);
      setBeats(JSON.parse(data.beats_json || "[]"));
      setNarrationSegments(JSON.parse(data.narration_json || "[]"));
      setDialogueSegments(JSON.parse(data.dialogue_json || "[]"));
      setTotalEstimatedSeconds(data.total_estimated_seconds);
      setTargetDurationSeconds(data.target_duration_seconds);
      setScriptJson(data.script_json);
      setStatus(data.status);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load script");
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
      setScripts([]);
      setCurrentScript(null);
      setTitle("");
      setBeats([]);
      setNarrationSegments([]);
      setDialogueSegments([]);
      setTotalEstimatedSeconds(null);
      setTargetDurationSeconds(null);
      setScriptJson("");
      setStatus("draft");
      setError(null);
      setSuccess(null);
    } else {
      setProjectId(pid);
      const url = new URL(window.location.href);
      url.searchParams.set("projectId", pid.toString());
      window.history.replaceState({}, "", url.toString());
      setScripts([]);
      setCurrentScript(null);
      setTitle("");
      setBeats([]);
      setNarrationSegments([]);
      setDialogueSegments([]);
      setTotalEstimatedSeconds(null);
      setTargetDurationSeconds(null);
      setScriptJson("");
      setStatus("draft");
      setError(null);
      setSuccess(null);
      loadScripts(pid);
    }
  };

  const addBeat = () => {
    setBeats([...beats, { title: "", duration_seconds: null, narration: "", visual_intent: "" }]);
  };

  const updateBeat = (index: number, field: string, value: any) => {
    const newBeats = [...beats];
    newBeats[index] = { ...newBeats[index], [field]: value };
    setBeats(newBeats);
  };

  const removeBeat = (index: number) => {
    setBeats(beats.filter((_, i) => i !== index));
  };

  const createScript = async () => {
    if (!projectId) return;
    if (!title.trim()) {
      setError("Title is required");
      return;
    }
    if (!beats || beats.length === 0) {
      setError("At least one beat is required");
      return;
    }
    try {
      setLoading(true);
      const data: ScriptVersionCreate = {
        project_id: projectId,
        title: title.trim(),
        beats: beats,
        narration_segments: narrationSegments,
        dialogue_segments: dialogueSegments,
        total_estimated_seconds: totalEstimatedSeconds,
        target_duration_seconds: targetDurationSeconds,
        script_json: scriptJson || "{}",
        status: status,
      };
      const rec = await api.scriptApi.create(data);
      setScripts([rec, ...scripts]);
      setCurrentScript(rec);
      setSuccess("Script created successfully");
      setTimeout(() => setSuccess(null), 3000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create script");
    } finally {
      setLoading(false);
    }
  };

  const updateScript = async () => {
    if (!currentScript?.id) return;
    if (!title.trim()) {
      setError("Title is required");
      return;
    }
    if (!beats || beats.length === 0) {
      setError("At least one beat is required");
      return;
    }
    try {
      setLoading(true);
      const data: ScriptVersionCreate = {
        project_id: projectId!,
        story_brief_id: currentScript.story_brief_id,
        title: title.trim(),
        beats: beats,
        narration_segments: narrationSegments,
        dialogue_segments: dialogueSegments,
        total_estimated_seconds: totalEstimatedSeconds,
        target_duration_seconds: targetDurationSeconds,
        script_json: scriptJson || "{}",
        status: status,
      };
      const rec = await api.scriptApi.update(currentScript.id, data);
      setScripts(scripts.map((s) => s.id === rec.id ? rec : s));
      setCurrentScript(rec);
      setSuccess("Script updated successfully");
      setTimeout(() => setSuccess(null), 3000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update script");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{maxWidth: 1200, margin: "0 auto"}}>
      <header style={{marginBottom: 24}}>
        <h1 style={{fontSize: 28, margin: 0, color: "#f4f6fb", marginBottom: 4}}>Script Editor</h1>
        <p style={{color: "#91a4c7", margin: 0}}>Write and version your scripts with beats, narration, and dialogue.</p>
      </header>

      {error && (
        <div style={{background: "#2d1a1a", border: "1px solid #ff6b6b", borderRadius: 8, padding: 12, color: "#ff6b6b", fontSize: 13, marginBottom: 16}}>{error}</div>
      )}
      {success && (
        <div style={{background: "#1a2d1a", border: "1px solid #4ade80", borderRadius: 8, padding: 12, color: "#4ade80", fontSize: 13, marginBottom: 16}}>{success}</div>
      )}

      {!projectId && (
        <div style={{background: "#1f2a36", border: "1px solid #26334d", borderRadius: 12, padding: 20, marginBottom: 24}}>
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
                <h2 style={{margin: 0, fontSize: 18, color: "#f4f6fb"}}>Script</h2>
                <div style={{fontSize: 11, color: "#91a4c7"}}>Version {currentScript?.version || 1}</div>
              </div>
              <div style={{display: "flex", gap: 8}}>
                <button
                  onClick={currentScript ? updateScript : createScript}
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
                  {loading ? "Saving..." : currentScript ? "Update Script" : "Create Script"}
                </button>
              </div>
            </div>

            <div style={{display: "flex", flexDirection: "column", gap: 16, marginBottom: 16}}>
              <div style={{background: "#111a2d", padding: 16, borderRadius: 8, border: "1px solid #26334d"}}>
                <label style={{fontSize: 11, color: "#91a4c7", textTransform: "uppercase", letterSpacing: "0.05em", display: "block", marginBottom: 6}}>Title</label>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  style={{
                    width: "100%",
                    padding: 10,
                    background: "#111a2d",
                    border: "1px solid #26334d",
                    borderRadius: 6,
                    color: "#f4f6fb",
                    fontSize: 13,
                  }}
                  placeholder="Script title"
                />
              </div>
              <div style={{background: "#111a2d", padding: 12, borderRadius: 8, border: "1px solid #26334d", gridColumn: "span 2"}}>
                <label style={{fontSize: 11, color: "#91a4c7", textTransform: "uppercase", letterSpacing: "0.05em", display: "block", marginBottom: 6}}>Beats</label>
                <div style={{display: "flex", flexDirection: "column", gap: 8, marginBottom: 8}}>
                  {beats.map((beat, idx) => (
                    <div key={idx} style={{display: "flex", gap: 8, marginBottom: 8, background: "#111a2d", padding: 10, borderRadius: 6, border: "1px solid #26334d"}}>
                      <div style={{fontSize: 11, color: "#91a4c7", fontWeight: 600, marginBottom: 4}}>Beat {idx + 1}</div>
                      <div style={{display: "flex", gap: 8}}>
                        <input
                          placeholder="Beat title"
                          value={beat.title || ""}
                          onChange={(e) => updateBeat(idx, "title", e.target.value)}
                          style={{flex: 1, padding: 6, background: "#0b1120", border: "1px solid #26334d", borderRadius: 4, color: "#f4f6fb", fontSize: 12}}
                        />
                        <input
                          placeholder="Duration (sec)"
                          value={beat.duration_seconds ?? ""}
                          onChange={(e) => updateBeat(idx, "duration_seconds", e.target.value ? parseFloat(e.target.value) : null)}
                          style={{width: 100, padding: 6, background: "#0b1120", border: "1px solid #26334d", borderRadius: 4, color: "#f4f6fb", fontSize: 12}}
                        />
                        <button
                          onClick={() => removeBeat(idx)}
                          style={{padding: "6px 12px", background: "#2d1a1a", border: "1px solid #4a2a2a", borderRadius: 4, color: "#ff6b6b", cursor: "pointer", fontSize: 12}}
                        >
                          Remove
                        </button>
                      </div>
                      <div style={{marginTop: 6}}>
                        <label style={{fontSize: 11, color: "#91a4c7", display: "block", marginBottom: 4}}>Beat Title / Description</label>
                        <input
                          placeholder="Beat title..."
                          value={beat.title || ""}
                          onChange={(e) => updateBeat(idx, "title", e.target.value)}
                          style={{width: "100%", padding: 6, background: "#0b1120", border: "1px solid #26334d", borderRadius: 4, color: "#f4f6fb", fontSize: 12}}
                        />
                      </div>
                      <div style={{marginTop: 8}}>
                        <label style={{fontSize: 11, color: "#91a4c7", display: "block", marginBottom: 4}}>Narration</label>
                        <textarea
                          value={beat.narration || ""}
                          onChange={(e) => updateBeat(idx, "narration", e.target.value)}
                          rows={2}
                          style={{width: "100%", padding: 6, background: "#0b1120", border: "1px solid #26334d", borderRadius: 4, color: "#f4f6fb", fontSize: 12}}
                        />
                      </div>
                      <div style={{marginTop: 6}}>
                        <label style={{fontSize: 11, color: "#91a4c7", display: "block", marginBottom: 4}}>Visual Intent</label>
                        <input
                          value={beat.visual_intent || ""}
                          onChange={(e) => updateBeat(idx, "visual_intent", e.target.value)}
                          style={{width: "100%", padding: 6, background: "#0b1120", border: "1px solid #26334d", borderRadius: 4, color: "#f4f6fb", fontSize: 12}}
                        />
                      </div>
                    </div>
                  ))}
                  <div style={{marginTop: 12}}>
                    <button
                      onClick={addBeat}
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
                      + Add Beat
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div style={{background: "#1f2a36", border: "1px solid #26334d", borderRadius: 12, padding: 20, marginBottom: 20}}>
              <div style={{display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16}}>
                <h2 style={{margin: 0, fontSize: 16, color: "#f4f6fb"}}>Narration &amp; Dialogue</h2>
              </div>

              <div style={{background: "#111a2d", padding: 16, borderRadius: 8, border: "1px solid #26334d"}}>
                <h3 style={{margin: "0 0 12px 0", fontSize: 14, color: "#f4f6fb"}}>Narration Segments</h3>
                <div style={{display: "flex", gap: 8, marginBottom: 8}}>
                  <div style={{flex: 1}}>
                    <label style={{fontSize: 11, color: "#91a4c7"}}>Speaker</label>
                    <input placeholder="Speaker" style={{width: "100%", padding: 6, background: "#111a2d", border: "1px solid #26334d", borderRadius: 6, color: "#f4f6fb", fontSize: 12}} />
                  </div>
                  <div style={{flex: 1}}>
                    <label style={{fontSize: 11, color: "#91a4c7"}}>Text</label>
                    <input placeholder="Narration text..." style={{width: "100%", padding: 6, background: "#111a2d", border: "1px solid #26334d", borderRadius: 6, color: "#f4f6fb", fontSize: 12}} />
                  </div>
                  <div style={{flex: 1}}>
                    <label style={{fontSize: 11, color: "#91a4c7"}}>Start (s)</label>
                    <input type="number" placeholder="0.0" style={{width: "100%", padding: 6, background: "#111a2d", border: "1px solid #26334d", borderRadius: 6, color: "#f4f6fb", fontSize: 12}} />
                  </div>
                  <div style={{flex: 1}}>
                    <label style={{fontSize: 11, color: "#91a4c7"}}>End (s)</label>
                    <input type="number" placeholder="5.0" style={{width: "100%", padding: 6, background: "#111a2d", border: "1px solid #26334d", borderRadius: 6, color: "#f4f6fb", fontSize: 12}} />
                  </div>
                </div>
                <button
                  onClick={() => setNarrationSegments([...narrationSegments, { speaker: "", text: "", start: null, end: null }])}
                  style={{
                    padding: "6px 12px",
                    background: "#26334d",
                    border: "1px solid #34435f",
                    borderRadius: 6,
                    color: "#f4f6fb",
                    cursor: "pointer",
                    fontSize: 12,
                    marginBottom: 8,
                  }}
                >
                  Add Narration Segment
                </button>
              </div>

              <div style={{marginTop: 16}}>
                <label style={{fontSize: 11, color: "#91a4c7", textTransform: "uppercase", letterSpacing: "0.05em", display: "block", marginBottom: 6}}>Dialogue Segments</label>
                <div style={{display: "flex", gap: 8, marginBottom: 8}}>
                  <div style={{flex: 1}}>
                    <label style={{fontSize: 11, color: "#91a4c7"}}>Character</label>
                    <input placeholder="Character" style={{width: "100%", padding: 6, background: "#111a2d", border: "1px solid #26334d", borderRadius: 6, color: "#f4f6fb", fontSize: 12}} />
                  </div>
                  <div style={{flex: 1.5}}>
                    <label style={{fontSize: 11, color: "#91a4c7"}}>Text</label>
                    <input placeholder="Dialogue text..." style={{width: "100%", padding: 6, background: "#111a2d", border: "1px solid #26334d", borderRadius: 6, color: "#f4f6fb", fontSize: 12}} />
                  </div>
                  <div style={{flex: 1}}>
                    <label style={{fontSize: 11, color: "#91a4c7"}}>Start (s)</label>
                    <input type="number" placeholder="0.0" style={{width: "100%", padding: 6, background: "#111a2d", border: "1px solid #26334d", borderRadius: 6, color: "#f4f6fb", fontSize: 12}} />
                  </div>
                  <div style={{flex: 1}}>
                    <label style={{fontSize: 11, color: "#91a4c7"}}>End (s)</label>
                    <input type="number" placeholder="5.0" style={{width: "100%", padding: 6, background: "#111a2d", border: "1px solid #26334d", borderRadius: 6, color: "#f4f6fb", fontSize: 12}} />
                  </div>
                </div>
                <button
                  onClick={() => setDialogueSegments([...dialogueSegments, { character: "", text: "", start: null, end: null }])}
                  style={{
                    padding: "6px 12px",
                    background: "#26334d",
                    border: "1px solid #34435f",
                    borderRadius: 6,
                    color: "#f4f6fb",
                    cursor: "pointer",
                    fontSize: 12,
                    marginBottom: 8,
                  }}
                >
                  Add Dialogue Segment
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
