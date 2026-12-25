# Error Resolution Log

This document tracks errors encountered during development of AI Video Studio, how they were resolved (or could be resolved), and serves as a quick-reference guide for future troubleshooting.

## How to Use This Document

1. **When encountering an error:** Search this document first for the error message or symptom.
2. **If found:** Follow the documented resolution steps.
3. **If NOT found:** Add a new entry below describing:
   - The error message/symptom
   - Root cause (if known)
   - How it was resolved (or "NOT RESOLVED - see notes")
   - Date encountered
   - File(s) affected

Do not modify this file to delete resolved entries — keep them as historical reference.

---

## Error Log

### 1. Approval IDempotency — Duplicate Approval Records

**Error:** Repeated approval requests for the same gate created duplicate records in the `approvals` table.

**Status:** RESOLVED

**Root Cause:** `approve_stage()` in `backend/db.py` performed a simple `INSERT` without checking if an approval for that `(production_id, gate)` pair already existed.

**Resolution:** 
- Added `CREATE UNIQUE INDEX IF NOT EXISTS idx_approvals_production_gate ON approvals(production_id, gate)` in `db.py` `init_db()`.
- Changed `approve_stage()` to use `INSERT ... ON CONFLICT(production_id, gate) DO UPDATE SET approved_by = excluded.approved_by, approved_at = CURRENT_TIMESTAMP`.

**File:** `backend/db.py`  
**Date:** 2026-12-23

---

### 2. Completion Timestamp Stored as Literal String

**Error:** `completed_at` column stored the literal string `"CURRENT_TIMESTAMP"` instead of an actual timestamp.

**Status:** RESOLVED

**Root Cause:** `update_render()` and `transition_production()` passed `"CURRENT_TIMESTAMP"` as a bound parameter value instead of using it as raw SQL.

**Resolution:** 
- Modified `update_render()` in `backend/db.py` to accept a `raw_fields` parameter for raw SQL expressions.
- Changed calls to use `raw_fields=["completed_at = CURRENT_TIMESTAMP"]` instead of binding `"CURRENT_TIMESTAMP"` as a string value.
- Applied the same fix in `transition_production()` and worker task error handlers.

**Files:** `backend/db.py`, `worker/tasks.py`  
**Date:** 2026-12-23

---

### 3. Approval Gate Validation — Unsupported Gate Names Accepted

**Error:** `approve_stage()` accepted any gate name string without validation, allowing invalid gates to be recorded.

**Status:** RESOLVED

**Resolution:** 
- Defined `VALID_APPROVAL_GATES = frozenset({"style_profile", "script", "storyboard", "draft_review", "final_export"})` in `backend/db.py`.
- `approve_stage()` now raises `ValueError` if `gate` is not in `VALID_APPROVAL_GATES`.
- The API endpoint returns HTTP 400 with the error message.

**File:** `backend/db.py`, `backend/main.py`  
**Date:** 2026-12-23

---

### 4. Approval Attribution Not Persisted

**Error:** `approved_by` parameter was accepted by the API but never stored in the database.

**Status:** RESOLVED

**Resolution:** 
- Added `approved_by TEXT` column to the `approvals` table.
- `approve_stage()` now inserts `approved_by` into the `approvals` table.
- Added `CREATE INDEX IF NOT EXISTS idx_approvals_production_id ON approvals(production_id)`.

**File:** `backend/db.py`  
**Date:** 2026-12-23

---

### 5. Stage Ownership — Body/URL production_id Mismatch

**Error:** Stage creation endpoint accepted a `production_id` in the request body that could differ from the URL path parameter, leading to stages being created under the wrong production.

**Status:** RESOLVED

**Resolution:** 
- `create_production_stage_endpoint()` in `backend/main.py` now checks `body.production_id != production_id` (from URL) and returns HTTP 400 if they mismatch.
- URL `production_id` is used authoritatively for stage creation.

**File:** `backend/main.py`  
**Date:** 2026-12-23

---

### 6. Remotion Render — `registerRoot()` Called More Than Once

**Error:** `Remotion render failed: Error: registerRoot() was called more than once.`

**Status:** RESOLVED

**Root Cause:** Both `index.ts` and `StoryboardComposition.tsx` called `registerRoot()`. Remotion only allows one `registerRoot()` call per bundle.

**Resolution:** 
- Removed `registerRoot(StoryboardComposition)` from `StoryboardComposition.tsx`.
- Kept only `registerRoot(DefaultComposition)` and `registerRoot(StoryboardComposition)` in `index.ts`.
- Alternative approach: register only the entry point being used for a given render.

**Files:** `renderer/src/index.ts`, `renderer/src/StoryboardComposition.tsx`  
**Date:** 2026-12-24

---

### 7. Remotion Render — Concepts Not Iterating (`scenes is not iterable`)

**Error:** `TypeError: Cannot read properties of undefined (reading 'map')` or `scenes is not iterable` during Remotion render.

**Root Cause:** The `storyboard.tsx` entry point imported scenes from `./render_scenes.json`, but the file was not written by the worker before the render task ran, or the path resolution failed inside the Docker container.

**Resolution:** 
- Worker writes `render_scenes.json` to `RENDERER_DIR/src/render_scenes.json` before invoking Remotion.
- `storyboard.tsx` imports `./render_scenes.json` relative to its own location.
- Worker cleans up the temp JSON file after render completes (success or failure).

**File:** `worker/tasks.py`, `renderer/src/storyboard.tsx`  
**Date:** 2026-12-24

---

### 8. Remotion Render — `registerRoot is not defined`

**Error:** `ReferenceError: registerRoot is not defined` during render.

**Root Cause:** `registerRoot` was not imported in `DefaultComposition.tsx`.

**Resolution:** Added `registerRoot` to the import statement from `"remotion"` in `DefaultComposition.tsx`.

**File:** `renderer/src/DefaultComposition.tsx`  
**Date:** 2026-12-25

---

### 9. Remotion Render — Could Not Find Composition ID

**Error:** `Error: Could not find composition with ID SceneWithProps. Available compositions: StoryboardComposition`

**Root Cause:** The `composition_id` passed to `remotion render` did not match any registered `registerRoot()` component ID. `SceneWithProps` was registered in `storyboard.tsx` but `index.ts` only registered `DefaultComposition` and `StoryboardComposition`.

**Resolution:** 
- `index.ts` now registers both `DefaultComposition` and `StoryboardComposition`.
* `storyboard.tsx` no longer calls `registerRoot(SceneWithProps)` — it only imports and exports the component.
- The worker uses `StoryboardComposition.tsx` directly as the entry point for storyboard renders with `composition_id = "StoryboardComposition"`.

**Files:** `renderer/src/index.ts`, `renderer/src/storyboard.tsx`, `renderer/src/StoryboardComposition.tsx`  
**Date:** 2026-12-25

---

### 10. Remotion Render — `scenes is not iterable` / `Cannot read properties of undefined`

**Error:** `TypeError: Cannot read properties of undefined (reading 'map')` during Remotion render.

**Root Cause:** The `scenes` array passed to `StoryboardComposition` was undefined or empty. This happened when:
- The `render_scenes.json` file was not written correctly.
- The entry point file did not match the composition ID.
- The scene data array was empty or malformed.

**Resolution:** 
- Worker now writes `render_scenes.json` to `RENDERER_DIR/src/render_scenes.json` before rendering.
- `StoryboardComposition.tsx` imports scenes from `./render_scenes.json`.
- Worker verifies scenes array is non-empty before dispatching the render task.
- Added validation in `render_storyboard_version_endpoint` that the storyboard is approved and has scenes.

**Files:** `worker/tasks.py`, `renderer/src/StoryboardComposition.tsx`, `renderer/src/storyboard.tsx`  
**Date:** 2026-12-25

---

### 11. Remotion Render — `scenes is not iterable` After Refactor

**Error:** `TypeError: Cannot read properties of undefined (reading 'map')` persisted even after switching to embedded scenes in TSX.

**Root Cause:** The `StoryboardComposition.tsx` component expected `scenes` as a prop, but the entry point (`storyboard.tsx`) imported scenes from a JSON file that did not exist or was empty.

**Resolution:** 
- Reverted `StoryboardComposition.tsx` to use embedded `DEMO_SCENES` constant for testing.
- The worker now writes the complete `StoryboardComposition.tsx` file with database scenes embedded directly (overwriting `DEMO_SCENES`).
- This avoids import path issues entirely.

**File:** `renderer/src/StoryboardComposition.tsx`, `worker/tasks.py`  
**Date:** 2026-12-25

---

### 12. Docker Compose Build — Disk Space Exhaustion

**Error:** Docker build failed with "No space left on device."

**Status:** RESOLVED

**Resolution:** Ran `docker system prune -f` to reclaim ~55.5 GB of space from stopped containers, unused images, and build cache.

**Command:** `docker system prune -f`  
**Date:** 2026-12-25

---

### 13. Remotion Render — Puppeteer Protocol Error

**Error:** `ProtocolError: Protocol error (Target.closeTarget): No target found for targetId` followed by `TypeError: Cannot read properties of undefined (reading 'map')`.

**Root Cause:** Chromium/Page lifecycle issue in Remotion's Chromium integration, often triggered when the scene data is empty or the component tree fails to mount properly.

**Resolution:** Ensured scenes array is non-empty before dispatching render. Verified that `StoryboardComposition.tsx` receives valid scene data from the database.

**File:** `worker/tasks.py`, `backend/main.py`  
**Date:** 2026-12-24

---

### 14. Remotion Render — Entry Point Not Found

**Error:** `Remotion entry point not found: /app/renderer/src/storyboard.ts`

**Root Cause:** The worker referenced `storyboard.ts` but the file was named `storyboard.tsx` (TypeScript JSX extension).

**Resolution:** Updated worker to reference `storyboard.tsx` (correct extension). Later simplified to use `StoryboardComposition.tsx` directly as the entry point with embedded scenes.

**File:** `worker/tasks.py`  
**Date:** 2026-12-24

---

### 15. Remotion Render — `scenes is not iterable` After Mock Data Removal

**Error:** After removing hardcoded `DEMO_SCENES` and switching to database-driven scenes, `scenes` was `undefined` because the import path was wrong or the JSON file was not written.

**Resolution:** 
- Worker writes `render_scenes.json` to `RENDERER_DIR/src/render_scenes.json`.
- `StoryboardComposition.tsx` imports `scenes` from `./render_scenes`.
- Worker ensures the file is written before dispatching the render task.
- Worker cleans up the temp JSON file after render.

**Files:** `worker/tasks.py`, `renderer/src/StoryboardComposition.tsx`, `renderer/src/storyboard.tsx`  
**Date:** 2026-12-24

---

### 16. Remotion Render — RegisterRoot Called Multiple Times

**Error:** `registerRoot() was called more than once.` when rendering `DefaultComposition`.

**Root Cause:** Both `index.ts` and `DefaultComposition.tsx` called `registerRoot()`.

**Resolution:** Removed `registerRoot(DefaultComposition)` from `DefaultComposition.tsx`. Only `index.ts` calls `registerRoot()` for each component.

**File:** `renderer/src/DefaultComposition.tsx`, `renderer/src/index.ts`  
**Date:** 2026-12-25

---

### 17. Disk Space Exhaustion During Docker Build

**Error:** Docker build failed with "No space left on device."

**Status:** RESOLVED

**Resolution:** Ran `docker system prune -f` to reclaim ~55.5 GB of space.

**Command:** `docker system prune -f`  
**Date:** 2026-12-25

---

## Troubleshooting Checklist

When encountering a render or API error:

1. **Check the error message** against this document.
2. **Check the container logs:** `docker logs infra-worker-1 --tail 50`
3. **Check the render record:** `curl http://127.0.0.1:8000/api/v1/renders/{id}`
4. **Check the storyboard:** `curl http://127.0.0.1:8000/api/v1/storyboard-versions/{id}`
5. **Verify the scene data JSON** exists at `/app/renderer/src/render_scenes.json` inside the worker container.
6. **Test Remotion directly:** `docker exec -w /app/renderer infra-worker-1 npx remotion render src/StoryboardComposition.tsx StoryboardComposition /tmp/test.mp4`

---

## Maintenance

- Add new entries to this document whenever a new error is encountered.
- Do not delete resolved entries — they serve as historical reference.
- If an error recurs, add a note to the existing entry with the additional occurrence date.
- Review this document before starting new feature development to avoid repeating known issues.

---

**Last updated:** 2026-12-25  
**Maintained by:** AI Video Studio Development Team