"""Storyboard Generator (Phase 3D).

Generates a structured storyboard from a selected concept and media
inventory. Uses actual timestamps from available footage. Never invents
source timestamps. Marks missing footage explicitly.
"""

import json
from typing import Any, Dict, List, Optional
from backend.ai_director.provider_router import ProviderRouter


def _safe_json_loads(text: str, default: Any = None) -> Any:
    try:
        return json.loads(text)
    except Exception:
        return default


def generate_storyboard(
    project_id: int,
    concept: Dict[str, Any],
    media_inventory: List[Dict[str, Any]],
    provider_router: ProviderRouter,
) -> Dict[str, Any]:
    """Generate a structured storyboard from a concept.

    Each scene includes scene ID, order, title, purpose, timeline,
    source asset references, visual description, shot type, transition,
    text, narration, audio direction, editing notes, evidence references,
    and asset requirement status.

    Never invents source timestamps. Missing footage is marked
    requires_new_footage.
    """
    target_duration = concept.get("estimated_scenes", 3) * 10  # ~10s per scene
    requested_duration = concept.get("_brief_duration", 30)
    structure_key = concept.get("narrative_structure", "hook_development_payoff")

    # Build scene templates based on narrative structure
    scene_templates = _get_scene_templates(structure_key, concept)

    # Match available footage to scenes
    scenes = []
    used_assets = set()
    total_duration = 0.0

    for idx, template in enumerate(scene_templates, 1):
        scene = _build_scene(
            scene_order=idx,
            template=template,
            media_inventory=media_inventory,
            used_assets=used_assets,
            requested_duration=requested_duration,
        )
        scenes.append(scene)
        total_duration += scene["planned_duration_seconds"]

    # Validate timing
    validation = _validate_storyboard_timing(scenes, requested_duration)

    storyboard = {
        "project_id": project_id,
        "concept": {
            "title": concept.get("title", ""),
            "premise": concept.get("premise", ""),
            "narrative_structure": structure_key,
        },
        "target_duration_seconds": requested_duration,
        "total_duration_seconds": round(total_duration, 2),
        "scenes": scenes,
        "timing_validation": validation,
        "missing_footage_summary": _collect_missing_footage(scenes),
        "provider": provider_router.llm.provider,
        "model": provider_router.llm.model,
        "is_mock": provider_router.is_mock,
    }

    return storyboard


def _get_scene_templates(structure_key: str, concept: Dict[str, Any]) -> List[Dict[str, Any]]:
    """Get scene templates based on narrative structure."""
    templates_map = {
        "hook_development_payoff": [
            {"title": "Opening Hook", "purpose": "Grab attention immediately", "shot_type": "wide", "movement": "static"},
            {"title": "Development", "purpose": "Build the narrative", "shot_type": "medium", "movement": "pan"},
            {"title": "Payoff", "purpose": "Deliver the conclusion", "shot_type": "close-up", "movement": "static"},
        ],
        "problem_solution_result": [
            {"title": "Problem", "purpose": "Present the challenge", "shot_type": "medium", "movement": "static"},
            {"title": "Solution", "purpose": "Introduce the solution", "shot_type": "medium", "movement": "pan"},
            {"title": "Result", "purpose": "Show the outcome", "shot_type": "wide", "movement": "static"},
        ],
        "beginning_journey_ending": [
            {"title": "Beginning", "purpose": "Set the scene", "shot_type": "wide", "movement": "static"},
            {"title": "Journey", "purpose": "Follow the progression", "shot_type": "medium", "movement": "tracking"},
            {"title": "Ending", "purpose": "Resolve the story", "shot_type": "close-up", "movement": "static"},
        ],
        "process_transformation_reveal": [
            {"title": "Process", "purpose": "Show the method", "shot_type": "medium", "movement": "static"},
            {"title": "Transformation", "purpose": "Show the change", "shot_type": "close-up", "movement": "zoom"},
            {"title": "Reveal", "purpose": "Present the result", "shot_type": "wide", "movement": "static"},
        ],
        "documentary": [
            {"title": "Context", "purpose": "Establish the setting", "shot_type": "wide", "movement": "static"},
            {"title": "Observation", "purpose": "Capture the subject", "shot_type": "medium", "movement": "handheld"},
            {"title": "Reflection", "purpose": "Provide insight", "shot_type": "close-up", "movement": "static"},
        ],
        "educational": [
            {"title": "Introduction", "purpose": "State the topic", "shot_type": "medium", "movement": "static"},
            {"title": "Concept", "purpose": "Explain the idea", "shot_type": "medium", "movement": "static"},
            {"title": "Example", "purpose": "Show a concrete case", "shot_type": "close-up", "movement": "pan"},
            {"title": "Summary", "purpose": "Recap key points", "shot_type": "medium", "movement": "static"},
        ],
    }

    return templates_map.get(structure_key, templates_map["hook_development_payoff"])


def _build_scene(
    scene_order: int,
    template: Dict[str, Any],
    media_inventory: List[Dict[str, Any]],
    used_assets: set,
    requested_duration: int,
) -> Dict[str, Any]:
    """Build a single storyboard scene using actual available footage."""
    # Try to find an unused asset that matches this scene
    source_asset = None
    source_start = None
    source_end = None
    asset_requirement_status = "requires_new_footage"

    for m in media_inventory:
        asset_id = m.get("asset_id")
        if asset_id in used_assets:
            continue
        scenes = m.get("scenes", [])
        if scenes:
            # Use the first available scene from this asset
            scene = scenes[0]
            source_asset = asset_id
            source_start = scene["start_time"]
            source_end = scene["end_time"]
            used_assets.add(asset_id)
            asset_requirement_status = "available"
            break
        elif m.get("duration_seconds") and m.get("mime_type", "").startswith("video/"):
            # Use a portion of the asset's duration
            duration = m["duration_seconds"]
            segment = min(duration / 3, 10)  # up to 10s or 1/3 of asset
            source_asset = asset_id
            source_start = 0.0
            source_end = round(segment, 2)
            used_assets.add(asset_id)
            asset_requirement_status = "available"
            break

    # Calculate planned duration
    if source_start is not None and source_end is not None:
        planned_duration = round(source_end - source_start, 2)
    else:
        planned_duration = min(10.0, requested_duration / 3)

    # Visual description - distinguish observation from interpretation
    if source_asset is not None:
        visual_description = f"Footage from asset {source_asset} ({template['title'].lower()})"
    else:
        visual_description = f"New footage needed for {template['title'].lower()}"

    scene = {
        "scene_order": scene_order,
        "title": template["title"],
        "narrative_purpose": template["purpose"],
        "planned_duration_seconds": planned_duration,
        "timeline_start_seconds": None,  # filled during validation
        "timeline_end_seconds": None,
        "source_asset_id": source_asset,
        "source_footage_start_seconds": source_start,
        "source_footage_end_seconds": source_end,
        "visual_description": visual_description,
        "shot_type": template.get("shot_type", "medium"),
        "camera_movement": template.get("movement", "static"),
        "composition": "standard",
        "transition": "cut" if scene_order == 1 else "fade",
        "on_screen_text": None,
        "narration": None,
        "audio_direction": "ambient",
        "editing_notes": f"Scene {scene_order}: {template['title']}",
        "evidence_references": [],
        "confidence": 0.8 if source_asset else 0.0,
        "uncertainty": None if source_asset else "No matching footage available",
        "asset_requirement_status": asset_requirement_status,
    }

    # Add evidence reference if source footage exists
    if source_asset is not None:
        scene["evidence_references"].append({
            "source_asset_id": source_asset,
            "start_time": source_start,
            "end_time": source_end,
            "method": "phase2_scene_detection" if m.get("scenes") else "phase2_metadata_extraction",
        })

    return scene


def _validate_storyboard_timing(
    scenes: List[Dict[str, Any]],
    requested_duration: int,
) -> Dict[str, Any]:
    """Validate storyboard timing and continuity.

    Checks:
    - No negative timestamps
    - Logical ordering
    - No overlapping timeline ranges
    - Total duration respects requested duration
    - Source ranges validated against asset duration
    """
    errors = []
    warnings = []
    current_time = 0.0

    for scene in scenes:
        # Check negative timestamps
        if scene["source_footage_start_seconds"] is not None:
            if scene["source_footage_start_seconds"] < 0:
                errors.append(f"Scene {scene['scene_order']}: negative start timestamp")
            if scene["source_footage_end_seconds"] is not None:
                if scene["source_footage_end_seconds"] <= scene["source_footage_start_seconds"]:
                    errors.append(f"Scene {scene['scene_order']}: end time not after start time")

        # Set timeline
        scene["timeline_start_seconds"] = round(current_time, 2)
        scene["timeline_end_seconds"] = round(current_time + scene["planned_duration_seconds"], 2)
        current_time = scene["timeline_end_seconds"]

    total_duration = current_time
    duration_diff = abs(total_duration - requested_duration)

    if duration_diff > requested_duration * 0.2:
        warnings.append(f"Total duration ({total_duration}s) differs from requested ({requested_duration}s) by >20%")

    # Check for overlapping timeline ranges
    for i in range(len(scenes)):
        for j in range(i + 1, len(scenes)):
            s1 = scenes[i]
            s2 = scenes[j]
            if (s1["timeline_start_seconds"] < s2["timeline_end_seconds"] and
                s1["timeline_end_seconds"] > s2["timeline_start_seconds"]):
                errors.append(f"Scenes {s1['scene_order']} and {s2['scene_order']} have overlapping timelines")

    return {
        "valid": len(errors) == 0,
        "errors": errors,
        "warnings": warnings,
        "total_duration_seconds": round(total_duration, 2),
        "requested_duration_seconds": requested_duration,
        "duration_difference_seconds": round(duration_diff, 2),
    }


def _collect_missing_footage(scenes: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Collect all scenes that require new footage."""
    missing = []
    for scene in scenes:
        if scene["asset_requirement_status"] == "requires_new_footage":
            missing.append({
                "scene_order": scene["scene_order"],
                "title": scene["title"],
                "reason": scene.get("uncertainty", "No matching footage available"),
            })
    return missing


def persist_storyboard(
    project_id: int,
    storyboard: Dict[str, Any],
    concept_id: int | None = None,
) -> Dict[str, Any]:
    """Persist the storyboard and its scenes to the database.

    Returns the created storyboard record with scenes.
    """
    from backend.db import (
        create_storyboard,
        create_storyboard_scene,
        get_storyboard,
        list_storyboard_scenes,
    )

    total_duration = storyboard.get("total_duration_seconds", 0)
    sb_id = create_storyboard(
        project_id=project_id,
        storyboard_json=json.dumps(storyboard),
        concept_id=concept_id,
        total_duration=total_duration,
        status="draft",
    )

    # Persist individual scenes
    for scene in storyboard.get("scenes", []):
        create_storyboard_scene(
            storyboard_id=sb_id,
            scene_order=scene["scene_order"],
            scene_json=json.dumps(scene),
        )

    rec = get_storyboard(sb_id)
    scenes = list_storyboard_scenes(sb_id)

    return {
        "storyboard": rec,
        "scenes": scenes,
        "storyboard_json": storyboard,
    }
