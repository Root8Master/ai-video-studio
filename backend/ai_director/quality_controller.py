"""Quality Controller (Phase 3D).

Validates storyboard quality: intent alignment, media grounding,
narrative coherence, timing validity, evidence coverage, unsupported
assumptions, missing footage. Produces actionable findings.
"""

from typing import Any, Dict, List


def validate_storyboard(
    storyboard: Dict[str, Any],
    brief_analysis: Dict[str, Any],
) -> Dict[str, Any]:
    """Produce a quality validation report for a storyboard.

    Returns findings covering intent alignment, media coverage,
    narrative coherence, timing validity, evidence coverage, unsupported
    assumptions, missing footage, and actionable improvements.
    """
    scenes = storyboard.get("scenes", [])
    timing = storyboard.get("timing_validation", {})
    missing = storyboard.get("missing_footage_summary", [])

    findings: List[Dict[str, Any]] = []

    # 1. Intent alignment
    intention = brief_analysis.get("intention", "")
    has_narrative = bool(storyboard.get("concept", {}).get("premise"))
    intent_alignment = "pass" if has_narrative and intention else "review"
    findings.append({
        "category": "intent_alignment",
        "status": intent_alignment,
        "finding": f"Storyboard narrative premise {'present' if has_narrative else 'missing'} for brief: '{intention[:80]}...'",
        "actionable": not has_narrative,
    })

    # 2. Media grounding
    available_scenes = [s for s in scenes if s.get("asset_requirement_status") == "available"]
    missing_scenes = [s for s in scenes if s.get("asset_requirement_status") == "requires_new_footage"]
    media_grounding = "pass" if len(available_scenes) >= len(scenes) / 2 else "review"
    findings.append({
        "category": "media_grounding",
        "status": media_grounding,
        "finding": f"{len(available_scenes)}/{len(scenes)} scenes have available source footage",
        "actionable": len(missing_scenes) > 0,
    })

    # 3. Narrative coherence
    structure = storyboard.get("concept", {}).get("narrative_structure", "unknown")
    scene_titles = [s.get("title", "") for s in scenes]
    coherence = "pass" if len(scene_titles) >= 2 else "review"
    findings.append({
        "category": "narrative_coherence",
        "status": coherence,
        "finding": f"Structure '{structure}' with {len(scenes)} scenes: {', '.join(scene_titles)}",
        "actionable": len(scenes) < 2,
    })

    # 4. Timing validity
    timing_status = "pass" if timing.get("valid") else "review"
    findings.append({
        "category": "timing_validity",
        "status": timing_status,
        "finding": f"Total: {timing.get('total_duration_seconds', 0)}s, requested: {timing.get('requested_duration_seconds', 0)}s",
        "actionable": not timing.get("valid"),
    })
    if timing.get("errors"):
        findings.append({
            "category": "timing_validity",
            "status": "fail",
            "finding": f"Timing errors: {', '.join(timing['errors'])}",
            "actionable": True,
        })

    # 5. Evidence coverage
    scenes_with_evidence = [s for s in scenes if s.get("evidence_references")]
    evidence_coverage = "pass" if len(scenes_with_evidence) == len(available_scenes) else "review"
    findings.append({
        "category": "evidence_coverage",
        "status": evidence_coverage,
        "finding": f"{len(scenes_with_evidence)}/{len(available_scenes)} available scenes have evidence references",
        "actionable": len(scenes_with_evidence) < len(available_scenes),
    })

    # 6. Unsupported assumptions
    unsupported = [s for s in scenes if s.get("uncertainty")]
    findings.append({
        "category": "unsupported_assumptions",
        "status": "pass" if not unsupported else "review",
        "finding": f"{len(unsupported)} scenes have uncertainty flags",
        "actionable": len(unsupported) > 0,
    })
    for s in unsupported:
        findings.append({
            "category": "unsupported_assumptions",
            "status": "warning",
            "finding": f"Scene {s['scene_order']} ({s['title']}): {s.get('uncertainty')}",
            "actionable": True,
        })

    # 7. Missing footage
    findings.append({
        "category": "missing_footage",
        "status": "pass" if not missing else "review",
        "finding": f"{len(missing)} scenes require new footage",
        "actionable": len(missing) > 0,
    })
    for m in missing:
        findings.append({
            "category": "missing_footage",
            "status": "info",
            "finding": f"Scene {m['scene_order']} ({m['title']}): {m['reason']}",
            "actionable": True,
        })

    # 8. Overall actionable improvements
    actionable = [f for f in findings if f.get("actionable")]
    overall = "pass" if not actionable else "review"

    return {
        "overall": overall,
        "findings": findings,
        "summary": {
            "total_scenes": len(scenes),
            "available_scenes": len(available_scenes),
            "missing_scenes": len(missing_scenes),
            "timing_valid": timing.get("valid", False),
            "total_duration": timing.get("total_duration_seconds", 0),
            "requested_duration": timing.get("requested_duration_seconds", 0),
        },
    }
