import os
import sqlite3
from pathlib import Path

DB_PATH = os.getenv("DATABASE_PATH", "./data/studio.sqlite3")

def connect():
    Path(DB_PATH).parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def create_media_asset(
    filename: str,
    original_filename: str,
    mime_type: str,
    size_bytes: int,
    sha256: str,
    project_id: int | None = None,
) -> int:
    with connect() as conn:
        cur = conn.execute(
            """
            INSERT INTO media_assets (filename, original_filename, mime_type, size_bytes, sha256, project_id)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (filename, original_filename, mime_type, size_bytes, sha256, project_id),
        )
        conn.commit()
        return cur.lastrowid


def get_media_asset(asset_id: int) -> dict | None:
    with connect() as conn:
        row = conn.execute(
            "SELECT * FROM media_assets WHERE id = ?", (asset_id,)
        ).fetchone()
        return dict(row) if row else None


def get_media_asset_by_sha256(sha256: str) -> dict | None:
    with connect() as conn:
        row = conn.execute(
            "SELECT * FROM media_assets WHERE sha256 = ?", (sha256,)
        ).fetchone()
        return dict(row) if row else None


def list_media_assets(
    project_id: int | None = None,
    status: str | None = None,
    limit: int = 50,
    offset: int = 0,
) -> list[dict]:
    with connect() as conn:
        query = "SELECT * FROM media_assets WHERE 1=1"
        params: list = []
        if project_id is not None:
            query += " AND project_id = ?"
            params.append(project_id)
        if status is not None:
            query += " AND status = ?"
            params.append(status)
        query += " ORDER BY created_at DESC LIMIT ? OFFSET ?"
        params.extend([limit, offset])
        rows = conn.execute(query, params).fetchall()
        return [dict(row) for row in rows]


def update_media_asset(asset_id: int, updates: dict) -> bool:
    if not updates:
        return False
    fields = ", ".join(f"{k} = ?" for k in updates)
    values = list(updates.values()) + [asset_id]
    with connect() as conn:
        cur = conn.execute(
            f"UPDATE media_assets SET {fields}, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
            values,
        )
        conn.commit()
        return cur.rowcount > 0


def create_media_processing_job(
    asset_id: int,
    job_type: str,
    max_retries: int = 3,
) -> int:
    with connect() as conn:
        cur = conn.execute(
            """
            INSERT INTO media_processing_jobs (asset_id, job_type, max_retries)
            VALUES (?, ?, ?)
            """,
            (asset_id, job_type, max_retries),
        )
        conn.commit()
        return cur.lastrowid


def get_media_processing_job(job_id: int) -> dict | None:
    with connect() as conn:
        row = conn.execute(
            "SELECT * FROM media_processing_jobs WHERE id = ?", (job_id,)
        ).fetchone()
        return dict(row) if row else None


def get_media_processing_jobs_by_asset(asset_id: int) -> list[dict]:
    with connect() as conn:
        rows = conn.execute(
            "SELECT * FROM media_processing_jobs WHERE asset_id = ? ORDER BY created_at ASC",
            (asset_id,),
        ).fetchall()
        return [dict(row) for row in rows]


def update_media_processing_job(job_id: int, updates: dict) -> bool:
    if not updates:
        return False
    fields = ", ".join(f"{k} = ?" for k in updates)
    values = list(updates.values()) + [job_id]
    with connect() as conn:
        cur = conn.execute(
            f"UPDATE media_processing_jobs SET {fields}, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
            values,
        )
        conn.commit()
        return cur.rowcount > 0


def create_media_scene(
    asset_id: int,
    start_time: float,
    end_time: float,
    score: float | None = None,
) -> int:
    with connect() as conn:
        cur = conn.execute(
            """
            INSERT INTO media_scenes (asset_id, start_time, end_time, score)
            VALUES (?, ?, ?, ?)
            """,
            (asset_id, start_time, end_time, score),
        )
        conn.commit()
        return cur.lastrowid


def list_media_scenes(asset_id: int) -> list[dict]:
    with connect() as conn:
        rows = conn.execute(
            "SELECT * FROM media_scenes WHERE asset_id = ? ORDER BY start_time ASC",
            (asset_id,),
        ).fetchall()
        return [dict(row) for row in rows]


def create_media_transcript(
    asset_id: int,
    language: str,
    segments_json: str,
    full_text: str | None = None,
) -> int:
    with connect() as conn:
        cur = conn.execute(
            """
            INSERT INTO media_transcripts (asset_id, language, segments_json, full_text)
            VALUES (?, ?, ?, ?)
            """,
            (asset_id, language, segments_json, full_text),
        )
        conn.commit()
        return cur.lastrowid


def list_media_transcripts(asset_id: int) -> list[dict]:
    with connect() as conn:
        rows = conn.execute(
            "SELECT * FROM media_transcripts WHERE asset_id = ? ORDER BY created_at DESC",
            (asset_id,),
        ).fetchall()
        return [dict(row) for row in rows]


def init_db():
    with connect() as conn:
        conn.executescript('''
        CREATE TABLE IF NOT EXISTS projects (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            description TEXT NOT NULL DEFAULT '',
            status TEXT NOT NULL DEFAULT 'draft',
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS jobs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            project_id INTEGER,
            job_type TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'queued',
            payload_json TEXT NOT NULL DEFAULT '{}',
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(project_id) REFERENCES projects(id)
        );
        CREATE TABLE IF NOT EXISTS media_assets (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            filename TEXT NOT NULL,
            original_filename TEXT NOT NULL,
            mime_type TEXT NOT NULL,
            size_bytes INTEGER NOT NULL,
            sha256 TEXT NOT NULL,
            project_id INTEGER,
            duration_seconds REAL,
            width INTEGER,
            height INTEGER,
            fps REAL,
            codec TEXT,
            audio_codec TEXT,
            status TEXT NOT NULL DEFAULT 'uploaded',
            error_message TEXT,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(project_id) REFERENCES projects(id)
        );
        CREATE TABLE IF NOT EXISTS media_processing_jobs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            asset_id INTEGER NOT NULL,
            job_type TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'queued',
            progress INTEGER NOT NULL DEFAULT 0,
            output_path TEXT,
            error_message TEXT,
            retry_count INTEGER NOT NULL DEFAULT 0,
            max_retries INTEGER NOT NULL DEFAULT 3,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            completed_at TEXT,
            FOREIGN KEY(asset_id) REFERENCES media_assets(id)
        );
        CREATE TABLE IF NOT EXISTS media_scenes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            asset_id INTEGER NOT NULL,
            start_time REAL NOT NULL,
            end_time REAL NOT NULL,
            score REAL,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(asset_id) REFERENCES media_assets(id)
        );
        CREATE TABLE IF NOT EXISTS media_transcripts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            asset_id INTEGER NOT NULL,
            language TEXT NOT NULL,
            segments_json TEXT NOT NULL DEFAULT '[]',
            full_text TEXT,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(asset_id) REFERENCES media_assets(id)
        );
        CREATE INDEX IF NOT EXISTS idx_media_assets_project_id ON media_assets(project_id);
        CREATE INDEX IF NOT EXISTS idx_media_assets_sha256 ON media_assets(sha256);
        CREATE INDEX IF NOT EXISTS idx_media_processing_jobs_asset_id ON media_processing_jobs(asset_id);
        CREATE INDEX IF NOT EXISTS idx_media_processing_jobs_status ON media_processing_jobs(status);
        CREATE INDEX IF NOT EXISTS idx_media_scenes_asset_id ON media_scenes(asset_id);
        CREATE INDEX IF NOT EXISTS idx_media_transcripts_asset_id ON media_transcripts(asset_id);
        ''')
