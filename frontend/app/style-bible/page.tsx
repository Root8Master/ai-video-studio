"use client";

import { useEffect, useState, useCallback } from "react";
import { projectApi } from "../../sdk/projects";
import { productionApi } from "../../sdk/productions";
import { storyBriefApi } from "../../sdk/briefs";
import { scriptApi } from "../../sdk/scripts";
import { styleBibleApi } from "../../sdk/styleBibles";
import { characterApi } from "../../sdk/characters";
import { renderApi } from "../../sdk/renders";
import type { StyleBibleVersionCreate } from "../../sdk/styleBibles";

const api = {
  projectApi,
  productionApi,
  storyBriefApi,
  scriptApi,
  styleBibleApi,
  characterApi,
  renderApi,
};

export default function StyleBiblePage() {
  const [projectId, setProjectId] = useState<number | null>(null);
  const [projects, setProjects] = useState<{id: number; name: string}[]>([]);
  const [styles, setStyles] = useState<any[]>([]);
  const [currentStyle, setCurrentStyle] = useState<any>(null);
  const [title, setTitle] = useState("");
  const [styleDirection, setStyleDirection] = useState("");
  const [colorPalette, setColorPalette] = useState<string[]>(["#FF5733", "#333333"]);
  const [typography, setTypography] = useState<Record<string, any>>({});
  const [backgroundRules, setBackgroundRules] = useState<Record<string, any>>({});
  const [lightingRules, setLightingRules] = useState<Record<string, any>>({});
  const [compositionRules, setCompositionRules] = useState<Record<string, any>>({});
  const [characterDesignRules, setCharacterDesignRules] = useState<Record<string, any>>({});
  const [lineWeight, setLineWeight] = useState("");
  const [shapeLanguage, setShapeLanguage] = useState("");
  const [textureDetailLevel, setTextureDetailLevel] = useState("");
  const [motionTransition, setMotionTransition] = useState<Record<string, any>>({});
  const [consistencyRules, setConsistencyRules] = useState<string[]>([""]);
  const [exclusions, setExclusions] = useState<string[]>([""]);
  const [referenceAssetIds, setReferenceAssetIds] = useState("");
  const [bibleJson, setBibleJson] = useState("{}");
  const [styleJson, setStyleJson] = useState("{}");
  const [isApproved, setIsApproved] = useState(false);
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
        listStyles(pidNum);
      }
    }
  }, []);

  const listStyles = useCallback(async (pid: number) => {
    try {
      setLoading(true);
      const data = await api.styleBibleApi.list({ project_id: pid });
      setStyles(data);
      setCurrentStyle(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load style bibles");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadStyle = async (id: number) => {
    try {
      setLoading(true);
      const data = await api.styleBibleApi.get(id);
      setCurrentStyle(data);
      setTitle(data.title);
      setStyleDirection(data.style_direction || "");
      setColorPalette(JSON.parse(data.color_palette_json || '["#FF5733","#333333"]'));
      setTypography(JSON.parse(data.typography_json || "{}"));
      setBackgroundRules(JSON.parse(data.background_rules_json || "{}"));
      setLightingRules(JSON.parse(data.lighting_rules_json || "{}"));
      setCompositionRules(JSON.parse(data.composition_rules_json || "{}"));
      setCharacterDesignRules(JSON.parse(data.character_design_rules_json || "{}"));
      setLineWeight(data.line_weight || "");
      setShapeLanguage(data.shape_language || "");
      setTextureDetailLevel(data.texture_detail_level || "");
      setMotionTransition(JSON.parse(data.motion_transition_json || "{}"));
      setConsistencyRules(JSON.parse(data.consistency_rules_json || '[""]'));
      setExclusions(JSON.parse(data.exclusions_json || '[""]'));
      setReferenceAssetIds(data.reference_asset_ids || "");
      setBibleJson(data.bible_json || "{}");
      setStyleJson(data.style_json || "{}");
      setIsApproved(data.is_approved === 1);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load style bible");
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
      setStyles([]);
      setCurrentStyle(null);
      setTitle("");
      setStyleDirection("");
      setColorPalette(["#FF5733", "#333333"]);
      setTypography({});
      setBackgroundRules({});
      setLightingRules({});
      setCompositionRules({});
      setCharacterDesignRules({});
      setLineWeight("");
      setShapeLanguage("");
      setTextureDetailLevel("");
      setMotionTransition({});
      setConsistencyRules([""]);
      setExclusions([""]);
      setReferenceAssetIds("");
      setBibleJson("{}");
      setStyleJson("{}");
      setIsApproved(false);
      setError(null);
      setSuccess(null);
    } else {
      setProjectId(pid);
      const url = new URL(window.location.href);
      url.searchParams.set("projectId", pid.toString());
      window.history.replaceState({}, "", url.toString());
      setStyles([]);
      setCurrentStyle(null);
      setTitle("");
      setStyleDirection("");
      setColorPalette(["#FF5733", "#333333"]);
      setTypography({});
      setBackgroundRules({});
      setLightingRules({});
      setCompositionRules({});
      setCharacterDesignRules({});
      setLineWeight("");
      setShapeLanguage("");
      setTextureDetailLevel("");
      setMotionTransition({});
      setConsistencyRules([""]);
      setExclusions([""]);
      setReferenceAssetIds("");
      setBibleJson("{}");
      setStyleJson("{}");
      setIsApproved(false);
      setError(null);
      setSuccess(null);
      listStyles(pid);
    }
  };

  const handleColorChange = (idx: number, e: any) => {
    const newColors = [...colorPalette];
    newColors[idx] = e.target.value;
    setColorPalette(newColors);
  };

  const createStyleBible = async () => {
    if (!projectId) return;
    try {
      setLoading(true);
      const data: StyleBibleVersionCreate = {
        project_id: projectId,
        title: title.trim(),
        style_direction: styleDirection,
        color_palette: colorPalette,
        typography: typography,
        background_rules: backgroundRules,
        lighting_rules: lightingRules,
        composition_rules: compositionRules,
        character_design_rules: characterDesignRules,
        line_weight: lineWeight,
        shape_language: shapeLanguage,
        texture_detail_level: textureDetailLevel,
        motion_transition: motionTransition,
        consistency_rules: consistencyRules,
        exclusions: exclusions,
        reference_asset_ids: referenceAssetIds ? [parseInt(referenceAssetIds, 10)] : undefined,
        bible_json: bibleJson || "{}",
        style_json: styleJson || "{}",
        is_approved: false,
      };
      const rec = await api.styleBibleApi.create(data);
      setStyles([rec, ...styles]);
      setCurrentStyle(rec);
      setSuccess("Style Bible created successfully");
      setTimeout(() => setSuccess(null), 3000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create style bible");
    } finally {
      setLoading(false);
    }
  };

  const updateStyleBible = async () => {
    if (!currentStyle?.id) return;
    try {
      setLoading(true);
      const data: StyleBibleVersionCreate = {
        project_id: projectId!,
        title: title.trim(),
        style_direction: styleDirection,
        color_palette: colorPalette,
        typography: typography,
        background_rules: backgroundRules,
        lighting_rules: lightingRules,
        composition_rules: compositionRules,
        character_design_rules: characterDesignRules,
        line_weight: lineWeight,
        shape_language: shapeLanguage,
        texture_detail_level: textureDetailLevel,
        motion_transition: motionTransition,
        consistency_rules: consistencyRules,
        exclusions: exclusions,
        reference_asset_ids: referenceAssetIds ? [parseInt(referenceAssetIds, 10)] : undefined,
        bible_json: bibleJson || "{}",
        style_json: styleJson || "{}",
        is_approved: false,
      };
      const rec = await api.styleBibleApi.update(currentStyle.id, data);
      setStyles(styles.map((s) => s.id === rec.id ? rec : s));
      setCurrentStyle(rec);
      setSuccess("Style Bible updated successfully");
      setTimeout(() => setSuccess(null), 3000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update style bible");
    } finally {
      setLoading(false);
    }
  };

  const approveStyleBible = async () => {
    if (!currentStyle?.id) return;
    try {
      setLoading(true);
      const rec = await api.styleBibleApi.update(currentStyle.id, {
        ...currentStyle,
        is_approved: true,
      });
      setStyles(styles.map((s) => s.id === rec.id ? rec : s));
      setCurrentStyle(rec);
      setSuccess("Style Bible approved");
      setTimeout(() => setSuccess(null), 3000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to approve style bible");
    } finally {
      setLoading(false);
    }
  };

  if (!projectId) {
    return (
      <div style={{maxWidth: 1000, margin: "0 auto"}}>
        <header style={{marginBottom: 24}}>
          <h1 style={{fontSize: 28, margin: 0, color: "#f4f6fb", marginBottom: 4}}>Style Bible</h1>
          <p style={{color: "#91a4c7", margin: 0}}>Define visual style guidelines for consistent production.</p>
        </header>
        {error && (
          <div style={{background: "#2d1a1a", border: "1px solid #ff6b6b", borderRadius: 8, padding: 12, color: "#ff6b6b", fontSize: 13, marginBottom: 16}}>{error}</div>
        )}
        {success && (
          <div style={{background: "#1a2d1a", border: "1px solid #4ade80", borderRadius: 8, padding: 12, color: "#4ade80", fontSize: 13, marginBottom: 16}}>{success}</div>
        )}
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
          <p style={{fontSize: 11, color: "#91a4c7", marginTop: 8}}>Select a project to create or edit style bibles.</p>
        </div>
      </div>
    );
  }

  return (
    <div style={{maxWidth: 1000, margin: "0 auto"}}>
      <header style={{marginBottom: 24}}>
        <h1 style={{fontSize: 28, margin: 0, color: "#f4f6fb", marginBottom: 4}}>Style Bible</h1>
        <p style={{color: "#91a4c7", margin: 0}}>Define visual style guidelines for consistent production.</p>
      </header>

      {error && (
        <div style={{background: "#2d1a1a", border: "1px solid #ff6b6b", borderRadius: 8, padding: 12, color: "#ff6b6b", fontSize: 13, marginBottom: 16}}>{error}</div>
      )}
      {success && (
        <div style={{background: "#1a2d1a", border: "1px solid #4ade80", borderRadius: 8, padding: 12, color: "#4ade80", fontSize: 13, marginBottom: 16}}>{success}</div>
      )}

      <div style={{background: "#1f2a36", border: "1px solid #26334d", borderRadius: 12, padding: 20, marginBottom: 20}}>
        <div style={{display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16}}>
          <div>
            <h2 style={{margin: 0, fontSize: 18, color: "#f4f6fb"}}>Style Bible</h2>
            <div style={{fontSize: 11, color: "#91a4c7"}}>Version {currentStyle?.version || 1}</div>
          </div>
          <div style={{display: "flex", gap: 8}}>
            <button
              onClick={currentStyle ? updateStyleBible : createStyleBible}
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
              {loading ? "Saving..." : currentStyle ? "Update Style Bible" : "Create Style Bible"}
            </button>
            {currentStyle && !currentStyle.is_approved && <button
                onClick={approveStyleBible}
                disabled={loading}
                style={{
                  padding: "10px 20px",
                  background: "#2d4a2d",
                  border: "1px solid #3d663d",
                  borderRadius: 8,
                  color: "#9fe3bd",
                  cursor: loading ? "not-allowed" : "pointer",
                  fontSize: 13,
                }}
              >
                Approve Style Bible
              </button>}
          </div>
        </div>

        <div style={{background: "#111a2d", padding: 12, borderRadius: 8, border: "1px solid #26334d"}}>
          <label style={{fontSize: 11, color: "#91a4c7", textTransform: "uppercase", letterSpacing: "0.05em", display: "block", marginBottom: 6}}>Title</label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            style={{width: "100%", padding: 10, background: "#111a2d", border: "1px solid #26334d", borderRadius: 6, color: "#f4f6fb", fontSize: 13}}
          />
        </div>
        <div style={{background: "#111a2d", padding: 12, borderRadius: 8, border: "1px solid #26334d"}}>
          <label style={{fontSize: 11, color: "#91a4c7", textTransform: "uppercase", letterSpacing: "0.05em", display: "block", marginBottom: 6}}>Style Direction</label>
          <input
            value={styleDirection}
            onChange={(e) => setStyleDirection(e.target.value)}
            placeholder="e.g., Cinematic, Minimalist"
            style={{width: "100%", padding: 10, background: "#111a2d", border: "1px solid #26334d", borderRadius: 6, color: "#f4f6fb", fontSize: 13}}
          />
        </div>
        <div style={{background: "#111a2d", padding: 12, borderRadius: 8, border: "1px solid #26334d", gridColumn: "span 2"}}>
          <label style={{fontSize: 11, color: "#91a4c7", textTransform: "uppercase", letterSpacing: "0.05em", display: "block", marginBottom: 6}}>Color Palette</label>
          <div style={{display: "flex", gap: 8, marginBottom: 8}}>
            {colorPalette.map((color, idx) => (
              <div key={idx} style={{display: "flex", alignItems: "center", gap: 6}}>
                <input type="color" value={color} onChange={(e) => handleColorChange(idx, e)} />
                <input value={color} onChange={(e) => handleColorChange(idx, e)} style={{flex: 1, padding: 6, background: "#111a2d", border: "1px solid #26334d", borderRadius: 6, color: "#f4f6fb", fontSize: 12}} />
                <button onClick={() => setColorPalette([...colorPalette.slice(0, idx), ...colorPalette.slice(idx + 1)])} style={{padding: "4px 8px", background: "#2d1a1a", border: "1px solid #4a2a2a", borderRadius: 4, color: "#ff6b6b", cursor: "pointer", fontSize: 11}}>Remove</button>
              </div>
            ))}
            <button onClick={() => setColorPalette([...colorPalette, "#FF5733"])} style={{padding: "6px 12px", background: "#26334d", border: "1px solid #34435f", borderRadius: 6, color: "#f4f6fb", cursor: "pointer", fontSize: 12}}>Add Color</button>
          </div>
        </div>
      </div>
    </div>
  );
}
