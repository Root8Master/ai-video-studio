"""Brief Analyzer (Phase 3C).

Interprets a creative brief JSON and extracts structured intention,
subject, audience, message, narrative objective, emotional journey,
platform, duration, visual style, audio requirements and constraints.

Never infers the user's intention from footage alone - only from the
brief text provided by the creator.
"""

import json
from typing import Any, Dict, List, Optional
from backend.ai_director.provider_router import ProviderRouter


def _safe_json_loads(text: str, default: Any = None) -> Any:
    try:
        return json.loads(text)
    except Exception:
        return default


def analyze_brief(brief_json: str, provider_router: ProviderRouter) -> Dict[str, Any]:
    """Extract structured intention and constraints from a creative brief.

    Uses the LLM provider to interpret the brief, then validates and
    normalizes the result. Falls back to deterministic extraction if
    the provider fails.
    """
    brief_data = _safe_json_loads(brief_json, {}) or {}

    prompt = f"""
You are an AI Director analyzing a creative brief. Extract the following
fields and return ONLY valid JSON:

- intention: the core creative goal in the user's own words
- subject: what the video is about
- audience: target audience and familiarity level
- message: the key message to communicate
- narrative_objective: what the story should achieve
- emotional_journey: how the viewer should feel
- platform: Instagram Reels, YouTube Shorts, YouTube, TikTok, or Custom
- duration_seconds: target duration in seconds
- visual_style: cinematic, documentary, artistic, minimalist, educational, storytelling, fast-paced social, aesthetic, commercial, or user-defined
- narration: none, user-provided, AI-generated, text-only, environmental audio, or mixed
- language: language code
- required_elements: list of things that must appear
- elements_to_avoid: list of things to exclude
- required_text: on-screen text requirements
- brand_guidelines: brand constraints
- music_preferences: music style preferences
- visual_restrictions: visual constraints
- reference_descriptions: reference links or descriptions

Brief JSON:
{json.dumps(brief_data, indent=2)}

Return only a JSON object with these fields. Use null for unknown fields.
"""

    try:
        response = provider_router.generate_text(
            prompt=prompt,
            system="You are an AI Director. Return only valid JSON.",
            temperature=0.7,
            max_tokens=2000,
        )
        parsed = _safe_json_loads(response.text, {})
    except Exception:
        parsed = {}

    # Merge with brief_data for fields the provider didn't return
    result: Dict[str, Any] = {
        "intention": parsed.get("intention") or brief_data.get("intention", ""),
        "subject": parsed.get("subject") or brief_data.get("subject", ""),
        "audience": parsed.get("audience") or brief_data.get("audience", ""),
        "message": parsed.get("message") or brief_data.get("message", ""),
        "narrative_objective": parsed.get("narrative_objective") or brief_data.get("narrative_objective", ""),
        "emotional_journey": parsed.get("emotional_journey") or brief_data.get("emotional_journey", ""),
        "platform": parsed.get("platform") or brief_data.get("platform", "Custom"),
        "duration_seconds": parsed.get("duration_seconds") or brief_data.get("duration_seconds", 30),
        "visual_style": parsed.get("visual_style") or brief_data.get("style", "documentary"),
        "narration": parsed.get("narration") or brief_data.get("narration", "none"),
        "language": parsed.get("language") or brief_data.get("language", "en"),
        "required_elements": parsed.get("required_elements") or brief_data.get("required_elements", []),
        "elements_to_avoid": parsed.get("elements_to_avoid") or brief_data.get("elements_to_avoid", []),
        "required_text": parsed.get("required_text") or brief_data.get("required_text", ""),
        "brand_guidelines": parsed.get("brand_guidelines") or brief_data.get("brand_guidelines", ""),
        "music_preferences": parsed.get("music_preferences") or brief_data.get("music_preferences", ""),
        "visual_restrictions": parsed.get("visual_restrictions") or brief_data.get("visual_restrictions", ""),
        "reference_descriptions": parsed.get("reference_descriptions") or brief_data.get("reference_descriptions", ""),
        "provider": provider_router.llm.provider,
        "model": provider_router.llm.model,
        "is_mock": provider_router.is_mock,
    }

    # Validate duration
    try:
        result["duration_seconds"] = int(result["duration_seconds"])
    except (TypeError, ValueError):
        result["duration_seconds"] = 30

    return result