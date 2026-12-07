"""Service layer bridging FastAPI endpoints to the deterministic briefready_ai engine."""

import re
import sys
from pathlib import Path
from typing import Any, Dict

REPO_ROOT = Path(__file__).resolve().parents[3]
AI_ENGINE_ROOT = REPO_ROOT / "ai-engine"

if str(AI_ENGINE_ROOT) not in sys.path:
    sys.path.insert(0, str(AI_ENGINE_ROOT))

from briefready_ai.pipeline import analyze_request  # noqa: E402

MAX_SOURCE_TEXT_LENGTH = 50_000
CONTROL_CHAR_PATTERN = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]+")
UNSAFE_HTML_TAG_PATTERN = re.compile(
    r"<\s*(/?\s*(?:script|iframe|object|embed|svg|img|style|link|meta|base|form)\b[^>]*)>",
    re.IGNORECASE,
)
UNSAFE_URI_SCHEME_PATTERN = re.compile(
    r"\b(javascript|vbscript|data\s*:\s*text/html)\s*:",
    re.IGNORECASE,
)


def _sanitize_markdown_text(text: str) -> str:
    """Neutralize control characters, executable HTML tags, and unsafe URI schemes in Markdown."""
    cleaned = CONTROL_CHAR_PATTERN.sub("", text or "")
    cleaned = UNSAFE_HTML_TAG_PATTERN.sub(r"&lt;\1&gt;", cleaned)
    cleaned = UNSAFE_URI_SCHEME_PATTERN.sub(r"[blocked-scheme]:", cleaned)
    return cleaned


def _sanitize_heading(title: str) -> str:
    """Strip newlines, control characters, unsafe HTML, and leading heading hashes from a Markdown title."""
    cleaned = re.sub(r"[\r\n\t]+", " ", title or "")
    cleaned = _sanitize_markdown_text(cleaned).strip()
    cleaned = cleaned.lstrip("#").strip()
    return cleaned[:200] or "Project Scope & Deliverables Brief"


def run_analysis(source_text: str) -> Dict[str, Any]:
    """Run briefready_ai analysis and return a JSON-serializable payload with candidate offsets."""
    if not isinstance(source_text, str):
        raise TypeError("source_text must be a string.")
    if not source_text.strip():
        raise ValueError("source_text cannot be empty.")
    if len(source_text) > MAX_SOURCE_TEXT_LENGTH:
        raise ValueError(
            f"source_text exceeds maximum allowed length of {MAX_SOURCE_TEXT_LENGTH} characters."
        )

    result = analyze_request(source_text).to_dict()

    offsets_by_id = {
        c["requirement_id"]: (c["source_start"], c["source_end"])
        for c in result.get("extracted_candidates", [])
    }

    for req in result.get("requirements", []):
        span = offsets_by_id.get(req.get("requirement_id"))
        if span:
            req["source_start"], req["source_end"] = span

    brief = result.get("brief", {})
    for group_key in (
        "confirmed_requirements",
        "excluded_requirements",
        "unclear_requirements",
        "disputed_requirements",
    ):
        for req in brief.get(group_key, []):
            span = offsets_by_id.get(req.get("requirement_id"))
            if span:
                req["source_start"], req["source_end"] = span

    result["engine_source"] = "fastapi-ai-engine"
    return result


def build_markdown_brief(
    source_text: str,
    title: str = "Project Scope & Deliverables Brief",
) -> Dict[str, Any]:
    """Generate a clean, evidence-grounded Markdown brief with unresolved fields marked To be confirmed."""
    analysis = run_analysis(source_text)
    brief = analysis["brief"]
    safe_title = _sanitize_heading(title)

    lines = [f"# {safe_title}", ""]
    lines.extend(["## Overview", _sanitize_markdown_text(brief["project_overview"]), ""])

    lines.append("## Confirmed Scope & Deliverables")
    confirmed = brief.get("confirmed_requirements", [])
    if not confirmed:
        lines.append("- To be confirmed (no uncontested deliverables confirmed yet)")
    else:
        for req in confirmed:
            item = _sanitize_markdown_text(req["item"])
            evidence = _sanitize_markdown_text(req["evidence"])
            lines.append(
                f'- {item} ({req["category"]}) *(Evidence: "{evidence}")*'
            )
    lines.append("")

    excluded = brief.get("excluded_requirements", [])
    if excluded:
        lines.append("## Excluded Scope (Explicitly Out of Scope)")
        for req in excluded:
            item = _sanitize_markdown_text(req["item"])
            evidence = _sanitize_markdown_text(req["evidence"])
            lines.append(
                f'- {item} ({req["category"]}) *(Evidence: "{evidence}")*'
            )
        lines.append("")

    lines.append("## Unresolved Decisions (To Be Confirmed)")
    unresolved_count = 0
    for req in brief.get("disputed_requirements", []):
        unresolved_count += 1
        lines.append(
            f'- **{_sanitize_markdown_text(req["item"])}** [Disputed]: To be confirmed ({_sanitize_markdown_text(req["explanation"])})'
        )
    for req in brief.get("unclear_requirements", []):
        unresolved_count += 1
        lines.append(
            f'- **{_sanitize_markdown_text(req["item"])}** [Unclear]: To be confirmed ({_sanitize_markdown_text(req["explanation"])})'
        )
    for miss in brief.get("missing_information", []):
        unresolved_count += 1
        lines.append(
            f'- **{_sanitize_markdown_text(miss["item"])}** [Missing]: To be confirmed ({_sanitize_markdown_text(miss["explanation"])})'
        )
    if unresolved_count == 0:
        lines.append("- None remaining.")
    lines.append("")

    if brief.get("technical_considerations"):
        lines.append("## Technical Considerations")
        for tech in brief["technical_considerations"]:
            lines.append(f"- {_sanitize_markdown_text(tech)}")
        lines.append("")

    lines.append("## Timeline & Acceptance Criteria")
    timeline_entries = [
        _sanitize_markdown_text(t) for t in (brief.get("timeline") or ["To be confirmed"])
    ]
    lines.append(f'- **Timeline:** {", ".join(timeline_entries)}')
    acceptance_entries = [
        _sanitize_markdown_text(a)
        for a in (brief.get("acceptance_criteria") or ["To be confirmed"])
    ]
    lines.append(f'- **Acceptance Criteria:** {"; ".join(acceptance_entries)}')
    lines.append("")

    lines.append("## Deliverables & Verification Checklist")
    for item in brief.get("checklist", []):
        lines.append(
            f'- [ ] **{_sanitize_markdown_text(item["item"])}** ({item["status"]}): {_sanitize_markdown_text(item["action"])}'
        )
    lines.append("")

    lines.append("## Prioritized Client Questions")
    for idx, q in enumerate(analysis.get("client_questions", []), start=1):
        lines.append(f'{idx}. [{q["priority"]}] {_sanitize_markdown_text(q["question"])}')
    lines.append("")

    lines.append("## Original Client Request")
    safe_source = _sanitize_markdown_text(source_text)
    quoted = "\n".join(f"> {line}" for line in safe_source.splitlines())
    lines.append(quoted)

    return {
        "title": safe_title,
        "markdown": "\n".join(lines),
        "summary": analysis["summary"],
    }
