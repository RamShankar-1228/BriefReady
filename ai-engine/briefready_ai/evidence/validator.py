"""Independent evidence verification for BriefReady."""

from typing import List

from briefready_ai.extraction.requirements import RequirementCandidate


ALLOWED_CATEGORIES = {
    "deliverable",
    "platform",
    "feature",
    "user_role",
    "integration",
    "database",
    "security",
    "performance",
    "accessibility",
    "design_constraint",
    "timeline",
    "content_dependency",
    "budget",
}


def verify_evidence(
    source_text: str,
    candidates: List[RequirementCandidate],
) -> List[RequirementCandidate]:
    """
    Validate candidate IDs, categories, offsets and exact source evidence.

    Returns the original candidates only if every candidate is valid.
    Raises ValueError when any candidate fails verification.
    """
    if not isinstance(source_text, str):
        raise TypeError("source_text must be a string")

    if not isinstance(candidates, list):
        raise TypeError("candidates must be a list")

    seen_ids = set()

    for candidate in candidates:
        if not isinstance(candidate, RequirementCandidate):
            raise TypeError("Every candidate must be a RequirementCandidate")

        if not candidate.requirement_id or candidate.requirement_id in seen_ids:
            raise ValueError("Missing or duplicate requirement ID")

        seen_ids.add(candidate.requirement_id)

        if candidate.category not in ALLOWED_CATEGORIES:
            raise ValueError(
                f"Unsupported category: {candidate.category}"
            )

        start = candidate.source_start
        end = candidate.source_end

        if (
            not isinstance(start, int)
            or isinstance(start, bool)
            or not isinstance(end, int)
            or isinstance(end, bool)
        ):
            raise ValueError("Evidence offsets must be integers")

        if start < 0 or end <= start or end > len(source_text):
            raise ValueError("Evidence offsets are outside the source text")

        actual_evidence = source_text[start:end]

        if not candidate.evidence or actual_evidence != candidate.evidence:
            raise ValueError(
                f"Evidence mismatch for {candidate.requirement_id}"
            )

        if candidate.item != candidate.evidence:
            raise ValueError(
                f"Requirement item does not match evidence for "
                f"{candidate.requirement_id}"
            )

    return candidates
