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


from briefready_ai.language import (
    DEV_WB_L,
    DEV_WB_R,
    detect_language,
    localize_question,
)


AMBIGUOUS_PATTERNS = [
    (
        "design",
        "amb_design",
        r"\bmodern\b",
        "The design style is subjective and needs a clearer reference.",
        "What design style or visual reference do you prefer?",
    ),
    (
        "scope",
        "amb_scope",
        r"\bsimple\b",
        "The expected scope and level of functionality are not defined.",
        "Which features should be included in the initial version?",
    ),
    (
        "timeline",
        "amb_timeline",
        r"\bquickly\b",
        "The word does not specify an actual deadline.",
        "What is the exact expected project delivery date?",
    ),
    (
        "timeline",
        "amb_timeline",
        r"\basap\b",
        "ASAP does not define a measurable delivery deadline.",
        "What is the exact expected project delivery date?",
    ),
    (
        "timeline",
        "amb_timeline",
        r"\bas\s+soon\s+as\s+possible\b",
        "This phrase does not define a measurable delivery deadline.",
        "What is the exact expected project delivery date?",
    ),
    (
        "usability",
        "amb_usability",
        r"\buser[- ]friendly\b",
        "The expected user experience is not described.",
        "Which user actions should be especially easy to complete?",
    ),
    (
        "usability",
        "amb_usability",
        r"\beasy\s+to\s+use\b",
        "The expected usability requirements are not specified.",
        "What tasks should users be able to complete easily?",
    ),
    (
        "usability",
        "amb_usability",
        r"\bintuitive\b",
        "Intuitive usability expectations are subjective.",
        "Which user workflows should be prioritized for simplicity?",
    ),
    (
        "performance",
        "amb_performance",
        r"\bfast\b",
        "No measurable performance expectation is provided.",
        "What loading time or performance target do you expect?",
    ),
    (
        "budget",
        "amb_budget",
        r"\baffordable\b",
        "The expected budget range is not defined.",
        "What is your approximate project budget?",
    ),
    (
        "budget",
        "amb_budget",
        r"\bcheap\b",
        "The acceptable cost range is subjective.",
        "What is your approximate project budget?",
    ),
    (
        "quality",
        "amb_quality",
        r"\bhigh[- ]quality\b",
        "The expected quality standard is not measurable.",
        "What specific quality standards or acceptance criteria should be met?",
    ),
    (
        "quality",
        "amb_quality",
        r"\brobust\b",
        "The expected reliability or fault-tolerance level is unspecified.",
        "What reliability, uptime, or error-handling standards are required?",
    ),
    (
        "security",
        "amb_security",
        r"\bsecure\b",
        "The required security controls are not specified.",
        "Which security requirements or protections are expected?",
    ),
    (
        "scalability",
        "amb_scalability",
        r"\bscalable\b",
        "The expected scale and growth requirements are undefined.",
        "What user volume or workload should the system support?",
    ),
    (
        "design",
        "amb_design",
        r"\bprofessional\b",
        "The expected professional appearance is subjective.",
        "Do you have brand guidelines or design references?",
    ),
    (
        "design",
        "amb_design_ref",
        r"\bminimal(?:ist)?\b",
        "Minimal design expectations are subjective without layout references.",
        "Can you share 1-2 visual layout references you want us to match?",
    ),
    (
        "scope",
        "amb_full_scope",
        r"\bfull[- ]featured\b",
        "The complete set of expected features is not listed.",
        "Which specific features must be included?",
    ),
    (
        "usability",
        "amb_usability",
        r"\bseamless\b",
        "The expected integration or handoff experience is not defined.",
        "Which workflows or integrations need to work without manual steps?",
    ),
    # Hindi (Devanagari) & Hinglish vague expressions
    (
        "timeline",
        "amb_timeline",
        rf"\bjaldi(?:\s+se\s+jaldi)?\b|{DEV_WB_L}(?:जल्दी(?:\s+से\s+जल्दी)?|तुरंत){DEV_WB_R}",
        "No concrete delivery date or duration is specified.",
        "What is the exact expected project delivery date?",
    ),
    (
        "budget",
        "amb_budget",
        rf"\b(?:sasta|sasti|kam\s+budget)\b|{DEV_WB_L}(?:सस्ता|सस्ती|कम\s+बजट){DEV_WB_R}",
        "The expected cost or budget range is not defined.",
        "What is your approximate project budget?",
    ),
    (
        "design",
        "amb_design",
        rf"\b(?:achha|accha|badhiya|badiya)\b|{DEV_WB_L}(?:आधुनिक|मॉडर्न|अच्छा|बढ़िया){DEV_WB_R}",
        "The expected design quality or visual style is subjective.",
        "What design style or visual reference do you prefer?",
    ),
    (
        "scope",
        "amb_scope",
        rf"{DEV_WB_L}(?:सरल|सिंपल){DEV_WB_R}",
        "The expected scope and level of functionality are not defined.",
        "Which features should be included in the initial version?",
    ),
    (
        "usability",
        "amb_usability",
        rf"\b(?:aasaan|asan)\b|{DEV_WB_L}आसान{DEV_WB_R}",
        "The expected usability requirements are not specified.",
        "What tasks should users be able to complete easily?",
    ),
    (
        "performance",
        "amb_performance",
        rf"\btez\b|{DEV_WB_L}(?:तेज़|तेज){DEV_WB_R}",
        "No measurable performance expectation is provided.",
        "What loading time or performance target do you expect?",
    ),
    (
        "security",
        "amb_security",
        rf"{DEV_WB_L}सुरक्षित{DEV_WB_R}",
        "The required security controls are not specified.",
        "Which security requirements or protections are expected?",
    ),
]


def detect_ambiguities(source_text: str) -> List[AmbiguityFinding]:
    """
    Detect known vague expressions and retain their exact source evidence.

    Supports English, Hindi (Devanagari), Hinglish, and mixed requests.
    """
    if not isinstance(source_text, str):
        raise TypeError("source_text must be a string")

    if not source_text.strip():
        return []

    language = detect_language(source_text)
    findings = []

    for category, q_key, expression, explanation, question in AMBIGUOUS_PATTERNS:
        pattern = re.compile(expression, re.IGNORECASE)
        localized_q = localize_question(q_key, language, question)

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
                    "clarification_question": localized_q,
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
