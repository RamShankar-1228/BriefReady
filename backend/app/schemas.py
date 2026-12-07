"""Pydantic request and response models for the BriefReady API."""

from typing import Dict, List, Optional
from pydantic import BaseModel, Field

MAX_SOURCE_TEXT_LENGTH = 50_000
MAX_TITLE_LENGTH = 200


class AnalyzeRequest(BaseModel):
    source_text: str = Field(
        ...,
        max_length=MAX_SOURCE_TEXT_LENGTH,
        description="Raw client project request text",
    )


class RequirementItem(BaseModel):
    requirement_id: str
    item: str
    category: str
    status: str
    evidence: str
    explanation: str
    source_start: Optional[int] = None
    source_end: Optional[int] = None


class ExtractedCandidate(BaseModel):
    requirement_id: str
    item: str
    category: str
    evidence: str
    source_start: int
    source_end: int


class MissingItem(BaseModel):
    requirement_id: str
    item: str
    category: str
    status: str
    evidence: Optional[str] = None
    explanation: str
    clarification_question: str


class AmbiguityItem(BaseModel):
    ambiguity_id: str
    term: str
    category: str
    evidence: str
    source_start: int
    source_end: int
    explanation: str
    clarification_question: str


class ContradictionItem(BaseModel):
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


class QuestionEvidence(BaseModel):
    text: str
    source_start: int
    source_end: int


class QuestionSourceRef(BaseModel):
    source_type: str
    source_id: str


class ClientQuestionItem(BaseModel):
    question_id: str
    question: str
    priority: str
    category: str
    source_types: List[str]
    source_references: List[QuestionSourceRef]
    evidence: List[QuestionEvidence]


class ChecklistEntry(BaseModel):
    item: str
    status: str
    action: str


class BriefSection(BaseModel):
    source_request: str
    project_overview: str
    confirmed_requirements: List[RequirementItem]
    excluded_requirements: List[RequirementItem] = Field(default_factory=list)
    unclear_requirements: List[RequirementItem]
    disputed_requirements: List[RequirementItem]
    missing_information: List[MissingItem]
    ambiguities: List[AmbiguityItem]
    contradictions: List[ContradictionItem]
    checklist: List[ChecklistEntry]
    goals: List[str] = Field(default_factory=list)
    target_users: List[str] = Field(default_factory=list)
    technical_considerations: List[str] = Field(default_factory=list)
    dependencies: List[str] = Field(default_factory=list)
    timeline: List[str] = Field(default_factory=list)
    open_questions: List[str] = Field(default_factory=list)
    acceptance_criteria: List[str] = Field(default_factory=list)


class AnalyzeResponse(BaseModel):
    source_request: str
    requirements: List[RequirementItem]
    extracted_candidates: List[ExtractedCandidate]
    missing_information: List[MissingItem]
    ambiguities: List[AmbiguityItem]
    contradictions: List[ContradictionItem]
    client_questions: List[ClientQuestionItem]
    brief: BriefSection
    checklist: List[ChecklistEntry]
    summary: Dict[str, int]
    engine_source: str = "fastapi-ai-engine"


class MarkdownExportRequest(BaseModel):
    source_text: str = Field(..., max_length=MAX_SOURCE_TEXT_LENGTH)
    title: str = Field(
        default="Project Scope & Deliverables Brief",
        max_length=MAX_TITLE_LENGTH,
    )


class MarkdownExportResponse(BaseModel):
    title: str
    markdown: str
    summary: Dict[str, int]


class HealthResponse(BaseModel):
    status: str
    engine: str
    version: str
