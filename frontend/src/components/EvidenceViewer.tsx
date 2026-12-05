"use client";

import React, { useMemo } from "react";
import { Quote, Eye } from "lucide-react";
import type {
  AmbiguityFinding,
  ClassifiedRequirement,
  ContradictionFinding,
  RequirementCandidate,
} from "@/types/briefready";

export type HighlightFilter = "all" | "Confirmed" | "Unclear" | "Disputed";

export interface FocusedSpan {
  start: number;
  end: number;
  label?: string;
}

interface TaggedSpan {
  start: number;
  end: number;
  status: "Confirmed" | "Unclear" | "Disputed";
  label: string;
}

interface EvidenceViewerProps {
  sourceRequest: string;
  requirements: ClassifiedRequirement[];
  extractedCandidates: RequirementCandidate[];
  ambiguities: AmbiguityFinding[];
  contradictions: ContradictionFinding[];
  filter: HighlightFilter;
  onFilterChange: (next: HighlightFilter) => void;
  focusedSpan: FocusedSpan | null;
  onSelectSpan?: (span: FocusedSpan) => void;
}

const SPAN_STYLES: Record<TaggedSpan["status"], string> = {
  Confirmed:
    "bg-emerald-100/90 text-emerald-950 border-b-2 border-emerald-500 hover:bg-emerald-200",
  Unclear:
    "bg-amber-100/95 text-amber-950 border-b-2 border-amber-500 hover:bg-amber-200",
  Disputed:
    "bg-rose-100/95 text-rose-950 border-b-2 border-rose-500 hover:bg-rose-200",
};

export default function EvidenceViewer({
  sourceRequest,
  requirements,
  extractedCandidates,
  ambiguities,
  contradictions,
  filter,
  onFilterChange,
  focusedSpan,
  onSelectSpan,
}: EvidenceViewerProps) {
  const spans = useMemo(() => {
    const candidateById = new Map(
      extractedCandidates.map((c) => [c.requirement_id, c])
    );
    const list: TaggedSpan[] = [];

    for (const req of requirements) {
      const cand = candidateById.get(req.requirement_id);
      const start = req.source_start ?? cand?.source_start;
      const end = req.source_end ?? cand?.source_end;
      if (typeof start === "number" && typeof end === "number" && end > start) {
        list.push({
          start,
          end,
          status: req.status,
          label: `${req.requirement_id} (${req.status})`,
        });
      }
    }

    for (const amb of ambiguities) {
      list.push({
        start: amb.source_start,
        end: amb.source_end,
        status: "Unclear",
        label: `${amb.ambiguity_id} (Unclear)`,
      });
    }

    for (const con of contradictions) {
      list.push({
        start: con.first_start,
        end: con.first_end,
        status: "Disputed",
        label: `${con.contradiction_id} (Conflict A)`,
      });
      list.push({
        start: con.second_start,
        end: con.second_end,
        status: "Disputed",
        label: `${con.contradiction_id} (Conflict B)`,
      });
    }

    const filtered =
      filter === "all" ? list : list.filter((item) => item.status === filter);

    const priority: Record<TaggedSpan["status"], number> = {
      Disputed: 0,
      Unclear: 1,
      Confirmed: 2,
    };

    filtered.sort(
      (a, b) =>
        a.start - b.start ||
        priority[a.status] - priority[b.status] ||
        b.end - a.end
    );

    // Build non-overlapping segments cleanly from start to end
    const resolved: TaggedSpan[] = [];
    let cursor = 0;
    for (const span of filtered) {
      if (span.start < cursor) continue;
      if (span.end > sourceRequest.length || span.start < 0) continue;
      resolved.push(span);
      cursor = span.end;
    }
    return resolved;
  }, [
    sourceRequest,
    requirements,
    extractedCandidates,
    ambiguities,
    contradictions,
    filter,
  ]);

  const segments = useMemo(() => {
    const pieces: Array<
      | { kind: "text"; text: string; key: string }
      | { kind: "mark"; text: string; span: TaggedSpan; key: string }
    > = [];
    let cursor = 0;
    spans.forEach((span, idx) => {
      if (span.start > cursor) {
        pieces.push({
          kind: "text",
          text: sourceRequest.slice(cursor, span.start),
          key: `txt-${idx}-${cursor}`,
        });
      }
      pieces.push({
        kind: "mark",
        text: sourceRequest.slice(span.start, span.end),
        span,
        key: `mk-${idx}-${span.start}`,
      });
      cursor = span.end;
    });
    if (cursor < sourceRequest.length) {
      pieces.push({
        kind: "text",
        text: sourceRequest.slice(cursor),
        key: `txt-tail-${cursor}`,
      });
    }
    return pieces;
  }, [sourceRequest, spans]);

  return (
    <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
      <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/80 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Quote className="w-4 h-4 text-slate-600" />
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Original Request (Source of Truth)
            </h2>
            <p className="text-[11px] text-slate-500">
              Every extracted point links directly to an exact phrase below.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg p-0.5 text-[11px] font-semibold">
          {(["all", "Confirmed", "Unclear", "Disputed"] as HighlightFilter[]).map(
            (key) => (
              <button
                key={key}
                type="button"
                onClick={() => onFilterChange(key)}
                className={`px-2 py-1 rounded-md transition-colors ${
                  filter === key
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                }`}
              >
                {key === "all" ? "All" : key}
              </button>
            )
          )}
        </div>
      </div>

      <div className="p-4 sm:p-5">
        <div className="rounded-xl bg-[#fcfbf8] border border-slate-200/90 p-4 text-[14px] leading-7 text-slate-800 whitespace-pre-wrap font-normal">
          {segments.map((seg) => {
            if (seg.kind === "text") {
              return <span key={seg.key}>{seg.text}</span>;
            }
            const isFocused =
              focusedSpan &&
              focusedSpan.start === seg.span.start &&
              focusedSpan.end === seg.span.end;
            return (
              <mark
                key={seg.key}
                title={seg.span.label}
                onClick={() =>
                  onSelectSpan?.({
                    start: seg.span.start,
                    end: seg.span.end,
                    label: seg.span.label,
                  })
                }
                className={`px-1 py-0.5 rounded-sm cursor-pointer transition-all ${
                  SPAN_STYLES[seg.span.status]
                } ${
                  isFocused
                    ? "ring-2 ring-slate-900 ring-offset-1 font-semibold"
                    : ""
                }`}
              >
                {seg.text}
              </mark>
            );
          })}
        </div>

        {/* Legend & Active Focus */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-300 border border-emerald-600" />
              Confirmed phrase
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-amber-300 border border-amber-600" />
              Unclear / vague
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-rose-300 border border-rose-600" />
              Disputed / conflict
            </span>
          </div>

          {focusedSpan?.label && (
            <span className="inline-flex items-center gap-1 font-mono text-[11px] bg-slate-900 text-white px-2 py-0.5 rounded">
              <Eye className="w-3 h-3" />
              {focusedSpan.label}
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
