"""Context- and phase-aware evidence-backed contradiction detection for BriefReady."""

from dataclasses import asdict, dataclass
import re
from typing import List, Optional, Tuple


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
    r"\b(?:do\s+not|don't|does\s+not|doesn't|should\s+not|shouldn't|"
    r"must\s+not|mustn't|will\s+not|won't|cannot|can't|not|no|without|exclude|excluding)$",
    re.IGNORECASE,
)

CLAUSE_BOUNDARY = re.compile(r"[.!?;:\n]+")
MAX_SENTENCE_LOOKAROUND = 240
MAX_CONTRADICTIONS_PER_CATEGORY = 25

PHASE_PATTERNS: List[Tuple[re.Pattern, str]] = [
    (re.compile(r"\b(?:phase\s*(?:1|one|i)\b|first\s+phase\b|initial\s+(?:phase|release|version)\b|mvp\b|v1(?:\.0)?\b|version\s*1\b)", re.IGNORECASE), "phase_1"),
    (re.compile(r"\b(?:phase\s*(?:2|two|ii)\b|second\s+phase\b|next\s+phase\b|later\s+phase\b|future\s+(?:phase|release|version)\b|post[- ]launch\b|v2(?:\.0)?\b|version\s*2\b)", re.IGNORECASE), "phase_2"),
    (re.compile(r"\b(?:phase\s*(?:3|three|iii)\b|third\s+phase\b|v3(?:\.0)?\b|version\s*3\b)", re.IGNORECASE), "phase_3"),
    (re.compile(r"\b(?:phase\s*(?:4|four|iv)\b|fourth\s+phase\b|v4(?:\.0)?\b|version\s*4\b)", re.IGNORECASE), "phase_4"),
]

CONTRADICTION_RULES = [
    (
        "authentication",
        r"\b(?:must\s+include|should\s+include|will\s+include|include|needs?|requires?|with|support|add|build)\s+"
        r"(?:a\s+|user\s+)?(?:login(?:\s+functionality)?|authentication)\b",
        r"(?:\b(?:must\s+not\s+(?:include|support|have|require)|should\s+not\s+(?:include|support|have|require)|"
        r"do\s+not\s+(?:include|support|need|require|build|add)|does\s+not\s+(?:include|support|need|require)|"
        r"don't\s+(?:include|support|need|require|build)|doesn't\s+(?:include|support|need|require)|"
        r"will\s+not\s+(?:include|support)|no|without|exclude|not\s+required|not\s+require)\s+"
        r"(?:a\s+|user\s+)?(?:login(?:\s+functionality)?|authentication)\b|"
        r"\b(?:login(?:\s+functionality)?|authentication)\s+(?:is|are)\s+"
        r"(?:not\s+(?:required|needed|included|supported)|excluded|out\s+of\s+scope)\b)",
        "The request both requires and excludes login functionality.",
        "Should the project include login functionality or not?",
    ),
    (
        "contact_form",
        r"\b(?:must\s+include|should\s+include|will\s+include|include|needs?|requires?|with|add|build)\s+"
        r"(?:a\s+|working\s+)?contact\s+form\b",
        r"(?:\b(?:must\s+not\s+(?:include|support|have)|should\s+not\s+(?:include|support|have)|"
        r"do\s+not\s+(?:include|support|need|require|build|add)|does\s+not\s+(?:include|support|need|require)|"
        r"will\s+not\s+(?:include|support)|no|without|exclude|not\s+required|not\s+require)\s+"
        r"(?:a\s+|working\s+)?contact\s+form\b|"
        r"\bcontact\s+form\s+(?:is|are)\s+(?:not\s+(?:required|needed|included|supported)|excluded|out\s+of\s+scope)\b)",
        "The request both requires and excludes a contact form.",
        "Should the project include a working contact form?",
    ),
    (
        "mobile_support",
        r"\b(?:mobile[- ]friendly|responsive|support\s+mobile\s+devices)\b",
        r"\b(?:desktop[- ]only|mobile\s+support\s+is\s+not\s+required|"
        r"does\s+not\s+need\s+to\s+support\s+mobile|no\s+mobile\s+support|"
        r"without\s+mobile\s+support)\b",
        "The request asks for mobile support but also excludes it.",
        "Should the application support mobile devices?",
    ),
    (
        "online_payments",
        r"\b(?:must\s+include|should\s+include|will\s+(?:include|support|enable|add)|include|support|enable|with|add|needs?|requires?)\s+"
        r"(?:online\s+)?payments?\b",
        r"(?:\b(?:must\s+not\s+(?:include|support|enable|have)|should\s+not\s+(?:include|support|enable|have)|"
        r"do\s+not\s+(?:include|support|enable|need|require|build)|does\s+not\s+(?:include|support|enable|need|require)|"
        r"don't\s+(?:include|support|need|require)|doesn't\s+(?:include|support|need|require)|"
        r"will\s+not\s+(?:include|support|enable)|no|without|exclude|not\s+required|not\s+require)\s+"
        r"(?:online\s+)?payments?\b|"
        r"\b(?:online\s+)?payments?\s+(?:is|are)\s+"
        r"(?:not\s+(?:required|needed|included|supported)|excluded|out\s+of\s+scope)\b)",
        "The request both requires and excludes online payments.",
        "Should online payment functionality be included?",
    ),
    (
        "admin_dashboard",
        r"\b(?:must\s+include|should\s+include|will\s+include|include|needs?|requires?|with|build|add)\s+"
        r"(?:an?\s+)?admin\s+(?:dashboard|panel)\b",
        r"(?:\b(?:must\s+not\s+(?:include|support|build|have)|should\s+not\s+(?:include|support|build|have)|"
        r"do\s+not\s+(?:include|support|need|require|build|add)|does\s+not\s+(?:include|support|need|require)|"
        r"will\s+not\s+(?:include|support|build)|no|without|exclude)\s+"
        r"(?:an?\s+)?admin\s+(?:dashboard|panel)\b|"
        r"\badmin\s+(?:dashboard|panel)\s+(?:is|are)\s+"
        r"(?:not\s+(?:required|needed|included|supported)|excluded|out\s+of\s+scope)\b)",
        "The request both requires and excludes an admin dashboard.",
        "Should the project include an admin dashboard?",
    ),
    (
        "booking_system",
        r"\b(?:must\s+include|should\s+include|will\s+include|include|needs?|requires?|with|build|add)\s+"
        r"(?:a\s+)?(?:booking\s+system|appointment\s+booking)\b",
        r"(?:\b(?:must\s+not\s+(?:include|support|build|have)|should\s+not\s+(?:include|support|build|have)|"
        r"do\s+not\s+(?:include|support|need|require|build|add)|does\s+not\s+(?:include|support|need|require)|"
        r"will\s+not\s+(?:include|support|build)|no|without|exclude)\s+"
        r"(?:a\s+)?(?:booking\s+system|appointment\s+booking)\b|"
        r"\b(?:booking\s+system|appointment\s+booking)\s+(?:is|are)\s+"
        r"(?:not\s+(?:required|needed|included|supported)|excluded|out\s+of\s+scope)\b)",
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


def _is_actually_negated_positive(source_text: str, pos_start: int) -> bool:
    """Prevent 'does not support payments' from also firing the positive 'support payments' match."""
    sent_start, _ = _get_sentence_bounds(source_text, pos_start, pos_start)
    prefix = source_text[sent_start:pos_start].rstrip()
    return bool(NEGATIVE_PREFIX_GUARD.search(prefix))


def detect_contradictions(
    source_text: str,
) -> List[ContradictionFinding]:
    """
    Detect explicit conflicts between supported positive and negative phrases.

    Overlapping matches are ignored, negated positive substrings are filtered out,
    and distinct explicit project phases (e.g. Phase 1 vs Phase 2) are treated as
    phased scope rather than contradictions.
    """
    if not isinstance(source_text, str):
        raise TypeError("source_text must be a string")

    if not source_text.strip():
        return []

    findings = []

    for category, positive_expr, negative_expr, explanation, question in CONTRADICTION_RULES:
        positive_matches = [
            match
            for match in re.finditer(positive_expr, source_text, re.IGNORECASE)
            if not _is_actually_negated_positive(source_text, match.start())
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

                # If both statements explicitly target different project phases
                # (e.g. "Phase 1 does not support payments. Phase 2 will support payments."),
                # treat this as a phased roadmap rather than a contradiction.
                if pos_phase and neg_phase and pos_phase != neg_phase:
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
