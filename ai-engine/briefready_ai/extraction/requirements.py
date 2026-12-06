"""Deterministic requirement candidate extraction for BriefReady."""

from dataclasses import asdict, dataclass
import re
from typing import List


@dataclass(frozen=True)
class RequirementCandidate:
    """A requirement phrase found verbatim in the source request."""

    requirement_id: str
    item: str
    category: str
    evidence: str
    source_start: int
    source_end: int

    def to_dict(self) -> dict:
        return asdict(self)


# These patterns identify candidate phrases, not their truth or priority.
# Keep patterns conservative: every evidence value must be an exact source slice.
PATTERNS = [
    (
        "deliverable",
        re.compile(
            r"\b(?:website|web\s+application|web\s+app|homepage|home\s+page|"
            r"contact\s+section|services\s+page)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "feature",
        re.compile(
            r"\b(?:contact\s+form|login|sign\s*up|search|online\s+payments?|"
            r"shopping\s+cart|booking\s+system)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "design_constraint",
        re.compile(
            r"\b(?:mobile[- ]friendly|responsive|simple|modern|minimal|minimalist)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "timeline",
        re.compile(
            r"\b(?:quickly|asap|as\s+soon\s+as\s+possible|"
            r"within\s+\d+\s+(?:hours?|days?|weeks?)|by\s+"
            r"(?:\w+\s+\d{1,2}|\d{1,2}\s+\w+))\b",
            re.IGNORECASE,
        ),
    ),
    (
        "content_dependency",
        re.compile(
            r"\b(?:provide|send|share|supply)\s+(?:some\s+|the\s+)?"
            r"(?:content|text|images|copy|details)\s+"
            r"(?:later|afterwards|soon)\b",
            re.IGNORECASE,
        ),
    ),
]


def extract_requirements(source_text: str) -> List[RequirementCandidate]:
    """
    Extract candidate requirement phrases from the original request.

    Evidence is always copied directly from source_text using match offsets.
    This function does not infer missing requirements or assign confidence.
    """
    if not isinstance(source_text, str):
        raise TypeError("source_text must be a string")

    if not source_text.strip():
        return []

    matches = []

    for category, pattern in PATTERNS:
        for match in pattern.finditer(source_text):
            start, end = match.span()
            matches.append(
                {
                    "start": start,
                    "end": end,
                    "category": category,
                    "evidence": source_text[start:end],
                }
            )

    # Sort by original position, then prefer the longer phrase at the same start.
    matches.sort(key=lambda item: (item["start"], -(item["end"] - item["start"])))

    # Remove duplicate spans while preserving the first category assignment.
    unique_matches = []
    seen_spans = set()

    for match in matches:
        span = (match["start"], match["end"])
        if span not in seen_spans:
            seen_spans.add(span)
            unique_matches.append(match)

    return [
        RequirementCandidate(
            requirement_id=f"REQ-{index:03d}",
            item=match["evidence"],
            category=match["category"],
            evidence=match["evidence"],
            source_start=match["start"],
            source_end=match["end"],
        )
        for index, match in enumerate(unique_matches, start=1)
    ]
