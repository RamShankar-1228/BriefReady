"use client";

import React from "react";
import { CheckCircle2, Info, AlertTriangle, X } from "lucide-react";

export interface ToastMessage {
  id: string;
  text: string;
  tone?: "success" | "info" | "warning";
}

export function ToastRegion({
  toasts,
  onDismiss,
}: {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)]"
    >
      {toasts.map((toast) => {
        const tone = toast.tone || "info";
        const Icon =
          tone === "success"
            ? CheckCircle2
            : tone === "warning"
              ? AlertTriangle
              : Info;
        const iconColor =
          tone === "success"
            ? "text-[#34D399]"
            : tone === "warning"
              ? "text-[#FBBF24]"
              : "text-[#93C5FD]";

        return (
          <div
            key={toast.id}
            role="status"
            className="flex items-center justify-between gap-3 rounded-lg bg-[#14171A] text-white px-4 py-3 text-xs font-medium shadow-md border border-[#2B3036]"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Icon className={`w-4 h-4 shrink-0 ${iconColor}`} aria-hidden="true" />
              <span className="leading-snug">{toast.text}</span>
            </div>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => onDismiss(toast.id)}
              className="p-1 rounded text-[#9CA3AF] hover:text-white transition-colors shrink-0"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
