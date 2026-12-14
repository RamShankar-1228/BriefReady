import type {
  AnalysisResult,
  EditableChecklistRow,
  EditableQuestionRow,
  EditableScopeItem,
  ExportBriefPayload,
  SavedReviewRecord,
  SavedWorkspaceState,
} from "../types/briefready";

export const HISTORY_STORAGE_KEY = "briefready_local_reviews_v2";
export const LEGACY_HISTORY_STORAGE_KEY = "briefready_local_reviews_v1";
export const ACTIVE_REVIEW_STORAGE_KEY = "briefready_active_review_v1";
export const MAX_HISTORY_RECORDS = 15;

const CONTROL_CHAR_PATTERN = /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]+/g;
const UNSAFE_HTML_TAG_PATTERN =
  /<\s*(\/?\s*(?:script|iframe|object|embed|svg|img|style|link|meta|base|form)\b[^>]*)>/gi;
const UNSAFE_URI_SCHEME_PATTERN =
  /\b(javascript|vbscript|data\s*:\s*text\/html)\s*:/gi;

export function sanitizeMarkdownText(text: string): string {
  return (text || "")
    .replace(CONTROL_CHAR_PATTERN, "")
    .replace(UNSAFE_HTML_TAG_PATTERN, "&lt;$1&gt;")
    .replace(UNSAFE_URI_SCHEME_PATTERN, "[blocked-scheme]:");
}

export function sanitizeMarkdownTitle(title: string): string {
  const cleaned = sanitizeMarkdownText((title || "").replace(/[\r\n\t]+/g, " "))
    .trim()
    .replace(/^#+/, "")
    .trim();
  return cleaned.slice(0, 200) || "Project Brief Draft";
}

export function createInitialWorkspaceState(data: AnalysisResult): SavedWorkspaceState {
  const goalsText =
    data.brief.goals &&
    data.brief.goals.length > 0 &&
    data.brief.goals[0] !== "To be confirmed"
      ? data.brief.goals.join("\n")
      : "";

  return {
    briefTitle: "Project Scope & Deliverables Brief",
    briefOverview: data.brief.project_overview,
    briefObjectives: goalsText,
    briefAssumptions: "",
    scopeItems: data.brief.confirmed_requirements.map((req) => ({
      id: req.requirement_id,
      text: `${req.item} (${req.category.replace(/_/g, " ")})`,
      category: req.category,
      evidence: req.evidence,
      confirmedByClient: true,
    })),
    excludedItems: (data.brief.excluded_requirements ?? []).map((req) => ({
      id: req.requirement_id,
      text: `${req.item} (${req.category.replace(/_/g, " ")})`,
      category: req.category,
      evidence: req.evidence,
      confirmedByClient: true,
    })),
    checklistRows: data.checklist.map((row, idx) => ({
      id: `chk-${idx}-${row.item}`,
      item: row.item,
      status: row.status,
      action: row.action,
      done: false,
    })),
    questionRows: data.client_questions.map((q) => ({
      id: q.question_id,
      question: q.question,
      priority: q.priority,
      category: q.category,
      included: true,
      answer: "",
      answered: false,
      sourceTypes: q.source_types,
      evidence: q.evidence,
    })),
    resolvedFindingIds: [],
  };
}

/**
 * Count unique unclear/vague spans without double-counting terms that appear
 * in both unclear requirements and ambiguities (e.g. "modern", "simple", "quickly").
 */
export function countUniqueUnclearFindings(analysis: AnalysisResult): number {
  const spans = new Set<string>();
  const candidateById = new Map(
    analysis.extracted_candidates.map((c) => [c.requirement_id, c])
  );

  for (const req of analysis.requirements) {
    if (req.status !== "Unclear") continue;
    const cand = candidateById.get(req.requirement_id);
    const start = req.source_start ?? cand?.source_start;
    const end = req.source_end ?? cand?.source_end;
    if (typeof start === "number" && typeof end === "number") {
      spans.add(`${start}:${end}`);
    } else {
      spans.add(`req:${req.requirement_id}`);
    }
  }

  for (const amb of analysis.ambiguities) {
    spans.add(`${amb.source_start}:${amb.source_end}`);
  }

  return spans.size;
}

/**
 * Compute scope clarity percentage (0-100) from decided scope items
 * versus remaining unresolved items (disputed, unique unclear/vague, and missing).
 */
export function computeClarityScore(
  analysis: AnalysisResult,
  scopeItemsCount: number,
  excludedItemsCount: number,
  resolvedFindingIds: string[]
): number {
  const resolvedSet = new Set(resolvedFindingIds);
  const candidateById = new Map(
    analysis.extracted_candidates.map((c) => [c.requirement_id, c])
  );

  const unresolvedUnclearSpans = new Set<string>();
  for (const req of analysis.brief.unclear_requirements) {
    if (resolvedSet.has(req.requirement_id)) continue;
    const cand = candidateById.get(req.requirement_id);
    const start = req.source_start ?? cand?.source_start;
    const end = req.source_end ?? cand?.source_end;
    unresolvedUnclearSpans.add(
      typeof start === "number" && typeof end === "number"
        ? `${start}:${end}`
        : `req:${req.requirement_id}`
    );
  }
  for (const amb of analysis.ambiguities) {
    if (resolvedSet.has(amb.ambiguity_id)) continue;
    unresolvedUnclearSpans.add(`${amb.source_start}:${amb.source_end}`);
  }

  const remainingMissing = analysis.missing_information.filter(
    (m) => !resolvedSet.has(m.requirement_id)
  ).length;
  const remainingDisputed = analysis.brief.disputed_requirements.filter(
    (d) => !resolvedSet.has(d.requirement_id)
  ).length;

  const decided = scopeItemsCount + excludedItemsCount;
  const unresolved =
    unresolvedUnclearSpans.size + remainingMissing + remainingDisputed;
  const total = decided + unresolved;
  if (total === 0) return 0;
  return Math.round((decided / total) * 100);
}

export function hasWorkspaceEdits(
  baseline: SavedWorkspaceState | null,
  current: SavedWorkspaceState | null
): boolean {
  if (!baseline || !current) return false;
  return JSON.stringify(baseline) !== JSON.stringify(current);
}

export function upsertHistoryRecord(
  history: SavedReviewRecord[],
  record: SavedReviewRecord
): SavedReviewRecord[] {
  return [
    record,
    ...history.filter(
      (r) => r.id !== record.id && r.sourceRequest !== record.sourceRequest
    ),
  ].slice(0, MAX_HISTORY_RECORDS);
}

export function updateHistoryWorkspaceState(
  history: SavedReviewRecord[],
  recordId: string,
  workspaceState: SavedWorkspaceState
): SavedReviewRecord[] {
  return history.map((record) =>
    record.id === recordId
      ? {
          ...record,
          updatedAt: new Date().toISOString(),
          workspaceState,
        }
      : record
  );
}

export function buildMarkdownBriefDocument(params: {
  title: string;
  overview: string;
  objectives?: string;
  assumptions?: string;
  scopeItems: EditableScopeItem[];
  excludedItems: EditableScopeItem[];
  unresolvedItems: Array<{ label: string; detail: string; status: string }>;
  checklist: EditableChecklistRow[];
  sourceRequest: string;
  timeline?: string[];
  technicalConsiderations?: string[];
  acceptanceCriteria?: string[];
}): string {
  const safeTitle = sanitizeMarkdownTitle(params.title);
  const lines: string[] = [];
  lines.push(`# ${safeTitle}`);
  lines.push("");
  lines.push("## Overview");
  lines.push(sanitizeMarkdownText(params.overview));
  lines.push("");

  if (params.objectives && params.objectives.trim()) {
    lines.push("## Objectives");
    for (const objLine of params.objectives.split("\n")) {
      const trimmed = objLine.trim();
      if (trimmed) {
        lines.push(`- ${sanitizeMarkdownText(trimmed)}`);
      }
    }
    lines.push("");
  }

  lines.push("## Confirmed Scope & Deliverables");
  if (params.scopeItems.length === 0) {
    lines.push("- To be confirmed (no explicit confirmed deliverables yet)");
  } else {
    for (const s of params.scopeItems) {
      const cite = s.evidence
        ? ` *(Evidence: "${sanitizeMarkdownText(s.evidence)}")*`
        : " *(Confirmed manually)*";
      lines.push(`- ${sanitizeMarkdownText(s.text)}${cite}`);
    }
  }
  lines.push("");

  if (params.excludedItems.length > 0) {
    lines.push("## Excluded Scope (Explicitly Out of Scope)");
    for (const ex of params.excludedItems) {
      const cite = ex.evidence
        ? ` *(Evidence: "${sanitizeMarkdownText(ex.evidence)}")*`
        : "";
      lines.push(`- ${sanitizeMarkdownText(ex.text)}${cite}`);
    }
    lines.push("");
  }

  lines.push("## Unresolved Decisions (To Be Confirmed)");
  if (params.unresolvedItems.length === 0) {
    lines.push("- None remaining.");
  } else {
    for (const u of params.unresolvedItems) {
      lines.push(
        `- **${sanitizeMarkdownText(u.label)}** [${u.status}]: To be confirmed (${sanitizeMarkdownText(u.detail)})`
      );
    }
  }
  lines.push("");

  if (params.technicalConsiderations && params.technicalConsiderations.length > 0) {
    lines.push("## Technical Considerations");
    for (const tech of params.technicalConsiderations) {
      lines.push(`- ${sanitizeMarkdownText(tech)}`);
    }
    lines.push("");
  }

  if (params.timeline || params.acceptanceCriteria) {
    lines.push("## Timeline & Acceptance Criteria");
    lines.push(
      `- **Timeline:** ${(params.timeline && params.timeline.length > 0 ? params.timeline : ["To be confirmed"]).map(sanitizeMarkdownText).join(", ")}`
    );
    lines.push(
      `- **Acceptance Criteria:** ${(params.acceptanceCriteria && params.acceptanceCriteria.length > 0 ? params.acceptanceCriteria : ["To be confirmed"]).map(sanitizeMarkdownText).join("; ")}`
    );
    lines.push("");
  }

  if (params.assumptions && params.assumptions.trim()) {
    lines.push("## Assumptions & Notes");
    for (const aLine of params.assumptions.split("\n")) {
      const trimmed = aLine.trim();
      if (trimmed) {
        lines.push(`- ${sanitizeMarkdownText(trimmed)}`);
      }
    }
    lines.push("");
  }

  lines.push("## Deliverables & Verification Checklist");
  for (const c of params.checklist) {
    const box = c.done ? "[x]" : "[ ]";
    lines.push(
      `- ${box} **${sanitizeMarkdownText(c.item)}** (${c.status}): ${sanitizeMarkdownText(c.action)}`
    );
  }
  lines.push("");
  lines.push("## Original Client Request (Quoted Verbatim)");
  const safeSource = sanitizeMarkdownText(params.sourceRequest);
  lines.push(`> ${safeSource.replace(/\n/g, "\n> ")}`);
  return lines.join("\n");
}

export function buildExportBriefPayload(params: {
  analysis: AnalysisResult;
  title: string;
  overview: string;
  objectives: string;
  assumptions: string;
  scopeItems: EditableScopeItem[];
  excludedItems: EditableScopeItem[];
  checklistRows: EditableChecklistRow[];
  questionRows: EditableQuestionRow[];
  resolvedFindingIds: string[];
}): ExportBriefPayload {
  const { analysis } = params;
  const resolvedSet = new Set(params.resolvedFindingIds);

  return {
    title: sanitizeMarkdownTitle(params.title),
    overview: sanitizeMarkdownText(params.overview).trim() || analysis.brief.project_overview,
    objectives: sanitizeMarkdownText(params.objectives).trim(),
    assumptions: sanitizeMarkdownText(params.assumptions).trim(),
    source_request: analysis.source_request,
    detected_language: analysis.detected_language || "en",
    language_label: analysis.language_label || "English",
    confirmed_requirements: params.scopeItems.map((item) => ({
      text: sanitizeMarkdownText(item.text).trim(),
      category: item.category,
      evidence: item.evidence,
    })),
    excluded_requirements: params.excludedItems.map((item) => ({
      text: sanitizeMarkdownText(item.text).trim(),
      category: item.category,
      evidence: item.evidence,
    })),
    unclear_requirements: analysis.brief.unclear_requirements
      .filter((req) => !resolvedSet.has(req.requirement_id))
      .map((req) => ({
        item: req.item,
        category: req.category,
        evidence: req.evidence,
        explanation: req.explanation,
      })),
    missing_information: analysis.missing_information
      .filter((miss) => !resolvedSet.has(miss.requirement_id))
      .map((miss) => ({
        item: miss.item,
        category: miss.category,
        explanation: miss.explanation,
        clarification_question: miss.clarification_question,
      })),
    disputed_requirements: analysis.brief.disputed_requirements
      .filter((req) => !resolvedSet.has(req.requirement_id))
      .map((req) => ({
        item: req.item,
        category: req.category,
        evidence: req.evidence,
        explanation: req.explanation,
      })),
    contradictions: analysis.contradictions.map((c) => ({
      category: c.category,
      first_statement: c.first_statement,
      second_statement: c.second_statement,
      explanation: c.explanation,
      clarification_question: c.clarification_question,
    })),
    checklist: params.checklistRows.map((row) => ({
      item: sanitizeMarkdownText(row.item).trim(),
      status: row.status,
      action: sanitizeMarkdownText(row.action).trim(),
      done: Boolean(row.done),
    })),
    client_questions: params.questionRows
      .filter((q) => q.included)
      .map((q) => ({
        priority: q.priority,
        category: q.category,
        question: sanitizeMarkdownText(q.question).trim(),
        answer: sanitizeMarkdownText(q.answer || "").trim(),
        answered: Boolean(q.answered || (q.answer && q.answer.trim())),
      })),
    timeline: analysis.brief.timeline ?? [],
    technical_considerations: analysis.brief.technical_considerations ?? [],
    acceptance_criteria: analysis.brief.acceptance_criteria ?? [],
  };
}
