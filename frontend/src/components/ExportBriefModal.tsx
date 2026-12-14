"use client";

import React, { useState } from "react";
import { Check, Copy, Download, AlertTriangle, FileText, FileSpreadsheet, Loader2 } from "lucide-react";
import { Modal } from "./ui/Modal";
import { Button, ErrorBanner } from "./ui/primitives";

interface ExportBriefModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  markdown: string;
  plainText: string;
  unresolvedCount: number;
  exportingFormat: "pdf" | "docx" | null;
  exportError?: string | null;
  onDownloadDocument: (format: "pdf" | "docx") => Promise<void>;
  onToast: (message: string, tone?: "success" | "info" | "warning") => void;
}

export default function ExportBriefModal({
  open,
  onClose,
  title,
  markdown,
  plainText,
  unresolvedCount,
  exportingFormat,
  exportError,
  onDownloadDocument,
  onToast,
}: ExportBriefModalProps) {
  const [copiedMode, setCopiedMode] = useState<"md" | "txt" | null>(null);
  const [copyError, setCopyError] = useState<string | null>(null);

  const handleCopy = async (mode: "md" | "txt") => {
    setCopyError(null);
    const content = mode === "md" ? markdown : plainText;
    try {
      await navigator.clipboard.writeText(content);
      setCopiedMode(mode);
      onToast(
        mode === "md"
          ? "Markdown brief copied to clipboard."
          : "Plain text brief copied to clipboard.",
        "success"
      );
      setTimeout(() => setCopiedMode(null), 2200);
    } catch {
      setCopyError(
        "Clipboard access was blocked by your browser. Use Download PDF, DOCX, or .md instead."
      );
    }
  };

  const handleDownload = () => {
    setCopyError(null);
    const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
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
    onToast(`Downloaded ${slug || "project-brief"}.md`, "success");
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Export & Finalize Brief"
      description="Export your latest edited project brief as a shareable PDF, editable Word (.docx), Markdown (.md), or plain text."
      maxWidthClass="max-w-3xl"
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose}>
            Return to Editor
          </Button>
          <Button variant="secondary" size="sm" onClick={() => handleCopy("txt")}>
            {copiedMode === "txt" ? (
              <Check className="w-3.5 h-3.5 text-[#047857]" aria-hidden="true" />
            ) : (
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{copiedMode === "txt" ? "Copied Text" : "Copy Plain Text"}</span>
          </Button>
          <Button variant="secondary" size="sm" onClick={() => handleCopy("md")}>
            {copiedMode === "md" ? (
              <Check className="w-3.5 h-3.5 text-[#047857]" aria-hidden="true" />
            ) : (
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{copiedMode === "md" ? "Copied Markdown" : "Copy Markdown"}</span>
          </Button>
          <Button variant="secondary" size="sm" onClick={handleDownload}>
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Download .md</span>
          </Button>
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
            <span>{exportingFormat === "docx" ? "Generating DOCX..." : "Download DOCX"}</span>
          </Button>
          <Button
            variant="primary"
            size="sm"
            disabled={exportingFormat !== null}
            onClick={() => void onDownloadDocument("pdf")}
          >
            {exportingFormat === "pdf" ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{exportingFormat === "pdf" ? "Generating PDF..." : "Download PDF"}</span>
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {unresolvedCount > 0 ? (
          <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2.5 text-xs text-[#92400E] flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              <strong>
                {unresolvedCount} open {unresolvedCount === 1 ? "decision remains" : "decisions remain"}
              </strong>{" "}
              — they are clearly labeled{" "}
              <code className="font-mono font-semibold">To be confirmed</code> in the
              exported document so unconfirmed scope is never presented as agreed fact.
            </span>
          </div>
        ) : (
          <ErrorBanner
            tone="success"
            message="All identified ambiguities, conflicts, and missing decisions have been resolved."
          />
        )}

        {copyError && <ErrorBanner tone="warning" message={copyError} />}
        {exportError && <ErrorBanner tone="error" message={exportError} />}

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[#6B7280]">
            <span>Document preview (all edits reflected in PDF, DOCX, and Markdown)</span>
            <span className="font-mono tabular-nums">
              {markdown.length.toLocaleString()} chars · {markdown.split("\n").length} lines
            </span>
          </div>
          <pre className="rounded-lg border border-[#E4E1DA] bg-[#F8F7F4] p-4 text-xs font-mono text-[#14171A] leading-relaxed overflow-x-auto max-h-[50vh] whitespace-pre-wrap break-words">
            {markdown}
          </pre>
        </div>
      </div>
    </Modal>
  );
}
