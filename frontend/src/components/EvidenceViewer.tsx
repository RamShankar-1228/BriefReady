"use client";

import React, { useMemo } from "react";
import { Quote } from "lucide-react";
import type {
  AmbiguityFinding,
  ClassifiedRequirement,
  ContradictionFinding,
  RequirementCandidate,
} from "@/types/briefready";
import { StatusTag } from "./ui/primitives";

export type HighlightFilter = "all" | "Confirmed" | "Excluded" | "Unclear" | "Disputed";

export interface FocusedSpan {
  start: number;
  end: number;
  label?: string;
}

interface TaggedSpan {
  start: number;
  end: number;
  status: "Confirmed" | "Excluded" | "Unclear" | "Disputed";
  label: string;
  category: string;
  explanation: string;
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
    "bg-[#D1FAE5]/85 text-[#064E3B] border-b-2 border-[#059669] hover:bg-[#A7F3D0]",
  Excluded:
    "bg-[#E2E8F0] text-[#334155] border-b-2 border-[#64748B] line-through hover:bg-[#CBD5E1]",
  Unclear:
    "bg-[#FEF3C7] text-[#78350F] border-b-2 border-[#D97706] hover:bg-[#FDE68A]",
  Disputed:
    "bg-[#FFE4E6] text-[#881337] border-b-2 border-[#E11D48] hover:bg-[#FECDD3]",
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
          label: `${req.requirement_id} · ${req.status}`,
          category: req.category,
          explanation: req.explanation,
        });
      }
    }

    for (const amb of ambiguities) {
      list.push({
        start: amb.source_start,
        end: amb.source_end,
        status: "Unclear",
        label: `${amb.ambiguity_id} · Unclear`,
        category: amb.category,
        explanation: amb.explanation,
      });
    }

    for (const con of contradictions) {
      list.push({
        start: con.first_start,
        end: con.first_end,
        status: "Disputed",
        label: `${con.contradiction_id} · Conflict A`,
        category: con.category,
        explanation: con.explanation,
      });
      list.push({
        start: con.second_start,
        end: con.second_end,
        status: "Disputed",
        label: `${con.contradiction_id} · Conflict B`,
        category: con.category,
        explanation: con.explanation,
      });
    }

    const filtered =
      filter === "all" ? list : list.filter((item) => item.status === filter);

    const priority: Record<TaggedSpan["status"], number> = {
      Disputed: 0,
      Excluded: 1,
      Unclear: 2,
      Confirmed: 3,
    };

    filtered.sort(
      (a, b) =>
        a.start - b.start ||
        priority[a.status] - priority[b.status] ||
        b.end - a.end
    );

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

  const activeDetail = useMemo(() => {
    if (!focusedSpan) return null;
    return (
      spans.find(
        (s) => s.start === focusedSpan.start && s.end === focusedSpan.end
      ) ?? null
    );
  }, [focusedSpan, spans]);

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
    <section
      aria-label="Original request evidence explorer"
      className="rounded-xl border border-[#E4E1DA] bg-white overflow-hidden"
    >
      <div className="px-5 py-4 border-b border-[#E4E1DA] space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <Quote className="w-4 h-4 text-[#0F766E] shrink-0" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-[#14171A]">
                Evidence Explorer
              </h2>
            </div>
            <p className="text-xs text-[#4B525C]">
              Original client wording. Click any highlight to inspect its offset and reason.
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-[#6B7280] shrink-0">
            {spans.length} {spans.length === 1 ? "span" : "spans"}
          </span>
        </div>

        <div
          role="group"
          aria-label="Filter highlighted evidence spans"
          className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#F2F0EB]"
        >
          {(
            ["all", "Confirmed", "Excluded", "Unclear", "Disputed"] as HighlightFilter[]
          ).map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={filter === key}
              onClick={() => onFilterChange(key)}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                filter === key
                  ? "bg-white text-[#14171A] shadow-sm"
                  : "text-[#4B525C] hover:text-[#14171A]"
              }`}
            >
              {key === "all" ? "All" : key}
            </button>
          ))}
        </div>
      </div>

      <div className="p-5 space-y-4">
        <div className="rounded-lg bg-[#F8F7F4] border border-[#ECE9E2] p-4 text-[14px] leading-7 text-[#14171A] whitespace-pre-wrap break-words">
          {segments.map((seg) => {
            if (seg.kind === "text") {
              return <span key={seg.key}>{seg.text}</span>;
            }
            const isFocused =
              focusedSpan &&
              focusedSpan.start === seg.span.start &&
              focusedSpan.end === seg.span.end;
            const handleSelect = () =>
              onSelectSpan?.({
                start: seg.span.start,
                end: seg.span.end,
                label: seg.span.label,
              });
            return (
              <mark
                key={seg.key}
                role="button"
                tabIndex={0}
                aria-label={`${seg.span.label}: ${seg.text}`}
                title={`${seg.span.label} (${seg.span.category})`}
                onClick={handleSelect}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    handleSelect();
                  }
                }}
                className={`px-1 py-0.5 rounded-sm cursor-pointer transition-colors focus:outline-none focus:ring-2 focus:ring-[#0F766E] ${
                  SPAN_STYLES[seg.span.status]
                } ${
                  isFocused
                    ? "ring-2 ring-[#14171A] ring-offset-1 font-semibold"
                    : ""
                }`}
              >
                {seg.text}
              </mark>
            );
          })}
        </div>

        {/* Selected Span Inspector */}
        {focusedSpan ? (
          <div className="pt-3 border-t border-[#ECE9E2] space-y-1.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {activeDetail && <StatusTag status={activeDetail.status} />}
                <span className="font-mono font-semibold text-[#14171A]">
                  {focusedSpan.label || "Selected span"}
                </span>
              </div>
              <span className="font-mono text-[11px] tabular-nums text-[#6B7280]">
                chars {focusedSpan.start}–{focusedSpan.end}
                {activeDetail ? ` · ${activeDetail.category}` : ""}
              </span>
            </div>
            {activeDetail && (
              <p className="text-[#4B525C] leading-relaxed">
                {activeDetail.explanation}
              </p>
            )}
          </div>
        ) : (
          <p className="pt-3 border-t border-[#ECE9E2] text-xs text-[#6B7280] leading-relaxed">
            Select any highlighted phrase above or click a finding on the right to inspect
            its exact source offsets. Missing items intentionally have no source span.
          </p>
        )}

        {/* Quiet Legend */}
        <div className="pt-3 border-t border-[#ECE9E2] flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-[#4B525C]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#D1FAE5] border border-[#059669]" />
            Confirmed
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#E2E8F0] border border-[#64748B]" />
            Excluded
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#FEF3C7] border border-[#D97706]" />
            Unclear
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#FFE4E6] border border-[#E11D48]" />
            Disputed
          </span>
        </div>
      </div>
    </section>
  );
}
