"""Evidence-aware client clarification question generation for BriefReady."""

from dataclasses import asdict, dataclass
import re
from typing import List

from briefready_ai.completeness.missing import MissingInformation
from briefready_ai.ambiguity.detector import AmbiguityFinding
from briefready_ai.contradictions.detector import ContradictionFinding


PRIORITY_ORDER = {
    "High": 0,
    "Medium": 1,
    "Low": 2,
}


@dataclass(frozen=True)
class ClientQuestion:
    question_id: str
    question: str
    priority: str
    category: str
    source_types: List[str]
    source_references: List[dict]
    evidence: List[dict]

    def to_dict(self) -> dict:
        return asdict(self)


def _validate_input(items: list, name: str, expected_type: type) -> None:
    if not isinstance(items, list):
        raise TypeError(f"{name} must be a list")

    for item in items:
        if not isinstance(item, expected_type):
            raise TypeError(
                f"Every item in {name} must be a "
                f"{expected_type.__name__}"
            )


def _normalise_question(question: str) -> str:
    return re.sub(
        r"[^\w\u0900-\u097F]+",
        " ",
        question.casefold(),
    ).strip()


def _missing_priority(item: MissingInformation) -> str:
    if item.category in {
        "timeline",
        "content_dependency",
        "budget",
        "platform",
        "required_features",
        "security",
    }:
        return "High"

    if item.category in {"design_references", "maintenance"}:
        return "Low"

    return "Medium"


def _ambiguity_priority(item: AmbiguityFinding) -> str:
    if item.category in {"timeline", "security", "budget"}:
        return "High"

    return "Medium"


def generate_client_questions(
    missing_information: List[MissingInformation],
    ambiguities: List[AmbiguityFinding],
    contradictions: List[ContradictionFinding],
) -> List[ClientQuestion]:
    """
    Generate prioritised client questions from analysis findings.

    Duplicate questions are merged while preserving all source references
    and available evidence. Missing information never receives fabricated
    source evidence.
    """
    _validate_input(
        missing_information,
        "missing_information",
        MissingInformation,
    )
    _validate_input(
        ambiguities,
        "ambiguities",
        AmbiguityFinding,
    )
    _validate_input(
        contradictions,
        "contradictions",
        ContradictionFinding,
    )

    merged = {}

    def add_question(
        question: str,
        priority: str,
        category: str,
        source_type: str,
        source_id: str,
        evidence: list,
    ) -> None:
        if not isinstance(question, str) or not question.strip():
            raise ValueError("Client questions must not be empty")

        if priority not in PRIORITY_ORDER:
            raise ValueError(f"Unsupported priority: {priority}")

        key = _normalise_question(question)

        if not key:
            raise ValueError("Client question must contain meaningful text")

        if key not in merged:
            merged[key] = {
                "question": question.strip(),
                "priority": priority,
                "category": category,
                "source_types": [],
                "source_references": [],
                "evidence": [],
            }

        record = merged[key]

        if PRIORITY_ORDER[priority] < PRIORITY_ORDER[record["priority"]]:
            record["priority"] = priority

        if source_type not in record["source_types"]:
            record["source_types"].append(source_type)

        reference = {
            "source_type": source_type,
            "source_id": source_id,
        }

        if reference not in record["source_references"]:
            record["source_references"].append(reference)

        for evidence_item in evidence:
            if evidence_item not in record["evidence"]:
                record["evidence"].append(evidence_item)

    for item in missing_information:
        add_question(
            question=item.clarification_question,
            priority=_missing_priority(item),
            category=item.category,
            source_type="Missing",
            source_id=item.requirement_id,
            evidence=[],
        )

    for item in ambiguities:
        add_question(
            question=item.clarification_question,
            priority=_ambiguity_priority(item),
            category=item.category,
            source_type="Ambiguity",
            source_id=item.ambiguity_id,
            evidence=[
                {
                    "text": item.evidence,
                    "source_start": item.source_start,
                    "source_end": item.source_end,
                }
            ],
        )

    for item in contradictions:
        add_question(
            question=item.clarification_question,
            priority="High",
            category=item.category,
            source_type="Contradiction",
            source_id=item.contradiction_id,
            evidence=[
                {
                    "text": item.first_statement,
                    "source_start": item.first_start,
                    "source_end": item.first_end,
                },
                {
                    "text": item.second_statement,
                    "source_start": item.second_start,
                    "source_end": item.second_end,
                },
            ],
        )

    ordered = sorted(
        merged.values(),
        key=lambda item: PRIORITY_ORDER[item["priority"]],
    )

    return [
        ClientQuestion(
            question_id=f"Q-{index:03d}",
            **item,
        )
        for index, item in enumerate(ordered, start=1)
    ]
