"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Clock,
  Copy,
  Download,
  History,
  Play,
  RotateCcw,
  Trash2,
} from "lucide-react";
import type {
  AnalysisResult,
  EditableChecklistRow,
  EditableQuestionRow,
  EditableScopeItem,
  SavedReviewRecord,
  SavedWorkspaceState,
} from "@/types/briefready";
import { MAX_SOURCE_TEXT_LENGTH } from "@/lib/briefreadyAnalyzer";
import {
  ACTIVE_REVIEW_STORAGE_KEY,
  HISTORY_STORAGE_KEY,
  LEGACY_HISTORY_STORAGE_KEY,
  buildExportBriefPayload,
  buildMarkdownBriefDocument,
  computeClarityScore,
  countUniqueUnclearFindings,
  createInitialWorkspaceState,
  hasWorkspaceEdits,
  updateHistoryWorkspaceState,
  upsertHistoryRecord,
} from "@/lib/workspaceState";
import EvidenceViewer, {
  type FocusedSpan,
  type HighlightFilter,
} from "./EvidenceViewer";
import FindingsPanel from "./FindingsPanel";
import EditableBriefPanel from "./EditableBriefPanel";
import ClientQuestionsPanel from "./ClientQuestionsPanel";
import LandingView from "./LandingView";
import ExportBriefModal from "./ExportBriefModal";
import { ConfirmDialog, Modal } from "./ui/Modal";
import { ToastRegion, type ToastMessage } from "./ui/Toast";
import { LoadingAnalysis } from "./ui/LoadingAnalysis";
import {
  Button,
  EmptyState,
  ErrorBanner,
  ProgressBar,
  Textarea,
} from "./ui/primitives";

const PRESETS: Array<{ label: string; text: string }> = [
  {
    label: "Vague Agency Request",
    text: "Build a modern website quickly for my business. It should have a homepage, contact section and services page. Make it simple and mobile-friendly. I will provide some content later.",
  },
  {
    label: "Course Platform Idea",
    text: "I want to build a modern web application platform where students can learn, teachers can upload courses, and users can track progress. It needs user registration, search, and mobile-friendly design quickly.",
  },
  {
    label: "Contradictory Store",
    text: "Create a responsive shopping cart web app with online payments and must include login functionality by December 15. Keep it fast, scalable and affordable. Actually the first phase must not support online payments and does not need login.",
  },
  {
    label: "Detailed Booking Portal",
    text: "Build a web application for our business name is ZenithDental. It needs a homepage, services page, booking system, and a working contact form within 4 weeks. Make it mobile-friendly. Considered complete when email submission and appointment booking work cleanly. I will share images within 5 days.",
  },
  {
    label: "Phased SaaS & Exclusions",
    text: "Build a web application with a homepage and booking system within 6 weeks. Do not build an admin dashboard. Phase 1 does not support payments. Phase 2 will support payments.",
  },
  {
    label: "Hinglish E-Commerce",
    text: "Mujhe ek modern ecommerce website banwani hai jaldi. Isme homepage, product catalog, cart, aur online payment hona chahiye. Admin panel nahi chahiye. Mobile friendly aur simple rakho. Content baad me bhej dunga.",
  },
  {
    label: "Hindi Website",
    text: "हमें अपने बिजनेस के लिए एक सिंपल और मॉडर्न वेबसाइट जल्दी बनवानी है। इसमें होमपेज, सर्विसेज पेज और कॉन्टैक्ट फॉर्म होना चाहिए। पेमेंट सिस्टम नहीं चाहिए। कंटेंट बाद में देंगे।",
  },
];

type AppView = "landing" | "workspace";
type WorkspaceTab = "findings" | "brief" | "questions" | "json";

export default function BriefReadyApp() {
  const [view, setView] = useState<AppView>("landing");

  // Workspace input & API state
  const [inputRequest, setInputRequest] = useState<string>(PRESETS[0].text);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [jsonCopyError, setJsonCopyError] = useState<string | null>(null);

  // Review studio state
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("findings");
  const [highlightFilter, setHighlightFilter] = useState<HighlightFilter>("all");
  const [focusedSpan, setFocusedSpan] = useState<FocusedSpan | null>(null);
  const [showHistoryModal, setShowHistoryModal] = useState<boolean>(false);
  const [showExportModal, setShowExportModal] = useState<boolean>(false);
  const [history, setHistory] = useState<SavedReviewRecord[]>([]);
  const [activeReviewId, setActiveReviewId] = useState<string | null>(null);
  const [copiedJson, setCopiedJson] = useState<boolean>(false);
  const [exportingFormat, setExportingFormat] = useState<"pdf" | "docx" | null>(
    null
  );
  const [exportError, setExportError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Confirmation dialogs for destructive or unsaved-edits actions
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    message: string;
    confirmLabel: string;
    destructive?: boolean;
    onConfirm: () => void;
  } | null>(null);

  // Editable brief state
  const [baselineWorkspace, setBaselineWorkspace] =
    useState<SavedWorkspaceState | null>(null);
  const [briefTitle, setBriefTitle] = useState<string>(
    "Project Scope & Deliverables Brief"
  );
  const [briefOverview, setBriefOverview] = useState<string>("");
  const [briefObjectives, setBriefObjectives] = useState<string>("");
  const [briefAssumptions, setBriefAssumptions] = useState<string>("");
  const [scopeItems, setScopeItems] = useState<EditableScopeItem[]>([]);
  const [excludedItems, setExcludedItems] = useState<EditableScopeItem[]>([]);
  const [checklistRows, setChecklistRows] = useState<EditableChecklistRow[]>([]);
  const [questionRows, setQuestionRows] = useState<EditableQuestionRow[]>([]);
  const [resolvedFindingIds, setResolvedFindingIds] = useState<string[]>([]);

  const requestSeqRef = useRef<number>(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const pushToast = useCallback(
    (text: string, tone: ToastMessage["tone"] = "info") => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 3200);
    },
    []
  );

  useEffect(() => {
    try {
      const raw =
        localStorage.getItem(HISTORY_STORAGE_KEY) ||
        localStorage.getItem(LEGACY_HISTORY_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setHistory(parsed);
          const savedActiveId = localStorage.getItem(ACTIVE_REVIEW_STORAGE_KEY);
          if (savedActiveId) {
            const activeRecord = parsed.find(
              (rec: SavedReviewRecord) => rec && rec.id === savedActiveId
            );
            if (activeRecord && activeRecord.analysis) {
              setInputRequest(activeRecord.sourceRequest);
              setAnalysis(activeRecord.analysis);
              setActiveReviewId(activeRecord.id);
              const restored =
                activeRecord.workspaceState ??
                createInitialWorkspaceState(activeRecord.analysis);
              setBriefTitle(restored.briefTitle);
              setBriefOverview(restored.briefOverview);
              setBriefObjectives(restored.briefObjectives ?? "");
              setBriefAssumptions(restored.briefAssumptions ?? "");
              setScopeItems(restored.scopeItems);
              setExcludedItems(restored.excludedItems ?? []);
              setChecklistRows(restored.checklistRows);
              setQuestionRows(restored.questionRows);
              setResolvedFindingIds(restored.resolvedFindingIds ?? []);
              setBaselineWorkspace(restored);
              setView("workspace");
            }
          }
        }
      }
    } catch {
      // Ignore malformed browser storage
    }
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const currentWorkspaceState = useMemo<SavedWorkspaceState | null>(() => {
    if (!analysis) return null;
    return {
      briefTitle,
      briefOverview,
      briefObjectives,
      briefAssumptions,
      scopeItems,
      excludedItems,
      checklistRows,
      questionRows,
      resolvedFindingIds,
    };
  }, [
    analysis,
    briefTitle,
    briefOverview,
    briefObjectives,
    briefAssumptions,
    scopeItems,
    excludedItems,
    checklistRows,
    questionRows,
    resolvedFindingIds,
  ]);

  const hasEdits = useMemo(
    () => hasWorkspaceEdits(baselineWorkspace, currentWorkspaceState),
    [baselineWorkspace, currentWorkspaceState]
  );

  // Warn browser navigation when the user has unsaved edits in an active brief
  useEffect(() => {
    if (!hasEdits) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasEdits]);

  const applyWorkspaceState = useCallback(
    (state: SavedWorkspaceState, resetBaseline = false) => {
      setBriefTitle(state.briefTitle);
      setBriefOverview(state.briefOverview);
      setBriefObjectives(state.briefObjectives ?? "");
      setBriefAssumptions(state.briefAssumptions ?? "");
      setScopeItems(state.scopeItems);
      setExcludedItems(state.excludedItems ?? []);
      setChecklistRows(state.checklistRows);
      setQuestionRows(state.questionRows);
      setResolvedFindingIds(state.resolvedFindingIds ?? []);
      if (resetBaseline) {
        setBaselineWorkspace(state);
      }
    },
    []
  );

  // Persist active review ID so refreshing mid-edit restores the workspace
  useEffect(() => {
    try {
      if (activeReviewId) {
        localStorage.setItem(ACTIVE_REVIEW_STORAGE_KEY, activeReviewId);
      } else {
        localStorage.removeItem(ACTIVE_REVIEW_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, [activeReviewId]);

  // Persist user edits automatically to browser localStorage history
  useEffect(() => {
    if (!activeReviewId || !currentWorkspaceState) return;
    setHistory((prev) => {
      if (!prev.some((r) => r.id === activeReviewId)) return prev;
      const next = updateHistoryWorkspaceState(
        prev,
        activeReviewId,
        currentWorkspaceState
      );
      try {
        localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  }, [activeReviewId, currentWorkspaceState]);

  const runAnalysis = useCallback(
    async (textOverride?: string) => {
      const rawText = textOverride ?? inputRequest;
      const source = rawText.trim();
      if (!source) {
        setErrorMsg("Please paste a client project request before analyzing.");
        return;
      }
      if (rawText.length > MAX_SOURCE_TEXT_LENGTH) {
        setErrorMsg(
          `Project request exceeds the maximum limit of ${MAX_SOURCE_TEXT_LENGTH.toLocaleString()} characters.`
        );
        return;
      }

      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;
      const reqId = ++requestSeqRef.current;

      setIsAnalyzing(true);
      setErrorMsg(null);
      setFocusedSpan(null);

      try {
        const res = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ source_text: rawText }),
          signal: controller.signal,
        });

        const data = await res.json().catch(() => null);
        if (reqId !== requestSeqRef.current) return;

        if (!res.ok) {
          throw new Error(
            data?.error || data?.detail || `Analysis failed (HTTP ${res.status})`
          );
        }

        const initialWorkspace = createInitialWorkspaceState(data);
        const recordId = `rev-${Date.now()}`;
        setAnalysis(data);
        applyWorkspaceState(initialWorkspace, true);
        setActiveReviewId(recordId);

        const newRecord: SavedReviewRecord = {
          id: recordId,
          title:
            source.length > 56 ? `${source.slice(0, 56).trimEnd()}...` : source,
          createdAt: new Date().toISOString(),
          sourceRequest: rawText,
          analysis: data,
          workspaceState: initialWorkspace,
        };
        setHistory((prev) => {
          const next = upsertHistoryRecord(prev, newRecord);
          try {
            localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
          } catch {
            // Ignore storage quota
          }
          return next;
        });
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        if (reqId !== requestSeqRef.current) return;
        const message =
          err instanceof Error
            ? err.message
            : "Could not complete analysis. Please try again.";
        setErrorMsg(message);
      } finally {
        if (reqId === requestSeqRef.current) {
          setIsAnalyzing(false);
        }
      }
    },
    [inputRequest, applyWorkspaceState]
  );

  const openWorkspace = useCallback(
    (initialPrompt?: string) => {
      setView("workspace");
      window.scrollTo({ top: 0, behavior: "smooth" });
      if (initialPrompt) {
        setInputRequest(initialPrompt);
        setActiveTab("findings");
        void runAnalysis(initialPrompt);
      } else if (!analysis && inputRequest.trim()) {
        void runAnalysis(inputRequest);
      }
    },
    [analysis, inputRequest, runAnalysis]
  );

  const guardUnsavedAction = useCallback(
    (title: string, message: string, confirmLabel: string, action: () => void) => {
      if (!hasEdits) {
        action();
        return;
      }
      setConfirmState({
        open: true,
        title,
        message,
        confirmLabel,
        destructive: true,
        onConfirm: () => {
          setConfirmState(null);
          action();
        },
      });
    },
    [hasEdits]
  );

  const unresolvedItems = useMemo(() => {
    if (!analysis) return [];
    const resolvedSet = new Set(resolvedFindingIds);
    const list: Array<{ label: string; detail: string; status: string }> = [];
    for (const req of analysis.brief.disputed_requirements) {
      if (resolvedSet.has(req.requirement_id)) continue;
      list.push({
        label: req.item,
        detail: req.explanation,
        status: "Disputed",
      });
    }
    for (const req of analysis.brief.unclear_requirements) {
      if (resolvedSet.has(req.requirement_id)) continue;
      list.push({
        label: req.item,
        detail: req.explanation,
        status: "Unclear",
      });
    }
    for (const miss of analysis.missing_information) {
      if (resolvedSet.has(miss.requirement_id)) continue;
      list.push({
        label: miss.item,
        detail: miss.explanation,
        status: "Missing",
      });
    }
    return list;
  }, [analysis, resolvedFindingIds]);

  const uniqueUnclearCount = useMemo(
    () => (analysis ? countUniqueUnclearFindings(analysis) : 0),
    [analysis]
  );

  const clarityScore = useMemo(() => {
    if (!analysis) return 0;
    return computeClarityScore(
      analysis,
      scopeItems.length,
      excludedItems.length,
      resolvedFindingIds
    );
  }, [analysis, scopeItems.length, excludedItems.length, resolvedFindingIds]);

  const exportedMarkdown = useMemo(() => {
    if (!analysis) return "";
    return buildMarkdownBriefDocument({
      title: briefTitle,
      overview: briefOverview,
      objectives: briefObjectives,
      assumptions: briefAssumptions,
      scopeItems,
      excludedItems,
      unresolvedItems,
      checklist: checklistRows,
      sourceRequest: analysis.source_request,
      timeline: analysis.brief.timeline,
      technicalConsiderations: analysis.brief.technical_considerations,
      acceptanceCriteria: analysis.brief.acceptance_criteria,
    });
  }, [
    analysis,
    briefTitle,
    briefOverview,
    briefObjectives,
    briefAssumptions,
    scopeItems,
    excludedItems,
    unresolvedItems,
    checklistRows,
  ]);

  const exportedPlainText = useMemo(
    () =>
      exportedMarkdown
        .replace(/^#+\s*/gm, "")
        .replace(/\*\*/g, "")
        .replace(/\*/g, ""),
    [exportedMarkdown]
  );

  const handleDownloadDocument = useCallback(
    async (format: "pdf" | "docx") => {
      if (!analysis || exportingFormat !== null) return;
      setExportingFormat(format);
      setExportError(null);

      try {
        const payload = buildExportBriefPayload({
          analysis,
          title: briefTitle,
          overview: briefOverview,
          objectives: briefObjectives,
          assumptions: briefAssumptions,
          scopeItems,
          excludedItems,
          checklistRows,
          questionRows,
          resolvedFindingIds,
        });

        const res = await fetch(`/api/export/${format}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        if (!res.ok) {
          const errBody = await res.json().catch(() => null);
          throw new Error(
            errBody?.error ||
              errBody?.detail ||
              `Failed to generate ${format.toUpperCase()} document (HTTP ${res.status}).`
          );
        }

        const blob = await res.blob();
        if (!blob || blob.size === 0) {
          throw new Error(`Generated ${format.toUpperCase()} file was empty.`);
        }

        const disposition = res.headers.get("Content-Disposition") || "";
        const match = disposition.match(/filename="([^"]+)"/i);
        const fallbackSlug =
          (briefTitle || "project-brief")
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "") || "project-brief";
        const filename = match?.[1] || `${fallbackSlug}.${format}`;

        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = filename;
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);
        URL.revokeObjectURL(url);

        pushToast(`Downloaded ${filename}`, "success");
      } catch (err: unknown) {
        const message =
          err instanceof Error
            ? err.message
            : `Could not download ${format.toUpperCase()} document.`;
        setExportError(message);
        pushToast(message, "warning");
      } finally {
        setExportingFormat(null);
      }
    },
    [
      analysis,
      exportingFormat,
      briefTitle,
      briefOverview,
      briefObjectives,
      briefAssumptions,
      scopeItems,
      excludedItems,
      checklistRows,
      questionRows,
      resolvedFindingIds,
      pushToast,
    ]
  );

  const handlePromoteClarification = (
    text: string,
    sourceLabel: string,
    resolvedId?: string
  ) => {
    const timestamp = Date.now();
    setScopeItems((prev) => [
      ...prev,
      {
        id: `clarified-${timestamp}`,
        text,
        category: sourceLabel,
        evidence: null,
        confirmedByClient: true,
      },
    ]);
    setChecklistRows((prev) => [
      ...prev,
      {
        id: `chk-clarified-${timestamp}`,
        item: text,
        status: "Confirmed",
        action: "Confirmed during client clarification review.",
        done: false,
      },
    ]);
    if (resolvedId) {
      setResolvedFindingIds((prev) =>
        prev.includes(resolvedId) ? prev : [...prev, resolvedId]
      );
    }
    pushToast("Clarification promoted to Confirmed Brief.", "success");
  };

  const isOverCharLimit = inputRequest.length > MAX_SOURCE_TEXT_LENGTH;
  const wordCount = inputRequest.trim()
    ? inputRequest.trim().split(/\s+/).length
    : 0;

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F7F4] text-[#14171A]">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-[#F8F7F4]/95 backdrop-blur border-b border-[#E4E1DA]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Wordmark */}
          <button
            type="button"
            onClick={() => {
              setView("landing");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="font-display text-xl font-semibold tracking-tight text-[#14171A] hover:text-[#0F766E] transition-colors whitespace-nowrap shrink-0"
          >
            BriefReady
          </button>

          {/* Zone 2: 4 Concise Single-Line Nav Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#4B525C]"
          >
            <button
              type="button"
              onClick={() => {
                setView("landing");
                setTimeout(() => {
                  document
                    .getElementById("how-it-works")
                    ?.scrollIntoView({ behavior: "smooth" });
                }, 40);
              }}
              className="hover:text-[#14171A] transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </button>
            <button
              type="button"
              onClick={() => {
                setView("landing");
                setTimeout(() => {
                  document
                    .getElementById("capabilities")
                    ?.scrollIntoView({ behavior: "smooth" });
                }, 40);
              }}
              className="hover:text-[#14171A] transition-colors whitespace-nowrap shrink-0"
            >
              Capabilities
            </button>
            <button
              type="button"
              onClick={() => {
                setView("landing");
                setTimeout(() => {
                  document
                    .getElementById("example")
                    ?.scrollIntoView({ behavior: "smooth" });
                }, 40);
              }}
              className="hover:text-[#14171A] transition-colors whitespace-nowrap shrink-0"
            >
              Examples
            </button>
            <button
              type="button"
              onClick={() => openWorkspace()}
              className={`transition-colors whitespace-nowrap shrink-0 ${
                view === "workspace"
                  ? "text-[#14171A] font-semibold underline underline-offset-4 decoration-[#0F766E] decoration-2"
                  : "hover:text-[#14171A]"
              }`}
            >
              Workspace
            </button>
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="shrink-0">
            {view === "landing" ? (
              <Button
                variant="primary"
                size="sm"
                onClick={() => openWorkspace()}
              >
                Create Your Brief
              </Button>
            ) : analysis ? (
              <Button
                variant="primary"
                size="sm"
                onClick={() => setShowExportModal(true)}
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Export Brief</span>
              </Button>
            ) : (
              <Button
                variant="primary"
                size="sm"
                onClick={() => textareaRef.current?.focus()}
              >
                Start Review
              </Button>
            )}
          </div>
        </div>
      </header>

      {/* Main View Switcher */}
      {view === "landing" ? (
        <main className="flex-1">
          <LandingView onStartWorkspace={openWorkspace} />
        </main>
      ) : (
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
          {/* Workspace Sub-header & Utility Controls */}
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1">
              <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#14171A]">
                Project Brief Workspace
              </h1>
              <p className="text-xs sm:text-sm text-[#4B525C]">
                Paste an incomplete or informal client message to extract verified scope,
                uncover gaps, and prepare an editable brief.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowHistoryModal(true)}
              >
                <History className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Local History ({history.length})</span>
              </Button>
            </div>
          </div>

          {/* Screen 2: Create Project Request Composer */}
          <section
            aria-label="Project request input"
            className="rounded-xl border border-[#E4E1DA] bg-white p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <label
                  htmlFor="client-request-input"
                  className="block text-sm font-semibold text-[#14171A]"
                >
                  Client Project Description
                </label>
                <p className="text-xs text-[#6B7280]">
                  Incomplete drafts are welcome. Press{" "}
                  <kbd className="font-mono bg-[#F2F0EB] border border-[#E4E1DA] px-1.5 py-0.5 rounded text-[11px] text-[#14171A]">
                    Ctrl+Enter
                  </kbd>{" "}
                  to run analysis.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-[#6B7280] mr-1">Examples:</span>
                {PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() =>
                      guardUnsavedAction(
                        "Switch example request?",
                        "Loading a different example will replace your current workspace view. Your previous edits remain saved in Local History.",
                        "Load Example",
                        () => {
                          setInputRequest(preset.text);
                          void runAnalysis(preset.text);
                        }
                      )
                    }
                    className="px-2.5 py-1 rounded-md border border-[#E4E1DA] bg-[#F8F7F4] hover:bg-[#F2F0EB] text-xs font-medium text-[#14171A] transition-colors whitespace-nowrap shrink-0"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <Textarea
              ref={textareaRef}
              id="client-request-input"
              rows={4}
              hasError={isOverCharLimit}
              value={inputRequest}
              onChange={(e) => {
                setInputRequest(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                  e.preventDefault();
                  void runAnalysis();
                }
              }}
              placeholder="Paste a client email, chat message, or rough idea in English, Hindi, or Hinglish (e.g., Mujhe ek ecommerce website banwani hai jaldi...)"
              className="!bg-[#F8F7F4] focus:!bg-white"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums">
                <span className="text-[#4B525C]">{wordCount} words</span>
                <span aria-hidden="true" className="text-[#CFCBC1]">·</span>
                <span
                  className={
                    isOverCharLimit
                      ? "text-[#BE123C] font-semibold"
                      : "text-[#6B7280]"
                  }
                >
                  {inputRequest.length.toLocaleString()} /{" "}
                  {MAX_SOURCE_TEXT_LENGTH.toLocaleString()} chars
                </span>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    guardUnsavedAction(
                      "Clear workspace?",
                      "This clears the current request and results panel. Saved reviews remain accessible in Local History.",
                      "Clear Workspace",
                      () => {
                        abortControllerRef.current?.abort();
                        requestSeqRef.current += 1;
                        setIsAnalyzing(false);
                        setInputRequest("");
                        setAnalysis(null);
                        setBaselineWorkspace(null);
                        setActiveReviewId(null);
                        setErrorMsg(null);
                        setFocusedSpan(null);
                      }
                    )
                  }
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Clear</span>
                </Button>

                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => void runAnalysis()}
                  disabled={isAnalyzing || !inputRequest.trim() || isOverCharLimit}
                >
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isAnalyzing ? "Analyzing..." : "Analyze Request"}</span>
                </Button>
              </div>
            </div>

            <div aria-live="polite" className="space-y-2">
              {isOverCharLimit && (
                <ErrorBanner
                  tone="error"
                  message={`Input exceeds the ${MAX_SOURCE_TEXT_LENGTH.toLocaleString()}-character limit. Trim the message before analyzing.`}
                />
              )}
              {errorMsg && <ErrorBanner tone="error" message={errorMsg} />}
              {analysis?.backend_warning && (
                <ErrorBanner tone="warning" message={analysis.backend_warning} />
              )}
            </div>
          </section>

          {/* Screen 3: Honest Loading State */}
          {isAnalyzing && <LoadingAnalysis />}

          {/* Empty State when cleared */}
          {!isAnalyzing && !analysis && (
            <EmptyState
              title="Paste a project request to begin"
              description="Enter a client description above or choose one of the real examples to see confirmed deliverables, vague wording, conflicts, and client questions."
              action={
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    setInputRequest(PRESETS[0].text);
                    void runAnalysis(PRESETS[0].text);
                  }}
                >
                  Try Sample Agency Request
                </Button>
              }
            />
          )}

          {/* Screen 4: Analysis Results Dashboard */}
          {!isAnalyzing && analysis && (
            <>
              {/* Clean Horizontal Metrics & Clarity Strip */}
              <section
                aria-label="Analysis overview metrics"
                className="rounded-xl border border-[#E4E1DA] bg-white p-5 space-y-4"
              >
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 divide-y sm:divide-y-0 sm:divide-x divide-[#ECE9E2]">
                  <div className="pt-2 sm:pt-0 sm:pl-4 first:pt-0 first:pl-0">
                    <p className="text-xs font-medium text-[#047857]">Confirmed</p>
                    <p className="text-2xl font-mono font-semibold tabular-nums text-[#14171A] mt-0.5">
                      {scopeItems.length}
                    </p>
                  </div>
                  <div className="pt-2 sm:pt-0 sm:pl-4">
                    <p className="text-xs font-medium text-[#475569]">Excluded</p>
                    <p className="text-2xl font-mono font-semibold tabular-nums text-[#14171A] mt-0.5">
                      {excludedItems.length}
                    </p>
                  </div>
                  <div className="pt-2 sm:pt-0 sm:pl-4">
                    <p className="text-xs font-medium text-[#B45309]">Unclear</p>
                    <p className="text-2xl font-mono font-semibold tabular-nums text-[#14171A] mt-0.5">
                      {uniqueUnclearCount}
                    </p>
                  </div>
                  <div className="pt-2 sm:pt-0 sm:pl-4">
                    <p className="text-xs font-medium text-[#BE123C]">Contradictions</p>
                    <p className="text-2xl font-mono font-semibold tabular-nums text-[#14171A] mt-0.5">
                      {analysis.summary.contradictions}
                    </p>
                  </div>
                  <div className="pt-2 sm:pt-0 sm:pl-4">
                    <p className="text-xs font-medium text-[#4338CA]">Missing</p>
                    <p className="text-2xl font-mono font-semibold tabular-nums text-[#14171A] mt-0.5">
                      {analysis.summary.missing}
                    </p>
                  </div>
                  <div className="pt-2 sm:pt-0 sm:pl-4">
                    <p className="text-xs font-medium text-[#4B525C]">Questions</p>
                    <p className="text-2xl font-mono font-semibold tabular-nums text-[#14171A] mt-0.5">
                      {questionRows.length}
                    </p>
                  </div>
                </div>

                <div className="pt-4 border-t border-[#ECE9E2] grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                  <div className="md:col-span-5">
                    <ProgressBar
                      value={clarityScore}
                      label="Scope clarity (decided vs. open items)"
                    />
                  </div>
                  <div className="md:col-span-7 flex flex-wrap items-center md:justify-end gap-x-4 gap-y-1 text-xs text-[#6B7280]">
                    <span>
                      Language:{" "}
                      <span className="font-semibold text-[#0F766E]">
                        {analysis.language_label || "English"}
                      </span>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Engine:{" "}
                      <span className="font-mono text-[#14171A]">
                        {analysis.engine_source || "local-deterministic-engine"}
                      </span>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {unresolvedItems.length} open{" "}
                      {unresolvedItems.length === 1 ? "decision" : "decisions"}
                    </span>
                  </div>
                </div>
              </section>

              {/* Split Workspace: Evidence Explorer (Left) + Review Studio (Right) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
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
                </div>

                <div className="lg:col-span-7 space-y-4">
                  {/* Segmented Studio Navigation Tabs */}
                  <div
                    role="tablist"
                    aria-label="BriefReady review sections"
                    className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#EAE7DF] border border-[#E4E1DA]"
                  >
                    {(
                      [
                        { id: "findings", label: "Findings" },
                        { id: "brief", label: "Editable Brief" },
                        {
                          id: "questions",
                          label: `Client Questions (${questionRows.length})`,
                        },
                        { id: "json", label: "API Contract" },
                      ] as const
                    ).map((tab) => {
                      const active = activeTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          role="tab"
                          aria-selected={active}
                          type="button"
                          onClick={() => setActiveTab(tab.id)}
                          className={`flex-1 min-w-[115px] px-3 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                            active
                              ? "bg-white text-[#14171A] shadow-sm"
                              : "text-[#4B525C] hover:text-[#14171A]"
                          }`}
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>

                  {activeTab === "findings" && (
                    <FindingsPanel
                      analysis={analysis}
                      resolvedFindingIds={resolvedFindingIds}
                      onFocusSpan={setFocusedSpan}
                      onPromoteClarification={(text, label, resolvedId) => {
                        handlePromoteClarification(text, label, resolvedId);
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
                      objectives={briefObjectives}
                      onObjectivesChange={setBriefObjectives}
                      assumptions={briefAssumptions}
                      onAssumptionsChange={setBriefAssumptions}
                      scopeItems={scopeItems}
                      onUpdateScopeItems={setScopeItems}
                      excludedItems={excludedItems}
                      onUpdateExcludedItems={setExcludedItems}
                      unresolvedItems={unresolvedItems}
                      checklist={checklistRows}
                      onUpdateChecklist={setChecklistRows}
                      timeline={analysis.brief.timeline}
                      technicalConsiderations={
                        analysis.brief.technical_considerations
                      }
                      acceptanceCriteria={analysis.brief.acceptance_criteria}
                      hasEdits={hasEdits}
                      exportingFormat={exportingFormat}
                      onDownloadDocument={handleDownloadDocument}
                      onRequestReset={() => {
                        if (!baselineWorkspace) return;
                        setConfirmState({
                          open: true,
                          title: "Reset brief edits?",
                          message:
                            "This restores the brief, scope items, checklist, and questions back to the original analysis result.",
                          confirmLabel: "Reset Edits",
                          destructive: true,
                          onConfirm: () => {
                            setConfirmState(null);
                            applyWorkspaceState(baselineWorkspace, true);
                            pushToast("Brief restored to original analysis.", "info");
                          },
                        });
                      }}
                      onOpenExportModal={() => {
                        setExportError(null);
                        setShowExportModal(true);
                      }}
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
                      onToast={pushToast}
                    />
                  )}

                  {activeTab === "json" && (
                    <section className="rounded-xl border border-[#E4E1DA] bg-white overflow-hidden">
                      <div className="px-5 py-4 border-b border-[#E4E1DA] bg-[#F8F7F4]/70 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-semibold text-[#14171A]">
                            AnalysisResult JSON Contract
                          </h3>
                          <p className="text-xs text-[#6B7280]">
                            Schema matching{" "}
                            <code className="font-mono text-[#14171A]">
                              briefready_ai.pipeline.analyze_request()
                            </code>
                          </p>
                        </div>
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={async () => {
                            setJsonCopyError(null);
                            try {
                              await navigator.clipboard.writeText(
                                JSON.stringify(analysis, null, 2)
                              );
                              setCopiedJson(true);
                              pushToast("JSON contract copied to clipboard.", "success");
                              setTimeout(() => setCopiedJson(false), 2000);
                            } catch {
                              setJsonCopyError(
                                "Clipboard write was blocked by the browser."
                              );
                            }
                          }}
                        >
                          {copiedJson ? (
                            <Check className="w-3.5 h-3.5 text-[#34D399]" aria-hidden="true" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          <span>{copiedJson ? "Copied" : "Copy JSON"}</span>
                        </Button>
                      </div>

                      {jsonCopyError && (
                        <div className="px-5 pt-4">
                          <ErrorBanner tone="warning" message={jsonCopyError} />
                        </div>
                      )}

                      <pre className="p-5 text-xs font-mono text-[#14171A] bg-[#F8F7F4] overflow-x-auto max-h-[560px]">
                        {JSON.stringify(analysis, null, 2)}
                      </pre>
                    </section>
                  )}
                </div>
              </div>
            </>
          )}
        </main>
      )}

      {/* Local History Modal */}
      <Modal
        open={showHistoryModal}
        onClose={() => setShowHistoryModal(false)}
        title="Local Review History"
        description="Reviews and brief edits are saved only in this browser's localStorage and are never uploaded to a third-party database."
        maxWidthClass="max-w-2xl"
        footer={
          history.length > 0 ? (
            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                setShowHistoryModal(false);
                setConfirmState({
                  open: true,
                  title: "Clear all local history?",
                  message:
                    "This permanently deletes all saved reviews and brief edits from this browser.",
                  confirmLabel: "Clear All History",
                  destructive: true,
                  onConfirm: () => {
                    setConfirmState(null);
                    setHistory([]);
                    setActiveReviewId(null);
                    localStorage.removeItem(HISTORY_STORAGE_KEY);
                    localStorage.removeItem(LEGACY_HISTORY_STORAGE_KEY);
                    localStorage.removeItem(ACTIVE_REVIEW_STORAGE_KEY);
                    pushToast("Local review history cleared.", "info");
                  },
                });
              }}
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Clear All History</span>
            </Button>
          ) : undefined
        }
      >
        {history.length === 0 ? (
          <EmptyState
            title="No saved reviews yet"
            description="Run an analysis in the workspace to save it automatically in your browser history."
          />
        ) : (
          <div className="divide-y divide-[#ECE9E2]">
            {history.map((item) => {
              const uniqueUnclear = countUniqueUnclearFindings(item.analysis);
              const isActive = item.id === activeReviewId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setInputRequest(item.sourceRequest);
                    setAnalysis(item.analysis);
                    setActiveReviewId(item.id);
                    setFocusedSpan(null);
                    setErrorMsg(null);
                    const restored =
                      item.workspaceState ??
                      createInitialWorkspaceState(item.analysis);
                    applyWorkspaceState(restored, true);
                    setShowHistoryModal(false);
                    setView("workspace");
                    pushToast("Restored saved review from local history.", "info");
                  }}
                  className={`w-full text-left py-3.5 px-2 rounded-lg transition-colors flex flex-col gap-1 ${
                    isActive ? "bg-[#F0FDFA]" : "hover:bg-[#F8F7F4]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#14171A] truncate">
                      {item.workspaceState?.briefTitle &&
                      item.workspaceState.briefTitle !==
                        "Project Scope & Deliverables Brief"
                        ? `${item.workspaceState.briefTitle} — ${item.title}`
                        : item.title}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] text-[#6B7280] shrink-0">
                      <Clock className="w-3 h-3" aria-hidden="true" />
                      {new Date(item.updatedAt || item.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-xs font-mono tabular-nums text-[#4B525C]">
                    {item.workspaceState?.scopeItems.length ??
                      item.analysis.summary.confirmed}{" "}
                    confirmed · {uniqueUnclear} unclear ·{" "}
                    {item.analysis.summary.missing} missing
                    {(item.analysis.summary.excluded ?? 0) > 0
                      ? ` · ${item.analysis.summary.excluded} excluded`
                      : ""}
                  </p>
                </button>
              );
            })}
          </div>
        )}
      </Modal>

      {/* Screen 8: Export & Finalization Modal */}
      {analysis && (
        <ExportBriefModal
          open={showExportModal}
          onClose={() => {
            setExportError(null);
            setShowExportModal(false);
          }}
          title={briefTitle}
          markdown={exportedMarkdown}
          plainText={exportedPlainText}
          unresolvedCount={unresolvedItems.length}
          exportingFormat={exportingFormat}
          exportError={exportError}
          onDownloadDocument={handleDownloadDocument}
          onToast={pushToast}
        />
      )}

      {/* Confirmation Dialog */}
      {confirmState && (
        <ConfirmDialog
          open={confirmState.open}
          title={confirmState.title}
          message={confirmState.message}
          confirmLabel={confirmState.confirmLabel}
          destructive={confirmState.destructive}
          onConfirm={confirmState.onConfirm}
          onCancel={() => setConfirmState(null)}
        />
      )}

      {/* Non-blocking Toast Notifications */}
      <ToastRegion
        toasts={toasts}
        onDismiss={(id) =>
          setToasts((prev) => prev.filter((item) => item.id !== id))
        }
      />
    </div>
  );
}
