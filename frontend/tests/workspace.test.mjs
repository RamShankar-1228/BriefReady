import test from "node:test";
import assert from "node:assert/strict";
import { analyzeRequest } from "../src/lib/briefreadyAnalyzer.ts";
import {
  buildMarkdownBriefDocument,
  computeClarityScore,
  countUniqueUnclearFindings,
  createInitialWorkspaceState,
  sanitizeMarkdownTitle,
  updateHistoryWorkspaceState,
  upsertHistoryRecord,
} from "../src/lib/workspaceState.ts";

const VAGUE_REQUEST =
  "Build a modern website quickly for my business. " +
  "It should have a homepage, contact section and services page. " +
  "Make it simple and mobile-friendly. " +
  "I will provide some content later.";

test("deduplicates unclear requirements and overlapping ambiguity spans", () => {
  const analysis = analyzeRequest(VAGUE_REQUEST);
  const uniqueCount = countUniqueUnclearFindings(analysis);
  // "modern", "quickly", "simple" appear in both unclear requirements AND ambiguities;
  // "provide some content later" appears in unclear requirements -> 4 unique unclear spans, not 7.
  assert.equal(uniqueCount, 4);
  assert.ok(uniqueCount < analysis.summary.unclear + analysis.summary.ambiguities);
});

test("clarity score improves when clarifications resolve missing/ambiguous items", () => {
  const analysis = analyzeRequest(VAGUE_REQUEST);
  const initial = createInitialWorkspaceState(analysis);
  const baseScore = computeClarityScore(
    analysis,
    initial.scopeItems.length,
    initial.excludedItems.length,
    []
  );
  const resolvedIds = [
    analysis.missing_information[0].requirement_id,
    analysis.ambiguities[0].ambiguity_id,
  ];
  const improvedScore = computeClarityScore(
    analysis,
    initial.scopeItems.length + 2,
    initial.excludedItems.length,
    resolvedIds
  );
  assert.ok(improvedScore > baseScore);
  assert.ok(improvedScore <= 100);
});

test("browser history preserves user brief edits, checklist checkboxes, and question answers", () => {
  const analysis = analyzeRequest(
    "Build a website with a homepage. Do not build an admin dashboard."
  );
  const initial = createInitialWorkspaceState(analysis);

  let history = upsertHistoryRecord([], {
    id: "rev-1",
    title: "Homepage brief",
    createdAt: "2026-12-07T00:00:00.000Z",
    sourceRequest: analysis.source_request,
    analysis,
    workspaceState: initial,
  });

  const edited = {
    ...initial,
    briefTitle: "Acme Website Launch Scope",
    checklistRows: initial.checklistRows.map((row, idx) =>
      idx === 0 ? { ...row, done: true } : row
    ),
    questionRows: initial.questionRows.map((q, idx) =>
      idx === 0 ? { ...q, answer: "Target launch is May 20" } : q
    ),
  };

  history = updateHistoryWorkspaceState(history, "rev-1", edited);
  assert.equal(history[0].workspaceState?.briefTitle, "Acme Website Launch Scope");
  assert.equal(history[0].workspaceState?.checklistRows[0].done, true);
  assert.equal(
    history[0].workspaceState?.questionRows[0].answer,
    "Target launch is May 20"
  );
  assert.equal(history[0].workspaceState?.excludedItems.length, 1);
});

test("Markdown export includes excluded scope, checked tasks, and sanitizes title", () => {
  const analysis = analyzeRequest(
    "Build a web application with a homepage and PostgreSQL within 4 weeks. Do not build an admin dashboard."
  );
  const state = createInitialWorkspaceState(analysis);
  state.checklistRows[0].done = true;

  const md = buildMarkdownBriefDocument({
    title: "# Client Brief\n## Injected Heading",
    overview: state.briefOverview,
    scopeItems: state.scopeItems,
    excludedItems: state.excludedItems,
    unresolvedItems: [],
    checklist: state.checklistRows,
    sourceRequest: analysis.source_request,
    timeline: analysis.brief.timeline,
    technicalConsiderations: analysis.brief.technical_considerations,
    acceptanceCriteria: analysis.brief.acceptance_criteria,
  });

  assert.equal(sanitizeMarkdownTitle("# Client Brief\n## Injected"), "Client Brief ## Injected");
  assert.ok(md.startsWith("# Client Brief ## Injected Heading"));
  assert.ok(md.includes("## Excluded Scope (Explicitly Out of Scope)"));
  assert.ok(md.includes("- [x]"));
  assert.ok(md.includes("PostgreSQL"));
  assert.ok(md.includes(analysis.source_request));
});
