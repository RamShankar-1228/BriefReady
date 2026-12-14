"use client";

import React, { useState } from "react";
import {
  CheckSquare,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  Plus,
  RotateCcw,
  Square,
  Trash2,
} from "lucide-react";
import type {
  EditableChecklistRow,
  EditableScopeItem,
} from "@/types/briefready";
import {
  Button,
  EmptyState,
  Input,
  StatusTag,
  Textarea,
} from "./ui/primitives";

interface EditableBriefPanelProps {
  title: string;
  onTitleChange: (val: string) => void;
  overview: string;
  onOverviewChange: (val: string) => void;
  objectives: string;
  onObjectivesChange: (val: string) => void;
  assumptions: string;
  onAssumptionsChange: (val: string) => void;
  scopeItems: EditableScopeItem[];
  onUpdateScopeItems: (items: EditableScopeItem[]) => void;
  excludedItems: EditableScopeItem[];
  onUpdateExcludedItems: (items: EditableScopeItem[]) => void;
  unresolvedItems: Array<{ label: string; detail: string; status: string }>;
  checklist: EditableChecklistRow[];
  onUpdateChecklist: (rows: EditableChecklistRow[]) => void;
  timeline?: string[];
  technicalConsiderations?: string[];
  acceptanceCriteria?: string[];
  hasEdits: boolean;
  exportingFormat: "pdf" | "docx" | null;
  onDownloadDocument: (format: "pdf" | "docx") => Promise<void>;
  onRequestReset: () => void;
  onOpenExportModal: () => void;
}

export default function EditableBriefPanel({
  title,
  onTitleChange,
  overview,
  onOverviewChange,
  objectives,
  onObjectivesChange,
  assumptions,
  onAssumptionsChange,
  scopeItems,
  onUpdateScopeItems,
  excludedItems,
  onUpdateExcludedItems,
  unresolvedItems,
  checklist,
  onUpdateChecklist,
  timeline,
  technicalConsiderations,
  acceptanceCriteria,
  hasEdits,
  exportingFormat,
  onDownloadDocument,
  onRequestReset,
  onOpenExportModal,
}: EditableBriefPanelProps) {
  const [newScopeText, setNewScopeText] = useState("");
  const [newChecklistItem, setNewChecklistItem] = useState("");
  const [newChecklistAction, setNewChecklistAction] = useState("");

  const completedChecklistCount = checklist.filter((c) => c.done).length;

  const handleAddScope = () => {
    const trimmed = newScopeText.trim();
    if (!trimmed) return;
    onUpdateScopeItems([
      ...scopeItems,
      {
        id: `custom-${Date.now()}`,
        text: trimmed,
        category: "custom",
        evidence: null,
        confirmedByClient: true,
      },
    ]);
    setNewScopeText("");
  };

  const handleAddChecklist = () => {
    const trimmed = newChecklistItem.trim();
    if (!trimmed) return;
    onUpdateChecklist([
      ...checklist,
      {
        id: `chk-${Date.now()}`,
        item: trimmed,
        status: "Confirmed",
        action:
          newChecklistAction.trim() ||
          "Verify against agreed acceptance criteria.",
        done: false,
      },
    ]);
    setNewChecklistItem("");
    setNewChecklistAction("");
  };

  return (
    <div className="rounded-xl border border-[#E4E1DA] bg-white overflow-hidden">
      {/* Document Toolbar */}
      <div className="px-5 py-4 border-b border-[#E4E1DA] bg-[#F8F7F4]/70 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <h3 className="text-sm font-semibold text-[#14171A]">
            Editable Project Brief
          </h3>
          <p className="text-xs text-[#4B525C]">
            {hasEdits
              ? "Edited in this browser · Saved to local history automatically"
              : "Matches original analysis · Unresolved items remain To be confirmed"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasEdits && (
            <Button variant="ghost" size="sm" onClick={onRequestReset}>
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset Edits</span>
            </Button>
          )}
          <Button
            variant="secondary"
            size="sm"
            disabled={exportingFormat !== null}
            onClick={() => void onDownloadDocument("docx")}
          >
            {exportingFormat === "docx" ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{exportingFormat === "docx" ? "DOCX..." : "Download DOCX"}</span>
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={exportingFormat !== null}
            onClick={() => void onDownloadDocument("pdf")}
          >
            {exportingFormat === "pdf" ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{exportingFormat === "pdf" ? "PDF..." : "Download PDF"}</span>
          </Button>
          <Button variant="primary" size="sm" onClick={onOpenExportModal}>
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Review &amp; Export</span>
          </Button>
        </div>
      </div>

      {/* Editorial Document Sheet */}
      <div className="p-5 sm:p-6 divide-y divide-[#ECE9E2]">
        {/* Section 1: Title, Overview & Objectives */}
        <section className="pb-6 space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="brief-title-input"
              className="block text-xs font-semibold text-[#4B525C]"
            >
              Project Title
            </label>
            <Input
              id="brief-title-input"
              type="text"
              value={title}
              onChange={(e) => onTitleChange(e.target.value)}
              className="!font-display !text-base sm:!text-lg !font-semibold"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="brief-overview-input"
              className="block text-xs font-semibold text-[#4B525C]"
            >
              Overview
            </label>
            <Textarea
              id="brief-overview-input"
              rows={2}
              value={overview}
              onChange={(e) => onOverviewChange(e.target.value)}
              className="!text-xs sm:!text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="brief-objectives-input"
              className="block text-xs font-semibold text-[#4B525C]"
            >
              Objectives (one per line)
            </label>
            <Textarea
              id="brief-objectives-input"
              rows={2}
              value={objectives}
              onChange={(e) => onObjectivesChange(e.target.value)}
              placeholder="Document agreed project goals once confirmed with the client..."
              className="!text-xs sm:!text-sm"
            />
          </div>
        </section>

        {/* Section 2: Confirmed Scope */}
        <section className="py-6 space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <h4 className="text-sm font-semibold text-[#14171A]">
              Confirmed Scope &amp; Deliverables
            </h4>
            <span className="text-xs font-mono tabular-nums text-[#047857]">
              {scopeItems.length} confirmed
            </span>
          </div>

          {scopeItems.length === 0 ? (
            <EmptyState
              title="No confirmed deliverables yet"
              description="Clarify an unclear point in Findings or add an explicitly confirmed deliverable below."
            />
          ) : (
            <div className="divide-y divide-[#ECE9E2]">
              {scopeItems.map((item, idx) => (
                <div
                  key={item.id}
                  className="py-2.5 first:pt-0 flex items-start gap-2.5"
                >
                  <span className="mt-2 text-xs font-mono tabular-nums text-[#6B7280] w-5 shrink-0">
                    {idx + 1}.
                  </span>
                  <div className="flex-1 min-w-0 space-y-1">
                    <Input
                      type="text"
                      aria-label={`Confirmed scope item ${idx + 1}`}
                      value={item.text}
                      onChange={(e) => {
                        const next = [...scopeItems];
                        next[idx] = { ...item, text: e.target.value };
                        onUpdateScopeItems(next);
                      }}
                      className="!py-1.5 !text-xs sm:!text-[13px] font-medium"
                    />
                    <p className="text-[11px] text-[#4B525C]">
                      {item.evidence ? (
                        <>
                          Source quote:{" "}
                          <span className="font-mono text-[#047857]">
                            &ldquo;{item.evidence}&rdquo;
                          </span>
                        </>
                      ) : (
                        "Added or confirmed during review"
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Remove scope item ${idx + 1}`}
                    onClick={() =>
                      onUpdateScopeItems(
                        scopeItems.filter((s) => s.id !== item.id)
                      )
                    }
                    className="p-1.5 mt-0.5 rounded-lg text-[#6B7280] hover:text-[#BE123C] hover:bg-[#FFF1F2] transition-colors shrink-0"
                    title="Remove from brief"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap gap-2 pt-2">
            <Input
              type="text"
              aria-label="New confirmed deliverable or constraint"
              value={newScopeText}
              onChange={(e) => setNewScopeText(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleAddScope()}
              placeholder="Add confirmed deliverable or functional requirement..."
              className="flex-1 min-w-[220px] !py-1.5 !text-xs"
            />
            <Button
              variant="accent"
              size="sm"
              onClick={handleAddScope}
              disabled={!newScopeText.trim()}
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add Item</span>
            </Button>
          </div>
        </section>

        {/* Section 3: Excluded Scope */}
        {excludedItems.length > 0 && (
          <section className="py-6 space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <h4 className="text-sm font-semibold text-[#14171A]">
                Excluded Scope (Out of Scope)
              </h4>
              <span className="text-xs font-mono tabular-nums text-[#475569]">
                {excludedItems.length} excluded
              </span>
            </div>

            <div className="divide-y divide-[#ECE9E2]">
              {excludedItems.map((item) => (
                <div
                  key={item.id}
                  className="py-2.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3 text-xs"
                >
                  <div className="space-y-0.5 min-w-0">
                    <p className="font-medium text-[#475569] line-through">
                      {item.text}
                    </p>
                    {item.evidence && (
                      <p className="text-[11px] font-mono text-[#6B7280]">
                        Quote: &ldquo;{item.evidence}&rdquo;
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    aria-label={`Remove excluded item ${item.text}`}
                    onClick={() =>
                      onUpdateExcludedItems(
                        excludedItems.filter((ex) => ex.id !== item.id)
                      )
                    }
                    className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#BE123C] hover:bg-[#FFF1F2] shrink-0"
                    title="Remove excluded item"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Section 4: Constraints, Timeline & Technical Considerations */}
        <section className="py-6 grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs">
          <div className="space-y-2">
            <h4 className="text-sm font-semibold text-[#14171A]">
              Timeline &amp; Acceptance Criteria
            </h4>
            <p className="text-[#4B525C] leading-relaxed">
              <strong className="text-[#14171A]">Timeline:</strong>{" "}
              {timeline && timeline.length > 0
                ? timeline.join(", ")
                : "To be confirmed"}
            </p>
            <p className="text-[#4B525C] leading-relaxed">
              <strong className="text-[#14171A]">Acceptance:</strong>{" "}
              {acceptanceCriteria && acceptanceCriteria.length > 0
                ? acceptanceCriteria.join("; ")
                : "To be confirmed"}
            </p>
          </div>

          <div className="space-y-2">
            <h4 className="text-sm font-semibold text-[#14171A]">
              Technical &amp; Non-Functional Notes
            </h4>
            {technicalConsiderations && technicalConsiderations.length > 0 ? (
              <ul className="list-disc list-inside text-[#4B525C] space-y-1">
                {technicalConsiderations.map((tech, idx) => (
                  <li key={`${tech}-${idx}`}>{tech}</li>
                ))}
              </ul>
            ) : (
              <p className="text-[#6B7280]">
                No explicit database, security, or integration constraints stated yet.
              </p>
            )}
          </div>
        </section>

        {/* Section 5: Unresolved Decisions */}
        <section className="py-6 space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <h4 className="text-sm font-semibold text-[#14171A]">
              Open Questions &amp; Unresolved Decisions
            </h4>
            <span className="text-xs font-mono tabular-nums text-[#4338CA]">
              {unresolvedItems.length} to be confirmed
            </span>
          </div>

          {unresolvedItems.length === 0 ? (
            <p className="text-xs text-[#047857]">
              All detected open decisions have been resolved.
            </p>
          ) : (
            <div className="divide-y divide-[#ECE9E2]">
              {unresolvedItems.map((u, idx) => (
                <div
                  key={`${u.label}-${idx}`}
                  className="py-2.5 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-semibold text-[#14171A]">{u.label}</span>
                    <span className="text-[#4B525C]"> — {u.detail}</span>
                  </div>
                  <StatusTag status={u.status} />
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Section 6: Assumptions & Reviewer Notes */}
        <section className="py-6 space-y-1.5">
          <label
            htmlFor="brief-assumptions-input"
            className="block text-sm font-semibold text-[#14171A]"
          >
            Assumptions &amp; Next Steps
          </label>
          <p className="text-xs text-[#6B7280]">
            Explicitly document any working assumptions before client sign-off (one per line).
          </p>
          <Textarea
            id="brief-assumptions-input"
            rows={2}
            value={assumptions}
            onChange={(e) => onAssumptionsChange(e.target.value)}
            placeholder="e.g., Client provides domain credentials prior to staging deployment..."
            className="!text-xs sm:!text-sm"
          />
        </section>

        {/* Section 7: Actionable Deliverables Checklist */}
        <section className="pt-6 space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <h4 className="text-sm font-semibold text-[#14171A]">
                Deliverables &amp; Verification Checklist
              </h4>
              <p className="text-xs text-[#6B7280]">
                Track confirmed deliverables, exclusions, and remaining blockers.
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-[#4B525C]">
              {completedChecklistCount}/{checklist.length} done
            </span>
          </div>

          <div className="divide-y divide-[#ECE9E2]">
            {checklist.map((row, idx) => (
              <div
                key={row.id}
                className={`py-2.5 first:pt-0 flex items-start gap-2.5 transition-opacity ${
                  row.done ? "opacity-60" : ""
                }`}
              >
                <button
                  type="button"
                  aria-label={
                    row.done
                      ? `Mark ${row.item} incomplete`
                      : `Mark ${row.item} complete`
                  }
                  aria-pressed={row.done}
                  onClick={() => {
                    const next = [...checklist];
                    next[idx] = { ...row, done: !row.done };
                    onUpdateChecklist(next);
                  }}
                  className="mt-1 text-[#4B525C] hover:text-[#14171A] shrink-0"
                >
                  {row.done ? (
                    <CheckSquare className="w-4 h-4 text-[#047857]" aria-hidden="true" />
                  ) : (
                    <Square className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>

                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      aria-label={`Checklist item ${idx + 1}`}
                      value={row.item}
                      onChange={(e) => {
                        const next = [...checklist];
                        next[idx] = { ...row, item: e.target.value };
                        onUpdateChecklist(next);
                      }}
                      className={`flex-1 min-w-[160px] bg-transparent border-b border-transparent hover:border-[#D8D4CB] focus:border-[#14171A] text-xs sm:text-[13px] font-semibold text-[#14171A] focus:outline-none ${
                        row.done ? "line-through text-[#6B7280]" : ""
                      }`}
                    />
                    <StatusTag status={row.status} />
                  </div>
                  <input
                    type="text"
                    aria-label={`Checklist action ${idx + 1}`}
                    value={row.action}
                    onChange={(e) => {
                      const next = [...checklist];
                      next[idx] = { ...row, action: e.target.value };
                      onUpdateChecklist(next);
                    }}
                    className="w-full bg-transparent text-xs text-[#4B525C] focus:outline-none focus:text-[#14171A]"
                  />
                </div>

                <button
                  type="button"
                  aria-label={`Remove checklist row ${row.item}`}
                  onClick={() =>
                    onUpdateChecklist(checklist.filter((c) => c.id !== row.id))
                  }
                  className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#BE123C] hover:bg-[#FFF1F2] shrink-0"
                  title="Remove checklist row"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 pt-3 border-t border-[#ECE9E2]">
            <Input
              type="text"
              aria-label="New checklist item"
              value={newChecklistItem}
              onChange={(e) => setNewChecklistItem(e.target.value)}
              placeholder="New deliverable or task..."
              className="sm:col-span-2 !py-1.5 !text-xs"
            />
            <Input
              type="text"
              aria-label="New checklist action or acceptance note"
              value={newChecklistAction}
              onChange={(e) => setNewChecklistAction(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleAddChecklist()}
              placeholder="Verification note (optional)..."
              className="sm:col-span-2 !py-1.5 !text-xs"
            />
            <Button
              variant="primary"
              size="sm"
              onClick={handleAddChecklist}
              disabled={!newChecklistItem.trim()}
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add Row</span>
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}
