"""Evidence-backed contradiction detection for BriefReady."""

from dataclasses import asdict, dataclass
import re
from typing import List


@dataclass(frozen=True)
class ContradictionFinding:
    contradiction_id: str
    category: str
    first_statement: str
    first_start: int
    first_end: int
    second_statement: str
    second_start: int
    second_end: int
    explanation: str
    clarification_question: str

    def to_dict(self) -> dict:
        return asdict(self)


CONTRADICTION_RULES = [
    (
        "authentication",
        r"\b(?:must include|include|needs?|requires?|with)\s+"
        r"(?:a\s+)?login(?:\s+functionality)?\b",
        r"\b(?:must not include|must not support|no|without|exclude|"
        r"does not need|do not need|not required|not require)\s+"
        r"(?:a\s+)?login(?:\s+functionality)?\b",
        "The request both requires and excludes login functionality.",
        "Should the project include login functionality or not?",
    ),
    (
        "contact_form",
        r"\b(?:must include|include|needs?|requires?|with)\s+"
        r"(?:a\s+)?contact form\b",
        r"\b(?:must not include|must not support|no|without|exclude|"
        r"does not need|do not need|not required|not require)\s+"
        r"(?:a\s+)?contact form\b",
        "The request both requires and excludes a contact form.",
        "Should the project include a working contact form?",
    ),
    (
        "mobile_support",
        r"\b(?:mobile[- ]friendly|responsive|support mobile devices)\b",
        r"\b(?:desktop[- ]only|mobile support is not required|"
        r"does not need to support mobile)\b",
        "The request asks for mobile support but also excludes it.",
        "Should the application support mobile devices?",
    ),
    (
        "online_payments",
        r"\b(?:must include|include|support|enable|with)\s+"
        r"(?:online\s+)?payments?\b",
        r"\b(?:must not include|must not support|no|without|exclude|"
        r"do not support|does not support)\s+"
        r"(?:online\s+)?payments?\b",
        "The request both requires and excludes online payments.",
        "Should online payment functionality be included?",
    ),
]


def detect_contradictions(
    source_text: str,
) -> List[ContradictionFinding]:
    """
    Detect explicit conflicts between supported positive and negative phrases.

    Overlapping matches are ignored to prevent a negative statement from
    matching itself as both a positive and negative requirement.
    """
    if not isinstance(source_text, str):
        raise TypeError("source_text must be a string")

    if not source_text.strip():
        return []

    findings = []

    for category, positive_expr, negative_expr, explanation, question in CONTRADICTION_RULES:
        positive_matches = list(
            re.finditer(positive_expr, source_text, re.IGNORECASE)
        )

        negative_matches = list(
            re.finditer(negative_expr, source_text, re.IGNORECASE)
        )

        for positive in positive_matches:
            for negative in negative_matches:

                # Ignore matches that overlap or refer to the same phrase.
                if (
                    positive.start() < negative.end()
                    and negative.start() < positive.end()
                ):
                    continue

                findings.append(
                    {
                        "category": category,
                        "first_statement": source_text[positive.start():positive.end()],
                        "first_start": positive.start(),
                        "first_end": positive.end(),
                        "second_statement": source_text[negative.start():negative.end()],
                        "second_start": negative.start(),
                        "second_end": negative.end(),
                        "explanation": explanation,
                        "clarification_question": question,
                    }
                )

    findings.sort(
        key=lambda item: (
            item["first_start"],
            item["second_start"],
        )
    )

    results = []
    seen_pairs = set()

    for finding in findings:
        pair = (
            finding["category"],
            finding["first_start"],
            finding["second_start"],
        )

        if pair in seen_pairs:
            continue

        seen_pairs.add(pair)

        results.append(
            ContradictionFinding(
                contradiction_id=f"CON-{len(results) + 1:03d}",
                **finding,
            )
        )

    return results
