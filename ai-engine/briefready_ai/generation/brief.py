"""Deterministic, evidence-preserving project brief generation."""

from dataclasses import asdict, dataclass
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

    def to_dict(self) -> dict:
        return asdict(self)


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
    unclear = []

    # Identify requirements directly involved in detected conflicts.
    disputed_terms = set()

    for conflict in conflicts:
        first = conflict["first_statement"].lower()
        second = conflict["second_statement"].lower()

        if conflict["category"] == "authentication":
            disputed_terms.add("login")

        elif conflict["category"] == "contact_form":
            disputed_terms.add("contact form")

        elif conflict["category"] == "online_payments":
            disputed_terms.add("payment")
            disputed_terms.add("payments")

        elif conflict["category"] == "mobile_support":
            disputed_terms.add("mobile")

    for item in classified:
        item_text = item["item"].lower()

        is_disputed = any(
            term in item_text for term in disputed_terms
        )

        if is_disputed:
            disputed.append({
                **item,
                "status": "Disputed",
                "explanation": (
                    "This requirement is involved in a detected contradiction. "
                    "Do not treat it as confirmed until the client clarifies."
                ),
            })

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

    return GeneratedBrief(
        source_request=source_text,
        project_overview=(
            "This brief is generated from the client's original request. "
            "No additional project details have been assumed."
        ),
        confirmed_requirements=confirmed,
        unclear_requirements=unclear,
        disputed_requirements=disputed,
        missing_information=missing,
        ambiguities=vague,
        contradictions=conflicts,
        checklist=checklist,
    )
