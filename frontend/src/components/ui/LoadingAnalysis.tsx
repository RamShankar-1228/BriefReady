"use client";

import React from "react";
import { Loader2 } from "lucide-react";

const PIPELINE_STEPS = [
  "Reading pasted project description",
  "Extracting verbatim requirement spans",
  "Verifying source offsets and negations",
  "Checking ambiguous wording and contradictions",
  "Identifying missing project decisions",
  "Assembling editable brief and client questions",
];

export function LoadingAnalysis() {
  return (
    <section
      aria-live="polite"
      aria-busy="true"
      className="rounded-xl border border-[#E4E1DA] bg-white p-6 space-y-4"
    >
      <div className="flex items-center gap-3">
        <Loader2
          className="w-4 h-4 text-[#0F766E] animate-spin shrink-0"
          aria-hidden="true"
        />
        <div>
          <h2 className="text-sm font-semibold text-[#14171A]">
            Running deterministic requirement analysis
          </h2>
          <p className="text-xs text-[#4B525C]">
            Validating every extracted phrase against your exact wording.
          </p>
        </div>
      </div>

      <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
        {PIPELINE_STEPS.map((step, index) => (
          <li
            key={step}
            className="flex items-baseline gap-2 text-xs text-[#4B525C] py-1.5 border-t border-[#ECE9E2]"
          >
            <span className="font-mono text-[11px] text-[#6B7280] tabular-nums">
              0{index + 1}.
            </span>
            <span>{step}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
