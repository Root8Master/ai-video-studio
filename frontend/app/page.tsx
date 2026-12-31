"use client";

import { useCallback, useEffect, useState } from "react";
import { API, request } from "../sdk/apiBase";

type Project = { id: number; name: string };
type Asset = { id: number; original_filename: string; mime_type: string };
type Version = { id: number; version: number; title: string; is_approved: number };
type Render = { id: number; storyboard_version_id: number | null; output_filename: string; status: string; progress: number; error_message: string | null };
type Scene = { title: string; duration: number; image: number | null };

const emptyScene: Scene = { title: "", duration: 3, image: null };
const fileUrl = (id: number) => `${API}/api/v1/media/${id}/file`;
const post = <T,>(path: string, body: unknown) => request<T>(path, { method: "POST", body: JSON.stringify(body) });

export default function Studio() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [pid, setPid] = useState(0);
  const [name, setName] = useState("");
  const [assets, setAssets] = useState<Asset[]>([]);
  const [versions, setVersions] = useState<Version[]>([]);
  const [renders, setRenders] = useState<Render[]>([]);
  const [scenes, setScenes] = useState<Scene[]>([emptyScene]);
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");

  const run = async (label: string, job: () => Promise<void>) => {
    setBusy(label);
    setNote("");
    try { await job(); } catch (e) { setNote((e as Error).message); }
    setBusy("");
  };

  const loadProjects = useCallback(async () => {
    const list = await request<Project[]>("/api/v1/projects");
    setProjects(list);
    setPid((p) => p || list[0]?.id || 0);
  }, []);

  const refresh = useCallback(async () => {
    if (!pid) return;
    const [m, v, r] = await Promise.all([
      request<{ assets: Asset[] }>(`/api/v1/media?project_id=${pid}&limit=100`),
      request<Version[]>(`/api/v1/storyboard-versions?project_id=${pid}&limit=100`),
      request<Render[]>("/api/v1/renders?limit=100"),
    ]);
    setAssets(m.assets);
    setVersions(v);
    const ids = new Set(v.map((x) => x.id));
    setRenders(r.filter((x) => x.storyboard_version_id && ids.has(x.storyboard_version_id)));
  }, [pid]);

  useEffect(() => { loadProjects().catch((e) => setNote(`Cannot reach API at ${API}: ${e.message}`)); }, [loadProjects]);

  // Poll so render status stays live.
  useEffect(() => {
    const tick = () => refresh().catch((e) => setNote(e.message));
    tick();
    const timer = setInterval(tick, 3000);
    return () => clearInterval(timer);
  }, [refresh]);

  const createProject = () => run("Creating project", async () => {
    const p = await post<Project>("/api/v1/projects", { name });
    setName("");
    await loadProjects();
    setPid(p.id);
  });

  const upload = (files: FileList) => run("Uploading", async () => {
    const form = new FormData();
    Array.from(files).forEach((f) => form.append("files", f));
    form.append("project_id", String(pid));
    const res = await fetch(`${API}/api/v1/media/upload`, { method: "POST", body: form });
    if (!res.ok) throw new Error(await res.text());
    const results: { message?: string; filename: string }[] = await res.json();
    setNote(results.filter((r) => r.message?.includes("duplicate")).map((r) => `${r.filename}: already uploaded (may belong to another project)`).join(". "));
    await refresh();
  });

  const render = () => run("Starting render", async () => {
    const v = await post<Version>("/api/v1/storyboard-versions", {
      project_id: pid,
      scenes: scenes.map((s, i) => ({ scene_id: i + 1, order: i + 1, title: s.title, duration_seconds: s.duration, background_ref: s.image })),
    });
    await post(`/api/v1/storyboard-versions/${v.id}/approve`, { gate: "storyboard" });
    await post(`/api/v1/storyboard-versions/${v.id}/render`, { storyboard_version_id: v.id, composition_id: "StoryboardComposition", output_filename: `video-p${pid}-${Date.now()}.mp4` });
    await refresh();
  });

  const edit = (i: number, change: Partial<Scene>) => setScenes(scenes.map((s, j) => (j === i ? { ...s, ...change } : s)));
  const images = assets.filter((a) => a.mime_type.startsWith("image/"));
  const valid = pid > 0 && scenes.every((s) => s.duration > 0 && (s.title.trim() || s.image));

  return (
    <main>
      <style>{`
        body{margin:0;background:#10141c;color:#eef1f6;font:15px system-ui,sans-serif}
        main{max-width:1100px;margin:auto;padding:16px}
        section{margin-top:24px;border-top:1px solid #2b3445;padding-top:12px}
        input,select,button{font:inherit;color:inherit;background:#1a2130;border:1px solid #3a465c;border-radius:6px;padding:7px 10px;max-width:100%}
        button{cursor:pointer}button:disabled{opacity:.4;cursor:default}
        .primary{background:#e8b04b;border-color:#e8b04b;color:#17120a}
        a{color:#8ab8ff}.row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:8px}
        .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px}
        .grid img,.grid video{width:100%;height:150px;object-fit:contain;background:#000}
        .grid div{overflow-wrap:anywhere}
      `}</style>

      <h1>Video Studio</h1>
      <div className="row">
        <select aria-label="Project" value={pid} onChange={(e) => { setPid(Number(e.target.value)); setScenes([emptyScene]); }}>
          {!projects.length && <option value={0}>No project yet</option>}
          {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <input aria-label="New project name" placeholder="New project name" value={name} onChange={(e) => setName(e.target.value)} />
        <button onClick={createProject} disabled={!name.trim()}>Create project</button>
      </div>
      <p role="status">{busy ? `${busy}…` : note}</p>

      <section>
        <h2>1. Files</h2>
        <input type="file" multiple aria-label="Upload files" disabled={!pid} onChange={(e) => { if (e.target.files?.length) upload(e.target.files); e.target.value = ""; }} />
        <div className="grid">
          {assets.map((a) => (
            <div key={a.id}>
              {a.mime_type.startsWith("image/") && <img src={fileUrl(a.id)} alt={a.original_filename} />}
              {a.mime_type.startsWith("video/") && <video src={fileUrl(a.id)} controls />}
              <p>{a.original_filename}<br /><a href={`${fileUrl(a.id)}`}>Download</a></p>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2>2. Scenes</h2>
        {scenes.map((s, i) => (
          <div className="row" key={i}>
            <span>{i + 1}.</span>
            <input aria-label="Scene text" placeholder="Scene text" value={s.title} onChange={(e) => edit(i, { title: e.target.value })} />
            <select aria-label="Scene image" value={s.image ?? ""} onChange={(e) => edit(i, { image: Number(e.target.value) || null })}>
              <option value="">No image (text card)</option>
              {images.map((a) => <option key={a.id} value={a.id}>{a.original_filename}</option>)}
            </select>
            <input aria-label="Seconds" type="number" min={1} style={{ width: 80 }} value={s.duration} onChange={(e) => edit(i, { duration: Number(e.target.value) })} /> sec
            <button onClick={() => setScenes(scenes.filter((_, j) => j !== i))} disabled={scenes.length === 1}>Remove</button>
          </div>
        ))}
        <div className="row">
          <button onClick={() => setScenes([...scenes, emptyScene])}>Add scene</button>
          <button className="primary" onClick={render} disabled={!valid || !!busy}>Render video</button>
        </div>
      </section>

      <section>
        <h2>3. Videos</h2>
        {!renders.length && <p>No videos yet. Add scenes and render.</p>}
        <div className="grid">
          {renders.map((r) => (
            <div key={r.id}>
              {r.status === "completed" && <video src={`${API}/api/v1/renders/${r.id}/file`} controls />}
              <p>
                Version {versions.find((v) => v.id === r.storyboard_version_id)?.version}: {r.status}
                {r.status !== "completed" && r.status !== "failed" && <> <progress max={100} value={r.progress} /></>}
                <br />
                {r.status === "completed" && <a href={`${API}/api/v1/renders/${r.id}/file`}>Download</a>}
                {r.error_message && <span>{r.error_message.slice(-300)}</span>}
              </p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
