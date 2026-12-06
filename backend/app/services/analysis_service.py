"""Service layer bridging FastAPI endpoints to the deterministic briefready_ai engine."""

import sys
from pathlib import Path
from typing import Any, Dict

REPO_ROOT = Path(__file__).resolve().parents[3]
AI_ENGINE_ROOT = REPO_ROOT / "ai-engine"

if str(AI_ENGINE_ROOT) not in sys.path:
    sys.path.insert(0, str(AI_ENGINE_ROOT))

from briefready_ai.pipeline import analyze_request  # noqa: E402


def run_analysis(source_text: str) -> Dict[str, Any]:
    """Run briefready_ai analysis and return a JSON-serializable payload with candidate offsets."""
    result = analyze_request(source_text).to_dict()

    offsets_by_id = {
        c["requirement_id"]: (c["source_start"], c["source_end"])
        for c in result.get("extracted_candidates", [])
    }

    for req in result.get("requirements", []):
        span = offsets_by_id.get(req.get("requirement_id"))
        if span:
            req["source_start"], req["source_end"] = span

    result["engine_source"] = "fastapi-ai-engine"
    return result


def build_markdown_brief(source_text: str, title: str = "Project Scope & Deliverables Brief") -> Dict[str, Any]:
    """Generate a clean, evidence-grounded Markdown brief with unresolved fields marked To be confirmed."""
    analysis = run_analysis(source_text)
    brief = analysis["brief"]

    lines = [f"# {title.strip() or 'Project Scope & Deliverables Brief'}", ""]
    lines.extend(["## Overview", brief["project_overview"], ""])

    lines.append("## Confirmed Scope & Deliverables")
    confirmed = brief.get("confirmed_requirements", [])
    if not confirmed:
        lines.append("- To be confirmed (no uncontested deliverables confirmed yet)")
    else:
        for req in confirmed:
            lines.append(
                f'- {req["item"]} ({req["category"]}) *(Evidence: "{req["evidence"]}")*'
            )
    lines.append("")

    lines.append("## Unresolved Decisions (To Be Confirmed)")
    unresolved_count = 0
    for req in brief.get("disputed_requirements", []):
        unresolved_count += 1
        lines.append(f'- **{req["item"]}** [Disputed]: To be confirmed ({req["explanation"]})')
    for req in brief.get("unclear_requirements", []):
        unresolved_count += 1
        lines.append(f'- **{req["item"]}** [Unclear]: To be confirmed ({req["explanation"]})')
    for miss in brief.get("missing_information", []):
        unresolved_count += 1
        lines.append(f'- **{miss["item"]}** [Missing]: To be confirmed ({miss["explanation"]})')
    if unresolved_count == 0:
        lines.append("- None remaining.")
    lines.append("")

    lines.append("## Deliverables & Verification Checklist")
    for item in brief.get("checklist", []):
        lines.append(f'- [ ] **{item["item"]}** ({item["status"]}): {item["action"]}')
    lines.append("")

    lines.append("## Prioritized Client Questions")
    for idx, q in enumerate(analysis.get("client_questions", []), start=1):
        lines.append(f'{idx}. [{q["priority"]}] {q["question"]}')
    lines.append("")

    lines.append("## Original Client Request")
    quoted = "\n".join(f"> {line}" for line in source_text.splitlines())
    lines.append(quoted)

    return {
        "title": title.strip() or "Project Scope & Deliverables Brief",
        "markdown": "\n".join(lines),
        "summary": analysis["summary"],
    }
