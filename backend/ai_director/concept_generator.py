"""Concept Generator (Phase 3C).

Generates up to three meaningfully different creative concepts based on
the brief analysis and media intelligence. Never implies unavailable
shots exist. Avoids superficial variations of one concept.
"""

import json
from typing import Any, Dict, List, Optional
from backend.ai_director.provider_router import ProviderRouter
from backend.ai_director.creative_strategy import (
    select_narrative_structure,
    compute_scene_count,
    NARRATIVE_STRUCTURES,
)


def _safe_json_loads(text: str, default: Any = None) -> Any:
    try:
        return json.loads(text)
    except Exception:
        return default


def generate_concepts(
    project_id: int,
    brief_analysis: Dict[str, Any],
    media_inventory: List[Dict[str, Any]],
    provider_router: ProviderRouter,
) -> List[Dict[str, Any]]:
    """Generate up to three distinct creative concepts.

    Each concept includes title, premise, narrative approach, opening
    hook, visual direction, emotional progression, pacing, ending,
    rationale, supporting footage, and missing footage.
    """
    structure_info = select_narrative_structure(brief_analysis)
    structure_key = structure_info["structure_key"]
    estimated_scenes = compute_scene_count(
        brief_analysis.get("duration_seconds", 30),
        structure_info["structure"],
    )

    # Build a summary of available footage for the prompt
    available_footage = []
    for m in media_inventory:
        available_footage.append({
            "asset_id": m.get("asset_id"),
            "filename": m.get("original_filename"),
            "mime_type": m.get("mime_type"),
            "duration_seconds": m.get("duration_seconds"),
            "scenes": m.get("scenes", []),
        })

    prompt = f"""
You are an AI Director. Generate exactly 3 meaningfully different creative
concepts for the following brief. Return ONLY a JSON object with a
"concepts" array containing exactly 3 entries.

Each concept must have:
- title: distinct, descriptive name
- premise: one-sentence core idea
- narrative_approach: how the story unfolds
- opening_hook: how it grabs attention
- visual_direction: visual style and treatment
- emotional_progression: how feelings change across the video
- suggested_pacing: slow, moderate, or fast
- ending: how it concludes
- why_it_serves_intention: how this answers the brief
- available_footage_supports: which real assets/timestamps support this
- missing_footage: list of shots needed but not available (can be empty)

CRITICAL RULES:
- Do NOT imply unavailable shots exist. Only reference actual asset IDs
  and timestamps from the available footage below.
- The 3 concepts must be meaningfully different (not superficial variations).
- Choose narrative structures appropriate to the brief, not one template.
- Available footage: {json.dumps(available_footage)}
- Brief: {json.dumps(brief_analysis)}
- Suggested structure: {structure_key}
- Estimated scenes: {estimated_scenes}
- Target duration: {brief_analysis.get('duration_seconds', 30)} seconds

Return only valid JSON.
"""

    concepts = []
    try:
        response = provider_router.generate_text(
            prompt=prompt,
            system="You are an AI Director. Return only valid JSON.",
            temperature=0.8,
            max_tokens=3000,
        )
        parsed = _safe_json_loads(response.text, {})
        raw_concepts = parsed.get("concepts", []) if isinstance(parsed, dict) else []
    except Exception:
        raw_concepts = []

    # Fallback: generate deterministic concepts if provider fails
    if not raw_concepts:
        raw_concepts = _fallback_concepts(
            brief_analysis, available_footage, structure_key, estimated_scenes
        )

    # Ensure exactly 3 concepts
    while len(raw_concepts) < 3:
        raw_concepts.append(_fallback_concept(
            f"Concept {len(raw_concepts) + 1}",
            brief_analysis, available_footage, structure_key, estimated_scenes
        ))
    raw_concepts = raw_concepts[:3]

    for i, c in enumerate(raw_concepts, 1):
        concepts.append({
            "version": i,
            "title": c.get("title", f"Concept {i}"),
            "premise": c.get("premise", ""),
            "narrative_approach": c.get("narrative_approach", ""),
            "opening_hook": c.get("opening_hook", ""),
            "visual_direction": c.get("visual_direction", ""),
            "emotional_progression": c.get("emotional_progression", ""),
            "suggested_pacing": c.get("suggested_pacing", "moderate"),
            "ending": c.get("ending", ""),
            "why_it_serves_intention": c.get("why_it_serves_intention", ""),
            "available_footage_supports": c.get("available_footage_supports", []),
            "missing_footage": c.get("missing_footage", []),
            "narrative_structure": structure_key,
            "estimated_scenes": estimated_scenes,
            "provider": provider_router.llm.provider,
            "model": provider_router.llm.model,
            "is_mock": provider_router.is_mock,
        })

    return concepts


def _fallback_concepts(
    brief_analysis: Dict[str, Any],
    available_footage: List[Dict[str, Any]],
    structure_key: str,
    estimated_scenes: int,
) -> List[Dict[str, Any]]:
    """Generate deterministic fallback concepts."""
    style = brief_analysis.get("visual_style", "documentary")
    duration = brief_analysis.get("duration_seconds", 30)

    return [
        {
            "title": f"Direct {style.title()} Approach",
            "premise": "A straightforward narrative using only available footage.",
            "narrative_approach": "linear",
            "opening_hook": "Start with the most compelling available shot.",
            "visual_direction": style,
            "emotional_progression": "steady and clear",
            "suggested_pacing": "moderate",
            "ending": "Conclude with available closing footage.",
            "why_it_serves_intention": "Uses verified assets only, directly answers the brief.",
            "available_footage_supports": available_footage,
            "missing_footage": [],
        },
        {
            "title": "Emotion-Focused Edit",
            "premise": "Prioritize emotional beats over chronological order.",
            "narrative_approach": "thematic",
            "opening_hook": "Open with the strongest emotional image.",
            "visual_direction": f"{style}, emphasis on mood",
            "emotional_progression": "builds to a peak",
            "suggested_pacing": "varied",
            "ending": "Resolve on a resonant note.",
            "why_it_serves_intention": "Focuses on emotional impact rather than literal chronology.",
            "available_footage_supports": available_footage,
            "missing_footage": [],
        },
        {
            "title": "Information-First Structure",
            "premise": "Lead with key facts, support with visuals.",
            "narrative_approach": "expository",
            "opening_hook": "State the core message immediately.",
            "visual_direction": f"{style}, clear and direct",
            "emotional_progression": "informative to satisfying",
            "suggested_pacing": "brisk",
            "ending": "Reinforce the main takeaway.",
            "why_it_serves_intention": "Delivers information efficiently within the time limit.",
            "available_footage_supports": available_footage,
            "missing_footage": [],
        },
    ]


def _fallback_concept(
    title: str,
    brief_analysis: Dict[str, Any],
    available_footage: List[Dict[str, Any]],
    structure_key: str,
    estimated_scenes: int,
) -> Dict[str, Any]:
    return {
        "title": title,
        "premise": "A concept built from available media assets.",
        "narrative_approach": structure_key,
        "opening_hook": "Open with available footage.",
        "visual_direction": brief_analysis.get("visual_style", "documentary"),
        "emotional_progression": "consistent",
        "suggested_pacing": "moderate",
        "ending": "Conclude with available footage.",
        "why_it_serves_intention": "Grounded in verified assets.",
        "available_footage_supports": available_footage,
        "missing_footage": [],
        "narrative_structure": structure_key,
        "estimated_scenes": estimated_scenes,
    }