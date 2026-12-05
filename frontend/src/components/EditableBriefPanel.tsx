"use client";

import React, { useState } from "react";
import {
  Check,
  CheckSquare,
  Copy,
  Download,
  FileText,
  Plus,
  Square,
  Trash2,
  AlertCircle,
} from "lucide-react";
import type {
  EditableChecklistRow,
  EditableScopeItem,
} from "@/types/briefready";

interface EditableBriefPanelProps {
  title: string;
  onTitleChange: (val: string) => void;
  overview: string;
  onOverviewChange: (val: string) => void;
  scopeItems: EditableScopeItem[];
  onUpdateScopeItems: (items: EditableScopeItem[]) => void;
  unresolvedItems: Array<{ label: string; detail: string; status: string }>;
  checklist: EditableChecklistRow[];
  onUpdateChecklist: (rows: EditableChecklistRow[]) => void;
  sourceRequest: string;
}

const STATUS_BADGE: Record<string, string> = {
  Confirmed: "bg-emerald-50 text-emerald-800 border-emerald-200",
  "Needs clarification": "bg-amber-50 text-amber-800 border-amber-200",
  Disputed: "bg-rose-50 text-rose-800 border-rose-200",
  Missing: "bg-indigo-50 text-indigo-800 border-indigo-200",
  Contradiction: "bg-rose-50 text-rose-800 border-rose-200",
};

export default function EditableBriefPanel({
  title,
  onTitleChange,
  overview,
  onOverviewChange,
  scopeItems,
  onUpdateScopeItems,
  unresolvedItems,
  checklist,
  onUpdateChecklist,
  sourceRequest,
}: EditableBriefPanelProps) {
  const [newScopeText, setNewScopeText] = useState("");
  const [newChecklistItem, setNewChecklistItem] = useState("");
  const [newChecklistAction, setNewChecklistAction] = useState("");
  const [copiedMode, setCopiedMode] = useState<"md" | "txt" | null>(null);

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
        action: newChecklistAction.trim() || "Verify against agreed acceptance criteria.",
        done: false,
      },
    ]);
    setNewChecklistItem("");
    setNewChecklistAction("");
  };

  const buildMarkdownBrief = (): string => {
    const lines: string[] = [];
    lines.push(`# ${title || "Project Brief Draft"}`);
    lines.push("");
    lines.push("## Overview");
    lines.push(overview);
    lines.push("");
    lines.push("## Confirmed Scope & Deliverables");
    if (scopeItems.length === 0) {
      lines.push("- To be confirmed (no explicit confirmed deliverables yet)");
    } else {
      for (const s of scopeItems) {
        const cite = s.evidence ? ` *(Evidence: "${s.evidence}")*` : " *(Confirmed manually)*";
        lines.push(`- ${s.text}${cite}`);
      }
    }
    lines.push("");
    lines.push("## Unresolved Decisions (To Be Confirmed)");
    if (unresolvedItems.length === 0) {
      lines.push("- None remaining.");
    } else {
      for (const u of unresolvedItems) {
        lines.push(`- **${u.label}** [${u.status}]: To be confirmed (${u.detail})`);
      }
    }
    lines.push("");
    lines.push("## Deliverables & Verification Checklist");
    for (const c of checklist) {
      const box = c.done ? "[x]" : "[ ]";
      lines.push(`- ${box} **${c.item}** (${c.status}): ${c.action}`);
    }
    lines.push("");
    lines.push("## Original Client Request (Quoted Verbatim)");
    lines.push(`> ${sourceRequest.replace(/\n/g, "\n> ")}`);
    return lines.join("\n");
  };

  const buildPlainTextBrief = (): string => {
    return buildMarkdownBrief()
      .replace(/^#+\s*/gm, "")
      .replace(/\*\*/g, "")
      .replace(/\*/g, "");
  };

  const handleCopy = async (mode: "md" | "txt") => {
    const content = mode === "md" ? buildMarkdownBrief() : buildPlainTextBrief();
    try {
      await navigator.clipboard.writeText(content);
      setCopiedMode(mode);
      setTimeout(() => setCopiedMode(null), 2200);
    } catch {
      alert("Clipboard write failed. Please copy manually or download Markdown.");
    }
  };

  const handleDownloadMd = () => {
    const content = buildMarkdownBrief();
    const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const slug = (title || "project-brief")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    a.href = url;
    a.download = `${slug || "project-brief"}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-emerald-700" />
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Editable Project Brief &amp; Checklist
            </h3>
            <p className="text-[11px] text-slate-500">
              Built strictly from confirmed points. Unresolved items stay marked{" "}
              <span className="font-mono font-semibold text-indigo-700">To be confirmed</span>.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleCopy("txt")}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors"
          >
            {copiedMode === "txt" ? (
              <Check className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>{copiedMode === "txt" ? "Copied Text" : "Copy Plain Text"}</span>
          </button>

          <button
            type="button"
            onClick={() => handleCopy("md")}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white transition-colors"
          >
            {copiedMode === "md" ? (
              <Check className="w-3.5 h-3.5 text-emerald-300" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>{copiedMode === "md" ? "Copied Markdown" : "Copy Markdown"}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadMd}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-xs font-semibold text-emerald-800 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download .md</span>
          </button>
        </div>
      </div>

      {/* Brief Header & Overview */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
            Brief Title
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2 text-sm font-bold text-slate-900 focus:outline-none focus:border-slate-900 focus:bg-white"
          />
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
            Scope Statement / Overview
          </label>
          <textarea
            rows={2}
            value={overview}
            onChange={(e) => onOverviewChange(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2 text-xs leading-relaxed text-slate-800 focus:outline-none focus:border-slate-900 focus:bg-white"
          />
        </div>

        {/* Confirmed Scope List */}
        <div className="pt-2 border-t border-slate-100 space-y-2.5">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-800">
              Confirmed Scope &amp; Deliverables ({scopeItems.length})
            </h4>
          </div>

          {scopeItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3.5 py-3 text-xs text-slate-600">
              <span className="font-mono font-semibold text-indigo-700">To be confirmed</span>: no
              uncontested deliverables are confirmed yet. Clarify an unclear point or add a
              confirmed item below.
            </div>
          ) : (
            <div className="space-y-2">
              {scopeItems.map((item, idx) => (
                <div
                  key={item.id}
                  className="flex items-start gap-2 rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-2.5"
                >
                  <span className="mt-1.5 text-[11px] font-mono font-bold text-emerald-700 w-5 flex-shrink-0">
                    {idx + 1}.
                  </span>
                  <div className="flex-1 space-y-1">
                    <input
                      type="text"
                      value={item.text}
                      onChange={(e) => {
                        const next = [...scopeItems];
                        next[idx] = { ...item, text: e.target.value };
                        onUpdateScopeItems(next);
                      }}
                      className="w-full bg-white rounded-lg border border-emerald-200 px-2.5 py-1 text-xs font-medium text-slate-900 focus:outline-none focus:border-emerald-600"
                    />
                    {item.evidence ? (
                      <p className="text-[11px] text-emerald-800">
                        Quoted phrase:{" "}
                        <span className="font-mono bg-emerald-100 px-1.5 py-0.5 rounded">
                          &ldquo;{item.evidence}&rdquo;
                        </span>
                      </p>
                    ) : (
                      <p className="text-[11px] text-slate-500">
                        Added / confirmed during review
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateScopeItems(scopeItems.filter((s) => s.id !== item.id))
                    }
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                    title="Remove from brief"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex gap-2 pt-1">
            <input
              type="text"
              value={newScopeText}
              onChange={(e) => setNewScopeText(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleAddScope()}
              placeholder="Add confirmed deliverable or constraint..."
              className="flex-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-slate-900"
            />
            <button
              type="button"
              onClick={handleAddScope}
              disabled={!newScopeText.trim()}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold disabled:opacity-40"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </div>
        </div>

        {/* Unresolved / To be confirmed section */}
        <div className="pt-3 border-t border-slate-100 space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-800 flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5" />
            <span>Unresolved Decisions (Marked To Be Confirmed)</span>
          </h4>
          {unresolvedItems.length === 0 ? (
            <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">
              All open points have been clarified.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-2">
              {unresolvedItems.map((u, idx) => (
                <div
                  key={`${u.label}-${idx}`}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <span className="font-semibold text-slate-900">{u.label}</span>
                    <span className="text-slate-500">: {u.detail}</span>
                  </div>
                  <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200">
                    To be confirmed
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Interactive Deliverables Checklist */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
        <div>
          <h4 className="text-sm font-bold text-slate-900">
            Deliverables &amp; Scope Checklist ({checklist.length})
          </h4>
          <p className="text-[11px] text-slate-500">
            Track confirmed deliverables and open client blockers in one list.
          </p>
        </div>

        <div className="space-y-2">
          {checklist.map((row, idx) => (
            <div
              key={row.id}
              className={`rounded-xl border p-2.5 flex items-start gap-2.5 transition-colors ${
                row.done
                  ? "bg-slate-50 border-slate-200 opacity-75"
                  : "bg-white border-slate-200"
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  const next = [...checklist];
                  next[idx] = { ...row, done: !row.done };
                  onUpdateChecklist(next);
                }}
                className="mt-1 text-slate-600 hover:text-slate-900"
              >
                {row.done ? (
                  <CheckSquare className="w-4 h-4 text-emerald-600" />
                ) : (
                  <Square className="w-4 h-4" />
                )}
              </button>

              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={row.item}
                    onChange={(e) => {
                      const next = [...checklist];
                      next[idx] = { ...row, item: e.target.value };
                      onUpdateChecklist(next);
                    }}
                    className={`flex-1 min-w-[160px] bg-transparent border-b border-transparent hover:border-slate-200 focus:border-slate-900 text-xs font-semibold text-slate-900 focus:outline-none ${
                      row.done ? "line-through text-slate-500" : ""
                    }`}
                  />
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                      STATUS_BADGE[row.status] ||
                      "bg-slate-100 text-slate-700 border-slate-200"
                    }`}
                  >
                    {row.status}
                  </span>
                </div>
                <input
                  type="text"
                  value={row.action}
                  onChange={(e) => {
                    const next = [...checklist];
                    next[idx] = { ...row, action: e.target.value };
                    onUpdateChecklist(next);
                  }}
                  className="w-full bg-transparent text-[11px] text-slate-600 focus:outline-none focus:text-slate-900"
                />
              </div>

              <button
                type="button"
                onClick={() =>
                  onUpdateChecklist(checklist.filter((c) => c.id !== row.id))
                }
                className="p-1 rounded-lg text-slate-400 hover:text-rose-600"
                title="Remove checklist row"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 pt-2 border-t border-slate-100">
          <input
            type="text"
            value={newChecklistItem}
            onChange={(e) => setNewChecklistItem(e.target.value)}
            placeholder="New checklist item..."
            className="sm:col-span-2 rounded-xl border border-slate-200 px-3 py-1.5 text-xs focus:outline-none focus:border-slate-900"
          />
          <input
            type="text"
            value={newChecklistAction}
            onChange={(e) => setNewChecklistAction(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleAddChecklist()}
            placeholder="Action / acceptance note (optional)..."
            className="sm:col-span-2 rounded-xl border border-slate-200 px-3 py-1.5 text-xs focus:outline-none focus:border-slate-900"
          />
          <button
            type="button"
            onClick={handleAddChecklist}
            disabled={!newChecklistItem.trim()}
            className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold disabled:opacity-40"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Row</span>
          </button>
        </div>
      </div>
    </div>
  );
}
