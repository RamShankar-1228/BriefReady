"use client";

import React, { useState } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  MessageSquare,
  Plus,
  Trash2,
} from "lucide-react";
import type { EditableQuestionRow, PriorityLevel } from "@/types/briefready";
import type { FocusedSpan } from "./EvidenceViewer";

interface ClientQuestionsPanelProps {
  questions: EditableQuestionRow[];
  onUpdateQuestions: (rows: EditableQuestionRow[]) => void;
  onPromoteAnswerToScope: (answerText: string, sourceLabel: string) => void;
  onFocusEvidence: (span: FocusedSpan) => void;
}

const PRIORITY_STYLE: Record<PriorityLevel, string> = {
  High: "bg-rose-50 text-rose-800 border-rose-200",
  Medium: "bg-amber-50 text-amber-800 border-amber-200",
  Low: "bg-slate-100 text-slate-700 border-slate-200",
};

export default function ClientQuestionsPanel({
  questions,
  onUpdateQuestions,
  onPromoteAnswerToScope,
  onFocusEvidence,
}: ClientQuestionsPanelProps) {
  const [newQuestion, setNewQuestion] = useState("");
  const [newPriority, setNewPriority] = useState<PriorityLevel>("High");
  const [copied, setCopied] = useState(false);

  const includedCount = questions.filter((q) => q.included).length;

  const handleAddQuestion = () => {
    const trimmed = newQuestion.trim();
    if (!trimmed) return;
    onUpdateQuestions([
      ...questions,
      {
        id: `q-custom-${Date.now()}`,
        question: trimmed,
        priority: newPriority,
        category: "custom",
        included: true,
        answer: "",
        sourceTypes: ["Custom"],
        evidence: [],
      },
    ]);
    setNewQuestion("");
  };

  const handleCopyQuestions = async () => {
    const selected = questions.filter((q) => q.included);
    if (selected.length === 0) return;

    const lines: string[] = [
      "Hi! Thanks for sharing your project request. Before we finalize the scope and timeline, could you please confirm a few quick details?",
      "",
    ];
    selected.forEach((q, idx) => {
      lines.push(`${idx + 1}. [${q.priority}] ${q.question}`);
    });
    lines.push("");
    lines.push("Once confirmed, I will update the final brief and deliverables checklist right away.");

    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      alert("Clipboard write failed. Please copy the questions manually.");
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-slate-700" />
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Prioritized Client Questions ({includedCount} selected)
            </h3>
            <p className="text-[11px] text-slate-500">
              Deduplicated from missing, ambiguous, and contradictory statements.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleCopyQuestions}
          disabled={includedCount === 0}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold disabled:opacity-40 transition-colors"
        >
          {copied ? (
            <Check className="w-3.5 h-3.5 text-emerald-300" />
          ) : (
            <Copy className="w-3.5 h-3.5" />
          )}
          <span>{copied ? "Copied Email / Message" : "Copy Questions for Client"}</span>
        </button>
      </div>

      <div className="space-y-3">
        {questions.map((q, idx) => (
          <div
            key={q.id}
            className={`bg-white rounded-2xl border p-4 shadow-sm space-y-3 transition-opacity ${
              q.included ? "border-slate-200" : "border-slate-200 opacity-55"
            }`}
          >
            <div className="flex flex-wrap items-start gap-2.5">
              <input
                type="checkbox"
                checked={q.included}
                onChange={(e) => {
                  const next = [...questions];
                  next[idx] = { ...q, included: e.target.checked };
                  onUpdateQuestions(next);
                }}
                className="mt-1.5 w-4 h-4 accent-slate-900 cursor-pointer"
                title="Include when copying questions for client"
              />

              <div className="flex-1 min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={q.priority}
                    onChange={(e) => {
                      const next = [...questions];
                      next[idx] = {
                        ...q,
                        priority: e.target.value as PriorityLevel,
                      };
                      onUpdateQuestions(next);
                    }}
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-full border cursor-pointer focus:outline-none ${
                      PRIORITY_STYLE[q.priority]
                    }`}
                  >
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>

                  {q.sourceTypes.map((st) => (
                    <span
                      key={st}
                      className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700"
                    >
                      {st}
                    </span>
                  ))}

                  <span className="text-[11px] text-slate-400 font-mono">
                    {q.category}
                  </span>
                </div>

                <input
                  type="text"
                  value={q.question}
                  onChange={(e) => {
                    const next = [...questions];
                    next[idx] = { ...q, question: e.target.value };
                    onUpdateQuestions(next);
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-xs font-semibold text-slate-900 focus:outline-none focus:border-slate-900 focus:bg-white"
                />

                {q.evidence.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600">
                    <span>Triggered by quote:</span>
                    {q.evidence.map((ev, eIdx) => (
                      <button
                        key={`${ev.source_start}-${eIdx}`}
                        type="button"
                        onClick={() =>
                          onFocusEvidence({
                            start: ev.source_start,
                            end: ev.source_end,
                            label: `${q.category}: "${ev.text}"`,
                          })
                        }
                        className="font-mono bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 px-1.5 py-0.5 rounded transition-colors"
                      >
                        &ldquo;{ev.text}&rdquo;
                      </button>
                    ))}
                  </div>
                )}

                {/* Client Response / Resolution Input */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={q.answer}
                    onChange={(e) => {
                      const next = [...questions];
                      next[idx] = { ...q, answer: e.target.value };
                      onUpdateQuestions(next);
                    }}
                    placeholder="Record client's answer here once received..."
                    className="flex-1 min-w-[200px] rounded-xl border border-slate-200 px-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-emerald-600"
                  />
                  {q.answer.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        onPromoteAnswerToScope(q.answer.trim(), q.category);
                        const next = [...questions];
                        next[idx] = { ...q, included: false };
                        onUpdateQuestions(next);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-[11px] font-semibold"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Add to Confirmed Brief</span>
                    </button>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  onUpdateQuestions(questions.filter((row) => row.id !== q.id))
                }
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                title="Delete question"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Add Custom Question */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap gap-2">
        <select
          value={newPriority}
          onChange={(e) => setNewPriority(e.target.value as PriorityLevel)}
          className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-800 bg-white focus:outline-none"
        >
          <option value="High">High</option>
          <option value="Medium">Medium</option>
          <option value="Low">Low</option>
        </select>
        <input
          type="text"
          value={newQuestion}
          onChange={(e) => setNewQuestion(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleAddQuestion()}
          placeholder="Add a custom follow-up question for the client..."
          className="flex-1 min-w-[220px] rounded-xl border border-slate-200 px-3 py-1.5 text-xs focus:outline-none focus:border-slate-900"
        />
        <button
          type="button"
          onClick={handleAddQuestion}
          disabled={!newQuestion.trim()}
          className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold disabled:opacity-40"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Question</span>
        </button>
      </div>
    </div>
  );
}
