"use client";

import { useEffect, useState, useCallback } from "react";

const API = process.env.NEXT_PUBLIC_API_BASE || "http://127.0.0.1:8000";

type MediaAsset = {
  id: number;
  filename: string;
  original_filename: string;
  mime_type: string;
  size_bytes: number;
  sha256: string;
  project_id: number | null;
  duration_seconds: number | null;
  width: number | null;
  height: number | null;
  fps: number | null;
  codec: string | null;
  audio_codec: string | null;
  status: string;
  error_message: string | null;
  created_at: string;
  updated_at: string;
};

type MediaUploadResponse = {
  asset_id: number;
  filename: string;
  sha256: string;
  size_bytes: number;
  message: string;
};

function fmtDuration(sec: number | null): string {
  if (!sec) return "-";
  const total = Math.round(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function fmtDate(iso: string | null): string {
  if (!iso) return "-";
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

function fmtBytes(bytes: number | null): string {
  if (bytes === null || bytes === undefined) return "-";
  const u = ["B", "KB", "MB", "GB", "TB"];
  let v = bytes;
  let i = 0;
  while (v >= 1024 && i < u.length - 1) { v /= 1024; i++; }
  return v.toFixed(1) + " " + u[i];
}

function mimeLabel(mt: string | null): string {
  if (!mt) return "unknown";
  if (mt.startsWith("video/")) return "Video";
  if (mt.startsWith("audio/")) return "Audio";
  if (mt.startsWith("image/")) return "Image";
  return mt;
}

function AssetCard({ asset, onSelect }: { asset: MediaAsset; onSelect: (a: MediaAsset) => void }) {
  return (
    <div style={{
      padding: 16,
      border: "1px solid #26334d",
      borderRadius: 12,
      background: "#111a2d",
      cursor: "pointer",
    }}
    onClick={() => onSelect(asset)}
    >
      <div style={{display: "flex", alignItems: "start", gap: 10, marginBottom: 6}}>
        <div style={{width: 36, height: 32, background: "#26334d", borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center", color: "#8a94a6", fontSize: 18}}>
          {asset.mime_type?.startsWith("video") ? "🎬" : asset.mime_type?.startsWith("audio") ? "🎵" : "🖼️"}
        </div>
        <div style={{flex: 1}}>
          <div style={{fontSize: 13, fontWeight: 600, color: "#f4f6fb", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap"}}>
            {asset.original_filename}
          </div>
          <div style={{fontSize: 11, color: "#8a94a6", marginTop: 2}}>
            {mimeLabel(asset.mime_type)} • {fmtBytes(asset.size_bytes)}
          </div>
        </div>
      </div>

      <div style={{display: "flex", gap: 10, flexWrap: "wrap", fontSize: 11, color: "#91a4c7", marginBottom: 8}}>
        <span>📐 {asset.width ?? "—"}x{asset.height ?? "—"}</span>
        <span>⏱ {fmtDuration(asset.duration_seconds)}</span>
        <span>🎞 {asset.codec || "—"}</span>
        {asset.audio_codec && <span>🔊 {asset.audio_codec}</span>}
        <span style={{color: asset.status === "completed" ? "#4ade80" : asset.status === "failed" ? "#ff6b6b" : "#f5a623", fontSize: 11}}>
          {asset.status}
        </span>
      </div>

      <div style={{display: "flex", gap: 6, marginTop: 8}}>
        <button
          onClick={(e) => { e.stopPropagation(); window.open(`${API}/api/v1/media/${asset.id}/file`, "_blank"); }}
          style={{
            flex: 1,
            padding: "6px 10px",
            background: "#1f2a36",
            border: "1px solid #34435f",
            borderRadius: 6,
            color: "#f4f6fb",
            fontSize: 11,
            cursor: "pointer",
          }}
        >
          Open File
        </button>
        <button
          onClick={(e) => { e.stopPropagation(); onSelect(asset); }}
          style={{
            padding: "6px 10px",
            background: "#1f2a36",
            border: "1px solid #34435f",
            borderRadius: 6,
            color: "#f4f6fb",
            fontSize: 11,
            cursor: "pointer",
          }}
        >
          Details
        </button>
      </div>
    </div>
  );
}

function AssetDetail({ asset, onClose }: { asset: MediaAsset; onClose: () => void }) {
  return (
    <div style={{padding: 20, borderRadius: 8, background: "#111a2d"}}>
      <div style={{display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16}}>
        <h2 style={{margin: 0, color: "#f4f6fb", fontSize: 20}}>{asset.original_filename}</h2>
        <button onClick={onClose} style={{background: "none", border: "none", color: "#91a4c7", cursor: "pointer", fontSize: 24}}>✕</button>
      </div>
      <div style={{marginTop: 20, display: "flex", gap: 24}}>
        <div style={{flex: 1}}>
          <div style={{fontSize: 11, color: "#91a4c7", marginBottom: 4}}>Filename</div>
          <div style={{color: "#f4f6fb", fontSize: 13, marginBottom: 8, wordBreak: "break-all"}}>{asset.filename}</div>
          <div style={{fontSize: 11, color: "#91a4c7", marginBottom: 4}}>Original Name</div>
          <div style={{color: "#f4f6fb", marginBottom: 8, wordBreak: "break-all"}}>{asset.original_filename}</div>
          <div style={{fontSize: 11, color: "#91a4c7", marginBottom: 4}}>MIME Type</div>
          <div style={{color: "#f4f6fb", marginBottom: 8}}>{asset.mime_type}</div>
          <div style={{fontSize: 11, color: "#91a4c7", marginBottom: 4}}>Size</div>
          <div style={{color: "#f4f6fb", marginBottom: 8}}>{fmtBytes(asset.size_bytes)}</div>
          <div style={{fontSize: 11, color: "#91a4c7", marginBottom: 4}}>SHA-256</div>
          <div style={{color: "#f4f6fb", fontSize: 11, marginBottom: 8, wordBreak: "break-all"}}>{asset.sha256}</div>
        </div>
        <div style={{flex: 1}}>
          <div style={{fontSize: 11, color: "#91a4c7", marginBottom: 4}}>Status</div>
          <div style={{color: asset.status === "completed" ? "#4ade80" : asset.status === "failed" ? "#ff6b6b" : "#f5a623", marginBottom: 8}}>{asset.status}</div>
          <div style={{fontSize: 11, color: "#91a4c7", marginBottom: 4}}>Duration</div>
          <div style={{color: "#f4f6fb", marginBottom: 8}}>{fmtDuration(asset.duration_seconds)}</div>
          <div style={{fontSize: 11, color: "#91a4c7", marginBottom: 4}}>Resolution</div>
          <div style={{color: "#f4f6fb", marginBottom: 8}}>{asset.width ?? "—"} x {asset.height ?? "—"}</div>
          <div style={{fontSize: 11, color: "#91a4c7", marginBottom: 4}}>Codec</div>
          <div style={{color: "#f4f6fb", marginBottom: 8}}>{asset.codec || "—"}</div>
          <div style={{fontSize: 11, color: "#91a4c7", marginBottom: 4}}>Audio Codec</div>
          <div style={{color: "#f4f6fb", marginBottom: 8}}>{asset.audio_codec || "—"}</div>
          <div style={{fontSize: 11, color: "#91a4c7", marginBottom: 4}}>Created</div>
          <div style={{color: "#f4f6fb", marginBottom: 8}}>{fmtDate(asset.created_at)}</div>
          <div style={{fontSize: 11, color: "#91a4c7", marginBottom: 4}}>Updated</div>
          <div style={{color: "#f4f6fb", marginBottom: 8}}>{fmtDate(asset.updated_at)}</div>
        </div>
      </div>
      <div style={{marginTop: 20, display: "flex", gap: 10, flexWrap: "wrap"}}>
        <button
          onClick={() => window.open(`${API}/api/v1/media/${asset.id}/file`, "_blank")}
          style={{
            padding: "8px 14px",
            background: "#1f2a36",
            border: "1px solid #34435f",
            borderRadius: 6,
            color: "#f4f6fb",
            fontSize: 12,
            cursor: "pointer",
          }}
        >
          Open Original File
        </button>
        <button
          onClick={() => window.open(`${API}/api/v1/media/${asset.id}/thumbnail`, "_blank")}
          style={{
            padding: "8px 14px",
            background: "#1f2a36",
            border: "1px solid #34435f",
            borderRadius: 6,
            color: "#f4f6fb",
            fontSize: 12,
            cursor: "pointer",
          }}
        >
          Open Thumbnail
        </button>
        <button
          onClick={() => window.open(`${API}/api/v1/media/${asset.id}/proxy`, "_blank")}
          style={{
            padding: "8px 14px",
            background: "#1f2a36",
            border: "1px solid #34435f",
            borderRadius: 6,
            color: "#f4f6fb",
            fontSize: 12,
            cursor: "pointer",
          }}
        >
          Open Proxy
        </button>
        <button
          onClick={() => window.open(`${API}/api/v1/media/${asset.id}/audio`, "_blank")}
          style={{
            padding: "8px 14px",
            background: "#1f2a36",
            border: "1px solid #34435f",
            borderRadius: 6,
            color: "#f4f6fb",
            fontSize: 12,
            cursor: "pointer",
          }}
        >
          Open Audio
        </button>
      </div>
    </div>
  );
}

function App() {
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedAsset, setSelectedAsset] = useState<MediaAsset | null>(null);
  const [uploads, setUploads] = useState<{file: File; status: "pending" | "uploading" | "done" | "error"; progress: number; error: string | null}[]>([]);

  const loadAssets = useCallback(async () => {
    try {
      setLoading(true);
      const r = await fetch(`${API}/api/v1/media`);
      if (!r.ok) throw new Error(`API returned ${r.status}`);
      const data = await r.json();
      setAssets(data.assets || []);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load media");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAssets();
  }, [loadAssets]);

  const uploadFile = async (file: File): Promise<void> => {
    setUploads(prev => [...prev, {file, status: "uploading", progress: 0, error: null}]);

    try {
      const formData = new FormData();
      formData.append("files", file);

      const xhr = new XMLHttpRequest();

      xhr.upload.addEventListener("progress", (e) => {
        if (e.lengthComputable) {
          setUploads(prev => prev.map(f => f.file === file ? {...f, progress: Math.round((e.loaded / e.total) * 100)} : f));
        }
      });

      xhr.addEventListener("load", async () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          const data: MediaUploadResponse[] = JSON.parse(xhr.responseText);
          setUploads(prev => prev.map(f => f.file === file ? {...f, status: "done", progress: 100} : f));
          await loadAssets();
        } else {
          let errText = "";
          try { errText = await xhr.response.text(); } catch {}
          setUploads(prev => prev.map(f => f.file === file ? {...f, status: "error", error: errText || "Upload failed"} : f));
          setError(errText || `Upload failed: ${xhr.status}`);
        }
      });

      xhr.addEventListener("error", () => {
        setUploads(prev => prev.map(f => f.file === file ? {...f, status: "error", error: "Upload failed - network error"} : f));
        setError("Upload failed - network error");
      });

      xhr.open("POST", `${API}/api/v1/media/upload`);
      xhr.send(formData);
    } catch (e: any) {
      setUploads(prev => prev.map(f => f.file === file ? {...f, status: "error", error: e.message} : f));
      setError(e.message);
    }
  };

  return (
    <div style={{maxWidth: 1400, margin: "0 auto", padding: "24px", fontFamily: "system-ui, -apple-system, sans-serif"}}>
      <header style={{display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24}}>
        <div>
          <h1 style={{fontSize: 28, margin: 0, color: "#f4f6fb", marginBottom: 4}}>AI Video Studio</h1>
          <p style={{color: "#91a4c7", margin: 0}}>Media Library • Phase 2</p>
        </div>
        <div style={{display: "flex", gap: 10, alignItems: "center"}}>
          <button
            onClick={loadAssets}
            disabled={loading}
            style={{
              padding: "8px 16px",
              background: "#1f2a36",
              border: "1px solid #34435f",
              borderRadius: 8,
              color: "#f4f6fb",
              fontSize: 13,
              cursor: loading ? "not-allowed" : "pointer",
            }}
          >
            {loading ? "Loading..." : "Refresh"}
          </button>
        </div>
      </header>

      {error && (
        <div style={{background: "#2d1a1a", border: "1px solid #ff6b6b", borderRadius: 8, padding: 12, marginBottom: 20, color: "#ff6b6b", fontSize: 13}}>
          {error}
        </div>
      )}

      <div style={{display: "flex", flexDirection: "column", gap: 20}}>
        <section style={{background: "#1f2a36", border: "1px solid #26334d", borderRadius: 12, padding: 20, marginBottom: 24}}>
          <div style={{display: "flex", alignItems: "center", gap: 12, marginBottom: 16}}>
            <div style={{width: 36, height: 32, background: "#26334d", borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", color: "#91a4c7", fontSize: 18}}>
              📤
            </div>
            <div>
              <div style={{fontWeight: 600, color: "#f4f6fb", fontSize: 15}}>Upload Media</div>
              <div style={{fontSize: 12, color: "#91a4c7"}}>Supports video, audio, and images</div>
            </div>
          </div>

          <div style={{display: "flex", gap: 12, alignItems: "center", marginBottom: 16}}>
            <input
              type="file"
              multiple
              onChange={(e) => {
                if (e.target.files) {
                  for (const f of Array.from(e.target.files)) {
                    uploadFile(f);
                  }
                }
              }}
              style={{display: "none"}}
            />
            <button
              onClick={() => (document.querySelector('input[type="file"]') as HTMLInputElement)?.click()}
              style={{
                padding: "10px 20px",
                background: "#26334d",
                border: "2px dashed #34435f",
                borderRadius: 8,
                color: "#91a4c7",
                cursor: "pointer",
                fontSize: 13,
              }}
            >
              Select files
            </button>
            <span style={{fontSize: 11, color: "#91a4c7"}}>Supported: MP4, MOV, AVI, MKV, WEBM, MP3, WAV, AAC, FLAC, JPG, PNG, GIF, WebP</span>
          </div>

          {uploads.length > 0 && (
            <div style={{marginTop: 12, padding: "8px 12px", background: "#0f1624", borderRadius: 8, border: "1px solid #26334d"}}>
              <div style={{fontSize: 12, fontWeight: 600, color: "#91a4c7", marginBottom: 8}}>Upload Queue</div>
              {uploads.map((u, idx) => (
                <div key={idx} style={{display: "flex", alignItems: "center", gap: 8, marginBottom: 6, padding: "6px 10px", background: "#111a2d", borderRadius: 8, fontSize: 13, color: "#f4f6fb"}}>
                  <span style={{fontSize: 16, marginRight: 8}}>
                    {u.status === "done" ? "✅" : u.status === "error" ? "❌" : "⏳"}
                  </span>
                  <span style={{flex: 1, fontSize: 13, color: "#f4f6fb", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap"}}>
                    {u.file.name}
                  </span>
                  <span style={{fontSize: 11, color: "#8a94a6", marginLeft: 8}}>
                    {fmtBytes(u.file.size)}
                  </span>
                  <span style={{fontSize: 11, color: "#91a4c7", marginLeft: 8}}>{Math.round(u.progress)}%</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section style={{background: "#1f2a36", border: "1px solid #26334d", borderRadius: 12, padding: 20, marginBottom: 24}}>
          <div style={{display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16}}>
            <h2 style={{margin: 0, fontSize: 18, color: "#f4f6fb"}}>Media Library</h2>
            {loading && <span style={{fontSize: 12, color: "#9fe3bd"}}>Loading…</span>}
          </div>

          {assets.length === 0 ? (
            <div style={{textAlign: "center", padding: 40, color: "#91a4c7"}}>
              <div style={{fontSize: 24, marginBottom: 8}}>📭</div>
              <div style={{fontSize: 14, fontWeight: 600, marginBottom: 4}}>No media yet</div>
              <div style={{fontSize: 11, color: "#91a4c7"}}>Upload your first video or audio file to get started.</div>
            </div>
          ) : (
            <div style={{display: "grid", gap: 16}}>
              {assets.map((a) => (
                <AssetCard key={a.id} asset={a} onSelect={setSelectedAsset} />
              ))}
            </div>
          )}
        </section>
      </div>

      {selectedAsset && (
        <AssetDetail asset={selectedAsset} onClose={() => setSelectedAsset(null)} />
      )}
    </div>
  );
}

export default App;
