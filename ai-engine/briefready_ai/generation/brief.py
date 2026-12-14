"""Deterministic, evidence-preserving project brief generation."""

from dataclasses import asdict, dataclass, field
import re
from typing import List


@dataclass(frozen=True)
class GeneratedBrief:
    source_request: str
    project_overview: str
    confirmed_requirements: List[dict]
    unclear_requirements: List[dict]
    disputed_requirements: List[dict]
    missing_information: List[dict]
    ambiguities: List[dict]
    contradictions: List[dict]
    checklist: List[dict]
    excluded_requirements: List[dict] = field(default_factory=list)
    goals: List[str] = field(default_factory=list)
    target_users: List[str] = field(default_factory=list)
    technical_considerations: List[str] = field(default_factory=list)
    dependencies: List[str] = field(default_factory=list)
    timeline: List[str] = field(default_factory=list)
    open_questions: List[str] = field(default_factory=list)
    acceptance_criteria: List[str] = field(default_factory=list)

    def to_dict(self) -> dict:
        return asdict(self)


CONFLICT_CATEGORY_TERMS = {
    "authentication": (
        "login", "sign up", "signup", "authentication", "registration",
        "लॉगिन", "साइन अप", "ऑथेंटिकेशन", "रजिस्ट्रेशन", "पंजीकरण",
    ),
    "contact_form": ("contact form", "कॉन्टैक्ट फॉर्म", "संपर्क फॉर्म"),
    "online_payments": (
        "payment", "payments", "payment gateway", "checkout",
        "पेमेंट", "भुगतान", "चेकआउट",
    ),
    "mobile_support": (
        "mobile", "responsive", "desktop-only", "desktop only", "sirf desktop",
        "मोबाइल", "रिस्पॉन्सिव", "केवल डेस्कटॉप", "सिर्फ डेस्कटॉप",
    ),
    "admin_dashboard": (
        "admin dashboard", "admin panel", "एडमिन डैशबोर्ड", "एडमिन पैनल",
    ),
    "booking_system": ("booking", "बुकिंग"),
}

TECHNICAL_CATEGORIES = {
    "platform",
    "integration",
    "database",
    "security",
    "performance",
    "accessibility",
}

SENTENCE_SPLIT_PATTERN = re.compile(r"[.!?।॥\n]+")

ACCEPTANCE_KEYWORD_PATTERN = re.compile(
    r"\b(?:acceptance criteria|success criteria|definition of done|"
    r"done when|considered complete|complete\s+mana\s+jayega)\b|"
    r"(?:स्वीकृति\s+मापदंड|पूर्ण\s+माना\s+जाएगा)",
    re.IGNORECASE,
)

GOAL_KEYWORD_PATTERN = re.compile(
    r"\b(?:goal is|objective is|aim is|purpose is|in order to|to help|maksad\s+hai|goal\s+hai)\b|"
    r"(?:मुख्य\s+उद्देश्य|उद्देश्य\s+है|लक्ष्य\s+है)",
    re.IGNORECASE,
)


def _extract_matching_sentences(source_text: str, keyword_pattern: re.Pattern) -> List[str]:
    """Extract sentences containing keyword_pattern in linear O(N) time without ReDoS backtracking."""
    matched: List[str] = []
    for raw_sentence in SENTENCE_SPLIT_PATTERN.split(source_text):
        cleaned = raw_sentence.strip()
        if cleaned and keyword_pattern.search(cleaned):
            matched.append(cleaned)
    return matched


def _serialize_items(items: list, name: str) -> List[dict]:
    if not isinstance(items, list):
        raise TypeError(f"{name} must be a list")

    serialized = []

    for item in items:
        if not hasattr(item, "to_dict"):
            raise TypeError(
                f"Every item in {name} must provide a to_dict() method"
            )
        serialized.append(item.to_dict())

    return serialized


def _spans_overlap(start_a: int, end_a: int, start_b: int, end_b: int) -> bool:
    return start_a < end_b and start_b < end_a


def generate_brief(
    source_text: str,
    classified_requirements: list,
    missing_information: list,
    ambiguities: list,
    contradictions: list,
) -> GeneratedBrief:

    if not isinstance(source_text, str):
        raise TypeError("source_text must be a string")

    if not source_text.strip():
        raise ValueError("source_text cannot be empty")

    classified = _serialize_items(
        classified_requirements, "classified_requirements"
    )
    missing = _serialize_items(missing_information, "missing_information")
    vague = _serialize_items(ambiguities, "ambiguities")
    conflicts = _serialize_items(contradictions, "contradictions")

    disputed = []
    confirmed = []
    excluded = []
    unclear = []

    # Identify requirements directly involved in detected conflicts by category terms OR span overlap.
    disputed_terms = set()
    conflict_spans = []

    for conflict in conflicts:
        for term in CONFLICT_CATEGORY_TERMS.get(conflict["category"], ()):
            disputed_terms.add(term)

        if (
            isinstance(conflict.get("first_start"), int)
            and isinstance(conflict.get("first_end"), int)
        ):
            conflict_spans.append((conflict["first_start"], conflict["first_end"]))
        if (
            isinstance(conflict.get("second_start"), int)
            and isinstance(conflict.get("second_end"), int)
        ):
            conflict_spans.append((conflict["second_start"], conflict["second_end"]))

    for item in classified:
        item_text = item["item"].lower()
        start = item.get("source_start")
        end = item.get("source_end")

        matches_term = any(term in item_text for term in disputed_terms)
        matches_span = (
            isinstance(start, int)
            and isinstance(end, int)
            and any(_spans_overlap(start, end, c_start, c_end) for c_start, c_end in conflict_spans)
        )

        if matches_term or matches_span:
            disputed.append({
                **item,
                "status": "Disputed",
                "explanation": (
                    "This requirement is involved in a detected contradiction. "
                    "Do not treat it as confirmed until the client clarifies."
                ),
            })

        elif item.get("status") == "Excluded":
            excluded.append(item)

        elif item.get("status") == "Confirmed":
            confirmed.append(item)

        elif item.get("status") == "Unclear":
            unclear.append(item)

    checklist = []

    for item in confirmed:
        checklist.append({
            "item": item["item"],
            "status": "Confirmed",
            "action": "Include in project scope and define acceptance criteria.",
        })

    for item in excluded:
        checklist.append({
            "item": item["item"],
            "status": "Excluded",
            "action": "Keep out of scope unless the client explicitly reverses this decision.",
        })

    for item in unclear:
        checklist.append({
            "item": item["item"],
            "status": "Needs clarification",
            "action": item.get("explanation", "Clarify this requirement."),
        })

    for item in disputed:
        checklist.append({
            "item": item["item"],
            "status": "Disputed",
            "action": "Resolve the contradiction with the client before implementation.",
        })

    for item in missing:
        checklist.append({
            "item": item["item"],
            "status": "Missing",
            "action": item.get(
                "clarification_question",
                "Ask the client for this information.",
            ),
        })

    for item in conflicts:
        checklist.append({
            "item": item["category"],
            "status": "Contradiction",
            "action": item["clarification_question"],
        })

    # Structured evidence-grounded brief sections (never invent unstated claims).
    goals = _extract_matching_sentences(source_text, GOAL_KEYWORD_PATTERN)
    if not goals:
        goals = ["To be confirmed"]

    target_users = [
        item["item"]
        for item in confirmed
        if item.get("category") == "user_role"
    ]
    if not target_users:
        target_users = ["To be confirmed"]

    technical_considerations = [
        f'{item["item"]} ({item["category"]})'
        for item in confirmed
        if item.get("category") in TECHNICAL_CATEGORIES
    ]

    dependencies = [
        item["item"]
        for item in (confirmed + unclear)
        if item.get("category") in {"content_dependency", "integration"}
    ]

    timeline = [
        f'{item["item"]} ({item["status"]})'
        for item in (confirmed + unclear)
        if item.get("category") == "timeline"
    ]
    if not timeline:
        timeline = ["To be confirmed"]

    acceptance_criteria = _extract_matching_sentences(
        source_text, ACCEPTANCE_KEYWORD_PATTERN
    )
    if not acceptance_criteria:
        acceptance_criteria = ["To be confirmed"]

    open_questions = []
    seen_q = set()
    for entry in conflicts + missing + vague:
        q = entry.get("clarification_question", "").strip()
        key = q.lower()
        if q and key not in seen_q:
            seen_q.add(key)
            open_questions.append(q)

    return GeneratedBrief(
        source_request=source_text,
        project_overview=(
            "This brief is generated from the client's original request. "
            "No additional project details have been assumed."
        ),
        confirmed_requirements=confirmed,
        excluded_requirements=excluded,
        unclear_requirements=unclear,
        disputed_requirements=disputed,
        missing_information=missing,
        ambiguities=vague,
        contradictions=conflicts,
        checklist=checklist,
        goals=goals,
        target_users=target_users,
        technical_considerations=technical_considerations,
        dependencies=dependencies,
        timeline=timeline,
        open_questions=open_questions,
        acceptance_criteria=acceptance_criteria,
    )
