# Phase 2 Implementation Plan - AI Video Studio

## Environment
- Architecture: aarch64 (ARM64) - verified
- Memory: 11Gi total, ~8Gi available
- Docker: All 4 containers running
- Python: 3.12.3
- Database: SQLite at /srv/ai-video-studio/data/studio.sqlite3 (3 existing projects)

## Backup
- Database backed up to: /srv/ai-video-studio/data/studio.sqlite3.phase2-backup

## Implementation Order (Incremental)

### Step 1: Infrastructure (Docker + Requirements)
- Add ffmpeg to Dockerfile
- Add python-magic, pyscenedetect, faster-whisper to requirements.txt (optional imports)
- Rebuild api/worker images
- Verify containers start

### Step 2: Database Migrations
- Add tables: media_assets, media_processing_jobs, media_scenes, media_transcripts
- Add migration functions to db.py
- Verify existing 3 projects preserved

### Step 3: Backend API (main.py + schemas.py + db.py)
- Pydantic schemas for media assets, processing jobs
- Media upload endpoints (single + multi-file) with validation
- SHA-256 checksums
- File validation (extensions, MIME, content, size, safe filenames)
- Media listing, filtering, details
- Processing trigger and status endpoints

### Step 4: Worker Tasks (worker/tasks.py)
- metadata extraction (FFprobe)
- thumbnail generation (FFmpeg)
- audio extraction (FFmpeg)
- proxy video generation (FFmpeg)
- scene detection (PySceneDetect - optional)
- transcription (faster-whisper - optional)
- Status tracking, retries, error handling

### Step 5: Frontend (Next.js)
- Multi-file upload with progress
- Media Library
- Asset preview
- Metadata display
- Processing queue
- Error visibility

### Step 6: Testing
1. Single-file upload
2. Multiple-file upload
3. Invalid-file rejection
4. Metadata extraction
5. Thumbnail generation
6. Proxy generation
7. Audio extraction
8. Processing queue
9. Failed-job retry
10. Database persistence after restart
11. Phase 1 regression tests

## Safety Rules
- Preserve all 3 existing projects
- Preserve existing API endpoints
- Never overwrite original media
- Keep all media on /srv
- Use database migrations (no table drops)
- Keep application running throughout