"""Context-aware missing information detection for BriefReady."""

from dataclasses import asdict, dataclass
import re
from typing import List, Optional


@dataclass(frozen=True)
class MissingInformation:
    requirement_id: str
    item: str
    category: str
    status: str
    evidence: Optional[str]
    explanation: str
    clarification_question: str

    def to_dict(self) -> dict:
        return asdict(self)


DEADLINE_PATTERN = re.compile(
    r"\b(?:"
    r"within\s+\d+\s+(?:hours?|days?|weeks?|months?)"
    r"|in\s+\d+\s+(?:days?|weeks?|months?)"
    r"|by\s+\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?"
    r"|(?:by|before|on)\s+"
    r"(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|"
    r"may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|"
    r"oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}"
    r"(?:,?\s+\d{4})?"
    r")\b",
    re.IGNORECASE,
)

BUSINESS_NAME_PATTERN = re.compile(
    r"\b(?:business|company|brand)\s+"
    r"(?:name\s+is|is|called)\s*[:=-]?\s*[\w&.-]+",
    re.IGNORECASE,
)

CONTENT_PROMISE_PATTERN = re.compile(
    r"\b(?:provide|send|share|supply)\b.{0,50}"
    r"\b(?:content|text|images|copy|details)\b",
    re.IGNORECASE,
)

CONTENT_DATE_PATTERN = re.compile(
    r"\b(?:content|text|images|copy)\b.{0,50}"
    r"\b(?:by|before|on|within)\b",
    re.IGNORECASE,
)

ACCEPTANCE_PATTERN = re.compile(
    r"\b(?:acceptance criteria|success criteria|definition of done|"
    r"done when|considered complete)\b",
    re.IGNORECASE,
)

CONTACT_PATTERN = re.compile(
    r"\b(?:contact section|contact page|contact area|contact form)\b",
    re.IGNORECASE,
)

CONTACT_FUNCTIONALITY_PATTERN = re.compile(
    r"\b(?:contact form|submit(?:ting)? a message|send a message|"
    r"email submission|working contact form)\b",
    re.IGNORECASE,
)


def identify_missing_information(
    source_text: str,
) -> List[MissingInformation]:
    """
    Identify missing project details using conservative completeness checks.

    Missing items are questions for clarification, not invented requirements.
    No source evidence is assigned to information that is absent.
    """
    if not isinstance(source_text, str):
        raise TypeError("source_text must be a string")

    if not source_text.strip():
        return []

    missing = []

    def add_missing(
        item: str,
        category: str,
        explanation: str,
        question: str,
    ) -> None:
        missing.append(
            MissingInformation(
                requirement_id=f"MISS-{len(missing) + 1:03d}",
                item=item,
                category=category,
                status="Missing",
                evidence=None,
                explanation=explanation,
                clarification_question=question,
            )
        )

    if not DEADLINE_PATTERN.search(source_text):
        add_missing(
            "Exact project deadline",
            "timeline",
            "No specific delivery date or duration was identified.",
            "What is the exact expected project delivery date?",
        )

    mentions_business = re.search(
        r"\b(?:business|company|brand)\b",
        source_text,
        re.IGNORECASE,
    )

    if (
        mentions_business
        and not BUSINESS_NAME_PATTERN.search(source_text)
    ):
        add_missing(
            "Business or brand details",
            "business_context",
            "The request mentions a business but does not identify it.",
            "What is the business or brand name, and what does it do?",
        )

    if (
        CONTENT_PROMISE_PATTERN.search(source_text)
        and not CONTENT_DATE_PATTERN.search(source_text)
    ):
        add_missing(
            "Content delivery date",
            "content_dependency",
            "Content will be supplied, but its expected delivery date is absent.",
            "When will the content, text and images be provided?",
        )

    if not ACCEPTANCE_PATTERN.search(source_text):
        add_missing(
            "Project acceptance criteria",
            "acceptance_criteria",
            "The conditions for considering the project complete are unspecified.",
            "What conditions must be met for you to approve the completed project?",
        )

    if (
        CONTACT_PATTERN.search(source_text)
        and not CONTACT_FUNCTIONALITY_PATTERN.search(source_text)
    ):
        add_missing(
            "Contact section functionality",
            "feature_clarification",
            "A contact section is requested, but its expected functionality is unspecified.",
            "Should the contact section display static details or include a working contact form?",
        )

    return missing
