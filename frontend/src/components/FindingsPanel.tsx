"use client";

import React, { useState } from "react";
import { ArrowUpRight, Check } from "lucide-react";
import type { AnalysisResult } from "@/types/briefready";
import type { FocusedSpan } from "./EvidenceViewer";
import { countUniqueUnclearFindings } from "@/lib/workspaceState";
import { Accordion } from "./ui/Accordion";
import { Button, Input, StatusTag } from "./ui/primitives";

interface FindingsPanelProps {
  analysis: AnalysisResult;
  resolvedFindingIds: string[];
  onFocusSpan: (span: FocusedSpan) => void;
  onPromoteClarification: (
    text: string,
    sourceLabel: string,
    resolvedId?: string
  ) => void;
}

export default function FindingsPanel({
  analysis,
  resolvedFindingIds,
  onFocusSpan,
  onPromoteClarification,
}: FindingsPanelProps) {
  const [clarifications, setClarifications] = useState<Record<string, string>>({});
  const resolvedSet = new Set(resolvedFindingIds);

  const candidateById = new Map(
    analysis.extracted_candidates.map((c) => [c.requirement_id, c])
  );

  const confirmedReqs = analysis.requirements.filter(
    (r) => r.status === "Confirmed"
  );
  const excludedReqs = analysis.requirements.filter(
    (r) => r.status === "Excluded"
  );
  const unclearReqs = analysis.requirements.filter((r) => r.status === "Unclear");
  const disputedReqs = analysis.requirements.filter(
    (r) => r.status === "Disputed"
  );
  const uniqueUnclearCount = countUniqueUnclearFindings(analysis);

  const handleKeyActivate = (
    e: React.KeyboardEvent,
    callback: () => void
  ) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      callback();
    }
  };

  return (
    <div className="rounded-xl border border-[#E4E1DA] bg-white overflow-hidden">
      {/* Contradictions & Disputed Requirements */}
      {(analysis.contradictions.length > 0 || disputedReqs.length > 0) && (
        <Accordion
          title="Contradictions & Disputed Scope"
          meta={`${analysis.contradictions.length} ${analysis.contradictions.length === 1 ? "conflict" : "conflicts"} · Held out of confirmed brief`}
          defaultOpen={true}
        >
          <div className="divide-y divide-[#ECE9E2]">
            {analysis.contradictions.map((con) => (
              <div key={con.contradiction_id} className="py-3.5 first:pt-0 last:pb-0 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <StatusTag status="Disputed" />
                    <span className="font-mono text-[#6B7280]">{con.contradiction_id}</span>
                    <span aria-hidden="true" className="text-[#CFCBC1]">·</span>
                    <span className="font-medium text-[#14171A]">{con.category}</span>
                  </div>
                </div>

                <p className="text-xs sm:text-[13px] text-[#14171A] leading-relaxed">
                  {con.explanation}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      onFocusSpan({
                        start: con.first_start,
                        end: con.first_end,
                        label: `${con.contradiction_id} · Conflict A`,
                      })
                    }
                    className="text-left rounded-lg border border-[#FECDD3] bg-[#FFF1F2]/50 hover:bg-[#FFF1F2] px-3 py-2 text-xs transition-colors"
                  >
                    <span className="text-[11px] font-semibold text-[#9F1239] block mb-0.5">
                      Statement A · Highlight in source
                    </span>
                    <span className="font-mono text-[#14171A]">
                      &ldquo;{con.first_statement}&rdquo;
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onFocusSpan({
                        start: con.second_start,
                        end: con.second_end,
                        label: `${con.contradiction_id} · Conflict B`,
                      })
                    }
                    className="text-left rounded-lg border border-[#FECDD3] bg-[#FFF1F2]/50 hover:bg-[#FFF1F2] px-3 py-2 text-xs transition-colors"
                  >
                    <span className="text-[11px] font-semibold text-[#9F1239] block mb-0.5">
                      Statement B · Highlight in source
                    </span>
                    <span className="font-mono text-[#14171A]">
                      &ldquo;{con.second_statement}&rdquo;
                    </span>
                  </button>
                </div>

                <p className="text-xs text-[#4B525C]">
                  <strong className="text-[#14171A]">Suggested question:</strong>{" "}
                  {con.clarification_question}
                </p>
              </div>
            ))}

            {disputedReqs.map((req) => {
              const cand = candidateById.get(req.requirement_id);
              const start = req.source_start ?? cand?.source_start;
              const end = req.source_end ?? cand?.source_end;
              const focus = () =>
                typeof start === "number" &&
                typeof end === "number" &&
                onFocusSpan({
                  start,
                  end,
                  label: `${req.requirement_id} · Disputed`,
                });
              return (
                <div
                  key={req.requirement_id}
                  role="button"
                  tabIndex={0}
                  onClick={focus}
                  onKeyDown={(e) => handleKeyActivate(e, focus)}
                  className="py-3 flex flex-wrap items-start justify-between gap-3 cursor-pointer hover:bg-[#F8F7F4] -mx-2 px-2 rounded-lg transition-colors"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <StatusTag status="Disputed" />
                      <span className="font-semibold text-[#14171A]">{req.item}</span>
                      <span className="text-[#6B7280] font-mono text-[11px]">
                        {req.requirement_id} · {req.category}
                      </span>
                    </div>
                    <p className="text-xs text-[#4B525C]">{req.explanation}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-mono text-[#9F1239] shrink-0">
                    &ldquo;{req.evidence}&rdquo;
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                </div>
              );
            })}
          </div>
        </Accordion>
      )}

      {/* Confirmed Requirements */}
      <Accordion
        title="Confirmed Requirements"
        meta={`${confirmedReqs.length} verified`}
        defaultOpen={true}
      >
        {confirmedReqs.length === 0 ? (
          <p className="text-xs text-[#6B7280]">
            No explicit uncontested requirements confirmed yet.
          </p>
        ) : (
          <div className="divide-y divide-[#ECE9E2]">
            {confirmedReqs.map((req) => {
              const cand = candidateById.get(req.requirement_id);
              const start = req.source_start ?? cand?.source_start;
              const end = req.source_end ?? cand?.source_end;
              const focus = () =>
                typeof start === "number" &&
                typeof end === "number" &&
                onFocusSpan({
                  start,
                  end,
                  label: `${req.requirement_id} · Confirmed`,
                });
              return (
                <div
                  key={req.requirement_id}
                  role="button"
                  tabIndex={0}
                  onClick={focus}
                  onKeyDown={(e) => handleKeyActivate(e, focus)}
                  className="py-3 first:pt-0 last:pb-0 flex flex-wrap items-start justify-between gap-3 cursor-pointer hover:bg-[#F8F7F4] -mx-2 px-2 rounded-lg transition-colors"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <StatusTag status="Confirmed" />
                      <span className="font-semibold text-[#14171A]">{req.item}</span>
                      <span className="font-mono text-[11px] text-[#6B7280]">
                        {req.requirement_id} · {req.category.replace(/_/g, " ")}
                      </span>
                    </div>
                    <p className="text-xs text-[#4B525C]">{req.explanation}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-mono text-[#047857] shrink-0">
                    &ldquo;{req.evidence}&rdquo;
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </Accordion>

      {/* Excluded Scope */}
      {excludedReqs.length > 0 && (
        <Accordion
          title="Excluded Scope"
          meta={`${excludedReqs.length} explicitly ruled out`}
          defaultOpen={true}
        >
          <div className="divide-y divide-[#ECE9E2]">
            {excludedReqs.map((req) => {
              const cand = candidateById.get(req.requirement_id);
              const start = req.source_start ?? cand?.source_start;
              const end = req.source_end ?? cand?.source_end;
              const focus = () =>
                typeof start === "number" &&
                typeof end === "number" &&
                onFocusSpan({
                  start,
                  end,
                  label: `${req.requirement_id} · Excluded`,
                });
              return (
                <div
                  key={req.requirement_id}
                  role="button"
                  tabIndex={0}
                  onClick={focus}
                  onKeyDown={(e) => handleKeyActivate(e, focus)}
                  className="py-3 first:pt-0 last:pb-0 flex flex-wrap items-start justify-between gap-3 cursor-pointer hover:bg-[#F8F7F4] -mx-2 px-2 rounded-lg transition-colors"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <StatusTag status="Excluded" />
                      <span className="font-semibold text-[#475569] line-through">
                        {req.item}
                      </span>
                      <span className="font-mono text-[11px] text-[#6B7280]">
                        {req.requirement_id} · {req.category.replace(/_/g, " ")}
                      </span>
                    </div>
                    <p className="text-xs text-[#4B525C]">{req.explanation}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-mono text-[#475569] shrink-0">
                    &ldquo;{req.evidence}&rdquo;
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                </div>
              );
            })}
          </div>
        </Accordion>
      )}

      {/* Unclear & Vague Wording */}
      <Accordion
        title="Unclear Wording & Ambiguities"
        meta={`${uniqueUnclearCount} flagged · Marked To be confirmed`}
        defaultOpen={true}
      >
        {unclearReqs.length === 0 && analysis.ambiguities.length === 0 ? (
          <p className="text-xs text-[#6B7280]">No vague phrases flagged.</p>
        ) : (
          <div className="divide-y divide-[#ECE9E2]">
            {unclearReqs.map((req) => {
              const cand = candidateById.get(req.requirement_id);
              const start = req.source_start ?? cand?.source_start;
              const end = req.source_end ?? cand?.source_end;
              const focus = () =>
                typeof start === "number" &&
                typeof end === "number" &&
                onFocusSpan({
                  start,
                  end,
                  label: `${req.requirement_id} · Unclear`,
                });
              return (
                <div
                  key={req.requirement_id}
                  role="button"
                  tabIndex={0}
                  onClick={focus}
                  onKeyDown={(e) => handleKeyActivate(e, focus)}
                  className="py-3 first:pt-0 flex flex-wrap items-start justify-between gap-3 cursor-pointer hover:bg-[#F8F7F4] -mx-2 px-2 rounded-lg transition-colors"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <StatusTag status="Unclear" />
                      <span className="font-semibold text-[#14171A]">{req.item}</span>
                      <span className="font-mono text-[11px] text-[#6B7280]">
                        {req.requirement_id} · {req.category.replace(/_/g, " ")}
                      </span>
                    </div>
                    <p className="text-xs text-[#4B525C]">{req.explanation}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-mono text-[#B45309] shrink-0">
                    &ldquo;{req.evidence}&rdquo;
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                </div>
              );
            })}

            {analysis.ambiguities.map((amb) => {
              const val = clarifications[amb.ambiguity_id] || "";
              const isResolved = resolvedSet.has(amb.ambiguity_id);
              const focus = () =>
                onFocusSpan({
                  start: amb.source_start,
                  end: amb.source_end,
                  label: `${amb.ambiguity_id} · Unclear`,
                });
              return (
                <div key={amb.ambiguity_id} className="py-3.5 last:pb-0 space-y-2.5">
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={focus}
                    onKeyDown={(e) => handleKeyActivate(e, focus)}
                    className="flex flex-wrap items-center justify-between gap-2 cursor-pointer"
                  >
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <StatusTag status={isResolved ? "Confirmed" : "Unclear"} />
                      <span className="font-semibold text-[#14171A]">
                        Vague phrase: &ldquo;{amb.term}&rdquo;
                      </span>
                      <span className="font-mono text-[11px] text-[#6B7280]">
                        {amb.ambiguity_id} · {amb.category}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-mono text-[#B45309] shrink-0">
                      Highlight
                      <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                  </div>

                  <p className="text-xs text-[#4B525C]">{amb.explanation}</p>

                  <div className="flex flex-wrap gap-2">
                    <Input
                      type="text"
                      aria-label={`Clarify vague term ${amb.term}`}
                      value={val}
                      onChange={(e) =>
                        setClarifications((prev) => ({
                          ...prev,
                          [amb.ambiguity_id]: e.target.value,
                        }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && val.trim()) {
                          e.preventDefault();
                          onPromoteClarification(
                            val.trim(),
                            amb.category,
                            amb.ambiguity_id
                          );
                          setClarifications((prev) => ({
                            ...prev,
                            [amb.ambiguity_id]: "",
                          }));
                        }
                      }}
                      placeholder={`Record client answer: ${amb.clarification_question}`}
                      className="flex-1 min-w-[220px] !py-1.5 !text-xs"
                    />
                    {val.trim() && (
                      <Button
                        variant="accent"
                        size="sm"
                        onClick={() => {
                          onPromoteClarification(
                            val.trim(),
                            amb.category,
                            amb.ambiguity_id
                          );
                          setClarifications((prev) => ({
                            ...prev,
                            [amb.ambiguity_id]: "",
                          }));
                        }}
                      >
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Confirm in Brief</span>
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Accordion>

      {/* Missing Decisions */}
      <Accordion
        title="Missing Information"
        meta={`${analysis.missing_information.length} absent · No source evidence`}
        defaultOpen={true}
      >
        {analysis.missing_information.length === 0 ? (
          <p className="text-xs text-[#047857]">
            No key project decisions detected as missing.
          </p>
        ) : (
          <div className="divide-y divide-[#ECE9E2]">
            {analysis.missing_information.map((miss) => {
              const val = clarifications[miss.requirement_id] || "";
              const isResolved = resolvedSet.has(miss.requirement_id);
              return (
                <div key={miss.requirement_id} className="py-3.5 first:pt-0 last:pb-0 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusTag status={isResolved ? "Confirmed" : "Missing"} />
                      <span className="font-semibold text-[#14171A]">{miss.item}</span>
                      <span className="font-mono text-[11px] text-[#6B7280]">
                        {miss.requirement_id}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-[#4338CA]">
                      {isResolved ? "Resolved" : "To be confirmed"}
                    </span>
                  </div>

                  <p className="text-xs text-[#4B525C]">{miss.explanation}</p>

                  <div className="flex flex-wrap gap-2">
                    <Input
                      type="text"
                      aria-label={`Answer missing decision: ${miss.item}`}
                      value={val}
                      onChange={(e) =>
                        setClarifications((prev) => ({
                          ...prev,
                          [miss.requirement_id]: e.target.value,
                        }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && val.trim()) {
                          e.preventDefault();
                          onPromoteClarification(
                            `${miss.item}: ${val.trim()}`,
                            miss.category,
                            miss.requirement_id
                          );
                          setClarifications((prev) => ({
                            ...prev,
                            [miss.requirement_id]: "",
                          }));
                        }
                      }}
                      placeholder={miss.clarification_question}
                      className="flex-1 min-w-[220px] !py-1.5 !text-xs"
                    />
                    {val.trim() && (
                      <Button
                        variant="accent"
                        size="sm"
                        onClick={() => {
                          onPromoteClarification(
                            `${miss.item}: ${val.trim()}`,
                            miss.category,
                            miss.requirement_id
                          );
                          setClarifications((prev) => ({
                            ...prev,
                            [miss.requirement_id]: "",
                          }));
                        }}
                      >
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Add to Brief</span>
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Accordion>
    </div>
  );
}
