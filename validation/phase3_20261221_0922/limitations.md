# Known Limitations

**Date:** 2026-12-21 09:22:28 UTC
**Commit:** 9b10a037d948a0f09099de848fa64f3596e7ab03

## Provider Limitations

1. **No real AI provider credentials configured.** `AI_API_KEY`, `AI_PROVIDER`, and `AI_MODEL` are not set in `.env`. The system runs in **mock mode only** (provider=mock, model=mock-llm for LLM; provider=mock, model=mock-vision for vision). No real AI calls were made or will be made during this validation.

2. **Real LLM provider is a placeholder.** `RealLLMProvider.generate()` raises `ProviderError("not yet implemented")`. Integration with a specific vendor's SDK is required.

3. **Real vision provider is a placeholder.** `RealVisionProvider.describe_frame()` raises `ProviderError`. Frame extraction works (4 frames extracted via ffmpeg), but no actual image bytes are sent to any vision provider. Mock returns canned text.

4. **Mock vision does not analyze actual frames.** Frame files are extracted locally but not transmitted to any provider. Observations are labeled as `status: "interpretation"` with `confidence: 0.5` to indicate they are not verified facts.

## Concept Generation Limitations

5. **Fallback concepts are not substantively different.** When the mock provider returns non-varied output, concepts 2 and 3 are near-identical (same premise, narrative approach, visual direction, pacing, ending). They differ only in title. This was confirmed in the concept comparison.

6. **Mock brief analyzer returns canned responses.** The `_mock_brief_analysis()` method returns fixed fields regardless of actual brief content. Some brief fields (subject, audience, message, narrative_objective, emotional_journey) are left empty even when provided in the brief.

## Storyboard Limitations

7. **Revisions not created on generation.** `persist_storyboard()` creates scenes but does not create a revision record. Revision count = 0 for newly generated storyboards. Revisions are only created on storyboard update.

8. **Source timestamp cross-check not implemented.** The timing validation does not validate source timestamps against actual asset duration (e.g., verifying that source_footage_end_seconds <= asset.duration_seconds).

9. **Platform not passed from brief to storyboard concept.** The exported handoff shows `platform: "Custom"` instead of the brief's platform (e.g., "YouTube") because the storyboard concept JSON doesn't include platform data from the brief.

## Infrastructure Limitations

10. **No existing test suite.** The repository has no automated test files. All validation was performed via manual API calls.

11. **Media analysis is project-scoped.** The `/analyze` endpoint filters assets by project_id. A project with no associated assets returns an empty analysis list. This is correct behavior but means isolated validation projects with no media cannot test media analysis through the API.

12. **Worker code changes require image rebuild.** The `backend/` and `worker/` directories are `COPY`-ed into the Docker image at build time. Code changes require `docker compose up -d --build`.

## Test Coverage

13. **No real-provider validation.** All provider tests used mock mode. Real-provider tests are BLOCKED due to missing credentials.

14. **No video rendering.** Phase 4 rendering is not implemented (out of scope for Phase 3).
