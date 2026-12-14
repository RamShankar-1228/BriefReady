export type RequirementStatus = "Confirmed" | "Excluded" | "Unclear" | "Disputed";

export type PriorityLevel = "High" | "Medium" | "Low";

export interface RequirementCandidate {
  requirement_id: string;
  item: string;
  category: string;
  evidence: string;
  source_start: number;
  source_end: number;
}

export interface ClassifiedRequirement {
  requirement_id: string;
  item: string;
  category: string;
  status: RequirementStatus;
  evidence: string;
  explanation: string;
  source_start?: number;
  source_end?: number;
}

export interface MissingInformation {
  requirement_id: string;
  item: string;
  category: string;
  status: "Missing";
  evidence: null;
  explanation: string;
  clarification_question: string;
}

export interface AmbiguityFinding {
  ambiguity_id: string;
  term: string;
  category: string;
  evidence: string;
  source_start: number;
  source_end: number;
  explanation: string;
  clarification_question: string;
}

export interface ContradictionFinding {
  contradiction_id: string;
  category: string;
  first_statement: string;
  first_start: number;
  first_end: number;
  second_statement: string;
  second_start: number;
  second_end: number;
  explanation: string;
  clarification_question: string;
}

export interface EvidenceSpan {
  text: string;
  source_start: number;
  source_end: number;
}

export interface SourceReference {
  source_type: "Missing" | "Ambiguity" | "Contradiction" | string;
  source_id: string;
}

export interface ClientQuestion {
  question_id: string;
  question: string;
  priority: PriorityLevel;
  category: string;
  source_types: string[];
  source_references: SourceReference[];
  evidence: EvidenceSpan[];
}

export interface ChecklistItem {
  item: string;
  status: string;
  action: string;
}

export interface GeneratedBrief {
  source_request: string;
  project_overview: string;
  confirmed_requirements: ClassifiedRequirement[];
  excluded_requirements?: ClassifiedRequirement[];
  unclear_requirements: ClassifiedRequirement[];
  disputed_requirements: ClassifiedRequirement[];
  missing_information: MissingInformation[];
  ambiguities: AmbiguityFinding[];
  contradictions: ContradictionFinding[];
  checklist: ChecklistItem[];
  goals?: string[];
  target_users?: string[];
  technical_considerations?: string[];
  dependencies?: string[];
  timeline?: string[];
  open_questions?: string[];
  acceptance_criteria?: string[];
}

export interface AnalysisSummary {
  total_requirements: number;
  confirmed: number;
  excluded?: number;
  unclear: number;
  disputed: number;
  missing: number;
  ambiguities: number;
  contradictions: number;
  client_questions: number;
  checklist_items: number;
}

export interface AnalysisResult {
  source_request: string;
  requirements: ClassifiedRequirement[];
  extracted_candidates: RequirementCandidate[];
  missing_information: MissingInformation[];
  ambiguities: AmbiguityFinding[];
  contradictions: ContradictionFinding[];
  client_questions: ClientQuestion[];
  brief: GeneratedBrief;
  checklist: ChecklistItem[];
  summary: AnalysisSummary;
  detected_language?: string;
  language_label?: string;
  engine_source?: string;
  backend_warning?: string;
}

export interface EditableScopeItem {
  id: string;
  text: string;
  category: string;
  evidence: string | null;
  confirmedByClient: boolean;
}

export interface EditableChecklistRow {
  id: string;
  item: string;
  status: string;
  action: string;
  done: boolean;
}

export interface EditableQuestionRow {
  id: string;
  question: string;
  priority: PriorityLevel;
  category: string;
  included: boolean;
  answer: string;
  answered?: boolean;
  sourceTypes: string[];
  evidence: EvidenceSpan[];
}

export interface SavedWorkspaceState {
  briefTitle: string;
  briefOverview: string;
  briefObjectives?: string;
  briefAssumptions?: string;
  scopeItems: EditableScopeItem[];
  excludedItems: EditableScopeItem[];
  checklistRows: EditableChecklistRow[];
  questionRows: EditableQuestionRow[];
  resolvedFindingIds: string[];
}

export interface SavedReviewRecord {
  id: string;
  title: string;
  createdAt: string;
  updatedAt?: string;
  sourceRequest: string;
  analysis: AnalysisResult;
  workspaceState?: SavedWorkspaceState;
}

export interface ExportBriefPayload {
  title: string;
  overview: string;
  objectives?: string;
  assumptions?: string;
  source_request: string;
  detected_language?: string;
  language_label?: string;
  confirmed_requirements: Array<{
    text: string;
    category?: string;
    evidence?: string | null;
  }>;
  excluded_requirements: Array<{
    text: string;
    category?: string;
    evidence?: string | null;
  }>;
  unclear_requirements: Array<{
    item: string;
    category?: string;
    evidence?: string | null;
    explanation: string;
  }>;
  missing_information: Array<{
    item: string;
    category?: string;
    explanation: string;
    clarification_question?: string;
  }>;
  disputed_requirements: Array<{
    item: string;
    category?: string;
    evidence?: string | null;
    explanation: string;
  }>;
  contradictions: Array<{
    category: string;
    first_statement: string;
    second_statement: string;
    explanation: string;
    clarification_question: string;
  }>;
  checklist: Array<{
    item: string;
    status: string;
    action: string;
    done: boolean;
  }>;
  client_questions: Array<{
    priority: string;
    category?: string;
    question: string;
    answer?: string;
    answered?: boolean;
  }>;
  timeline?: string[];
  technical_considerations?: string[];
  acceptance_criteria?: string[];
}
