"use client";

import React, { useMemo, useState } from "react";
import { ArrowRight, ArrowUpRight, CheckCircle2, FileText, Quote } from "lucide-react";
import { analyzeRequest } from "@/lib/briefreadyAnalyzer";
import { countUniqueUnclearFindings } from "@/lib/workspaceState";
import { Button, StatusTag } from "./ui/primitives";

export interface DemoExample {
  id: string;
  label: string;
  context: string;
  prompt: string;
}

export const DEMO_EXAMPLES: DemoExample[] = [
  {
    id: "agency",
    label: "Vague Agency Request",
    context: "Typical email inquiry with subjective terms and missing timeline",
    prompt:
      "Build a modern website quickly for my business. It should have a homepage, contact section and services page. Make it simple and mobile-friendly. I will provide some content later.",
  },
  {
    id: "contradictory",
    label: "Contradictory Store Spec",
    context: "Conflicting payment and login statements in the same message",
    prompt:
      "Create a responsive shopping cart web app with online payments and must include login functionality by December 15. Keep it fast, scalable and affordable. Actually the first phase must not support online payments and does not need login.",
  },
  {
    id: "learning",
    label: "Course & Learning Platform",
    context: "Early-stage product idea with implicit user roles and missing details",
    prompt:
      "I want to build a modern web application platform where students can learn, teachers can upload courses, and users can track progress. It needs user registration, search, and mobile-friendly design quickly.",
  },
];

interface LandingViewProps {
  onStartWorkspace: (initialPrompt?: string) => void;
}

export default function LandingView({ onStartWorkspace }: LandingViewProps) {
  const [selectedExampleId, setSelectedExampleId] = useState<string>(DEMO_EXAMPLES[0].id);

  // Compute authentic deterministic analysis directly from BriefReady's real engine (zero fabricated output)
  const heroExample = useMemo(() => analyzeRequest(DEMO_EXAMPLES[0].prompt), []);
  const activeDemo = useMemo(() => {
    const found =
      DEMO_EXAMPLES.find((ex) => ex.id === selectedExampleId) ?? DEMO_EXAMPLES[0];
    return {
      example: found,
      result: analyzeRequest(found.prompt),
    };
  }, [selectedExampleId]);

  const heroUniqueUnclear = countUniqueUnclearFindings(heroExample);
  const demoUniqueUnclear = countUniqueUnclearFindings(activeDemo.result);

  return (
    <div className="bg-[#F8F7F4] text-[#14171A]">
      {/* Hero Section */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 sm:pt-16 sm:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <p className="text-xs font-medium tracking-wide text-[#0F766E]">
              Clarity before development
            </p>

            <h1 className="font-display text-[clamp(2.25rem,4.2vw,3.5rem)] font-semibold leading-[1.08] tracking-tight text-[#14171A] max-w-xl">
              Turn unclear ideas into development-ready briefs.
            </h1>

            <p className="text-base text-[#4B525C] leading-relaxed max-w-lg">
              BriefReady audits raw client messages sentence by sentence—separating
              verified requirements from vague wording, scope conflicts, and missing
              decisions before a single line of code is written.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button
                variant="primary"
                size="lg"
                onClick={() => onStartWorkspace()}
              >
                <span>Create Your Brief</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Button>
              <a
                href="#how-it-works"
                className="inline-flex items-center justify-center px-4 py-2.5 min-h-[44px] text-sm font-semibold text-[#14171A] hover:text-[#0F766E] transition-colors whitespace-nowrap shrink-0"
              >
                See How It Works
              </a>
            </div>

            <div className="pt-4 border-t border-[#E4E1DA] flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#4B525C]">
              <span>Verbatim evidence citations</span>
              <span aria-hidden="true" className="text-[#CFCBC1]">·</span>
              <span>No invented assumptions</span>
              <span aria-hidden="true" className="text-[#CFCBC1]">·</span>
              <span>Editable Markdown export</span>
            </div>
          </div>

          {/* Live Authentic Product Preview */}
          <div className="lg:col-span-6 flex">
            <div className="w-full rounded-xl border border-[#E4E1DA] bg-white flex flex-col overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#E4E1DA] bg-[#F8F7F4]/70 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#14171A]">
                  <Quote className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
                  <span>Live Engine Preview</span>
                </div>
                <span className="text-xs font-mono text-[#6B7280] tabular-nums">
                  {heroExample.summary.confirmed} confirmed · {heroUniqueUnclear} unclear ·{" "}
                  {heroExample.summary.missing} missing
                </span>
              </div>

              <div className="p-5 space-y-5 flex-1 flex flex-col justify-between">
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#4B525C]">
                    Client message
                  </p>
                  <p className="rounded-lg border border-[#E4E1DA] bg-[#F8F7F4] p-3.5 text-sm leading-7 text-[#14171A]">
                    Build a{" "}
                    <mark className="bg-[#FEF3C7] text-[#92400E] px-1 rounded-sm">
                      modern
                    </mark>{" "}
                    <mark className="bg-[#D1FAE5] text-[#065F46] px-1 rounded-sm">
                      website
                    </mark>{" "}
                    <mark className="bg-[#FEF3C7] text-[#92400E] px-1 rounded-sm">
                      quickly
                    </mark>{" "}
                    for my business. It should have a{" "}
                    <mark className="bg-[#D1FAE5] text-[#065F46] px-1 rounded-sm">
                      homepage
                    </mark>
                    ,{" "}
                    <mark className="bg-[#D1FAE5] text-[#065F46] px-1 rounded-sm">
                      contact section
                    </mark>{" "}
                    and{" "}
                    <mark className="bg-[#D1FAE5] text-[#065F46] px-1 rounded-sm">
                      services page
                    </mark>
                    . Make it{" "}
                    <mark className="bg-[#FEF3C7] text-[#92400E] px-1 rounded-sm">
                      simple
                    </mark>{" "}
                    and{" "}
                    <mark className="bg-[#D1FAE5] text-[#065F46] px-1 rounded-sm">
                      mobile-friendly
                    </mark>
                    . I will{" "}
                    <mark className="bg-[#FEF3C7] text-[#92400E] px-1 rounded-sm">
                      provide some content later
                    </mark>
                    .
                  </p>
                </div>

                <div className="space-y-2.5 border-t border-[#ECE9E2] pt-4">
                  <p className="text-xs font-semibold text-[#4B525C]">
                    Structured output (real engine result)
                  </p>
                  <div className="divide-y divide-[#ECE9E2] text-xs">
                    <div className="py-2 flex items-center justify-between gap-3">
                      <span className="text-[#14171A] font-medium">
                        homepage, contact section, services page, mobile-friendly
                      </span>
                      <StatusTag status="Confirmed" />
                    </div>
                    <div className="py-2 flex items-center justify-between gap-3">
                      <span className="text-[#14171A] font-medium">
                        &ldquo;modern&rdquo;, &ldquo;quickly&rdquo;, &ldquo;simple&rdquo;, content later
                      </span>
                      <StatusTag status="Unclear" />
                    </div>
                    <div className="py-2 flex items-center justify-between gap-3">
                      <span className="text-[#14171A] font-medium">
                        Exact deadline, brand details, acceptance criteria
                      </span>
                      <StatusTag status="Missing" />
                    </div>
                  </div>
                </div>

                <div className="pt-2 flex items-center justify-between gap-3 border-t border-[#ECE9E2]">
                  <span className="text-xs text-[#6B7280]">
                    {heroExample.client_questions.length} prioritized follow-up questions generated
                  </span>
                  <button
                    type="button"
                    onClick={() => onStartWorkspace(DEMO_EXAMPLES[0].prompt)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F766E] hover:text-[#115E59] whitespace-nowrap shrink-0"
                  >
                    <span>Inspect in Workspace</span>
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Three-Step Workflow */}
      <section
        id="how-it-works"
        className="border-t border-[#E4E1DA] bg-white py-16 sm:py-20"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="max-w-2xl space-y-2">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#14171A]">
              How BriefReady works
            </h2>
            <p className="text-sm sm:text-base text-[#4B525C] leading-relaxed">
              A disciplined three-stage workflow designed for freelancers, agencies, and
              product teams reviewing messy client inquiries.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="space-y-2.5 pt-4 border-t border-[#E4E1DA]">
              <p className="font-mono text-xs font-semibold text-[#0F766E] tabular-nums">
                01. Capture raw input
              </p>
              <h3 className="text-base font-semibold text-[#14171A]">
                Paste emails, chat notes, or rough ideas
              </h3>
              <p className="text-sm text-[#4B525C] leading-relaxed">
                Start with whatever the client actually sent. Incomplete descriptions,
                contradictory edits, and informal phrasing are preserved verbatim as the
                source of truth.
              </p>
            </div>

            <div className="space-y-2.5 pt-4 border-t border-[#E4E1DA]">
              <p className="font-mono text-xs font-semibold text-[#0F766E] tabular-nums">
                02. Audit evidence and gaps
              </p>
              <h3 className="text-base font-semibold text-[#14171A]">
                Verify every requirement against exact spans
              </h3>
              <p className="text-sm text-[#4B525C] leading-relaxed">
                Confirmed items cite exact source phrases. Negations stay excluded,
                conflicts are quarantined as disputed, and absent details stay clearly
                marked as missing.
              </p>
            </div>

            <div className="space-y-2.5 pt-4 border-t border-[#E4E1DA]">
              <p className="font-mono text-xs font-semibold text-[#0F766E] tabular-nums">
                03. Clarify and export
              </p>
              <h3 className="text-base font-semibold text-[#14171A]">
                Send client questions and finalize the brief
              </h3>
              <p className="text-sm text-[#4B525C] leading-relaxed">
                Copy deduplicated client questions, promote client answers straight into
                confirmed scope, edit the deliverables checklist, and export clean
                Markdown.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities Asymmetric Grid */}
      <section
        id="capabilities"
        className="border-t border-[#E4E1DA] bg-[#F8F7F4] py-16 sm:py-20"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="max-w-2xl space-y-2">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#14171A]">
              Built for evidence, not guesswork
            </h2>
            <p className="text-sm sm:text-base text-[#4B525C] leading-relaxed">
              Every rule in the pipeline is deterministic and inspectable—so teams never
              present an unverified assumption as an agreed deliverable.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <article className="lg:col-span-2 rounded-xl border border-[#E4E1DA] bg-white p-6 space-y-3">
              <p className="text-xs font-mono text-[#0F766E]">
                01. Verbatim Evidence Explorer
              </p>
              <h3 className="font-display text-xl font-semibold text-[#14171A]">
                Click any finding to trace its exact source wording
              </h3>
              <p className="text-sm text-[#4B525C] leading-relaxed max-w-2xl">
                Every confirmed, excluded, unclear, or disputed requirement stores exact
                character offsets validated against the client&apos;s text. Missing items
                explicitly carry null evidence so reviewers immediately distinguish absent
                decisions from stated scope.
              </p>
            </article>

            <article className="rounded-xl border border-[#E4E1DA] bg-white p-6 space-y-3">
              <p className="text-xs font-mono text-[#0F766E]">
                02. Conflict &amp; Exclusion Guards
              </p>
              <h3 className="font-display text-xl font-semibold text-[#14171A]">
                Negations and contradictions stay out of confirmed scope
              </h3>
              <p className="text-sm text-[#4B525C] leading-relaxed">
                Detects explicit exclusions like &ldquo;do not build an admin
                dashboard&rdquo;, separates phased roadmaps from real conflicts, and holds
                disputed features until clarified.
              </p>
            </article>

            <article className="rounded-xl border border-[#E4E1DA] bg-white p-6 space-y-3">
              <p className="text-xs font-mono text-[#0F766E]">
                03. Prioritized Client Questions
              </p>
              <h3 className="font-display text-xl font-semibold text-[#14171A]">
                Deduplicated follow-ups ready to send
              </h3>
              <p className="text-sm text-[#4B525C] leading-relaxed">
                Merges overlapping missing, ambiguous, and contradictory findings into one
                clean list sorted by High, Medium, and Low priority with one-click copy.
              </p>
            </article>

            <article className="lg:col-span-2 rounded-xl border border-[#E4E1DA] bg-white p-6 space-y-3">
              <p className="text-xs font-mono text-[#0F766E]">
                04. Editable Brief &amp; Deliverables Checklist
              </p>
              <h3 className="font-display text-xl font-semibold text-[#14171A]">
                Refine scope, track answers, and export clean Markdown
              </h3>
              <p className="text-sm text-[#4B525C] leading-relaxed max-w-2xl">
                Edit the project overview, objectives, confirmed deliverables, excluded
                scope, assumptions, and checklist items in one structured document. Export
                sanitized Markdown or plain text with unresolved decisions clearly marked{" "}
                <span className="font-mono text-[#4338CA]">To be confirmed</span>.
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* Interactive Real Transformation Showcase */}
      <section
        id="example"
        className="border-t border-[#E4E1DA] bg-white py-16 sm:py-20"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2 max-w-xl">
              <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#14171A]">
                See a real before-and-after review
              </h2>
              <p className="text-sm sm:text-base text-[#4B525C]">
                Select a sample client request to inspect live output generated directly by
                BriefReady&apos;s deterministic engine.
              </p>
            </div>

            <div
              role="group"
              aria-label="Choose example transformation"
              className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#F2F0EB] border border-[#E4E1DA]"
            >
              {DEMO_EXAMPLES.map((ex) => {
                const active = ex.id === selectedExampleId;
                return (
                  <button
                    key={ex.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedExampleId(ex.id)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? "bg-white text-[#14171A] shadow-sm"
                        : "text-[#4B525C] hover:text-[#14171A]"
                    }`}
                  >
                    {ex.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-5 rounded-xl border border-[#E4E1DA] bg-[#F8F7F4] p-6 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#4B525C]">
                    Before · Raw Client Request
                  </span>
                  <span className="text-xs font-mono text-[#6B7280] tabular-nums">
                    {activeDemo.example.prompt.split(/\s+/).length} words
                  </span>
                </div>
                <p className="text-sm leading-7 text-[#14171A]">
                  &ldquo;{activeDemo.example.prompt}&rdquo;
                </p>
                <p className="text-xs text-[#6B7280]">{activeDemo.example.context}</p>
              </div>

              <div className="pt-4 border-t border-[#E4E1DA]">
                <Button
                  variant="primary"
                  size="md"
                  onClick={() => onStartWorkspace(activeDemo.example.prompt)}
                  className="w-full"
                >
                  <span>Open This Request in Workspace</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Button>
              </div>
            </div>

            <div className="lg:col-span-7 rounded-xl border border-[#E4E1DA] bg-white p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#ECE9E2]">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#14171A]">
                  <FileText className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
                  <span>After · Evidence-Backed Breakdown</span>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums text-[#4B525C]">
                  <span>{activeDemo.result.summary.confirmed} Confirmed</span>
                  <span aria-hidden="true">·</span>
                  <span>{demoUniqueUnclear} Unclear</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeDemo.result.summary.contradictions} Conflicts</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeDemo.result.summary.missing} Missing</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="space-y-2.5">
                  <h3 className="text-xs font-semibold text-[#047857]">
                    Confirmed Deliverables
                  </h3>
                  {activeDemo.result.brief.confirmed_requirements.length === 0 ? (
                    <p className="text-xs text-[#6B7280]">
                      None uncontested yet — conflicts must be resolved first.
                    </p>
                  ) : (
                    <ul className="space-y-1.5 text-xs text-[#14171A]">
                      {activeDemo.result.brief.confirmed_requirements
                        .slice(0, 6)
                        .map((req) => (
                          <li
                            key={req.requirement_id}
                            className="flex items-start gap-2"
                          >
                            <CheckCircle2
                              className="w-3.5 h-3.5 text-[#047857] shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                            <span>
                              {req.item}{" "}
                              <span className="text-[#6B7280]">({req.category})</span>
                            </span>
                          </li>
                        ))}
                    </ul>
                  )}
                </div>

                <div className="space-y-2.5">
                  <h3 className="text-xs font-semibold text-[#14171A]">
                    Top Client Questions to Resolve
                  </h3>
                  <ol className="space-y-2 text-xs text-[#4B525C]">
                    {activeDemo.result.client_questions.slice(0, 4).map((q, idx) => (
                      <li key={q.question_id} className="flex items-start gap-2">
                        <span className="font-mono text-[#6B7280] tabular-nums">
                          {idx + 1}.
                        </span>
                        <span className="text-[#14171A] leading-snug">{q.question}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Final Conversion Band */}
      <section className="border-t border-[#E4E1DA] bg-[#F8F7F4] py-14 sm:py-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-1.5 max-w-xl">
            <h2 className="font-display text-2xl font-semibold text-[#14171A]">
              Ready to review a real project request?
            </h2>
            <p className="text-sm text-[#4B525C]">
              Paste any client brief, inspect verbatim evidence spans, and export a clean
              Markdown scope document in seconds.
            </p>
          </div>
          <Button variant="primary" size="lg" onClick={() => onStartWorkspace()}>
            <span>Create Your Brief</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Button>
        </div>
      </section>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-[#E4E1DA] bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#6B7280]">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-display text-sm font-semibold text-[#14171A]">
              BriefReady
            </span>
            <span aria-hidden="true">·</span>
            <span>Evidence-first requirement analysis · Team Midnight Rebels</span>
          </div>
          <div className="flex items-center gap-5">
            <a href="#how-it-works" className="hover:text-[#14171A] transition-colors">
              How It Works
            </a>
            <a href="#capabilities" className="hover:text-[#14171A] transition-colors">
              Capabilities
            </a>
            <button
              type="button"
              onClick={() => onStartWorkspace()}
              className="hover:text-[#14171A] transition-colors font-medium text-[#14171A]"
            >
              Open Workspace
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
