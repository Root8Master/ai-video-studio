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


# --- Creative Brief CRUD ---

def create_creative_brief(project_id: int, brief_json: str, status: str = "draft") -> int:
    with connect() as conn:
        cur = conn.execute(
            """
            INSERT INTO creative_briefs (project_id, brief_json, status)
            VALUES (?, ?, ?)
            """,
            (project_id, brief_json, status),
        )
        conn.commit()
        return cur.lastrowid


def get_creative_brief(project_id: int) -> dict | None:
    with connect() as conn:
        row = conn.execute(
            "SELECT * FROM creative_briefs WHERE project_id = ? ORDER BY updated_at DESC LIMIT 1",
            (project_id,),
        ).fetchone()
        return dict(row) if row else None


def update_creative_brief(project_id: int, brief_json: str, status: str | None = None) -> bool:
    with connect() as conn:
        if status is not None:
            cur = conn.execute(
                "UPDATE creative_briefs SET brief_json = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE project_id = ?",
                (brief_json, status, project_id),
            )
        else:
            cur = conn.execute(
                "UPDATE creative_briefs SET brief_json = ?, updated_at = CURRENT_TIMESTAMP WHERE project_id = ?",
                (brief_json, project_id),
            )
        conn.commit()
        return cur.rowcount > 0


# --- Media Analysis CRUD ---

def create_media_analysis(project_id: int, analysis_type: str, asset_id: int | None = None) -> int:
    with connect() as conn:
        cur = conn.execute(
            """
            INSERT INTO media_analyses (project_id, asset_id, analysis_type, analysis_json, status)
            VALUES (?, ?, ?, '{}', 'queued')
            """,
            (project_id, asset_id, analysis_type),
        )
        conn.commit()
        return cur.lastrowid


def get_media_analysis(analysis_id: int) -> dict | None:
    with connect() as conn:
        row = conn.execute(
            "SELECT * FROM media_analyses WHERE id = ?", (analysis_id,)
        ).fetchone()
        return dict(row) if row else None


def update_media_analysis(analysis_id: int, analysis_json: str | None = None,
                          status: str | None = None, error_message: str | None = None) -> bool:
    updates = {}
    if analysis_json is not None:
        updates["analysis_json"] = analysis_json
    if status is not None:
        updates["status"] = status
    if error_message is not None:
        updates["error_message"] = error_message
    if not updates:
        return False
    fields = ", ".join(f"{k} = ?" for k in updates)
    values = list(updates.values()) + [analysis_id]
    with connect() as conn:
        cur = conn.execute(
            f"UPDATE media_analyses SET {fields}, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
            values,
        )
        conn.commit()
        return cur.rowcount > 0


def list_media_analyses(project_id: int) -> list[dict]:
    with connect() as conn:
        rows = conn.execute(
            "SELECT * FROM media_analyses WHERE project_id = ? ORDER BY created_at DESC",
            (project_id,),
        ).fetchall()
        return [dict(row) for row in rows]


# --- Creative Concept CRUD ---

def create_creative_concept(project_id: int, concept_json: str, version: int = 1,
                            selected: bool = False) -> int:
    with connect() as conn:
        if selected:
            conn.execute(
                "UPDATE creative_concepts SET selected = 0 WHERE project_id = ?",
                (project_id,),
            )
        cur = conn.execute(
            """
            INSERT INTO creative_concepts (project_id, concept_json, version, selected)
            VALUES (?, ?, ?, ?)
            """,
            (project_id, concept_json, version, 1 if selected else 0),
        )
        conn.commit()
        return cur.lastrowid


def get_creative_concept(concept_id: int) -> dict | None:
    with connect() as conn:
        row = conn.execute(
            "SELECT * FROM creative_concepts WHERE id = ?", (concept_id,)
        ).fetchone()
        return dict(row) if row else None


def list_creative_concepts(project_id: int) -> list[dict]:
    with connect() as conn:
        rows = conn.execute(
            "SELECT * FROM creative_concepts WHERE project_id = ? ORDER BY created_at DESC",
            (project_id,),
        ).fetchall()
        return [dict(row) for row in rows]


def select_creative_concept(concept_id: int) -> bool:
    with connect() as conn:
        row = conn.execute(
            "SELECT project_id FROM creative_concepts WHERE id = ?", (concept_id,)
        ).fetchone()
        if not row:
            return False
        project_id = row["project_id"]
        conn.execute(
            "UPDATE creative_concepts SET selected = 0 WHERE project_id = ?",
            (project_id,),
        )
        cur = conn.execute(
            "UPDATE creative_concepts SET selected = 1 WHERE id = ?",
            (concept_id,),
        )
        conn.commit()
        return cur.rowcount > 0


# --- Storyboard CRUD ---

def create_storyboard(project_id: int, storyboard_json: str, concept_id: int | None = None,
                      version: int = 1, status: str = "draft",
                      total_duration: float | None = None) -> int:
    with connect() as conn:
        cur = conn.execute(
            """
            INSERT INTO storyboards (project_id, concept_id, storyboard_json, status, total_duration, version)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (project_id, concept_id, storyboard_json, status, total_duration, version),
        )
        conn.commit()
        return cur.lastrowid


def get_storyboard(storyboard_id: int) -> dict | None:
    with connect() as conn:
        row = conn.execute(
            "SELECT * FROM storyboards WHERE id = ?", (storyboard_id,)
        ).fetchone()
        return dict(row) if row else None


def list_storyboards(project_id: int) -> list[dict]:
    with connect() as conn:
        rows = conn.execute(
            "SELECT * FROM storyboards WHERE project_id = ? ORDER BY created_at DESC",
            (project_id,),
        ).fetchall()
        return [dict(row) for row in rows]


def update_storyboard(storyboard_id: int, storyboard_json: str | None = None,
                      status: str | None = None, total_duration: float | None = None,
                      version: int | None = None) -> bool:
    updates = {}
    if storyboard_json is not None:
        updates["storyboard_json"] = storyboard_json
    if status is not None:
        updates["status"] = status
    if total_duration is not None:
        updates["total_duration"] = total_duration
    if version is not None:
        updates["version"] = version
    if not updates:
        return False
    fields = ", ".join(f"{k} = ?" for k in updates)
    values = list(updates.values()) + [storyboard_id]
    with connect() as conn:
        cur = conn.execute(
            f"UPDATE storyboards SET {fields}, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
            values,
        )
        conn.commit()
        return cur.rowcount > 0


def create_storyboard_scene(storyboard_id: int, scene_order: int,
                            scene_json: str) -> int:
    with connect() as conn:
        cur = conn.execute(
            """
            INSERT INTO storyboard_scenes (storyboard_id, scene_order, scene_json)
            VALUES (?, ?, ?)
            """,
            (storyboard_id, scene_order, scene_json),
        )
        conn.commit()
        return cur.lastrowid


def list_storyboard_scenes(storyboard_id: int) -> list[dict]:
    with connect() as conn:
        rows = conn.execute(
            "SELECT * FROM storyboard_scenes WHERE storyboard_id = ? ORDER BY scene_order ASC",
            (storyboard_id,),
        ).fetchall()
        return [dict(row) for row in rows]


def update_storyboard_scene(scene_id: int, scene_json: str | None = None,
                            scene_order: int | None = None) -> bool:
    updates = {}
    if scene_json is not None:
        updates["scene_json"] = scene_json
    if scene_order is not None:
        updates["scene_order"] = scene_order
    if not updates:
        return False
    fields = ", ".join(f"{k} = ?" for k in updates)
    values = list(updates.values()) + [scene_id]
    with connect() as conn:
        cur = conn.execute(
            f"UPDATE storyboard_scenes SET {fields}, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
            values,
        )
        conn.commit()
        return cur.rowcount > 0


def create_storyboard_revision(storyboard_id: int, revision_number: int,
                               revision_json: str, change_summary: str | None = None) -> int:
    with connect() as conn:
        cur = conn.execute(
            """
            INSERT INTO storyboard_revisions (storyboard_id, revision_number, revision_json, change_summary)
            VALUES (?, ?, ?, ?)
            """,
            (storyboard_id, revision_number, revision_json, change_summary),
        )
        conn.commit()
        return cur.lastrowid


def list_storyboard_revisions(storyboard_id: int) -> list[dict]:
    with connect() as conn:
        rows = conn.execute(
            "SELECT * FROM storyboard_revisions WHERE storyboard_id = ? ORDER BY revision_number ASC",
            (storyboard_id,),
        ).fetchall()
        return [dict(row) for row in rows]


# --- Production Orchestrator (Phase 1) ---

PRODUCTION_STATUSES = {
    "CREATED", "RESEARCHING", "STYLE_READY", "SCRIPT_READY",
    "STORYBOARD_READY", "ASSETS_READY", "BUILDING", "DRAFT_READY",
    "REVISING", "FINAL_RENDERING", "COMPLETED", "FAILED",
}

# Valid state transitions: from -> [allowed to]
_PRODUCTION_TRANSITIONS = {
    "CREATED": ["RESEARCHING"],
    "RESEARCHING": ["STYLE_READY"],
    "STYLE_READY": ["SCRIPT_READY", "REVISING"],
    "SCRIPT_READY": ["STORYBOARD_READY", "REVISING"],
    "STORYBOARD_READY": ["ASSETS_READY", "REVISING"],
    "ASSETS_READY": ["BUILDING"],
    "BUILDING": ["DRAFT_READY"],
    "DRAFT_READY": ["FINAL_RENDERING", "REVISING"],
    "REVISING": ["STYLE_READY", "SCRIPT_READY", "STORYBOARD_READY", "ASSETS_READY", "BUILDING", "DRAFT_READY", "FINAL_RENDERING"],
    "FINAL_RENDERING": ["COMPLETED", "REVISING"],
    "COMPLETED": [],
    "FAILED": ["RESEARCHING", "STYLE_READY", "SCRIPT_READY", "STORYBOARD_READY", "ASSETS_READY", "BUILDING", "DRAFT_READY", "FINAL_RENDERING"],
}

# Stages requiring approval before advancing FROM them
_APPROVAL_GATES = {
    "STYLE_READY": "style_profile",
    "SCRIPT_READY": "script",
    "STORYBOARD_READY": "storyboard",
    "DRAFT_READY": "draft_review",
    "FINAL_RENDERING": "final_export",
}

# The complete set of valid approval gate names
VALID_APPROVAL_GATES = frozenset(_APPROVAL_GATES.values())


def create_production(
    project_id: int,
    title: str = "",
    description: str = "",
    pipeline_type: str = "general",
    status: str = "CREATED",
    max_retries: int = 3,
) -> int:
    with connect() as conn:
        cur = conn.execute(
            """
            INSERT INTO productions (project_id, title, description, pipeline_type, status, current_stage, max_retries)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (project_id, title, description, pipeline_type, status, status, max_retries),
        )
        conn.commit()
        return cur.lastrowid


def get_production(production_id: int) -> dict | None:
    with connect() as conn:
        row = conn.execute(
            "SELECT * FROM productions WHERE id = ?", (production_id,)
        ).fetchone()
        return dict(row) if row else None


def list_productions(
    project_id: int | None = None,
    status: str | None = None,
    limit: int = 50,
    offset: int = 0,
) -> list[dict]:
    with connect() as conn:
        query = "SELECT * FROM productions WHERE 1=1"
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


def update_production(production_id: int, updates: dict) -> bool:
    if not updates:
        return False
    fields = ", ".join(f"{k} = ?" for k in updates)
    values = list(updates.values()) + [production_id]
    with connect() as conn:
        cur = conn.execute(
            f"UPDATE productions SET {fields}, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
            values,
        )
        conn.commit()
        return cur.rowcount > 0


def _is_valid_transition(from_status: str, to_status: str) -> bool:
    allowed = _PRODUCTION_TRANSITIONS.get(from_status, [])
    return to_status in allowed


def _requires_approval(from_status: str) -> str | None:
    return _APPROVAL_GATES.get(from_status)


def transition_production(
    production_id: int,
    new_status: str,
    approved: bool = False,
    approval_gate: str | None = None,
    error_message: str | None = None,
    inputs_json: str | None = None,
) -> dict | None:
    """Transition a production to a new state with validation.

    Enforces the state machine and approval gates. Returns the updated
    production record, or None if the production does not exist.
    Raises ValueError for invalid transitions or missing approvals.
    """
    import json

    with connect() as conn:
        row = conn.execute(
            "SELECT * FROM productions WHERE id = ?", (production_id,)
        ).fetchone()
        if not row:
            return None

        current = row["status"]

        # Validate transition
        if not _is_valid_transition(current, new_status):
            raise ValueError(
                f"Invalid transition from '{current}' to '{new_status}'. "
                f"Allowed: {sorted(_PRODUCTION_TRANSITIONS.get(current, []))}"
            )

        # Check approval gate when leaving an approval-required stage
        gate = _requires_approval(current)
        if gate is not None and new_status != "REVISING":
            approved_stages = json.loads(row["approved_stages"] or "[]")
            if gate not in approved_stages and not approved:
                raise ValueError(
                    f"Approval required for gate '{gate}' before advancing from '{current}'. "
                    f"Use the approve endpoint first."
                )

        updates: dict = {
            "status": new_status,
            "current_stage": new_status,
        }
        if error_message is not None:
            updates["error_message"] = error_message
        if inputs_json is not None:
            updates["inputs_json"] = inputs_json

        fields = []
        values = []
        for k, v in updates.items():
            fields.append(f"{k} = ?")
            values.append(v)

        if new_status == "COMPLETED":
            fields.append("completed_at = CURRENT_TIMESTAMP")

        fields_str = ", ".join(fields)
        sql = (
            f"UPDATE productions SET {fields_str}, updated_at = CURRENT_TIMESTAMP "
            f"WHERE id = ?"
        )
        values.append(production_id)
        conn.execute(sql, values)
        conn.commit()

    return get_production(production_id)


def approve_stage(production_id: int, gate: str, approved_by: str | None = None) -> bool:
    """Record that an approval gate has been passed for a production.

    Only the five defined approval gates are accepted. The approval,
    including who gave it, is persisted in the approvals table for
    auditability. Repeated approvals for the same gate are idempotent:
    the existing record is updated rather than duplicated.
    """
    import json

    if gate not in VALID_APPROVAL_GATES:
        raise ValueError(
            f"Unsupported approval gate '{gate}'. "
            f"Valid gates: {sorted(VALID_APPROVAL_GATES)}"
        )

    with connect() as conn:
        row = conn.execute(
            "SELECT * FROM productions WHERE id = ?", (production_id,)
        ).fetchone()
        if not row:
            return False

        approved_stages = json.loads(row["approved_stages"] or "[]")
        if gate not in approved_stages:
            approved_stages.append(gate)
        conn.execute(
            "UPDATE productions SET approved_stages = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
            (json.dumps(approved_stages), production_id),
        )
        conn.execute(
            """
            INSERT INTO approvals (production_id, gate, approved_by, approved_at)
            VALUES (?, ?, ?, CURRENT_TIMESTAMP)
            ON CONFLICT(production_id, gate) DO UPDATE SET
                approved_by = excluded.approved_by,
                approved_at = CURRENT_TIMESTAMP
            """,
            (production_id, gate, approved_by),
        )
        conn.commit()
    return True


def create_production_stage(
    production_id: int,
    stage_name: str,
    stage_order: int,
    status: str = "pending",
    version: int = 1,
    inputs_json: str = "{}",
) -> int:
    with connect() as conn:
        cur = conn.execute(
            """
            INSERT INTO production_stages (production_id, stage_name, stage_order, status, version, inputs_json)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (production_id, stage_name, stage_order, status, version, inputs_json),
        )
        conn.commit()
        return cur.lastrowid


def get_production_stage(stage_id: int) -> dict | None:
    with connect() as conn:
        row = conn.execute(
            "SELECT * FROM production_stages WHERE id = ?", (stage_id,)
        ).fetchone()
        return dict(row) if row else None


def list_production_stages(production_id: int) -> list[dict]:
    with connect() as conn:
        rows = conn.execute(
            "SELECT * FROM production_stages WHERE production_id = ? ORDER BY stage_order ASC, created_at ASC",
            (production_id,),
        ).fetchall()
        return [dict(row) for row in rows]


def update_production_stage(stage_id: int, updates: dict) -> bool:
    if not updates:
        return False
    fields = ", ".join(f"{k} = ?" for k in updates)
    values = list(updates.values()) + [stage_id]
    with connect() as conn:
        cur = conn.execute(
            f"UPDATE production_stages SET {fields} WHERE id = ?",
            values,
        )
        conn.commit()
        return cur.rowcount > 0


# --- Render Job CRUD (Phase 2) ---

RENDER_STATUSES = {"queued", "rendering", "completed", "failed"}


def create_render(
    production_id: int | None = None,
    composition_id: str = "DefaultComposition",
    output_filename: str = "",
    status: str = "queued",
    max_retries: int = 3,
) -> int:
    with connect() as conn:
        cur = conn.execute(
            """
            INSERT INTO renders (production_id, composition_id, output_filename, status, max_retries)
            VALUES (?, ?, ?, ?, ?)
            """,
            (production_id, composition_id, output_filename, status, max_retries),
        )
        conn.commit()
        return cur.lastrowid


def get_render(render_id: int) -> dict | None:
    with connect() as conn:
        row = conn.execute(
            "SELECT * FROM renders WHERE id = ?", (render_id,)
        ).fetchone()
        return dict(row) if row else None


def list_renders(
    production_id: int | None = None,
    status: str | None = None,
    limit: int = 50,
    offset: int = 0,
) -> list[dict]:
    with connect() as conn:
        query = "SELECT * FROM renders WHERE 1=1"
        params: list = []
        if production_id is not None:
            query += " AND production_id = ?"
            params.append(production_id)
        if status is not None:
            query += " AND status = ?"
            params.append(status)
        query += " ORDER BY created_at DESC LIMIT ? OFFSET ?"
        params.extend([limit, offset])
        rows = conn.execute(query, params).fetchall()
        return [dict(row) for row in rows]


def update_render(
    render_id: int,
    updates: dict,
    raw_fields: list[str] | None = None,
) -> bool:
    if not updates and not raw_fields:
        return False
    fields = [f"{k} = ?" for k in updates]
    values = list(updates.values())
    if raw_fields:
        fields.extend(raw_fields)
    fields_str = ", ".join(fields)
    values.append(render_id)
    with connect() as conn:
        cur = conn.execute(
            f"UPDATE renders SET {fields_str}, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
            values,
        )
        conn.commit()
        return cur.rowcount > 0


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
        CREATE TABLE IF NOT EXISTS creative_briefs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            project_id INTEGER NOT NULL,
            brief_json TEXT NOT NULL DEFAULT '{}',
            status TEXT NOT NULL DEFAULT 'draft',
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(project_id) REFERENCES projects(id)
        );
        CREATE TABLE IF NOT EXISTS media_analyses (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            project_id INTEGER NOT NULL,
            asset_id INTEGER,
            analysis_type TEXT NOT NULL,
            analysis_json TEXT NOT NULL DEFAULT '{}',
            status TEXT NOT NULL DEFAULT 'queued',
            error_message TEXT,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(project_id) REFERENCES projects(id),
            FOREIGN KEY(asset_id) REFERENCES media_assets(id)
        );
        CREATE TABLE IF NOT EXISTS creative_concepts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            project_id INTEGER NOT NULL,
            concept_json TEXT NOT NULL DEFAULT '{}',
            version INTEGER NOT NULL DEFAULT 1,
            selected INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(project_id) REFERENCES projects(id)
        );
        CREATE TABLE IF NOT EXISTS storyboards (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            project_id INTEGER NOT NULL,
            concept_id INTEGER,
            version INTEGER NOT NULL DEFAULT 1,
            storyboard_json TEXT NOT NULL DEFAULT '{}',
            status TEXT NOT NULL DEFAULT 'draft',
            total_duration REAL,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(project_id) REFERENCES projects(id),
            FOREIGN KEY(concept_id) REFERENCES creative_concepts(id)
        );
        CREATE TABLE IF NOT EXISTS storyboard_scenes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            storyboard_id INTEGER NOT NULL,
            scene_order INTEGER NOT NULL,
            scene_json TEXT NOT NULL DEFAULT '{}',
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(storyboard_id) REFERENCES storyboards(id)
        );
        CREATE TABLE IF NOT EXISTS storyboard_revisions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            storyboard_id INTEGER NOT NULL,
            revision_number INTEGER NOT NULL,
            revision_json TEXT NOT NULL DEFAULT '{}',
            change_summary TEXT,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(storyboard_id) REFERENCES storyboards(id)
        );
        CREATE INDEX IF NOT EXISTS idx_creative_briefs_project_id ON creative_briefs(project_id);
        CREATE INDEX IF NOT EXISTS idx_media_analyses_project_id ON media_analyses(project_id);
        CREATE INDEX IF NOT EXISTS idx_media_analyses_asset_id ON media_analyses(asset_id);
        CREATE INDEX IF NOT EXISTS idx_creative_concepts_project_id ON creative_concepts(project_id);
        CREATE INDEX IF NOT EXISTS idx_storyboards_project_id ON storyboards(project_id);
        CREATE INDEX IF NOT EXISTS idx_storyboards_concept_id ON storyboards(concept_id);
        CREATE INDEX IF NOT EXISTS idx_storyboard_scenes_storyboard_id ON storyboard_scenes(storyboard_id);
        CREATE INDEX IF NOT EXISTS idx_storyboard_revisions_storyboard_id ON storyboard_revisions(storyboard_id);
        CREATE TABLE IF NOT EXISTS productions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            project_id INTEGER NOT NULL,
            title TEXT NOT NULL DEFAULT '',
            description TEXT NOT NULL DEFAULT '',
            status TEXT NOT NULL DEFAULT 'CREATED',
            current_stage TEXT NOT NULL DEFAULT 'CREATED',
            pipeline_type TEXT NOT NULL DEFAULT 'general',
            approved_stages TEXT NOT NULL DEFAULT '[]',
            stage_versions TEXT NOT NULL DEFAULT '{}',
            inputs_json TEXT NOT NULL DEFAULT '{}',
            error_message TEXT,
            retry_count INTEGER NOT NULL DEFAULT 0,
            max_retries INTEGER NOT NULL DEFAULT 3,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            completed_at TEXT,
            FOREIGN KEY(project_id) REFERENCES projects(id)
        );
        CREATE TABLE IF NOT EXISTS production_stages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            production_id INTEGER NOT NULL,
            stage_name TEXT NOT NULL,
            stage_order INTEGER NOT NULL,
            status TEXT NOT NULL DEFAULT 'pending',
            version INTEGER NOT NULL DEFAULT 1,
            inputs_json TEXT NOT NULL DEFAULT '{}',
            outputs_json TEXT NOT NULL DEFAULT '{}',
            error_message TEXT,
            started_at TEXT,
            completed_at TEXT,
            approved_at TEXT,
            approved_by TEXT,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(production_id) REFERENCES productions(id)
        );
        CREATE INDEX IF NOT EXISTS idx_productions_project_id ON productions(project_id);
        CREATE INDEX IF NOT EXISTS idx_productions_status ON productions(status);
        CREATE INDEX IF NOT EXISTS idx_production_stages_production_id ON production_stages(production_id);
        CREATE INDEX IF NOT EXISTS idx_production_stages_stage_name ON production_stages(stage_name);
        CREATE TABLE IF NOT EXISTS approvals (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            production_id INTEGER NOT NULL,
            gate TEXT NOT NULL,
            approved_by TEXT,
            approved_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(production_id) REFERENCES productions(id)
        );
        CREATE INDEX IF NOT EXISTS idx_approvals_production_id ON approvals(production_id);
        CREATE INDEX IF NOT EXISTS idx_approvals_gate ON approvals(gate);
        CREATE UNIQUE INDEX IF NOT EXISTS idx_approvals_production_gate ON approvals(production_id, gate);
        CREATE TABLE IF NOT EXISTS renders (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            production_id INTEGER,
            composition_id TEXT NOT NULL DEFAULT 'DefaultComposition',
            output_filename TEXT NOT NULL DEFAULT '',
            output_path TEXT,
            status TEXT NOT NULL DEFAULT 'queued',
            progress INTEGER NOT NULL DEFAULT 0,
            duration_seconds REAL,
            width INTEGER,
            height INTEGER,
            fps REAL,
            codec TEXT,
            error_message TEXT,
            retry_count INTEGER NOT NULL DEFAULT 0,
            max_retries INTEGER NOT NULL DEFAULT 3,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            completed_at TEXT,
            FOREIGN KEY(production_id) REFERENCES productions(id)
        );
        CREATE INDEX IF NOT EXISTS idx_renders_production_id ON renders(production_id);
        CREATE INDEX IF NOT EXISTS idx_renders_status ON renders(status);
        ''')
