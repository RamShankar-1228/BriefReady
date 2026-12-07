"use client";

import React, { useState } from "react";
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  Copy,
  Plus,
  Trash2,
} from "lucide-react";
import type { EditableQuestionRow, PriorityLevel } from "@/types/briefready";
import type { FocusedSpan } from "./EvidenceViewer";
import {
  Button,
  EmptyState,
  ErrorBanner,
  Input,
  Select,
  StatusTag,
} from "./ui/primitives";

interface ClientQuestionsPanelProps {
  questions: EditableQuestionRow[];
  onUpdateQuestions: (rows: EditableQuestionRow[]) => void;
  onPromoteAnswerToScope: (answerText: string, sourceLabel: string) => void;
  onFocusEvidence: (span: FocusedSpan) => void;
  onToast?: (message: string, tone?: "success" | "info" | "warning") => void;
}

export default function ClientQuestionsPanel({
  questions,
  onUpdateQuestions,
  onPromoteAnswerToScope,
  onFocusEvidence,
  onToast,
}: ClientQuestionsPanelProps) {
  const [newQuestion, setNewQuestion] = useState("");
  const [newPriority, setNewPriority] = useState<PriorityLevel>("High");
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);

  const includedCount = questions.filter((q) => q.included).length;
  const answeredCount = questions.filter((q) => q.answered || q.answer.trim().length > 0).length;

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
        answered: false,
        sourceTypes: ["Custom"],
        evidence: [],
      },
    ]);
    setNewQuestion("");
    onToast?.("Custom follow-up question added.", "info");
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
    lines.push(
      "Once confirmed, I will update the final brief and deliverables checklist right away."
    );

    setCopyError(null);
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      onToast?.(`Copied ${selected.length} client questions to clipboard.`, "success");
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopyError(
        "Clipboard write was blocked by the browser. Select and copy the questions manually."
      );
    }
  };

  return (
    <div className="rounded-xl border border-[#E4E1DA] bg-white overflow-hidden">
      {/* Header Bar */}
      <div className="px-5 py-4 border-b border-[#E4E1DA] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h3 className="text-sm font-semibold text-[#14171A]">
              Client Clarification Questions
            </h3>
            <p className="text-xs text-[#4B525C] font-mono tabular-nums">
              {includedCount} selected to send · {answeredCount} of {questions.length} answered
            </p>
          </div>

          <Button
            variant="primary"
            size="sm"
            onClick={handleCopyQuestions}
            disabled={includedCount === 0}
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-[#34D399]" aria-hidden="true" />
            ) : (
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>
              {copied ? "Copied Message" : "Copy Questions for Client"}
            </span>
          </Button>
        </div>

        {copyError && <ErrorBanner tone="warning" message={copyError} />}
      </div>

      {/* Question List */}
      <div className="p-5 space-y-4">
        {questions.length === 0 ? (
          <EmptyState
            title="No client questions remaining"
            description="No ambiguities, conflicts, or missing details triggered follow-up questions. You can still add custom clarification questions below."
          />
        ) : (
          <div className="divide-y divide-[#ECE9E2]">
            {questions.map((q, idx) => {
              const isAnswered = Boolean(q.answered);
              return (
                <article
                  key={q.id}
                  className={`py-4 first:pt-0 last:pb-0 transition-opacity ${
                    q.included ? "opacity-100" : "opacity-60"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      aria-label={`Include question ${idx + 1} when copying`}
                      checked={q.included}
                      onChange={(e) => {
                        const next = [...questions];
                        next[idx] = { ...q, included: e.target.checked };
                        onUpdateQuestions(next);
                      }}
                      className="mt-1.5 w-4 h-4 accent-[#0F766E] cursor-pointer shrink-0"
                      title="Include when copying message for client"
                    />

                    <div className="flex-1 min-w-0 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <Select
                            aria-label={`Priority for question ${idx + 1}`}
                            value={q.priority}
                            onChange={(e) => {
                              const next = [...questions];
                              next[idx] = {
                                ...q,
                                priority: e.target.value as PriorityLevel,
                              };
                              onUpdateQuestions(next);
                            }}
                            className="!py-0.5 !px-2 !text-[11px]"
                          >
                            <option value="High">High priority</option>
                            <option value="Medium">Medium priority</option>
                            <option value="Low">Low priority</option>
                          </Select>

                          <StatusTag status={q.priority} />

                          <span className="font-mono text-[11px] text-[#6B7280]">
                            {q.sourceTypes.join(" + ")} · {q.category.replace(/_/g, " ")}
                          </span>

                          {isAnswered && <StatusTag status="Confirmed" />}
                        </div>

                        <button
                          type="button"
                          aria-label={`Delete question ${idx + 1}`}
                          onClick={() =>
                            onUpdateQuestions(
                              questions.filter((row) => row.id !== q.id)
                            )
                          }
                          className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#BE123C] hover:bg-[#FFF1F2] transition-colors"
                          title="Delete question"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      <Input
                        type="text"
                        aria-label={`Question ${idx + 1} text`}
                        value={q.question}
                        onChange={(e) => {
                          const next = [...questions];
                          next[idx] = { ...q, question: e.target.value };
                          onUpdateQuestions(next);
                        }}
                        className="!py-1.5 !text-xs sm:!text-[13px] font-medium"
                      />

                      {q.evidence.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#4B525C]">
                          <span className="text-[11px] text-[#6B7280]">
                            Triggered by:
                          </span>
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
                              className="inline-flex items-center gap-1 font-mono text-[11px] text-[#B45309] hover:text-[#78350F] underline underline-offset-2"
                            >
                              <span>&ldquo;{ev.text}&rdquo;</span>
                              <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                            </button>
                          ))}
                        </div>
                      )}

                      {/* Answer & Completion */}
                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        <Input
                          type="text"
                          aria-label={`Client answer for question ${idx + 1}`}
                          value={q.answer}
                          onChange={(e) => {
                            const next = [...questions];
                            next[idx] = { ...q, answer: e.target.value };
                            onUpdateQuestions(next);
                          }}
                          placeholder="Record client's answer once received..."
                          className="flex-1 min-w-[200px] !py-1.5 !text-xs"
                        />

                        {q.answer.trim() && (
                          <Button
                            variant="accent"
                            size="sm"
                            onClick={() => {
                              onPromoteAnswerToScope(q.answer.trim(), q.category);
                              const next = [...questions];
                              next[idx] = { ...q, included: false, answered: true };
                              onUpdateQuestions(next);
                            }}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Promote to Brief</span>
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Add Custom Question */}
        <div className="pt-4 border-t border-[#E4E1DA] flex flex-wrap gap-2">
          <Select
            aria-label="New custom question priority"
            value={newPriority}
            onChange={(e) => setNewPriority(e.target.value as PriorityLevel)}
          >
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </Select>
          <Input
            type="text"
            aria-label="Custom follow-up question"
            value={newQuestion}
            onChange={(e) => setNewQuestion(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleAddQuestion()}
            placeholder="Add a custom follow-up question for the client..."
            className="flex-1 min-w-[220px] !py-1.5 !text-xs"
          />
          <Button
            variant="primary"
            size="sm"
            onClick={handleAddQuestion}
            disabled={!newQuestion.trim()}
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Add Question</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
