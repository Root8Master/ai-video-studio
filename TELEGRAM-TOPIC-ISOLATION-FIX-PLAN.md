# Telegram Per-Topic Project/Session Isolation Fix — Tracking Plan

**Subagent role:** Tracking/notes only. NO code changes by this subagent.
**Target repo:** `/home/ubuntu/.local/share/opencode-telegram-bot-extended` (compiled `dist/`, no `src/`)
**Working dir (harness):** `/srv/ai-video-studio`

---

## ROOT CAUSE (verified from plan)

- Global settings-store `currentProject`/`currentSession` (settings.json) shared across ALL topics.
- `active_sessions` table keyed by `project_id` only — one active session per project globally, not per topic.
- `chat_contexts` table keyed by `chat_id` only — per-chat, all topics in a group share one row.
- `topic_mappings` maps `(chat_id, message_thread_id) -> project_id` but has NO `session_id`.
- `processUserPrompt` (prompt.js) reads the GLOBAL current project/session → cross-topic contamination.
- `switchToRegistrySession`/`switchToRegistryProject` write to global + `active_sessions`, not per topic.
- message-router calls `setChatContextProject` (per-chat clobber) for all topics.

---

## FIX PLAN

1. **DB migration:** ADD `session_id TEXT` column to `topic_mappings` (additive). Take backup at `/tmp/opencode/telegram-fix-backup` before migration.
2. **command-center-store.js:** persist `session_id` in `saveTopicMapping`; keep `getTopicMappingByThread` returning the row.
3. **chat-context-service.js:** make `getEffectiveProject`/`getEffectiveSession`/`withChatContext` topic-aware — use `topic_mappings` when `message_thread_id` present, fall back to `chat_contexts`/global for private/no-topic.
4. **project-session-context.js:** `switchToRegistrySession/Project/Empty` persist to current topic's `topic_mappings` row (chat+thread+project+session), **in addition** to global.
5. **prompt.js:** `processUserPrompt` resolve project/session for current topic via topic-aware resolution instead of blindly trusting global.
6. **message-router.js:** make `setChatContextProject` topic-aware — preserve topic's session, don't clobber all topics.
7. **Cross-project verification** when switching sessions: session's `project_id` must match topic's `project_id`.
8. **Add isolated tests (A–F)** using `PROJECT_REGISTRY_DB_PATH` temp DB.
9. **Run `npm test`** (baseline 84 pass) + new tests. Do not break existing tests.

---

## CONSTRAINTS

- Don't delete sessions.
- Don't reset DB.
- Minimal reversible migration.
- Preserve existing functionality.
- Do NOT modify AI Video Studio frontend/backend.

---

## STATUS

Not started (notes only).
