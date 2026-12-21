"""Creative Strategy (Phase 3C).

Selects a narrative structure based on the creative brief, not a
universal template. Supports multiple narrative structures.
"""

from typing import Any, Dict, List

NARRATIVE_STRUCTURES = {
    "hook_development_payoff": {
        "name": "Hook / Development / Payoff",
        "description": "Grab attention early, develop the idea, deliver a satisfying conclusion.",
        "best_for": ["social media", "commercial", "fast-paced"],
        "typical_scenes": ["hook", "development", "payoff"],
    },
    "problem_solution_result": {
        "name": "Problem / Solution / Result",
        "description": "Present a challenge, introduce the solution, show the outcome.",
        "best_for": ["product demo", "educational", "commercial"],
        "typical_scenes": ["problem", "solution", "result"],
    },
    "beginning_journey_ending": {
        "name": "Beginning / Journey / Ending",
        "description": "Set the scene, follow the journey, resolve at the end.",
        "best_for": ["documentary", "travel", "storytelling"],
        "typical_scenes": ["beginning", "journey", "ending"],
    },
    "process_transformation_reveal": {
        "name": "Process / Transformation / Reveal",
        "description": "Show how something is made, the transformation, the final reveal.",
        "best_for": ["behind-the-scenes", "educational", "artistic"],
        "typical_scenes": ["process", "transformation", "reveal"],
    },
    "documentary": {
        "name": "Documentary",
        "description": "Observe, contextualize, and present facts with empathy.",
        "best_for": ["documentary", "journalistic"],
        "typical_scenes": ["context", "observation", "reflection"],
    },
    "educational": {
        "name": "Educational",
        "description": "Teach a concept step by step with clear examples.",
        "best_for": ["educational", "tutorial"],
        "typical_scenes": ["introduction", "concept", "example", "summary"],
    },
}


def select_narrative_structure(brief_analysis: Dict[str, Any]) -> Dict[str, Any]:
    """Choose a narrative structure based on the brief analysis.

    Returns the structure key and its definition.
    """
    objective = (brief_analysis.get("narrative_objective") or "").lower()
    style = (brief_analysis.get("visual_style") or "").lower()
    platform = (brief_analysis.get("platform") or "").lower()
    purpose = (brief_analysis.get("message") or "").lower()

    combined = f"{objective} {style} {platform} {purpose}"

    # Score each structure based on keyword matches
    scores = {}
    for key, struct in NARRATIVE_STRUCTURES.items():
        score = 0
        for keyword in struct["best_for"]:
            if keyword in combined:
                score += 2
        # Check typical scene keywords
        for scene in struct["typical_scenes"]:
            if scene in combined:
                score += 1
        scores[key] = score

    # Pick the highest-scoring structure, default to hook_development_payoff
    best_key = max(scores, key=scores.get) if max(scores.values()) > 0 else "hook_development_payoff"

    return {
        "structure_key": best_key,
        "structure": NARRATIVE_STRUCTURES[best_key],
        "all_structures": NARRATIVE_STRUCTURES,
        "selection_reason": f"Selected '{best_key}' based on brief analysis of objective, style, and platform.",
    }


def compute_scene_count(duration_seconds: int, structure: Dict[str, Any]) -> int:
    """Estimate the number of scenes based on duration and structure."""
    typical = len(structure.get("typical_scenes", []))
    if duration_seconds <= 15:
        return max(1, typical)
    if duration_seconds <= 30:
        return max(2, typical)
    if duration_seconds <= 60:
        return max(3, typical)
    return max(4, typical)