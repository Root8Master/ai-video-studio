"use client";

import { useEffect, useState, useCallback } from "react";
import { projectApi } from "../../sdk/projects";
import { productionApi } from "../../sdk/productions";
import { storyBriefApi } from "../../sdk/briefs";
import { scriptApi } from "../../sdk/scripts";
import { styleBibleApi } from "../../sdk/styleBibles";
import { characterApi } from "../../sdk/characters";
import { renderApi } from "../../sdk/renders";
import type { StoryBriefCreate } from "../../sdk/briefs";

const api = {
  projectApi,
  productionApi,
  storyBriefApi,
  scriptApi,
  styleBibleApi,
  characterApi,
  renderApi,
};

export default function BriefPage() {
  const [projectId, setProjectId] = useState<number | null>(null);
  const [projects, setProjects] = useState<{id: number; name: string}[]>([]);
  const [brief, setBrief] = useState<any>(null);
  const [title, setTitle] = useState("");
  const [premise, setPremise] = useState("");
  const [audience, setAudience] = useState("");
  const [platform, setPlatform] = useState("");
  const [targetDurationSeconds, setTargetDurationSeconds] = useState<number | null>(null);
  const [aspectRatio, setAspectRatio] = useState("");
  const [language, setLanguage] = useState("");
  const [genre, setGenre] = useState("");
  const [tone, setTone] = useState("");
  const [mood, setMood] = useState("");
  const [keyMessage, setKeyMessage] = useState("");
  const [narrationPreferences, setNarrationPreferences] = useState("");
  const [dialoguePreferences, setDialoguePreferences] = useState("");
  const [userConstraints, setUserConstraints] = useState("");
  const [productionNotes, setProductionNotes] = useState("");
  const [status, setStatus] = useState("draft");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<any>(null);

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
        loadBrief(pidNum);
      }
    }
  }, []);

  const loadBrief = useCallback(async (pid: number) => {
    try {
      setLoading(true);
      const brief = await api.storyBriefApi.get(pid);
      setBrief(brief);
      setTitle(brief.title);
      setPremise(brief.premise);
      setAudience(brief.audience || "");
      setPlatform(brief.platform || "");
      setTargetDurationSeconds(brief.target_duration_seconds);
      setAspectRatio(brief.aspect_ratio || "");
      setLanguage(brief.language || "");
      setGenre(brief.genre || "");
      setTone(brief.tone || "");
      setMood(brief.mood || "");
      setKeyMessage(brief.key_message || "");
      setNarrationPreferences(brief.narration_preferences || "");
      setDialoguePreferences(brief.dialogue_preferences || "");
      setUserConstraints(brief.user_constraints || "");
      setProductionNotes(brief.production_notes || "");
      setStatus(brief.status);
      setError(null);
      setAnalysis(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load brief");
    } finally {
      setLoading(false);
    }
  }, []);

  const handleProjectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const pid = parseInt(e.target.value, 10);
    if (isNaN(pid)) {
      setProjectId(null);
      const url = new URL(window.location.href);
      url.searchParams.delete("projectId");
      window.history.replaceState({}, "", url.toString());
      setBrief(null);
      setTitle("");
      setPremise("");
      setAudience("");
      setPlatform("");
      setTargetDurationSeconds(null);
      setAspectRatio("");
      setLanguage("");
      setGenre("");
      setTone("");
      setMood("");
      setKeyMessage("");
      setNarrationPreferences("");
      setDialoguePreferences("");
      setUserConstraints("");
      setProductionNotes("");
      setStatus("draft");
      setError(null);
      setSuccess(null);
      setAnalysis(null);
    } else {
      setProjectId(pid);
      const url = new URL(window.location.href);
      url.searchParams.set("projectId", pid.toString());
      window.history.replaceState({}, "", url.toString());
      setBrief(null);
      setTitle("");
      setPremise("");
      setAudience("");
      setPlatform("");
      setTargetDurationSeconds(null);
      setAspectRatio("");
      setLanguage("");
      setGenre("");
      setTone("");
      setMood("");
      setKeyMessage("");
      setNarrationPreferences("");
      setDialoguePreferences("");
      setUserConstraints("");
      setProductionNotes("");
      setStatus("draft");
      setError(null);
      setSuccess(null);
      setAnalysis(null);
      loadBrief(pid);
    }
  };

  const createBrief = async () => {
    if (!projectId) return;
    if (!title.trim()) {
      setError("Title is required");
      return;
    }
    if (!premise.trim()) {
      setError("Premise is required");
      return;
    }
    try {
      setLoading(true);
      const data: StoryBriefCreate = {
        project_id: projectId,
        title: title.trim(),
        premise: premise.trim(),
        audience: audience || undefined,
        platform: platform || undefined,
        target_duration_seconds: targetDurationSeconds,
        aspect_ratio: aspectRatio || undefined,
        language: language || undefined,
        genre: genre || undefined,
        tone: tone || undefined,
        mood: mood || undefined,
        key_message: keyMessage || undefined,
        narration_preferences: narrationPreferences || undefined,
        dialogue_preferences: dialoguePreferences || undefined,
        user_constraints: userConstraints || undefined,
        production_notes: productionNotes || undefined,
        status: status,
      };
      const rec = await storyBriefApi.create(data);
      setBrief(rec);
      setSuccess("Brief created successfully");
      setTimeout(() => setSuccess(null), 3000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create brief");
    } finally {
      setLoading(false);
    }
  };

  const updateBrief = async () => {
    if (!brief || !brief.id) return;
    if (!title.trim()) {
      setError("Title is required");
      return;
    }
    if (!premise.trim()) {
      setError("Premise is required");
      return;
    }
    try {
      setLoading(true);
      const data: StoryBriefCreate = {
        project_id: projectId || brief.project_id,
        title: title.trim(),
        premise: premise.trim(),
        audience: audience || undefined,
        platform: platform || undefined,
        target_duration_seconds: targetDurationSeconds,
        aspect_ratio: aspectRatio || undefined,
        language: language || undefined,
        genre: genre || undefined,
        tone: tone || undefined,
        mood: mood || undefined,
        key_message: keyMessage || undefined,
        narration_preferences: narrationPreferences || undefined,
        dialogue_preferences: dialoguePreferences || undefined,
        user_constraints: userConstraints || undefined,
        production_notes: productionNotes || undefined,
        status: status,
      };
      const rec = await storyBriefApi.update(brief.id, data);
      setBrief(rec);
      setSuccess("Brief updated successfully");
      setTimeout(() => setSuccess(null), 3000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update brief");
    } finally {
      setLoading(false);
    }
  };

  const analyzeBrief = async () => {
    if (!brief?.id) return;
    try {
      setLoading(true);
      const r = await fetch(`${process.env.NEXT_PUBLIC_API_BASE || "http://127.0.0.1:8000"}/api/v1/projects/${brief.project_id}/brief/analyze`, {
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

  return (
    <div style={{maxWidth: 1000, margin: "0 auto"}}>
      <header style={{marginBottom: 24}}>
        <h1 style={{fontSize: 28, margin: 0, color: "#f4f6fb", marginBottom: 4}}>Creative Brief</h1>
        <p style={{color: "#91a4c7", margin: 0}}>Define your creative vision before generating concepts.</p>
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
            style={{
              padding: 10,
              background: "#111a2d",
              border: "1px solid #34435f",
              borderRadius: 8,
              color: "#f4f6fb",
              fontSize: 13,
            }}
          >
            <option value="">Select a project</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          <p style={{fontSize: 11, color: "#91a4c7", marginTop: 8}}>
            Select a project to create or edit a creative brief.
          </p>
        </div>
      )}

      {projectId && (
        <>
          <div style={{background: "#1f2a36", border: "1px solid #26334d", borderRadius: 12, padding: 20, marginBottom: 20}}>
            <div style={{display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16}}>
              <h2 style={{margin: 0, fontSize: 18, color: "#f4f6fb"}}>Creative Brief</h2>
              <div style={{display: "flex", gap: 8}}>
                <button
                  onClick={brief ? updateBrief : createBrief}
                  disabled={loading}
                  style={{
                    padding: "8px 16px",
                    background: "#26334d",
                    border: "1px solid #34435f",
                    borderRadius: 8,
                    color: "#f4f6fb",
                    cursor: loading ? "not-allowed" : "pointer",
                    fontSize: 13,
                  }}
                >
                  {loading ? "Saving..." : brief ? "Update Brief" : "Create Brief"}
                </button>
                <button
                  onClick={analyzeBrief}
                  disabled={loading || !brief?.brief_json?.trim()}
                  style={{
                    padding: "8px 16px",
                    background: "#1f2a36",
                    border: "1px solid #34435f",
                    borderRadius: 8,
                    color: "#9fe3bd",
                    cursor: loading ? "not-allowed" : "pointer",
                    fontSize: 13,
                  }}
                >
                  Analyze Brief
                </button>
              </div>
            </div>

            <div style={{display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 16, marginBottom: 16}}>
              <div style={{background: "#111a2d", padding: 12, borderRadius: 8, border: "1px solid #26334d"}}>
                <label style={{fontSize: 11, color: "#91a4c7", textTransform: "uppercase", letterSpacing: "0.05em", display: "block", marginBottom: 6}}>Title</label>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  style={{
                    width: "100%",
                    padding: 10,
                    background: "#0b1120",
                    border: "1px solid #26334d",
                    borderRadius: 6,
                    color: "#f4f6fb",
                    fontSize: 13,
                  }}
                />
              </div>
              <div style={{background: "#111a2d", padding: 12, borderRadius: 8, border: "1px solid #26334d"}}>
                <label style={{fontSize: 11, color: "#91a4c7", textTransform: "uppercase", letterSpacing: "0.05em", display: "block", marginBottom: 6}}>Audience</label>
                <input
                  value={audience}
                  onChange={(e) => setAudience(e.target.value)}
                  style={{
                    width: "100%",
                    padding: 10,
                    background: "#111a2d",
                    border: "1px solid #26334d",
                    borderRadius: 6,
                    color: "#f4f6fb",
                    fontSize: 13,
                  }}
                  placeholder="e.g., Adults 18-34"
                />
              </div>
              <div style={{background: "#111a2d", padding: 12, borderRadius: 8, border: "1px solid #26334d", gridColumn: "span 2"}}>
                <label style={{fontSize: 11, color: "#91a4c7", textTransform: "uppercase", letterSpacing: "0.05em", display: "block", marginBottom: 6}}>Premise</label>
                <textarea
                  value={premise}
                  onChange={(e) => setPremise(e.target.value)}
                  rows={4}
                  style={{
                    width: "100%",
                    padding: 12,
                    background: "#111a2d",
                    border: "1px solid #34435f",
                    borderRadius: 6,
                    color: "#f4f6fb",
                    fontSize: 13,
                    fontFamily: "system-ui, -apple-system, sans-serif",
                  }}
                  placeholder="What is the core idea or story? Describe it in one or two sentences."
                />
              </div>
            </div>
          </div>

          <div style={{background: "#1f2a36", border: "1px solid #26334d", borderRadius: 12, padding: 20, marginBottom: 20}}>
            <div style={{display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16}}>
              <h2 style={{margin: 0, fontSize: 16, color: "#f4f6fb"}}>Style &amp; Tone</h2>
            </div>
            <div style={{display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, marginBottom: 16}}>
              <div style={{background: "#111a2d", padding: 12, borderRadius: 8, border: "1px solid #26334d"}}>
                <label style={{fontSize: 11, color: "#91a4c7", textTransform: "uppercase", letterSpacing: "0.05em", display: "block", marginBottom: 6}}>Platform</label>
                <select
                  value={platform || ""}
                  onChange={(e) => setPlatform(e.target.value)}
                  style={{
                    width: "100%",
                    padding: 10,
                    background: "#111a2d",
                    border: "1px solid #26334d",
                    borderRadius: 6,
                    color: "#f4f6fb",
                    fontSize: 13,
                  }}
                >
                  <option value="">Select platform</option>
                  <option value="reels">Instagram Reels</option>
                  <option value="tiktok">TikTok</option>
                  <option value="youtube_shorts">YouTube Shorts</option>
                  <option value="youtube">YouTube</option>
                  <option value="tv">Television</option>
                  <option value="cinema">Cinema</option>
                  <option value="web">Web / Social</option>
                </select>
              </div>
              <div style={{background: "#111a2d", padding: 12, borderRadius: 8, border: "1px solid #26334d"}}>
                <label style={{fontSize: 11, color: "#91a4c7", textTransform: "uppercase", letterSpacing: "0.05em", display: "block", marginBottom: 6}}>Duration (seconds)</label>
                <input
                  type="number"
                  value={targetDurationSeconds ?? ""}
                  onChange={(e) => setTargetDurationSeconds(e.target.value ? parseInt(e.target.value) : null)}
                  style={{
                    width: "100%",
                    padding: 10,
                    background: "#111a2d",
                    border: "1px solid #26334d",
                    borderRadius: 6,
                    color: "#f4f6fb",
                    fontSize: 13,
                  }}
                />
              </div>
              <div style={{background: "#111a2d", padding: 12, borderRadius: 8, border: "1px solid #26334d"}}>
                <label style={{fontSize: 11, color: "#91a4c7", textTransform: "uppercase", letterSpacing: "0.05em", display: "block", marginBottom: 6}}>Aspect Ratio</label>
                <input
                  value={aspectRatio}
                  onChange={(e) => setAspectRatio(e.target.value)}
                  placeholder="e.g., 9:16"
                  style={{
                    width: "100%",
                    padding: 10,
                    background: "#111a2d",
                    border: "1px solid #26334d",
                    borderRadius: 6,
                    color: "#f4f6fb",
                    fontSize: 13,
                  }}
                />
              </div>
              <div style={{background: "#111a2d", padding: 12, borderRadius: 8, border: "1px solid #26334d"}}>
                <label style={{fontSize: 11, color: "#91a4c7", textTransform: "uppercase", letterSpacing: "0.05em", display: "block", marginBottom: 6}}>Language</label>
                <input
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  placeholder="e.g., English"
                  style={{
                    width: "100%",
                    padding: 10,
                    background: "#111a2d",
                    border: "1px solid #26334d",
                    borderRadius: 6,
                    color: "#f4f6fb",
                    fontSize: 13,
                  }}
                />
              </div>
              <div style={{background: "#111a2d", padding: 12, borderRadius: 8, border: "1px solid #26334d"}}>
                <label style={{fontSize: 11, color: "#91a4c7", textTransform: "uppercase", letterSpacing: "0.05em", display: "block", marginBottom: 6}}>Genre</label>
                <input
                  value={genre}
                  onChange={(e) => setGenre(e.target.value)}
                  placeholder="e.g., Documentary"
                  style={{
                    width: "100%",
                    padding: 10,
                    background: "#111a2d",
                    border: "1px solid #26334d",
                    borderRadius: 6,
                    color: "#f4f6fb",
                    fontSize: 13,
                  }}
                />
              </div>
              <div style={{background: "#111a2d", padding: 12, borderRadius: 8, border: "1px solid #26334d"}}>
                <label style={{fontSize: 11, color: "#91a4c7", textTransform: "uppercase", letterSpacing: "0.05em", display: "block", marginBottom: 6}}>Tone</label>
                <input
                  value={tone}
                  onChange={(e) => setTone(e.target.value)}
                  placeholder="e.g., Humorous"
                  style={{
                    width: "100%",
                    padding: 10,
                    background: "#111a2d",
                    border: "1px solid #26334d",
                    borderRadius: 6,
                    color: "#f4f6fb",
                    fontSize: 13,
                  }}
                />
              </div>
            </div>
          </div>

          <div style={{background: "#1f2a36", border: "1px solid #26334d", borderRadius: 12, padding: 20, marginBottom: 20}}>
            <div style={{display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16}}>
              <h2 style={{margin: 0, fontSize: 16, color: "#f4f6fb"}}>Content Details</h2>
            </div>
            <div style={{display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 16, marginBottom: 16}}>
              <div style={{background: "#111a2d", padding: 12, borderRadius: 8, border: "1px solid #26334d"}}>
                <label style={{fontSize: 11, color: "#91a4c7", textTransform: "uppercase", letterSpacing: "0.05em", display: "block", marginBottom: 6}}>Key Message</label>
                <textarea
                  value={keyMessage}
                  onChange={(e) => setKeyMessage(e.target.value)}
                  rows={3}
                  style={{
                    width: "100%",
                    padding: 10,
                    background: "#111a2d",
                    border: "1px solid #26334d",
                    borderRadius: 6,
                    color: "#f4f6fb",
                    fontSize: 13,
                  }}
                />
              </div>
              <div style={{background: "#111a2d", padding: 12, borderRadius: 8, border: "1px solid #26334d", gridColumn: "span 2"}}>
                <label style={{fontSize: 11, color: "#91a4c7", textTransform: "uppercase", letterSpacing: "0.05em", display: "block", marginBottom: 6}}>Narration Preferences</label>
                <textarea
                  value={narrationPreferences}
                  onChange={(e) => setNarrationPreferences(e.target.value)}
                  rows={3}
                  style={{
                    width: "100%",
                    padding: 10,
                    background: "#111a2d",
                    border: "1px solid #26334d",
                    borderRadius: 6,
                    color: "#f4f6fb",
                    fontSize: 13,
                  }}
                  placeholder="e.g., Professional narrator, warm and inviting tone"
                />
              </div>
              <div style={{background: "#111a2d", padding: 12, borderRadius: 8, border: "1px solid #26334d", gridColumn: "span 2"}}>
                <label style={{fontSize: 11, color: "#91a4c7", textTransform: "uppercase", letterSpacing: "0.05em", display: "block", marginBottom: 6}}>Dialogue Preferences</label>
                <textarea
                  value={dialoguePreferences}
                  onChange={(e) => setDialoguePreferences(e.target.value)}
                  rows={3}
                  style={{
                    width: "100%",
                    padding: 10,
                    background: "#111a2d",
                    border: "1px solid #26334d",
                    borderRadius: 6,
                    color: "#f4f6fb",
                    fontSize: 13,
                  }}
                  placeholder="e.g., Minimal dialogue, focus on visual storytelling"
                />
              </div>
              <div style={{background: "#111a2d", padding: 12, borderRadius: 8, border: "1px solid #26334d", gridColumn: "span 2"}}>
                <label style={{fontSize: 11, color: "#91a4c7", textTransform: "uppercase", letterSpacing: "0.05em", display: "block", marginBottom: 6}}>User Constraints</label>
                <textarea
                  value={userConstraints}
                  onChange={(e) => setUserConstraints(e.target.value)}
                  rows={3}
                  style={{
                    width: "100%",
                    padding: 10,
                    background: "#111a2d",
                    border: "1px solid #26334d",
                    borderRadius: 6,
                    color: "#f4f6fb",
                    fontSize: 13,
                  }}
                  placeholder="e.g., Must include logo in top right corner"
                />
              </div>
              <div style={{background: "#111a2d", padding: 12, borderRadius: 8, border: "1px solid #26334d", gridColumn: "span 2"}}>
                <label style={{fontSize: 11, color: "#91a4c7", textTransform: "uppercase", letterSpacing: "0.05em", display: "block", marginBottom: 6}}>Production Notes</label>
                <textarea
                  value={productionNotes}
                  onChange={(e) => setProductionNotes(e.target.value)}
                  rows={3}
                  style={{
                    width: "100%",
                    padding: 10,
                    background: "#111a2d",
                    border: "1px solid #26334d",
                    borderRadius: 6,
                    color: "#f4f6fb",
                    fontSize: 13,
                  }}
                  placeholder="e.g., Must be completed by Friday for review"
                />
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}