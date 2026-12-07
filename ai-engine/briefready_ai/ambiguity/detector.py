"""Evidence-backed ambiguity detection for BriefReady."""

from dataclasses import asdict, dataclass
import re
from typing import List


@dataclass(frozen=True)
class AmbiguityFinding:
    ambiguity_id: str
    term: str
    category: str
    evidence: str
    source_start: int
    source_end: int
    explanation: str
    clarification_question: str

    def to_dict(self) -> dict:
        return asdict(self)


AMBIGUOUS_PATTERNS = [
    (
        "design",
        r"\bmodern\b",
        "The design style is subjective and needs a clearer reference.",
        "What design style or visual reference do you prefer?",
    ),
    (
        "scope",
        r"\bsimple\b",
        "The expected scope and level of functionality are not defined.",
        "Which features should be included in the initial version?",
    ),
    (
        "timeline",
        r"\bquickly\b",
        "The word does not specify an actual deadline.",
        "What is the exact expected project delivery date?",
    ),
    (
        "timeline",
        r"\basap\b",
        "ASAP does not define a measurable delivery deadline.",
        "What is the exact expected project delivery date?",
    ),
    (
        "timeline",
        r"\bas\s+soon\s+as\s+possible\b",
        "This phrase does not define a measurable delivery deadline.",
        "What is the exact expected project delivery date?",
    ),
    (
        "usability",
        r"\buser[- ]friendly\b",
        "The expected user experience is not described.",
        "Which user actions should be especially easy to complete?",
    ),
    (
        "usability",
        r"\beasy\s+to\s+use\b",
        "The expected usability requirements are not specified.",
        "What tasks should users be able to complete easily?",
    ),
    (
        "usability",
        r"\bintuitive\b",
        "Intuitive usability expectations are subjective.",
        "Which user workflows should be prioritized for simplicity?",
    ),
    (
        "performance",
        r"\bfast\b",
        "No measurable performance expectation is provided.",
        "What loading time or performance target do you expect?",
    ),
    (
        "budget",
        r"\baffordable\b",
        "The expected budget range is not defined.",
        "What is your approximate project budget?",
    ),
    (
        "budget",
        r"\bcheap\b",
        "The acceptable cost range is subjective.",
        "What is your approximate project budget?",
    ),
    (
        "quality",
        r"\bhigh[- ]quality\b",
        "The expected quality standard is not measurable.",
        "What specific quality standards or acceptance criteria should be met?",
    ),
    (
        "quality",
        r"\brobust\b",
        "The expected reliability or fault-tolerance level is unspecified.",
        "What reliability, uptime, or error-handling standards are required?",
    ),
    (
        "security",
        r"\bsecure\b",
        "The required security controls are not specified.",
        "Which security requirements or protections are expected?",
    ),
    (
        "scalability",
        r"\bscalable\b",
        "The expected scale and growth requirements are undefined.",
        "What user volume or workload should the system support?",
    ),
    (
        "design",
        r"\bprofessional\b",
        "The expected professional appearance is subjective.",
        "Do you have brand guidelines or design references?",
    ),
    (
        "design",
        r"\bminimal(?:ist)?\b",
        "Minimal design expectations are subjective without layout references.",
        "Can you share 1-2 visual layout references you want us to match?",
    ),
    (
        "scope",
        r"\bfull[- ]featured\b",
        "The complete set of expected features is not listed.",
        "Which specific features must be included?",
    ),
    (
        "usability",
        r"\bseamless\b",
        "The expected integration or handoff experience is not defined.",
        "Which workflows or integrations need to work without manual steps?",
    ),
]


def detect_ambiguities(source_text: str) -> List[AmbiguityFinding]:
    """
    Detect known vague expressions and retain their exact source evidence.

    This is a conservative pattern-based detector, not a complete
    natural-language understanding system.
    """
    if not isinstance(source_text, str):
        raise TypeError("source_text must be a string")

    if not source_text.strip():
        return []

    findings = []

    for category, expression, explanation, question in AMBIGUOUS_PATTERNS:
        pattern = re.compile(expression, re.IGNORECASE)

        for match in pattern.finditer(source_text):
            start, end = match.span()
            evidence = source_text[start:end]

            findings.append(
                {
                    "term": evidence,
                    "category": category,
                    "evidence": evidence,
                    "source_start": start,
                    "source_end": end,
                    "explanation": explanation,
                    "clarification_question": question,
                }
            )

    findings.sort(
        key=lambda item: (
            item["source_start"],
            -(item["source_end"] - item["source_start"]),
        )
    )

    results = []
    seen_spans = set()

    for finding in findings:
        span = (finding["source_start"], finding["source_end"])

        if span in seen_spans:
            continue

        seen_spans.add(span)

        results.append(
            AmbiguityFinding(
                ambiguity_id=f"AMB-{len(results) + 1:03d}",
                **finding,
            )
        )

    return results
