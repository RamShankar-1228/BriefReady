"use client";

import React from "react";
import { AlertCircle, AlertTriangle, CheckCircle2, Info } from "lucide-react";

export type ButtonVariant = "primary" | "secondary" | "accent" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "bg-[#14171A] text-white hover:bg-[#262B31] active:bg-[#0B0D0F] border border-[#14171A]",
  accent:
    "bg-[#0F766E] text-white hover:bg-[#115E59] active:bg-[#134E4A] border border-[#0F766E]",
  secondary:
    "bg-white text-[#14171A] hover:bg-[#F2F0EB] active:bg-[#EAE7DF] border border-[#D8D4CB]",
  ghost:
    "bg-transparent text-[#4B525C] hover:text-[#14171A] hover:bg-[#F2F0EB] border border-transparent",
  danger:
    "bg-white text-[#BE123C] hover:bg-[#FFF1F2] border border-[#FECDD3]",
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: "px-3 py-1.5 text-xs min-h-[34px]",
  md: "px-4 py-2 text-xs sm:text-sm min-h-[40px]",
  lg: "px-5 py-2.5 text-sm min-h-[44px]",
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      variant = "secondary",
      size = "md",
      className = "",
      type = "button",
      ...props
    },
    ref
  ) {
    return (
      <button
        ref={ref}
        type={type}
        className={`inline-flex items-center justify-center gap-2 rounded-lg font-semibold whitespace-nowrap shrink-0 transition-colors duration-150 disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:ring-offset-1 ${BUTTON_VARIANTS[variant]} ${BUTTON_SIZES[size]} ${className}`}
        {...props}
      />
    );
  }
);

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(function Input(
  { hasError = false, className = "", ...props },
  ref
) {
  return (
    <input
      ref={ref}
      className={`w-full rounded-lg border px-3 py-2 text-sm text-[#14171A] placeholder-[#8A9099] bg-white transition-colors duration-150 focus:outline-none focus:border-[#14171A] ${
        hasError ? "border-[#BE123C] bg-[#FFF1F2]/30" : "border-[#D8D4CB]"
      } ${className}`}
      {...props}
    />
  );
});

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  hasError?: boolean;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  function Textarea({ hasError = false, className = "", ...props }, ref) {
    return (
      <textarea
        ref={ref}
        className={`w-full rounded-lg border px-3.5 py-2.5 text-sm leading-relaxed text-[#14171A] placeholder-[#8A9099] bg-white transition-colors duration-150 focus:outline-none focus:border-[#14171A] ${
          hasError ? "border-[#BE123C] bg-[#FFF1F2]/30" : "border-[#D8D4CB]"
        } ${className}`}
        {...props}
      />
    );
  }
);

export function Select({
  className = "",
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={`rounded-lg border border-[#D8D4CB] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#14171A] transition-colors duration-150 focus:outline-none focus:border-[#14171A] cursor-pointer ${className}`}
      {...props}
    />
  );
}

export type SemanticStatus =
  | "Confirmed"
  | "Excluded"
  | "Unclear"
  | "Needs clarification"
  | "Disputed"
  | "Contradiction"
  | "Missing"
  | "High"
  | "Medium"
  | "Low";

const STATUS_TEXT_STYLES: Record<SemanticStatus, string> = {
  Confirmed: "text-[#047857] bg-[#ECFDF5] border-[#A7F3D0]",
  Excluded: "text-[#475569] bg-[#F1F5F9] border-[#CBD5E1]",
  Unclear: "text-[#B45309] bg-[#FFFBEB] border-[#FDE68A]",
  "Needs clarification": "text-[#B45309] bg-[#FFFBEB] border-[#FDE68A]",
  Disputed: "text-[#BE123C] bg-[#FFF1F2] border-[#FECDD3]",
  Contradiction: "text-[#BE123C] bg-[#FFF1F2] border-[#FECDD3]",
  Missing: "text-[#4338CA] bg-[#EEF2FF] border-[#C7D2FE]",
  High: "text-[#BE123C] bg-[#FFF1F2] border-[#FECDD3]",
  Medium: "text-[#B45309] bg-[#FFFBEB] border-[#FDE68A]",
  Low: "text-[#475569] bg-[#F1F5F9] border-[#CBD5E1]",
};

export function StatusTag({
  status,
  className = "",
}: {
  status: string;
  className?: string;
}) {
  const style =
    STATUS_TEXT_STYLES[status as SemanticStatus] ||
    "text-[#4B525C] bg-[#F2F0EB] border-[#E4E1DA]";
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-[11px] font-semibold tracking-tight border rounded ${style} whitespace-nowrap shrink-0 ${className}`}
    >
      {status}
    </span>
  );
}

export function ProgressBar({
  value,
  label,
}: {
  value: number;
  label: string;
}) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-[#4B525C]">{label}</span>
        <span className="font-mono font-semibold tabular-nums text-[#14171A]">
          {clamped}%
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-1.5 w-full overflow-hidden rounded-sm bg-[#EAE7DF]"
      >
        <div
          className="h-full bg-[#0F766E] transition-all duration-200"
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}

export function ErrorBanner({
  tone = "error",
  message,
  action,
}: {
  tone?: "error" | "warning" | "info" | "success";
  message: string;
  action?: React.ReactNode;
}) {
  const styles = {
    error: "border-[#FECDD3] bg-[#FFF1F2] text-[#9F1239]",
    warning: "border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]",
    info: "border-[#C7D2FE] bg-[#EEF2FF] text-[#3730A3]",
    success: "border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]",
  }[tone];

  const Icon = {
    error: AlertCircle,
    warning: AlertTriangle,
    info: Info,
    success: CheckCircle2,
  }[tone];

  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`rounded-lg border px-3.5 py-2.5 text-xs sm:text-[13px] flex flex-wrap items-center justify-between gap-2 ${styles}`}
    >
      <div className="flex items-start gap-2 min-w-0">
        <Icon className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
        <span className="leading-relaxed">{message}</span>
      </div>
      {action}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-dashed border-[#D8D4CB] bg-[#F8F7F4] px-5 py-8 text-center space-y-2.5">
      <p className="text-sm font-semibold text-[#14171A]">{title}</p>
      <p className="text-xs text-[#4B525C] max-w-md mx-auto leading-relaxed">
        {description}
      </p>
      {action && <div className="pt-1">{action}</div>}
    </div>
  );
}

export function Tooltip({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <span className="relative group inline-flex items-center">
      {children}
      <span
        role="tooltip"
        className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-150 absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 z-40 whitespace-nowrap rounded bg-[#14171A] px-2 py-1 text-[11px] font-medium text-white shadow-sm"
      >
        {label}
      </span>
    </span>
  );
}
