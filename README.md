# AI Video Studio — Phase 1 Foundation

Self-hosted hybrid AI video production studio. Phase 1 provides the application skeleton,
health checks, SQLite project/job records, Redis-backed Celery worker, local media folders,
and a minimal Next.js dashboard.

## Target host
Ubuntu 24.04 ARM64, 4 OCPU / 24 GB RAM, `/srv` data volume.

## Important
This bundle has **not** been installed on crab-tree. It is a deployable starter scaffold.
No API keys, Telegram tokens, or existing OpenCode configuration are included.

## Layout
- `backend/`: FastAPI API and SQLite data layer
- `worker/`: Celery worker (Redis broker)
- `frontend/`: Next.js dashboard starter
- `data/`: local media and SQLite mount point
- `infra/`: Docker Compose and environment template

## Deploy on crab-tree
1. Extract this folder under `/srv/ai-video-studio`.
2. Copy `infra/.env.example` to `infra/.env` and review values.
3. From the project root:
   ```bash
   docker compose --env-file infra/.env -f infra/docker-compose.yml config
   docker compose --env-file infra/.env -f infra/docker-compose.yml up -d --build
   ```
4. Verify:
   ```bash
   curl http://127.0.0.1:8000/health
   curl http://127.0.0.1:8000/api/v1/system
   docker compose --env-file infra/.env -f infra/docker-compose.yml ps
   ```
5. Dashboard: `http://SERVER-ADDRESS:3000`
   API docs: `http://SERVER-ADDRESS:8000/docs`

## Phase 1 acceptance checks
- API health endpoint returns `{"status":"ok"}`.
- System endpoint reports SQLite and configured media root.
- Can create and list projects using `/api/v1/projects`.
- Worker responds to Celery ping (see `infra/README-ops.md`).
- Media directories exist under `/srv/ai-video-studio/data`.

## Security before internet exposure
Do not expose ports publicly yet. Use Tailscale or a reverse proxy with authentication.
Set a strong `APP_SECRET`; keep `.env` private (`chmod 600 infra/.env`).
The starter API is not yet production-authenticated. Do not put it on an unrestricted public IP.

## Roadmap
Phase 2: media ingestion, metadata probing, thumbnails, FFmpeg capability checks.
Phase 3: transcription and scene analysis.
Phase 4: AI Director and storyboard schema.
Phase 5: timeline composition and rendering.
Phase 6: approval workflow, Telegram bot integration, export profiles.
