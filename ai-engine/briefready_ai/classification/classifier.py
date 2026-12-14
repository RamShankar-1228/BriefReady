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


from briefready_ai.language import DEV_WB_L, DEV_WB_R


UNCLEAR_TERMS = {
    "modern": "The term 'modern' is subjective and needs design clarification.",
    "simple": "The term 'simple' is subjective and needs a clearer definition.",
    "quickly": "The timeline is vague. A specific deadline is required.",
    "asap": "The timeline is vague. A specific deadline is required.",
    "as soon as possible": "The timeline is vague. A specific deadline is required.",
    "minimal": "The term 'minimal' is subjective and needs visual references.",
    "minimalist": "The term 'minimalist' is subjective and needs visual references.",
    # Hindi & Hinglish subjective/vague terms
    "jaldi": "The timeline ('jaldi') is vague. A specific deadline is required.",
    "jaldi se jaldi": "The timeline ('jaldi se jaldi') is vague. A specific deadline is required.",
    "aasaan": "The term 'aasaan' is subjective and needs clearer usability details.",
    "asan": "The term 'asan' is subjective and needs clearer usability details.",
    "जल्दी": "समय-सीमा ('जल्दी') अस्पष्ट है। एक सटीक तारीख आवश्यक है।",
    "जल्दी से जल्दी": "समय-सीमा ('जल्दी से जल्दी') अस्पष्ट है। एक सटीक तारीख आवश्यक है।",
    "तुरंत": "समय-सीमा ('तुरंत') अस्पष्ट है। एक सटीक तारीख आवश्यक है।",
    "आधुनिक": "'आधुनिक' डिज़ाइन अपेक्षा व्यक्तिपरक है और स्पष्ट रेफरेंस की आवश्यकता है।",
    "मॉडर्न": "'मॉडर्न' डिज़ाइन अपेक्षा व्यक्तिपरक है और स्पष्ट रेफरेंस की आवश्यकता है।",
    "सरल": "'सरल' दायरा अस्पष्ट है और स्पष्ट फीचर सूची आवश्यक है।",
    "सिंपल": "'सिंपल' दायरा अस्पष्ट है और स्पष्ट फीचर सूची आवश्यक है।",
    "आसान": "'आसान' उपयोगिता अपेक्षा अस्पष्ट है।",
    "मिनिमल": "'मिनिमल' डिज़ाइन के लिए विज़ुअल रेफरेंस आवश्यक हैं।",
}

UNCERTAIN_TIMELINE_RE = re.compile(
    r"(?:abhi\s+(?:confirm|fix|final|decide)\s+(?:nahi|nahin|nhi)|अभी\s+(?:तय|कन्फर्म|फिक्स)\s+नहीं)",
    re.IGNORECASE,
)

# Clause-level prefix negations immediately preceding a requirement phrase (English, Hinglish, Hindi).
# Trailing whitespace is stripped before matching to prevent quadratic backtracking on long space runs.
LEADING_NEGATION_PATTERN = re.compile(
    r"(?:"
    r"\b(?:do\s+not|don't|does\s+not|doesn't|should\s+not|shouldn't|"
    r"must\s+not|mustn't|will\s+not|won't|cannot|can't|need\s+not|"
    r"not\s+(?:required|needed|necessary|want|include|support|build|add|have))\b"
    r"(?:\s+(?:include|support|build|add|have|need|require|implement|create|want|use|offer|provide))?"
    r"|\b(?:exclude|excluding|without|skip|omit|avoid|no\s+need\s+for|no|bina|mat\s+(?:banao|add\s+karo|lagao|rakho|rakhna))\b"
    rf"|{DEV_WB_L}(?:बिना|मत\s+(?:बनाओ|जोड़ो|रखो|लगाओ|शामिल\s+करो)){DEV_WB_R}"
    r")"
    r"(?:\s+(?:a|an|the|any|support\s+for|online|ek|koi|किसी|कोई)){0,4}$",
    re.IGNORECASE,
)

# Clause-level coordinated prefix negation, e.g. "must not support online payments and does not need login"
# or "without login or online payments".
COORDINATED_NEGATION_PATTERN = re.compile(
    r"\b(?:do\s+not|don't|does\s+not|doesn't|should\s+not|shouldn't|"
    r"must\s+not|mustn't|will\s+not|won't|cannot|can't|without|exclude|excluding|no|bina)\b"
    r"[^.!?;,।॥\n]{0,45}\b(?:and|or|nor|aur|ya)(?:\s+(?:a|an|the|any))?$",
    re.IGNORECASE,
)

# Trailing negation predicates immediately following a requirement phrase in the same clause
# (supports English, Hinglish SOV "nahi chahiye", and Hindi Devanagari "नहीं चाहिए").
TRAILING_NEGATION_PATTERN = re.compile(
    r"^(?:(?:functionality|feature|features|support|system|module|page|section|ki|ka|ke|bhi|abhi|सिस्टम|सुविधा|प्रणाली|पैनल|पेज|भी|अभी|की|का|के)\s+){0,3}"
    r"(?:"
    r"(?:is|are|will\s+be|should\s+be)\s+"
    r"(?:not\s+(?:required|needed|necessary|included|supported|wanted|in\s+scope)|"
    r"excluded|omitted|out\s+of\s+scope|unnecessary)\b"
    r"|(?:not\s+required|not\s+needed|out\s+of\s+scope)\b"
    r"|(?:nahi|nahin|nhi|ni)\s+(?:chahiye|chaiye|chahie|hona\s+chahiye|honi\s+chahiye|karna|karni|hoga|hogi|rakhna|chahiye\s+abhi)\b"
    r"|(?:ki\s+)?(?:zaroorat|zarurat|jarurat|jaroorat)\s+(?:nahi|nahin|nhi)\b"
    r"|mat\s+(?:banao|add\s+karo|dalo|rakho|rakhna|lagao|banwana)\b"
    r"|shamil\s+(?:nahi|nahin|nhi)\b"
    r"|hata\s+do\b"
    rf"|नहीं\s+(?:चाहिए|होना\s+चाहिए|होनी\s+चाहिए|रखना|जोड़ना|बनाना|होगा|होगी){DEV_WB_R}"
    rf"|(?:की\s+)?(?:ज़रूरत|जरूरत|आवश्यकता)\s+नहीं{DEV_WB_R}"
    rf"|आवश्यक\s+नहीं{DEV_WB_R}"
    rf"|मत\s+(?:बनाओ|जोड़ो|रखो|लगाओ|शामिल\s+करो){DEV_WB_R}"
    rf"|शामिल\s+नहीं{DEV_WB_R}"
    r")",
    re.IGNORECASE,
)

CLAUSE_SPLIT_PATTERN = re.compile(
    r"[.!?;:।॥\n]+|\b(?:but|however|although|though|whereas|while|lekin|par|magar|halanki)\b|"
    rf"{DEV_WB_L}(?:लेकिन|परंतु|मगर|हालांकि|पर){DEV_WB_R}",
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


CONDITIONAL_CLAUSE_PATTERN = re.compile(
    r"\b(?:if\s+(?:budget|needed|necessary|possible|required|time)|optional(?:ly)?|maybe|might\s+(?:add|include|need)|"
    r"nice\s+to\s+have|agar\s+(?:budget|zaroorat|zarurat|time|samay)|shayad|optional\s+hai)\b|"
    rf"{DEV_WB_L}(?:अगर|यदि|शायद|वैकल्पिक){DEV_WB_R}",
    re.IGNORECASE,
)


def is_conditional_requirement(source_text: str, start: int, end: int) -> bool:
    """Detect whether a candidate span appears inside an explicitly conditional/optional clause."""
    before, after = _extract_clause_context(source_text, start, end)
    clause = f"{before}{source_text[start:end]}{after}"
    return bool(CONDITIONAL_CLAUSE_PATTERN.search(clause))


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

        elif candidate.category == "timeline" and UNCERTAIN_TIMELINE_RE.search(candidate.evidence):
            status = "Unclear"
            explanation = (
                "The client explicitly stated that the project deadline is not yet confirmed."
            )

        elif candidate.category == "content_dependency":
            status = "Unclear"
            explanation = (
                "The content dependency is stated, but the content and "
                "its delivery date need clarification."
            )

        elif (
            candidate.category not in {"timeline", "content_dependency", "budget"}
            and is_conditional_requirement(
                source_text, candidate.source_start, candidate.source_end
            )
        ):
            status = "Unclear"
            explanation = (
                "The request frames this requirement as optional or conditional. "
                "Confirm with the client before treating it as committed scope."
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
