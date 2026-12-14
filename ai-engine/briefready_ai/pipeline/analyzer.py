"""Unified evidence-first analysis pipeline for BriefReady."""

from dataclasses import asdict, dataclass
from typing import Dict, List

from briefready_ai.language import detect_language, get_language_label
from briefready_ai.extraction.requirements import extract_requirements
from briefready_ai.classification.classifier import classify_requirements
from briefready_ai.ambiguity.detector import detect_ambiguities
from briefready_ai.contradictions.detector import detect_contradictions
from briefready_ai.completeness.missing import identify_missing_information
from briefready_ai.client_questions.generator import generate_client_questions
from briefready_ai.generation.brief import generate_brief


@dataclass(frozen=True)
class AnalysisResult:
    """Serializable result returned by the unified analysis pipeline."""

    source_request: str
    requirements: List[dict]
    extracted_candidates: List[dict]
    missing_information: List[dict]
    ambiguities: List[dict]
    contradictions: List[dict]
    client_questions: List[dict]
    brief: dict
    checklist: List[dict]
    summary: Dict[str, int]
    detected_language: str = "en"
    language_label: str = "English"

    def to_dict(self) -> dict:
        return asdict(self)


MAX_SOURCE_TEXT_LENGTH = 50_000


def analyze_request(source_text: str) -> AnalysisResult:
    """
    Run all deterministic BriefReady analysis modules in a fixed sequence.

    The original request remains the source of truth. Evidence validation
    occurs during classification before requirements are accepted.
    """
    if not isinstance(source_text, str):
        raise TypeError("source_text must be a string")

    if not source_text.strip():
        raise ValueError("source_text cannot be empty")

    if len(source_text) > MAX_SOURCE_TEXT_LENGTH:
        raise ValueError(
            f"source_text exceeds maximum length of {MAX_SOURCE_TEXT_LENGTH} characters"
        )

    detected_language = detect_language(source_text)
    language_label = get_language_label(detected_language)

    # 1. Extract candidate requirements from the original request.
    candidates = extract_requirements(source_text)

    # 2. Validate evidence and classify extracted candidates.
    classified = classify_requirements(source_text, candidates)

    # 3. Run independent analysis modules against the original request.
    ambiguities = detect_ambiguities(source_text)
    contradictions = detect_contradictions(source_text)
    missing = identify_missing_information(source_text)

    # 4. Generate prioritised clarification questions.
    questions = generate_client_questions(
        missing_information=missing,
        ambiguities=ambiguities,
        contradictions=contradictions,
    )

    # 5. Generate the brief and its contradiction-aware checklist.
    brief = generate_brief(
        source_text=source_text,
        classified_requirements=classified,
        missing_information=missing,
        ambiguities=ambiguities,
        contradictions=contradictions,
    )

    brief_data = brief.to_dict()

    # 6. Reflect disputed statuses in the unified requirements collection.
    disputed_ids = {
        item["requirement_id"]
        for item in brief_data["disputed_requirements"]
    }

    requirements = []

    for item in classified:
        requirement = item.to_dict()

        if requirement["requirement_id"] in disputed_ids:
            requirement["status"] = "Disputed"
            requirement["explanation"] = (
                "This requirement conflicts with another statement "
                "in the request and needs client clarification."
            )

        requirements.append(requirement)

    # 7. Produce dashboard-friendly counts.
    summary = {
        "total_requirements": len(requirements),
        "confirmed": sum(
            item["status"] == "Confirmed" for item in requirements
        ),
        "excluded": sum(
            item["status"] == "Excluded" for item in requirements
        ),
        "unclear": sum(
            item["status"] == "Unclear" for item in requirements
        ),
        "disputed": sum(
            item["status"] == "Disputed" for item in requirements
        ),
        "missing": len(missing),
        "ambiguities": len(ambiguities),
        "contradictions": len(contradictions),
        "client_questions": len(questions),
        "checklist_items": len(brief_data["checklist"]),
    }

    return AnalysisResult(
        source_request=source_text,
        requirements=requirements,
        extracted_candidates=[
            item.to_dict() for item in candidates
        ],
        missing_information=[
            item.to_dict() for item in missing
        ],
        ambiguities=[
            item.to_dict() for item in ambiguities
        ],
        contradictions=[
            item.to_dict() for item in contradictions
        ],
        client_questions=[
            item.to_dict() for item in questions
        ],
        brief=brief_data,
        checklist=brief_data["checklist"],
        summary=summary,
        detected_language=detected_language,
        language_label=language_label,
    )
