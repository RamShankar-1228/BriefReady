"""Evidence-validated classification for BriefReady requirements."""

from dataclasses import asdict, dataclass
import re
from typing import List, Optional

from briefready_ai.extraction.requirements import RequirementCandidate
from briefready_ai.evidence.validator import verify_evidence


@dataclass(frozen=True)
class ClassifiedRequirement:
    requirement_id: str
    item: str
    category: str
    status: str
    evidence: str
    explanation: str
    source_start: Optional[int] = None
    source_end: Optional[int] = None

    def to_dict(self) -> dict:
        return asdict(self)


UNCLEAR_TERMS = {
    "modern": "The term 'modern' is subjective and needs design clarification.",
    "simple": "The term 'simple' is subjective and needs a clearer definition.",
    "quickly": "The timeline is vague. A specific deadline is required.",
    "asap": "The timeline is vague. A specific deadline is required.",
    "as soon as possible": "The timeline is vague. A specific deadline is required.",
    "minimal": "The term 'minimal' is subjective and needs visual references.",
    "minimalist": "The term 'minimalist' is subjective and needs visual references.",
}

# Clause-level prefix negations immediately preceding a requirement phrase.
# Trailing whitespace is stripped before matching to prevent quadratic backtracking on long space runs.
LEADING_NEGATION_PATTERN = re.compile(
    r"(?:"
    r"\b(?:do\s+not|don't|does\s+not|doesn't|should\s+not|shouldn't|"
    r"must\s+not|mustn't|will\s+not|won't|cannot|can't|need\s+not|"
    r"not\s+(?:required|needed|necessary|want|include|support|build|add|have))\b"
    r"(?:\s+(?:include|support|build|add|have|need|require|implement|create|want|use|offer|provide))?"
    r"|\b(?:exclude|excluding|without|skip|omit|avoid|no\s+need\s+for|no)\b"
    r")"
    r"(?:\s+(?:a|an|the|any|support\s+for|online)){0,4}$",
    re.IGNORECASE,
)

# Clause-level coordinated prefix negation, e.g. "must not support online payments and does not need login"
# or "without login or online payments".
COORDINATED_NEGATION_PATTERN = re.compile(
    r"\b(?:do\s+not|don't|does\s+not|doesn't|should\s+not|shouldn't|"
    r"must\s+not|mustn't|will\s+not|won't|without|exclude|excluding|no)\b"
    r"[^.!?;,\n]{0,45}\b(?:and|or|nor)(?:\s+(?:a|an|the|any))?$",
    re.IGNORECASE,
)

# Trailing negation predicates immediately following a requirement phrase in the same clause.
TRAILING_NEGATION_PATTERN = re.compile(
    r"^(?:(?:functionality|feature|features|support|system|module|page|section)\s+)?"
    r"(?:(?:is|are|will\s+be|should\s+be)\s+"
    r"(?:not\s+(?:required|needed|necessary|included|supported|wanted|in\s+scope)|"
    r"excluded|omitted|out\s+of\s+scope|unnecessary)"
    r"|(?:not\s+required|not\s+needed|out\s+of\s+scope))\b",
    re.IGNORECASE,
)

CLAUSE_SPLIT_PATTERN = re.compile(
    r"[.!?;:\n]+|\b(?:but|however|although|though|whereas|while)\b",
    re.IGNORECASE,
)
MAX_CLAUSE_LOOKAROUND = 240


def _extract_clause_context(source_text: str, start: int, end: int) -> tuple[str, str]:
    """Return bounded text before and after the span within the same clause boundary."""
    left_start = max(0, start - MAX_CLAUSE_LOOKAROUND)
    right_end = min(len(source_text), end + MAX_CLAUSE_LOOKAROUND)
    left_window = source_text[left_start:start]
    right_window = source_text[end:right_end]

    left_breaks = list(CLAUSE_SPLIT_PATTERN.finditer(left_window))
    before = left_window[left_breaks[-1].end():] if left_breaks else left_window

    right_break = CLAUSE_SPLIT_PATTERN.search(right_window)
    after = right_window[:right_break.start()] if right_break else right_window

    return before, after


def is_negated_requirement(source_text: str, start: int, end: int) -> bool:
    """Detect whether a candidate span is explicitly negated/excluded in its local clause."""
    before, after = _extract_clause_context(source_text, start, end)
    trimmed_before = before.rstrip()
    trimmed_after = after.lstrip()

    if LEADING_NEGATION_PATTERN.search(trimmed_before):
        return True

    if COORDINATED_NEGATION_PATTERN.search(trimmed_before):
        return True

    if TRAILING_NEGATION_PATTERN.search(trimmed_after):
        return True

    return False


def classify_requirements(
    source_text: str,
    candidates: List[RequirementCandidate],
) -> List[ClassifiedRequirement]:
    """
    Classify requirements only after independent evidence verification.

    This function never creates Missing requirements. Missing information
    must be identified separately through a completeness analysis.
    """
    if not isinstance(source_text, str):
        raise TypeError("source_text must be a string")

    # Independent validation must pass before classification begins.
    candidates = verify_evidence(source_text, candidates)

    results = []

    for candidate in candidates:
        actual_evidence = source_text[
            candidate.source_start:candidate.source_end
        ]

        normalized = candidate.evidence.strip().lower()

        if (
            candidate.category not in {"timeline", "content_dependency", "budget"}
            and is_negated_requirement(
                source_text, candidate.source_start, candidate.source_end
            )
        ):
            status = "Excluded"
            explanation = (
                "The request explicitly excludes this requirement from scope."
            )

        elif normalized in UNCLEAR_TERMS:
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
                source_start=candidate.source_start,
                source_end=candidate.source_end,
            )
        )

    return results
