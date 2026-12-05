"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  ShieldAlert,
  Sparkles,
  ArrowUpRight,
} from "lucide-react";
import type { AnalysisResult } from "@/types/briefready";
import type { FocusedSpan } from "./EvidenceViewer";

interface FindingsPanelProps {
  analysis: AnalysisResult;
  onFocusSpan: (span: FocusedSpan) => void;
  onPromoteClarification: (text: string, sourceLabel: string) => void;
}

export default function FindingsPanel({
  analysis,
  onFocusSpan,
  onPromoteClarification,
}: FindingsPanelProps) {
  const [clarifications, setClarifications] = useState<Record<string, string>>({});

  const candidateById = new Map(
    analysis.extracted_candidates.map((c) => [c.requirement_id, c])
  );

  const confirmedReqs = analysis.requirements.filter(
    (r) => r.status === "Confirmed"
  );
  const unclearReqs = analysis.requirements.filter((r) => r.status === "Unclear");
  const disputedReqs = analysis.requirements.filter(
    (r) => r.status === "Disputed"
  );

  return (
    <div className="space-y-5">
      {/* Contradictions / Disputed */}
      {(analysis.contradictions.length > 0 || disputedReqs.length > 0) && (
        <section className="bg-white rounded-2xl border border-rose-200 shadow-sm overflow-hidden">
          <div className="px-4 py-3 bg-rose-50/80 border-b border-rose-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-700" />
              <h3 className="text-sm font-bold text-rose-950">
                Contradictions &amp; Disputed Requirements (
                {analysis.contradictions.length})
              </h3>
            </div>
            <span className="text-[11px] font-mono font-semibold text-rose-700">
              Held out of Confirmed Brief
            </span>
          </div>

          <div className="p-4 space-y-3">
            {analysis.contradictions.map((con) => (
              <div
                key={con.contradiction_id}
                className="rounded-xl border border-rose-200 bg-rose-50/30 p-3.5 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-mono font-bold text-rose-800 bg-rose-100 px-2 py-0.5 rounded">
                    {con.contradiction_id} · {con.category}
                  </span>
                  <span className="text-xs font-medium text-rose-900">
                    {con.explanation}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onFocusSpan({
                        start: con.first_start,
                        end: con.first_end,
                        label: `${con.contradiction_id} Statement A`,
                      })
                    }
                    className="text-left rounded-lg border border-rose-200 bg-white hover:bg-rose-50 px-3 py-2 text-xs transition-colors"
                  >
                    <span className="text-[10px] font-bold uppercase text-rose-700 block">
                      Statement A (click to highlight)
                    </span>
                    <span className="font-mono text-slate-900">
                      &ldquo;{con.first_statement}&rdquo;
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onFocusSpan({
                        start: con.second_start,
                        end: con.second_end,
                        label: `${con.contradiction_id} Statement B`,
                      })
                    }
                    className="text-left rounded-lg border border-rose-200 bg-white hover:bg-rose-50 px-3 py-2 text-xs transition-colors"
                  >
                    <span className="text-[10px] font-bold uppercase text-rose-700 block">
                      Statement B (click to highlight)
                    </span>
                    <span className="font-mono text-slate-900">
                      &ldquo;{con.second_statement}&rdquo;
                    </span>
                  </button>
                </div>

                <p className="text-xs text-slate-700">
                  <strong className="text-slate-900">Suggested question:</strong>{" "}
                  {con.clarification_question}
                </p>
              </div>
            ))}

            {disputedReqs.map((req) => {
              const cand = candidateById.get(req.requirement_id);
              const start = req.source_start ?? cand?.source_start;
              const end = req.source_end ?? cand?.source_end;
              return (
                <div
                  key={req.requirement_id}
                  onClick={() =>
                    typeof start === "number" &&
                    typeof end === "number" &&
                    onFocusSpan({
                      start,
                      end,
                      label: `${req.requirement_id} (Disputed)`,
                    })
                  }
                  className="rounded-xl border border-rose-200 bg-white p-3 flex flex-wrap items-center justify-between gap-2 cursor-pointer hover:bg-rose-50/40"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-mono font-bold text-rose-800">
                        {req.requirement_id}
                      </span>
                      <span className="text-xs font-bold text-slate-900">
                        {req.item}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-800">
                        Disputed
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-1">
                      {req.explanation}
                    </p>
                  </div>
                  <span className="text-[11px] font-mono bg-rose-50 text-rose-900 border border-rose-200 px-2 py-0.5 rounded">
                    &ldquo;{req.evidence}&rdquo;
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Confirmed Requirements */}
      <section className="bg-white rounded-2xl border border-emerald-200 shadow-sm overflow-hidden">
        <div className="px-4 py-3 bg-emerald-50/70 border-b border-emerald-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700" />
            <h3 className="text-sm font-bold text-emerald-950">
              Confirmed Requirements ({confirmedReqs.length})
            </h3>
          </div>
          <span className="text-[11px] font-mono text-emerald-800">
            Evidence verified
          </span>
        </div>

        <div className="p-4">
          {confirmedReqs.length === 0 ? (
            <p className="text-xs text-slate-500 py-2">
              No explicit uncontested requirements confirmed yet.
            </p>
          ) : (
            <div className="space-y-2.5">
              {confirmedReqs.map((req) => {
                const cand = candidateById.get(req.requirement_id);
                const start = req.source_start ?? cand?.source_start;
                const end = req.source_end ?? cand?.source_end;
                return (
                  <div
                    key={req.requirement_id}
                    onClick={() =>
                      typeof start === "number" &&
                      typeof end === "number" &&
                      onFocusSpan({
                        start,
                        end,
                        label: `${req.requirement_id} (Confirmed)`,
                      })
                    }
                    className="rounded-xl border border-emerald-200/80 bg-emerald-50/20 hover:bg-emerald-50/60 p-3 transition-colors cursor-pointer"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-mono font-bold text-emerald-800 bg-emerald-100 px-1.5 py-0.5 rounded">
                          {req.requirement_id}
                        </span>
                        <span className="text-xs font-bold text-slate-900">
                          {req.item}
                        </span>
                        <span className="text-[10px] font-mono text-slate-500">
                          {req.category}
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1 text-[11px] font-mono bg-white border border-emerald-200 text-emerald-900 px-2 py-0.5 rounded">
                        Quote: &ldquo;{req.evidence}&rdquo;
                        <ArrowUpRight className="w-3 h-3" />
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-1.5">
                      {req.explanation}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Unclear & Vague Terms */}
      <section className="bg-white rounded-2xl border border-amber-200 shadow-sm overflow-hidden">
        <div className="px-4 py-3 bg-amber-50/70 border-b border-amber-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-700" />
            <h3 className="text-sm font-bold text-amber-950">
              Unclear Wording &amp; Vague Phrases (
              {unclearReqs.length + analysis.ambiguities.length})
            </h3>
          </div>
          <span className="text-[11px] font-mono text-amber-800">
            Marked To be confirmed
          </span>
        </div>

        <div className="p-4 space-y-2.5">
          {unclearReqs.length === 0 && analysis.ambiguities.length === 0 ? (
            <p className="text-xs text-slate-500">
              No vague phrases flagged.
            </p>
          ) : (
            <>
              {unclearReqs.map((req) => {
                const cand = candidateById.get(req.requirement_id);
                const start = req.source_start ?? cand?.source_start;
                const end = req.source_end ?? cand?.source_end;
                return (
                  <div
                    key={req.requirement_id}
                    onClick={() =>
                      typeof start === "number" &&
                      typeof end === "number" &&
                      onFocusSpan({
                        start,
                        end,
                        label: `${req.requirement_id} (Unclear)`,
                      })
                    }
                    className="rounded-xl border border-amber-200 bg-amber-50/25 hover:bg-amber-50/60 p-3 transition-colors cursor-pointer"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-mono font-bold text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded">
                          {req.requirement_id}
                        </span>
                        <span className="text-xs font-bold text-slate-900">
                          {req.item}
                        </span>
                        <span className="text-[10px] font-mono text-slate-500">
                          {req.category}
                        </span>
                      </div>
                      <span className="text-[11px] font-mono bg-white border border-amber-200 text-amber-950 px-2 py-0.5 rounded">
                        Quote: &ldquo;{req.evidence}&rdquo;
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-700 mt-1.5">
                      {req.explanation}
                    </p>
                  </div>
                );
              })}

              {analysis.ambiguities.map((amb) => {
                const val = clarifications[amb.ambiguity_id] || "";
                return (
                  <div
                    key={amb.ambiguity_id}
                    className="rounded-xl border border-amber-200 bg-white p-3 space-y-2"
                  >
                    <div
                      onClick={() =>
                        onFocusSpan({
                          start: amb.source_start,
                          end: amb.source_end,
                          label: `${amb.ambiguity_id} (${amb.category})`,
                        })
                      }
                      className="flex flex-wrap items-center justify-between gap-2 cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-mono font-bold text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded">
                          {amb.ambiguity_id}
                        </span>
                        <span className="text-xs font-bold text-slate-900">
                          Vague term: &ldquo;{amb.term}&rdquo;
                        </span>
                        <span className="text-[10px] font-mono text-slate-500">
                          {amb.category}
                        </span>
                      </div>
                      <span className="text-[11px] font-mono bg-amber-50 border border-amber-200 text-amber-900 px-2 py-0.5 rounded">
                        Highlight &ldquo;{amb.evidence}&rdquo;
                      </span>
                    </div>

                    <p className="text-[11px] text-slate-600">{amb.explanation}</p>

                    <div className="flex flex-wrap gap-2">
                      <input
                        type="text"
                        value={val}
                        onChange={(e) =>
                          setClarifications((prev) => ({
                            ...prev,
                            [amb.ambiguity_id]: e.target.value,
                          }))
                        }
                        placeholder={`Resolve: ${amb.clarification_question}`}
                        className="flex-1 min-w-[200px] rounded-lg border border-slate-200 px-2.5 py-1 text-xs focus:outline-none focus:border-emerald-600"
                      />
                      {val.trim() && (
                        <button
                          type="button"
                          onClick={() => {
                            onPromoteClarification(val.trim(), amb.category);
                            setClarifications((prev) => ({
                              ...prev,
                              [amb.ambiguity_id]: "",
                            }));
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] font-semibold"
                        >
                          <Sparkles className="w-3 h-3" />
                          <span>Confirm in Brief</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </>
          )}
        </div>
      </section>

      {/* Missing Decisions */}
      <section className="bg-white rounded-2xl border border-indigo-200 shadow-sm overflow-hidden">
        <div className="px-4 py-3 bg-indigo-50/70 border-b border-indigo-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-indigo-700" />
            <h3 className="text-sm font-bold text-indigo-950">
              Missing Decisions ({analysis.missing_information.length})
            </h3>
          </div>
          <span className="text-[11px] font-mono text-indigo-800">
            No source evidence (absent)
          </span>
        </div>

        <div className="p-4 space-y-2.5">
          {analysis.missing_information.length === 0 ? (
            <p className="text-xs text-emerald-700">
              No key project decisions detected as missing.
            </p>
          ) : (
            analysis.missing_information.map((miss) => {
              const val = clarifications[miss.requirement_id] || "";
              return (
                <div
                  key={miss.requirement_id}
                  className="rounded-xl border border-indigo-200/80 bg-indigo-50/20 p-3 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-mono font-bold text-indigo-800 bg-indigo-100 px-1.5 py-0.5 rounded">
                        {miss.requirement_id}
                      </span>
                      <span className="text-xs font-bold text-slate-900">
                        {miss.item}
                      </span>
                    </div>
                    <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-white border border-indigo-200 text-indigo-800">
                      To be confirmed
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600">{miss.explanation}</p>

                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={val}
                      onChange={(e) =>
                        setClarifications((prev) => ({
                          ...prev,
                          [miss.requirement_id]: e.target.value,
                        }))
                      }
                      placeholder={miss.clarification_question}
                      className="flex-1 min-w-[200px] rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs focus:outline-none focus:border-emerald-600"
                    />
                    {val.trim() && (
                      <button
                        type="button"
                        onClick={() => {
                          onPromoteClarification(
                            `${miss.item}: ${val.trim()}`,
                            miss.category
                          );
                          setClarifications((prev) => ({
                            ...prev,
                            [miss.requirement_id]: "",
                          }));
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] font-semibold"
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>Add to Confirmed Brief</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
