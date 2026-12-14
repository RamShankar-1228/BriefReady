"""Context-, phase-, and language-aware evidence-backed contradiction detection for BriefReady."""

from dataclasses import asdict, dataclass
import re
from typing import List, Optional, Tuple

from briefready_ai.language import (
    DEV_WB_L,
    DEV_WB_R,
    detect_language,
    localize_question,
)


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


# Prefix negation guard used to prevent a positive verb pattern from matching inside a negated clause.
# Trailing whitespace is stripped before matching to avoid quadratic regex backtracking.
NEGATIVE_PREFIX_GUARD = re.compile(
    r"(?:\b(?:do\s+not|don't|does\s+not|doesn't|should\s+not|shouldn't|"
    r"must\s+not|mustn't|will\s+not|won't|cannot|can't|not|no|without|exclude|excluding|bina|mat)\b|"
    rf"{DEV_WB_L}(?:बिना|मत|नहीं){DEV_WB_R})$",
    re.IGNORECASE,
)

# Trailing negation guard for SOV languages (Hindi / Hinglish) so "payment gateway nahi chahiye"
# or "admin dashboard bhi mat banao" never fires a positive match.
NEGATIVE_SUFFIX_GUARD = re.compile(
    r"^(?:(?:bhi|abhi|ki|ka|ke|भी|अभी|की|का|के)\s+){0,2}"
    r"(?:\b(?:nahi|nahin|nhi|ni)\s+(?:chahiye|chaiye|chahie|hona|honi|karna|rakhna|hoga|hogi)\b|"
    r"\b(?:zaroorat|zarurat|jarurat|jaroorat)\s+(?:nahi|nahin|nhi)\b|"
    r"\bmat\s+(?:banao|add\s+karo|lagao|rakho|rakhna|dalo)\b|"
    r"\bshamil\s+(?:nahi|nahin|nhi)\b|"
    rf"नहीं\s+(?:चाहिए|होना|होनी|रखना|जोड़ना|बनाना|होगा|होगी){DEV_WB_R}|"
    rf"(?:ज़रूरत|जरूरत|आवश्यकता)\s+नहीं{DEV_WB_R}|"
    rf"मत\s+(?:बनाओ|जोड़ो|रखो|लगाओ){DEV_WB_R}|"
    rf"शामिल\s+नहीं{DEV_WB_R})",
    re.IGNORECASE,
)

CLAUSE_BOUNDARY = re.compile(r"[.!?;:।॥\n]+")
MAX_SENTENCE_LOOKAROUND = 240
MAX_CONTRADICTIONS_PER_CATEGORY = 25

# Explicit project phases (English, Hinglish, Hindi Devanagari).
PHASE_PATTERNS: List[Tuple[re.Pattern, str]] = [
    (
        re.compile(
            r"\b(?:phase\s*(?:1|one|i)\b|first\s+phase\b|initial\s+(?:phase|release|version)\b|"
            r"mvp\b|v1(?:\.0)?\b|version\s*1\b|pehle\s+phase\b|pahle\s+phase\b|for\s+now\b|abhi\s+ke\s+liye\b|abhi\b)|"
            rf"{DEV_WB_L}(?:पहले\s+(?:फेज|चरण)|प्रारंभिक\s+चरण|अभी\s+के\s+लिए|अभी){DEV_WB_R}",
            re.IGNORECASE,
        ),
        "phase_1",
    ),
    (
        re.compile(
            r"\b(?:phase\s*(?:2|two|ii)\b|second\s+phase\b|next\s+phase\b|later\s+phase\b|"
            r"future\s+(?:phase|release|version)\b|in\s+the\s+future\b|post[- ]launch\b|"
            r"v2(?:\.0)?\b|version\s*2\b|baad\s+mein\b|baad\s+me\b|future\s+(?:mein|me)\b|"
            r"bhavishya\s+(?:mein|me)\b|agla\s+phase\b|agle\s+phase\b)|"
            rf"{DEV_WB_L}(?:दूसरे\s+(?:फेज|चरण)|अगले\s+(?:फेज|चरण)|बाद\s+में|भविष्य\s+में){DEV_WB_R}",
            re.IGNORECASE,
        ),
        "phase_2",
    ),
    (
        re.compile(
            r"\b(?:phase\s*(?:3|three|iii)\b|third\s+phase\b|v3(?:\.0)?\b|version\s*3\b)|"
            rf"{DEV_WB_L}तीसरे\s+(?:फेज|चरण){DEV_WB_R}",
            re.IGNORECASE,
        ),
        "phase_3",
    ),
    (
        re.compile(
            r"\b(?:phase\s*(?:4|four|iv)\b|fourth\s+phase\b|v4(?:\.0)?\b|version\s*4\b)",
            re.IGNORECASE,
        ),
        "phase_4",
    ),
]

# Conditional / optional statement markers: if a positive mention is framed purely as optional
# or conditional (e.g., "optional if budget allows", "maybe later", "agar budget ho to"),
# it should not trigger a hard contradiction against a current exclusion.
CONDITIONAL_MARKERS = re.compile(
    r"\b(?:if\s+(?:budget|needed|necessary|possible|required|time)|optional(?:ly)?|maybe|might\s+(?:add|include|need)|"
    r"nice\s+to\s+have|agar\s+(?:budget|zaroorat|zarurat|time|samay)|shayad|optional\s+hai)\b|"
    rf"{DEV_WB_L}(?:अगर|यदि|शायद|वैकल्पिक){DEV_WB_R}",
    re.IGNORECASE,
)

CONTRADICTION_RULES = [
    (
        "authentication",
        "con_authentication",
        (
            r"\b(?:must\s+include|should\s+include|will\s+include|include|needs?|requires?|with|support|add|build)\s+"
            r"(?:a\s+|user\s+)?(?:login(?:\s+(?:functionality|system))?|authentication)\b|"
            r"\b(?:user\s+)?(?:login(?:\s+(?:functionality|system))?|authentication)\s+"
            r"(?:(?:aur|and)\s+[a-z0-9\s]{2,28}\s+)?(?:hona\s+chahiye|honi\s+chahiye|chahiye|chaiye|add\s+karna\s+hai|zaroori\s+hai)\b|"
            rf"{DEV_WB_L}(?:यूजर\s+)?(?:लॉगिन(?:\s+(?:सुविधा|सिस्टम))?|ऑथेंटिकेशन)(?:\s+(?:और\s+[\u0900-\u097FA-Za-z0-9\s]{{2,28}}))?\s+(?:होना\s+चाहिए|होनी\s+चाहिए|चाहिए|शामिल\s+करें|जोड़ें){DEV_WB_R}"
        ),
        (
            r"\b(?:must\s+not\s+(?:include|support|have|require)|should\s+not\s+(?:include|support|have|require)|"
            r"do\s+not\s+(?:include|support|need|require|build|add)|does\s+not\s+(?:include|support|need|require)|"
            r"don't\s+(?:include|support|need|require|build)|doesn't\s+(?:include|support|need|require)|"
            r"will\s+not\s+(?:include|support)|no|without|exclude|not\s+required|not\s+require|bina)\s+"
            r"(?:a\s+|user\s+)?(?:login(?:\s+(?:functionality|system))?|authentication)\b|"
            r"\b(?:user\s+)?(?:login(?:\s+(?:functionality|system))?|authentication)\s+(?:is|are)\s+"
            r"(?:not\s+(?:required|needed|included|supported)|excluded|out\s+of\s+scope)\b|"
            r"\b(?:user\s+)?(?:login(?:\s+(?:functionality|system))?|authentication)\s+(?:(?:bhi|abhi|ki)\s+){0,2}"
            r"(?:(?:nahi|nahin|nhi)\s+(?:chahiye|chaiye|hona\s+chahiye|honi\s+chahiye)|"
            r"(?:zaroorat|zarurat|jarurat)\s+(?:nahi|nahin|nhi)|mat\s+(?:banao|add\s+karo|rakho|lagao)|shamil\s+(?:nahi|nahin))\b|"
            rf"{DEV_WB_L}(?:यूजर\s+)?(?:लॉगिन(?:\s+(?:सुविधा|सिस्टम))?|ऑथेंटिकेशन)\s+(?:(?:भी|अभी|की)\s+){{0,2}}"
            rf"(?:नहीं\s+(?:चाहिए|होना\s+चाहिए|होनी\s+चाहिए)|(?:ज़रूरत|जरूरत|आवश्यकता)\s+नहीं|मत\s+(?:बनाओ|जोड़ो|रखो)|शामिल\s+नहीं){DEV_WB_R}|"
            rf"{DEV_WB_L}बिना\s+(?:यूजर\s+)?(?:लॉगिन|ऑथेंटिकेशन){DEV_WB_R}"
        ),
        "The request both requires and excludes login functionality.",
        "Should the project include login functionality or not?",
    ),
    (
        "contact_form",
        "con_contact_form",
        (
            r"\b(?:must\s+include|should\s+include|will\s+include|include|needs?|requires?|with|add|build)\s+"
            r"(?:a\s+|working\s+)?contact\s+form\b|"
            r"\b(?:working\s+)?contact\s+form\s+(?:(?:aur|and)\s+[a-z0-9\s]{2,28}\s+)?(?:hona\s+chahiye|chahiye|chaiye|add\s+karna\s+hai)\b|"
            rf"{DEV_WB_L}(?:कॉन्टैक्ट|संपर्क)\s+फॉर्म\s+(?:होना\s+चाहिए|चाहिए|शामिल\s+करें|जोड़ें){DEV_WB_R}"
        ),
        (
            r"\b(?:must\s+not\s+(?:include|support|have)|should\s+not\s+(?:include|support|have)|"
            r"do\s+not\s+(?:include|support|need|require|build|add)|does\s+not\s+(?:include|support|need|require)|"
            r"will\s+not\s+(?:include|support)|no|without|exclude|not\s+required|not\s+require|bina)\s+"
            r"(?:a\s+|working\s+)?contact\s+form\b|"
            r"\bcontact\s+form\s+(?:is|are)\s+(?:not\s+(?:required|needed|included|supported)|excluded|out\s+of\s+scope)\b|"
            r"\bcontact\s+form\s+(?:(?:bhi|abhi|ki)\s+){0,2}"
            r"(?:(?:nahi|nahin|nhi)\s+(?:chahiye|chaiye|hona\s+chahiye)|"
            r"(?:zaroorat|zarurat|jarurat)\s+(?:nahi|nahin|nhi)|mat\s+(?:banao|add\s+karo|rakho|lagao))\b|"
            rf"{DEV_WB_L}(?:कॉन्टैक्ट|संपर्क)\s+फॉर्म\s+(?:(?:भी|अभी|की)\s+){{0,2}}"
            rf"(?:नहीं\s+चाहिए|(?:ज़रूरत|जरूरत)\s+नहीं|मत\s+(?:बनाओ|जोड़ो|रखो)){DEV_WB_R}"
        ),
        "The request both requires and excludes a contact form.",
        "Should the project include a working contact form?",
    ),
    (
        "mobile_support",
        "con_mobile_support",
        (
            r"\b(?:mobile[- ]friendly|mobile\s+responsive|responsive|support\s+mobile\s+devices)\b|"
            rf"{DEV_WB_L}(?:मोबाइल\s+रिस्पॉन्सिव|मोबाइल[- ]फ्रेंडली|रिस्पॉन्सिव){DEV_WB_R}"
        ),
        (
            r"\b(?:desktop[- ]only|sirf\s+desktop(?:\s+ke\s+liye)?|mobile\s+support\s+is\s+not\s+required|"
            r"does\s+not\s+need\s+to\s+support\s+mobile|no\s+mobile\s+support|"
            r"without\s+mobile\s+support|mobile\s+(?:support\s+)?(?:nahi|nahin|nhi)\s+chahiye)\b|"
            rf"{DEV_WB_L}(?:केवल\s+डेस्कटॉप|सिर्फ\s+डेस्कटॉप|मोबाइल\s+सपोर्ट\s+नहीं\s+चाहिए){DEV_WB_R}"
        ),
        "The request asks for mobile support but also excludes it.",
        "Should the application support mobile devices?",
    ),
    (
        "online_payments",
        "con_online_payments",
        (
            r"\b(?:must\s+include|should\s+include|will\s+(?:include|support|enable|add)|include|support|enable|with|add|needs?|requires?)\s+"
            r"(?:online\s+)?(?:payments?|payment\s+(?:gateway|system))\b|"
            r"\b(?:online\s+)?(?:payments?|payment\s+(?:gateway|system))\s+"
            r"(?:(?:aur|and)\s+[a-z0-9\s]{2,28}\s+)?(?:hona\s+chahiye|honi\s+chahiye|chahiye|chaiye|add\s+karna\s+hai|zaroori\s+hai)\b|"
            rf"{DEV_WB_L}(?:ऑनलाइन\s+)?(?:पेमेंट(?:\s+(?:गेटवे|सिस्टम))?|भुगतान(?:\s+(?:गेटवे|सुविधा|सिस्टम))?)"
            rf"(?:\s+(?:और\s+[\u0900-\u097FA-Za-z0-9\s]{{2,28}}))?\s+(?:होना\s+चाहिए|होनी\s+चाहिए|चाहिए|शामिल\s+करें|जोड़ें){DEV_WB_R}"
        ),
        (
            r"\b(?:must\s+not\s+(?:include|support|enable|have)|should\s+not\s+(?:include|support|enable|have)|"
            r"do\s+not\s+(?:include|support|enable|need|require|build|add)|does\s+not\s+(?:include|support|enable|need|require)|"
            r"don't\s+(?:include|support|need|require|build|add)|doesn't\s+(?:include|support|need|require)|"
            r"will\s+not\s+(?:include|support|enable)|no|without|exclude|not\s+required|not\s+require|bina)\s+"
            r"(?:online\s+)?(?:payments?|payment\s+(?:gateway|system))\b|"
            r"\b(?:online\s+)?(?:payments?|payment\s+(?:gateway|system))\s+(?:is|are)\s+"
            r"(?:not\s+(?:required|needed|included|supported)|excluded|out\s+of\s+scope)\b|"
            r"\b(?:online\s+)?(?:payments?|payment\s+(?:gateway|system))\s+(?:(?:bhi|abhi|ki)\s+){0,2}"
            r"(?:(?:nahi|nahin|nhi)\s+(?:chahiye|chaiye|hona\s+chahiye|honi\s+chahiye)|"
            r"(?:zaroorat|zarurat|jarurat)\s+(?:nahi|nahin|nhi)|mat\s+(?:banao|add\s+karo|rakho|lagao)|shamil\s+(?:nahi|nahin))\b|"
            rf"{DEV_WB_L}(?:ऑनलाइन\s+)?(?:पेमेंट(?:\s+(?:गेटवे|सिस्टम))?|भुगतान(?:\s+(?:गेटवे|सुविधा|सिस्टम))?)\s+(?:(?:भी|अभी|की)\s+){{0,2}}"
            rf"(?:नहीं\s+(?:चाहिए|होना\s+चाहिए|होनी\s+चाहिए)|(?:ज़रूरत|जरूरत|आवश्यकता)\s+नहीं|मत\s+(?:बनाओ|जोड़ो|रखो|लगाओ)|शामिल\s+नहीं){DEV_WB_R}|"
            rf"{DEV_WB_L}बिना\s+(?:ऑनलाइन\s+)?(?:पेमेंट|भुगतान){DEV_WB_R}"
        ),
        "The request both requires and excludes online payments.",
        "Should online payment functionality be included?",
    ),
    (
        "admin_dashboard",
        "con_admin_dashboard",
        (
            r"\b(?:must\s+include|should\s+include|will\s+include|include|needs?|requires?|with|build|add)\s+"
            r"(?:an?\s+)?admin\s+(?:dashboard|panel)\b|"
            r"\badmin\s+(?:dashboard|panel)\s+(?:(?:aur|and)\s+[a-z0-9\s]{2,28}\s+)?(?:hona\s+chahiye|chahiye|chaiye|banana\s+hai|add\s+karna\s+hai)\b|"
            rf"{DEV_WB_L}एडमिन\s+(?:डैशबोर्ड|पैनल)(?:\s+(?:और\s+[\u0900-\u097FA-Za-z0-9\s]{{2,28}}))?\s+(?:होना\s+चाहिए|चाहिए|शामिल\s+करें|बनाएं){DEV_WB_R}"
        ),
        (
            r"\b(?:must\s+not\s+(?:include|support|build|have)|should\s+not\s+(?:include|support|build|have)|"
            r"do\s+not\s+(?:include|support|need|require|build|add)|does\s+not\s+(?:include|support|need|require)|"
            r"will\s+not\s+(?:include|support|build)|no|without|exclude|bina)\s+"
            r"(?:an?\s+)?admin\s+(?:dashboard|panel)\b|"
            r"\badmin\s+(?:dashboard|panel)\s+(?:is|are)\s+"
            r"(?:not\s+(?:required|needed|included|supported)|excluded|out\s+of\s+scope)\b|"
            r"\badmin\s+(?:dashboard|panel)\s+(?:(?:bhi|abhi|ki)\s+){0,2}"
            r"(?:(?:nahi|nahin|nhi)\s+(?:chahiye|chaiye|hona\s+chahiye)|"
            r"(?:zaroorat|zarurat|jarurat)\s+(?:nahi|nahin|nhi)|mat\s+(?:banao|add\s+karo|rakho|lagao|banwana)|shamil\s+(?:nahi|nahin))\b|"
            rf"{DEV_WB_L}एडमिन\s+(?:डैशबोर्ड|पैनल)\s+(?:(?:भी|अभी|की)\s+){{0,2}}"
            rf"(?:नहीं\s+(?:चाहिए|होना\s+चाहिए)|(?:ज़रूरत|जरूरत|आवश्यकता)\s+नहीं|मत\s+(?:बनाओ|जोड़ो|रखो)|शामिल\s+नहीं){DEV_WB_R}"
        ),
        "The request both requires and excludes an admin dashboard.",
        "Should the project include an admin dashboard?",
    ),
    (
        "booking_system",
        "con_booking_system",
        (
            r"\b(?:must\s+include|should\s+include|will\s+include|include|needs?|requires?|with|build|add)\s+"
            r"(?:a\s+)?(?:booking\s+system|appointment\s+booking|online\s+booking)\b|"
            r"\b(?:booking\s+system|appointment\s+booking|online\s+booking)\s+"
            r"(?:(?:aur|and)\s+[a-z0-9\s]{2,28}\s+)?(?:hona\s+chahiye|chahiye|chaiye|add\s+karna\s+hai)\b|"
            rf"{DEV_WB_L}(?:बुकिंग\s+सिस्टम|अपॉइंटमेंट\s+बुकिंग|ऑनलाइन\s+बुकिंग)\s+(?:होना\s+चाहिए|चाहिए|शामिल\s+करें){DEV_WB_R}"
        ),
        (
            r"\b(?:must\s+not\s+(?:include|support|build|have)|should\s+not\s+(?:include|support|build|have)|"
            r"do\s+not\s+(?:include|support|need|require|build|add)|does\s+not\s+(?:include|support|need|require)|"
            r"will\s+not\s+(?:include|support|build)|no|without|exclude|bina)\s+"
            r"(?:a\s+)?(?:booking\s+system|appointment\s+booking|online\s+booking)\b|"
            r"\b(?:booking\s+system|appointment\s+booking|online\s+booking)\s+(?:is|are)\s+"
            r"(?:not\s+(?:required|needed|included|supported)|excluded|out\s+of\s+scope)\b|"
            r"\b(?:booking\s+system|appointment\s+booking|online\s+booking)\s+(?:(?:bhi|abhi|ki)\s+){0,2}"
            r"(?:(?:nahi|nahin|nhi)\s+(?:chahiye|chaiye|hona\s+chahiye)|"
            r"(?:zaroorat|zarurat|jarurat)\s+(?:nahi|nahin|nhi)|mat\s+(?:banao|add\s+karo|rakho))\b|"
            rf"{DEV_WB_L}(?:बुकिंग\s+सिस्टम|अपॉइंटमेंट\s+बुकिंग|ऑनलाइन\s+बुकिंग)\s+(?:(?:भी|अभी|की)\s+){{0,2}}"
            rf"(?:नहीं\s+(?:चाहिए|होना\s+चाहिए)|(?:ज़रूरत|जरूरत)\s+नहीं|मत\s+(?:बनाओ|जोड़ो|रखो)){DEV_WB_R}"
        ),
        "The request both requires and excludes booking functionality.",
        "Should the project include a booking system?",
    ),
]


def _get_sentence_bounds(source_text: str, start: int, end: int) -> Tuple[int, int]:
    """Return bounded start/end indices of the sentence/clause containing [start, end]."""
    left_limit = max(0, start - MAX_SENTENCE_LOOKAROUND)
    right_limit = min(len(source_text), end + MAX_SENTENCE_LOOKAROUND)
    left = source_text[left_limit:start]
    right = source_text[end:right_limit]

    left_breaks = list(CLAUSE_BOUNDARY.finditer(left))
    sent_start = left_limit + left_breaks[-1].end() if left_breaks else left_limit

    right_break = CLAUSE_BOUNDARY.search(right)
    sent_end = end + right_break.start() if right_break else right_limit

    return sent_start, sent_end


def _detect_phase_label(source_text: str, start: int, end: int) -> Optional[str]:
    """Return a canonical phase label if the enclosing clause explicitly names a phase."""
    sent_start, sent_end = _get_sentence_bounds(source_text, start, end)
    sentence = source_text[sent_start:sent_end]
    for pattern, label in PHASE_PATTERNS:
        if pattern.search(sentence):
            return label
    return None


def _is_conditional_statement(source_text: str, start: int, end: int) -> bool:
    """Return True when the enclosing clause is framed conditionally or as optional."""
    sent_start, sent_end = _get_sentence_bounds(source_text, start, end)
    sentence = source_text[sent_start:sent_end]
    return bool(CONDITIONAL_MARKERS.search(sentence))


def _is_actually_negated_positive(source_text: str, pos_start: int, pos_end: int) -> bool:
    """Prevent negated phrases (prefix or SOV trailing negation) from firing positive matches."""
    sent_start, sent_end = _get_sentence_bounds(source_text, pos_start, pos_end)
    prefix = source_text[sent_start:pos_start].rstrip()
    if NEGATIVE_PREFIX_GUARD.search(prefix):
        return True
    suffix = source_text[pos_end:sent_end].lstrip()
    if NEGATIVE_SUFFIX_GUARD.search(suffix):
        return True
    return False


def detect_contradictions(
    source_text: str,
) -> List[ContradictionFinding]:
    """
    Detect explicit conflicts between supported positive and negative phrases.

    Supports English, Hindi (Devanagari), Hinglish, and mixed-language requests.
    Overlapping matches are ignored, negated positive substrings are filtered out,
    distinct explicit project phases (e.g. Phase 1 vs Phase 2, abhi vs baad mein)
    and optional/conditional statements are treated as planned/conditional scope
    rather than contradictions.
    """
    if not isinstance(source_text, str):
        raise TypeError("source_text must be a string")

    if not source_text.strip():
        return []

    language = detect_language(source_text)
    findings = []

    for category, q_key, positive_expr, negative_expr, explanation, question in CONTRADICTION_RULES:
        localized_q = localize_question(q_key, language, question)

        positive_matches = [
            match
            for match in re.finditer(positive_expr, source_text, re.IGNORECASE)
            if not _is_actually_negated_positive(source_text, match.start(), match.end())
        ]

        negative_matches = list(
            re.finditer(negative_expr, source_text, re.IGNORECASE)
        )

        category_count = 0
        for positive in positive_matches:
            if category_count >= MAX_CONTRADICTIONS_PER_CATEGORY:
                break
            pos_phase = _detect_phase_label(
                source_text, positive.start(), positive.end()
            )
            pos_conditional = _is_conditional_statement(
                source_text, positive.start(), positive.end()
            )
            for negative in negative_matches:
                if category_count >= MAX_CONTRADICTIONS_PER_CATEGORY:
                    break
                # Ignore matches that overlap or refer to the same phrase.
                if (
                    positive.start() < negative.end()
                    and negative.start() < positive.end()
                ):
                    continue

                neg_phase = _detect_phase_label(
                    source_text, negative.start(), negative.end()
                )

                # Distinct explicit phases (Phase 1 vs Phase 2, abhi vs baad mein) are phased scope.
                if pos_phase and neg_phase and pos_phase != neg_phase:
                    continue

                # Conditional/optional positive mentions (e.g. "optional if budget allows")
                # paired with a current exclusion are conditional scope, not hard conflicts.
                if pos_conditional:
                    continue

                category_count += 1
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
                        "clarification_question": localized_q,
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
