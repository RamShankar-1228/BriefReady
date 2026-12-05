"""Evidence-validated classification for BriefReady requirements."""

from dataclasses import asdict, dataclass
from typing import List

from briefready_ai.extraction.requirements import RequirementCandidate


@dataclass(frozen=True)
class ClassifiedRequirement:
    requirement_id: str
    item: str
    category: str
    status: str
    evidence: str
    explanation: str

    def to_dict(self) -> dict:
        return asdict(self)


UNCLEAR_TERMS = {
    "modern": "The term 'modern' is subjective and needs design clarification.",
    "simple": "The term 'simple' is subjective and needs a clearer definition.",
    "quickly": "The timeline is vague. A specific deadline is required.",
    "asap": "The timeline is vague. A specific deadline is required.",
    "as soon as possible": "The timeline is vague. A specific deadline is required.",
}


def classify_requirements(
    source_text: str,
    candidates: List[RequirementCandidate],
) -> List[ClassifiedRequirement]:
    """
    Classify extracted candidates only after validating their source evidence.

    This function never creates Missing requirements. Missing information
    must be identified separately through a completeness analysis.
    """
    if not isinstance(source_text, str):
        raise TypeError("source_text must be a string")

    results = []

    for candidate in candidates:
        start = candidate.source_start
        end = candidate.source_end

        if start < 0 or end > len(source_text) or start >= end:
            raise ValueError(
                f"Invalid evidence offsets for {candidate.requirement_id}"
            )

        actual_evidence = source_text[start:end]

        if actual_evidence != candidate.evidence:
            raise ValueError(
                f"Evidence verification failed for {candidate.requirement_id}"
            )

        normalized = candidate.evidence.strip().lower()

        if normalized in UNCLEAR_TERMS:
            status = "Unclear"
            explanation = UNCLEAR_TERMS[normalized]

        elif candidate.category == "content_dependency":
            status = "Unclear"
            explanation = (
                "The content dependency is stated, but the content and "
                "its delivery date need clarification."
            )

        else:
            status = "Confirmed"
            explanation = (
                "The request explicitly states this requirement. "
                "Detailed acceptance criteria may still need clarification."
            )

        results.append(
            ClassifiedRequirement(
                requirement_id=candidate.requirement_id,
                item=candidate.item,
                category=candidate.category,
                status=status,
                evidence=actual_evidence,
                explanation=explanation,
            )
        )

    return results
