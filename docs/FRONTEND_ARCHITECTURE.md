# BriefReady Frontend Architecture

## 1. Framework & Directory Structure

BriefReady's frontend is a Next.js 14 (App Router) + React 18 + TypeScript + Tailwind CSS application under `frontend/`:

```text
frontend/
├── next.config.mjs                    # Security headers, CSP, poweredByHeader: false, images.unoptimized
├── src/
│   ├── app/
│   │   ├── layout.tsx                 # Fonts (Fraunces, Plus Jakarta Sans, JetBrains Mono) + metadata
│   │   ├── globals.css                # Design tokens, focus-visible, reduced-motion, tabular-nums
│   │   ├── page.tsx                   # Entry page rendering BriefReadyApp
│   │   └── api/analyze/route.ts       # Hardened API proxy (SSRF guard, rate limit, body limit) + TS fallback
│   ├── components/
│   │   ├── BriefReadyApp.tsx          # Top-level 8-screen shell, state orchestration, history, guards
│   │   ├── LandingView.tsx            # Screen 1: Editorial landing page (live analyzer demo + 3 examples)
│   │   ├── EvidenceViewer.tsx         # Screen 5: Source highlighting + Active Span Inspector
│   │   ├── FindingsPanel.tsx          # Screen 4: Confirmed, Excluded, Unclear, Disputed & Missing accordions
│   │   ├── ClientQuestionsPanel.tsx   # Screen 6: Prioritized follow-up questions & answer capture
│   │   ├── EditableBriefPanel.tsx     # Screen 7: Structured brief editor & deliverables checklist
│   │   ├── ExportBriefModal.tsx       # Screen 8: Markdown preview, unresolved check, copy & download
│   │   └── ui/                        # Reusable primitives (Button, Modal, Toast, Accordion, LoadingAnalysis)
│   ├── lib/
│   │   ├── briefreadyAnalyzer.ts      # Deterministic TS analyzer (100% parity with Python briefready_ai)
│   │   ├── backendProxy.ts            # Pure SSRF URL validator & upstream AnalysisResult schema validator
│   │   └── workspaceState.ts          # Clarity score, localStorage history, dirty-state check, sanitized Markdown export
│   └── types/briefready.ts            # Shared TypeScript interfaces matching docs/api-contract.md
└── tests/
    ├── analyzer.test.mjs              # Analyzer unit tests + Python/TS parity across all QA fixtures
    ├── workspace.test.mjs             # Clarity score, history persistence, sanitized Markdown export tests
    └── security.test.mjs              # SSRF guard, schema validation, ReDoS, sink scan & header config tests
```

---

## 2. Complete 8-Screen User Journey

1. **Screen 1 — Editorial Landing Page (`LandingView.tsx`):** Live evidence-highlighted hero powered by `analyzeRequest()`, 3-step pipeline explanation, asymmetric capabilities grid, and interactive Before → After selector across 3 real scenarios.
2. **Screen 2 — Create Project Workspace (`BriefReadyApp.tsx`):** Clean textarea with `50,000`-character counter, inline empty/oversized validation, 5 sample scenario presets, and clear/load actions.
3. **Screen 3 — Honest Analysis Experience (`LoadingAnalysis.tsx`):** Displays the 6 deterministic pipeline steps while `POST /api/analyze` executes with `AbortController` cancellation and monotonic `requestSeqRef` stale-response protection.
4. **Screen 4 — Analysis Results Dashboard (`BriefReadyApp.tsx` + `FindingsPanel.tsx`):** Top tabular-nums Summary Bar (Clarity Score, Confirmed, Unclear, Disputed, Missing, Questions) and tabbed workspace navigation with collapsible findings accordions.
5. **Screen 5 — Evidence Explorer (`EvidenceViewer.tsx`):** Original request preserved verbatim with flat segmented status filters, clickable/keyboard-focusable highlights, and an Active Span Inspector showing `[start–end]` character offsets and reasoning.
6. **Screen 6 — Client Questions (`ClientQuestionsPanel.tsx`):** Prioritized clarification questions linked back to exact evidence spans, answer input with answered status, custom question creation, and one-click copy of formatted client messages.
7. **Screen 7 — Editable Project Brief (`EditableBriefPanel.tsx`):** Editable sections for Title, Overview, Objectives, Confirmed Scope, Excluded Scope, Timeline & Acceptance, Technical Notes, Unresolved Decisions, Assumptions & Next Steps, and interactive Deliverables Checklist.
8. **Screen 8 — Export & Finalization (`ExportBriefModal.tsx`):** Exact sanitized Markdown preview, unresolved `To be confirmed` count banner, Copy Markdown, Copy Plain Text, and Download `.md`.

---

## 3. State Management, Data Flow & Safety

- **Request Lifecycle:** Submitting text calls `POST /api/analyze` using an `AbortController` and a monotonic sequence counter (`requestSeqRef`) so out-of-order responses can never overwrite newer analyses.
- **Unsaved-Edits Guard:** `hasWorkspaceEdits()` compares the editable draft against the baseline generated brief; leaving the page triggers `beforeunload`, and switching scenarios or resetting edits prompts an accessible `ConfirmDialog`.
- **Browser Persistence:** Recent analyses (including brief edits, checklist state, and recorded answers) are stored locally in `window.localStorage` under a bounded entry list (`MAX_HISTORY_ITEMS`) with individual and Clear All deletion controls.
- **Backend Proxy vs. Local Engine:** `/api/analyze` validates `BRIEFREADY_BACKEND_URL` via `parseConfiguredBackendUrl()` and falls back gracefully to `analyzeRequest()` in TypeScript when no FastAPI backend is configured or reachable, guaranteeing zero downtime in standalone frontend previews.
