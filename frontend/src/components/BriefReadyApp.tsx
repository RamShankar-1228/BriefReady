"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Check,
  Clock,
  Code2,
  Copy,
  FileCheck2,
  History,
  Layers,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import type {
  AnalysisResult,
  EditableChecklistRow,
  EditableQuestionRow,
  EditableScopeItem,
  SavedReviewRecord,
} from "@/types/briefready";
import EvidenceViewer, {
  type FocusedSpan,
  type HighlightFilter,
} from "./EvidenceViewer";
import FindingsPanel from "./FindingsPanel";
import EditableBriefPanel from "./EditableBriefPanel";
import ClientQuestionsPanel from "./ClientQuestionsPanel";

const PRESETS: Array<{ label: string; text: string }> = [
  {
    label: "Vague Agency Request (Demo)",
    text: "Build a modern website quickly for my business. It should have a homepage, contact section and services page. Make it simple and mobile-friendly. I will provide some content later.",
  },
  {
    label: "Contradictory Store Request",
    text: "Create a responsive shopping cart web app with online payments and must include login functionality by December 15. Keep it fast, scalable and affordable. Actually the first phase must not support online payments and does not need login.",
  },
  {
    label: "Detailed Booking Portal",
    text: "Build a web application for our business name is ZenithDental. It needs a homepage, services page, booking system, and a working contact form within 4 weeks. Make it mobile-friendly. Considered complete when email submission and appointment booking work cleanly. I will share images within 5 days.",
  },
];

const HISTORY_STORAGE_KEY = "briefready_local_reviews_v1";

type WorkspaceTab = "findings" | "brief" | "questions" | "json";

export default function BriefReadyApp() {
  const [inputRequest, setInputRequest] = useState<string>(PRESETS[0].text);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>("findings");
  const [highlightFilter, setHighlightFilter] = useState<HighlightFilter>("all");
  const [focusedSpan, setFocusedSpan] = useState<FocusedSpan | null>(null);
  const [showHistory, setShowHistory] = useState<boolean>(false);
  const [history, setHistory] = useState<SavedReviewRecord[]>([]);
  const [copiedJson, setCopiedJson] = useState<boolean>(false);

  // Editable brief state initialized from each analysis run
  const [briefTitle, setBriefTitle] = useState<string>("Project Scope Brief (Draft)");
  const [briefOverview, setBriefOverview] = useState<string>("");
  const [scopeItems, setScopeItems] = useState<EditableScopeItem[]>([]);
  const [checklistRows, setChecklistRows] = useState<EditableChecklistRow[]>([]);
  const [questionRows, setQuestionRows] = useState<EditableQuestionRow[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setHistory(parsed);
      }
    } catch {
      // ignore malformed storage
    }
  }, []);

  const hydrateEditableWorkspace = (data: AnalysisResult) => {
    setBriefTitle("Project Scope & Deliverables Brief");
    setBriefOverview(data.brief.project_overview);
    setScopeItems(
      data.brief.confirmed_requirements.map((req) => ({
        id: req.requirement_id,
        text: `${req.item} (${req.category.replace(/_/g, " ")})`,
        category: req.category,
        evidence: req.evidence,
        confirmedByClient: true,
      }))
    );
    setChecklistRows(
      data.checklist.map((row, idx) => ({
        id: `chk-${idx}-${row.item}`,
        item: row.item,
        status: row.status,
        action: row.action,
        done: false,
      }))
    );
    setQuestionRows(
      data.client_questions.map((q) => ({
        id: q.question_id,
        question: q.question,
        priority: q.priority,
        category: q.category,
        included: true,
        answer: "",
        sourceTypes: q.source_types,
        evidence: q.evidence,
      }))
    );
  };

  const runAnalysis = async (textOverride?: string) => {
    const source = (textOverride ?? inputRequest).trim();
    if (!source) {
      setErrorMsg("Please paste a client project request first.");
      return;
    }

    setIsAnalyzing(true);
    setErrorMsg(null);
    setFocusedSpan(null);

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source_text: textOverride ?? inputRequest }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Analysis failed");
      }
      setAnalysis(data);
      hydrateEditableWorkspace(data);

      const newRecord: SavedReviewRecord = {
        id: `rev-${Date.now()}`,
        title:
          source.length > 52 ? `${source.slice(0, 52).trimEnd()}...` : source,
        createdAt: new Date().toISOString(),
        sourceRequest: textOverride ?? inputRequest,
        analysis: data,
      };
      setHistory((prev) => {
        const next = [newRecord, ...prev.filter((r) => r.sourceRequest !== newRecord.sourceRequest)].slice(0, 12);
        try {
          localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore storage quota
        }
        return next;
      });
    } catch (err: any) {
      setErrorMsg(err?.message || "Could not analyze request");
    } finally {
      setIsAnalyzing(false);
    }
  };

  useEffect(() => {
    runAnalysis(PRESETS[0].text);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const unresolvedItems = useMemo(() => {
    if (!analysis) return [];
    const list: Array<{ label: string; detail: string; status: string }> = [];
    for (const req of analysis.brief.disputed_requirements) {
      list.push({
        label: req.item,
        detail: req.explanation,
        status: "Disputed",
      });
    }
    for (const req of analysis.brief.unclear_requirements) {
      list.push({
        label: req.item,
        detail: req.explanation,
        status: "Unclear",
      });
    }
    for (const miss of analysis.missing_information) {
      list.push({
        label: miss.item,
        detail: miss.explanation,
        status: "Missing",
      });
    }
    return list;
  }, [analysis]);

  const clarityScore = useMemo(() => {
    if (!analysis) return 0;
    const confirmed = scopeItems.length;
    const unresolved =
      analysis.summary.unclear +
      analysis.summary.disputed +
      analysis.summary.missing;
    const total = confirmed + unresolved;
    if (total === 0) return 0;
    return Math.round((confirmed / total) * 100);
  }, [analysis, scopeItems.length]);

  const handlePromoteClarification = (text: string, sourceLabel: string) => {
    setScopeItems((prev) => [
      ...prev,
      {
        id: `clarified-${Date.now()}`,
        text,
        category: sourceLabel,
        evidence: null,
        confirmedByClient: true,
      },
    ]);
    setChecklistRows((prev) => [
      ...prev,
      {
        id: `chk-clarified-${Date.now()}`,
        item: text,
        status: "Confirmed",
        action: "Confirmed during client clarification review.",
        done: false,
      },
    ]);
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-[#faf9f6]/90 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center shadow-sm">
              <FileCheck2 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-extrabold tracking-tight text-slate-900">
                  BriefReady
                </h1>
                <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-200">
                  Evidence-First
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                Turn a client request into an editable scope brief grounded in the original message
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="hidden md:flex items-center gap-1.5 text-[11px] text-slate-600 bg-white border border-slate-200 px-3 py-1.5 rounded-xl">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
              <span>Every confirmed &amp; unclear item cites verbatim source text</span>
            </div>

            <button
              type="button"
              onClick={() => setShowHistory(!showHistory)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors"
            >
              <History className="w-3.5 h-3.5" />
              <span>History ({history.length})</span>
            </button>
          </div>
        </div>
      </header>

      {/* Local History Drawer */}
      {showHistory && (
        <div className="bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                Recent Local Reviews (Saved in Browser)
              </span>
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setHistory([]);
                    localStorage.removeItem(HISTORY_STORAGE_KEY);
                  }}
                  className="text-[11px] text-rose-700 hover:underline inline-flex items-center gap-1"
                >
                  <Trash2 className="w-3 h-3" /> Clear History
                </button>
              )}
            </div>
            {history.length === 0 ? (
              <p className="text-xs text-slate-500">No saved reviews yet.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {history.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setInputRequest(item.sourceRequest);
                      setAnalysis(item.analysis);
                      hydrateEditableWorkspace(item.analysis);
                      setShowHistory(false);
                    }}
                    className="text-left p-2.5 rounded-xl border border-slate-200 hover:border-slate-900 hover:bg-slate-50 transition-colors"
                  >
                    <p className="text-xs font-semibold text-slate-900 truncate">
                      {item.title}
                    </p>
                    <p className="text-[10px] text-slate-500 mt-0.5 font-mono">
                      {item.analysis.summary.confirmed} confirmed ·{" "}
                      {item.analysis.summary.unclear +
                        item.analysis.summary.ambiguities}{" "}
                      unclear · {item.analysis.summary.missing} missing
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Request Input Box */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                1. Paste Client Project Request
              </h2>
              <p className="text-xs text-slate-500">
                Paste an email, WhatsApp brief, or chat message. Press{" "}
                <kbd className="font-mono bg-slate-100 border border-slate-200 px-1 rounded text-[10px]">
                  Ctrl+Enter
                </kbd>{" "}
                to analyze.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-500 mr-1">
                Load sample:
              </span>
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setInputRequest(p.text);
                    runAnalysis(p.text);
                  }}
                  className="text-[11px] font-semibold px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 transition-colors"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <textarea
            rows={4}
            value={inputRequest}
            onChange={(e) => setInputRequest(e.target.value)}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                e.preventDefault();
                runAnalysis();
              }
            }}
            placeholder="Paste client message here (e.g., Build a modern website quickly for my business...)"
            className="w-full rounded-xl border border-slate-200 bg-[#fcfbf8] px-4 py-3 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-slate-900 focus:bg-white transition-colors"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-[11px] font-mono text-slate-500">
              {inputRequest.trim() ? inputRequest.trim().split(/\s+/).length : 0}{" "}
              words · {inputRequest.length} characters
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setInputRequest("");
                  setAnalysis(null);
                  setErrorMsg(null);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>

              <button
                type="button"
                onClick={() => runAnalysis()}
                disabled={isAnalyzing || !inputRequest.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-sm disabled:opacity-50 transition-colors"
              >
                <Play className="w-3.5 h-3.5" />
                <span>{isAnalyzing ? "Analyzing..." : "Analyze Request"}</span>
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-800">
              {errorMsg}
            </div>
          )}
        </section>

        {/* Results Workspace */}
        {analysis && (
          <>
            {/* Summary Strip */}
            <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <div className="bg-white rounded-2xl border border-emerald-200 p-3.5 shadow-sm">
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                  Confirmed
                </span>
                <p className="text-2xl font-extrabold font-mono text-slate-900 mt-1">
                  {scopeItems.length}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-amber-200 p-3.5 shadow-sm">
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                  Unclear / Vague
                </span>
                <p className="text-2xl font-extrabold font-mono text-slate-900 mt-1">
                  {analysis.summary.unclear + analysis.summary.ambiguities}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-rose-200 p-3.5 shadow-sm">
                <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700">
                  Contradictions
                </span>
                <p className="text-2xl font-extrabold font-mono text-slate-900 mt-1">
                  {analysis.summary.contradictions}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-indigo-200 p-3.5 shadow-sm">
                <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                  Missing
                </span>
                <p className="text-2xl font-extrabold font-mono text-slate-900 mt-1">
                  {analysis.summary.missing}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-sm">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                  Client Questions
                </span>
                <p className="text-2xl font-extrabold font-mono text-slate-900 mt-1">
                  {questionRows.length}
                </p>
              </div>
              <div className="bg-slate-900 text-white rounded-2xl p-3.5 shadow-sm">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                  Scope Clarity
                </span>
                <p className="text-2xl font-extrabold font-mono mt-1">
                  {clarityScore}%
                </p>
              </div>
            </section>

            {/* Split Workspace: Original Request Highlighter + Action Studio */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Sticky Evidence Source Viewer */}
              <div className="lg:col-span-5 lg:sticky lg:top-20 space-y-4">
                <EvidenceViewer
                  sourceRequest={analysis.source_request}
                  requirements={analysis.requirements}
                  extractedCandidates={analysis.extracted_candidates}
                  ambiguities={analysis.ambiguities}
                  contradictions={analysis.contradictions}
                  filter={highlightFilter}
                  onFilterChange={setHighlightFilter}
                  focusedSpan={focusedSpan}
                  onSelectSpan={setFocusedSpan}
                />

                <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm text-xs text-slate-600 space-y-1.5">
                  <div className="font-bold text-slate-900 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                    <span>Evidence rules</span>
                  </div>
                  <p className="leading-relaxed">
                    Every extracted item matches an exact span in your pasted text. Vague wording
                    and missing decisions stay marked{" "}
                    <span className="font-mono font-semibold text-indigo-700">To be confirmed</span>{" "}
                    until you capture the client&apos;s answer.
                  </p>
                </div>
              </div>

              {/* Right 4-Tab Review Studio */}
              <div className="lg:col-span-7 space-y-4">
                <div className="bg-white rounded-2xl border border-slate-200 p-1.5 shadow-sm flex flex-wrap gap-1">
                  {(
                    [
                      { id: "findings", label: "Findings & Evidence", icon: Layers },
                      { id: "brief", label: "Editable Brief & Checklist", icon: FileCheck2 },
                      { id: "questions", label: `Client Questions (${questionRows.length})`, icon: Sparkles },
                      { id: "json", label: "Contract JSON", icon: Code2 },
                    ] as const
                  ).map((tab) => {
                    const Icon = tab.icon;
                    const active = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={`flex-1 min-w-[130px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-colors ${
                          active
                            ? "bg-slate-900 text-white shadow-sm"
                            : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                {activeTab === "findings" && (
                  <FindingsPanel
                    analysis={analysis}
                    onFocusSpan={setFocusedSpan}
                    onPromoteClarification={(text, label) => {
                      handlePromoteClarification(text, label);
                      setActiveTab("brief");
                    }}
                  />
                )}

                {activeTab === "brief" && (
                  <EditableBriefPanel
                    title={briefTitle}
                    onTitleChange={setBriefTitle}
                    overview={briefOverview}
                    onOverviewChange={setBriefOverview}
                    scopeItems={scopeItems}
                    onUpdateScopeItems={setScopeItems}
                    unresolvedItems={unresolvedItems}
                    checklist={checklistRows}
                    onUpdateChecklist={setChecklistRows}
                    sourceRequest={analysis.source_request}
                  />
                )}

                {activeTab === "questions" && (
                  <ClientQuestionsPanel
                    questions={questionRows}
                    onUpdateQuestions={setQuestionRows}
                    onPromoteAnswerToScope={(answer, label) => {
                      handlePromoteClarification(answer, label);
                    }}
                    onFocusEvidence={setFocusedSpan}
                  />
                )}

                {activeTab === "json" && (
                  <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">
                          AnalysisResult JSON Contract
                        </h3>
                        <p className="text-[11px] text-slate-500">
                          Matches <code className="font-mono">briefready_ai.pipeline.analyze_request()</code> schema
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await navigator.clipboard.writeText(
                            JSON.stringify(analysis, null, 2)
                          );
                          setCopiedJson(true);
                          setTimeout(() => setCopiedJson(false), 2000);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold"
                      >
                        {copiedJson ? (
                          <Check className="w-3.5 h-3.5 text-emerald-300" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedJson ? "Copied" : "Copy JSON"}</span>
                      </button>
                    </div>
                    <pre className="p-4 text-[11px] font-mono text-slate-800 bg-[#fcfbf8] overflow-x-auto max-h-[600px]">
                      {JSON.stringify(analysis, null, 2)}
                    </pre>
                  </section>
                )}
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
