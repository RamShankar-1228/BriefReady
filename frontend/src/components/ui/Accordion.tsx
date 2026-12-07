"use client";

import React, { useState } from "react";
import { ChevronDown } from "lucide-react";

interface AccordionProps {
  title: string;
  meta?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}

export function Accordion({
  title,
  meta,
  defaultOpen = true,
  children,
}: AccordionProps) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <section className="border-t border-[#E4E1DA] first:border-t-0">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="w-full py-4 px-5 flex items-center justify-between gap-4 text-left hover:bg-[#F8F7F4]/70 transition-colors"
      >
        <div className="flex flex-wrap items-baseline gap-2.5 min-w-0">
          <h3 className="text-sm font-semibold text-[#14171A]">{title}</h3>
          {meta && (
            <span className="text-xs font-mono tabular-nums text-[#6B7280]">
              {meta}
            </span>
          )}
        </div>
        <ChevronDown
          className={`w-4 h-4 text-[#6B7280] shrink-0 transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
          aria-hidden="true"
        />
      </button>
      {open && <div className="px-5 pb-5">{children}</div>}
    </section>
  );
}
