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
        "platform",
        re.compile(
            r"\b(?:cross[- ]platform\s+(?:mobile\s+)?app(?:lication)?|"
            r"progressive\s+web\s+app(?:lication)?|pwa|"
            r"mobile\s+application|mobile\s+app|"
            r"ios\s+app(?:lication)?|android\s+app(?:lication)?|"
            r"desktop\s+application|desktop\s+app)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "deliverable",
        re.compile(
            r"\b(?:e-?commerce\s+store|online\s+store|customer\s+portal|"
            r"booking\s+portal|web\s+application|web\s+app|website|"
            r"landing\s+page|homepage|home\s+page|contact\s+section|"
            r"contact\s+page|services\s+page|about\s+page|pricing\s+page|"
            r"portfolio\s+page|admin\s+dashboard|admin\s+panel|"
            r"analytics\s+dashboard|dashboard|blog)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "feature",
        re.compile(
            r"\b(?:contact\s+form|user\s+authentication|login\s+functionality|"
            r"login|sign\s*up|user\s+registration|registration|authentication|"
            r"search\s+functionality|search|online\s+payments?|"
            r"payment\s+processing|payment\s+gateway|payments?|"
            r"shopping\s+cart|checkout|booking\s+system|appointment\s+booking|"
            r"email\s+notifications?|push\s+notifications?|notifications?|"
            r"file\s+uploads?|document\s+uploads?|analytics|reporting|"
            r"live\s+chat|chat\s+support)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "user_role",
        re.compile(
            r"\b(?:role[- ]based\s+access(?:\s+control)?|rbac|user\s+roles?|"
            r"admin\s+role|customer\s+role|staff\s+role|multi[- ]tenant|"
            r"permissions?\s+management)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "integration",
        re.compile(
            r"\b(?:rest\s+api|graphql\s+api|api\s+integrations?|"
            r"third[- ]party\s+(?:apis?|integrations?)|crm\s+integration|"
            r"erp\s+integration|stripe(?:\s+integration)?|paypal(?:\s+integration)?|"
            r"google\s+analytics|webhooks?|\bapis?\b)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "database",
        re.compile(
            r"\b(?:postgresql|postgres|mysql|mongodb|firebase|supabase|"
            r"sql\s+database|nosql\s+database|database)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "security",
        re.compile(
            r"\b(?:two[- ]factor\s+authentication|multi[- ]factor\s+authentication|"
            r"2fa|mfa|single\s+sign[- ]on|sso|oauth(?:\s*2(?:\.0)?)?|"
            r"data\s+encryption|encryption|https|ssl|"
            r"gdpr(?:\s+compliance)?|hipaa(?:\s+compliance)?|soc\s*2)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "performance",
        re.compile(
            r"\b(?:under\s+\d+(?:\.\d+)?\s*(?:seconds?|secs?|ms)|sub[- ]second|"
            r"99\.9%\s*uptime|high\s+availability|caching|cdn|"
            r"seo\s+optimization|seo[- ]friendly)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "accessibility",
        re.compile(
            r"\b(?:wcag(?:\s+2\.[012](?:\s+(?:aa|aaa))?)?|"
            r"screen\s+reader(?:\s+support)?|keyboard\s+navigation|"
            r"ada\s+compliant|accessibility)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "design_constraint",
        re.compile(
            r"\b(?:mobile[- ]friendly|responsive|simple|modern|minimalist|"
            r"minimal|desktop[- ]only|dark\s+mode|brand\s+guidelines)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "timeline",
        re.compile(
            r"\b(?:quickly|asap|as\s+soon\s+as\s+possible|"
            r"within\s+\d+\s+(?:hours?|days?|weeks?|months?)|"
            r"in\s+\d+\s+(?:days?|weeks?|months?)|"
            r"(?:by|before)\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|"
            r"may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|"
            r"nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:,?\s+\d{4})?|"
            r"(?:by|before)\s+\d{1,2}\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|"
            r"may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|"
            r"nov(?:ember)?|dec(?:ember)?)(?:,?\s+\d{4})?|"
            r"(?:by|before)\s+\d{4}-\d{2}-\d{2}|"
            r"(?:by|before)\s+\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?|"
            r"(?:by|before)\s+q[1-4]\s+\d{4})\b",
            re.IGNORECASE,
        ),
    ),
    (
        "content_dependency",
        re.compile(
            r"\b(?:provide|send|share|supply)\s+(?:some\s+|the\s+|all\s+)?"
            r"(?:content|text|images|copy|details|assets)\s+"
            r"(?:later|afterwards|soon)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "budget",
        re.compile(
            r"(?:\bbudget\s+(?:of\s+|is\s+|around\s+|under\s+|up\s+to\s+)?"
            r"(?:[$€£₹]\s?\d[\d,]*(?:\.\d+)?[kKmM]?|\d[\d,]*(?:\.\d+)?\s*(?:USD|EUR|GBP|INR))\b|"
            r"\b(?:under|below|max(?:imum)?|up\s+to)\s+[$€£₹]\s?\d[\d,]*(?:\.\d+)?[kKmM]?\b|"
            r"[$€£₹]\s?\d[\d,]*(?:\.\d+)?[kKmM]?\s*(?:-|to)\s*[$€£₹]?\s?\d[\d,]*(?:\.\d+)?[kKmM]?\b)",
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

    # Remove duplicate or strictly nested spans in O(M) while preserving the longest match.
    unique_matches = []
    max_end = -1

    for match in matches:
        if match["end"] <= max_end:
            continue

        unique_matches.append(match)
        max_end = match["end"]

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
