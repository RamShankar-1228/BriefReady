# BriefReady architecture

## Problem overview

Freelancers and small product teams frequently start builds from short chat messages or emails ("Build a modern website quickly for my business"). Important decisions such as page count, login behavior, payment handling, deadline, exclusions, content ownership, and acceptance criteria are often ambiguous, contradictory, or left out. BriefReady separates what the client explicitly requested or ruled out from what needs clarification before work begins.

## Component flow

1. **Frontend (`frontend/`)**: Next.js 14 (TypeScript, Tailwind CSS) renders an editorial 8-screen application:
   - **Landing Page (`LandingView.tsx`)**: Live `analyzeRequest()`-powered hero preview, 3-step workflow, capabilities overview, and interactive 3-scenario Before → After selector.
   - **Evidence Explorer (`EvidenceViewer.tsx`)**: Preserves the original request verbatim with keyboard-accessible, color-coded character spans (`Confirmed`, `Excluded`, `Unclear`, `Disputed`), segmented filters, and an Active Span Inspector showing `[start–end]` offsets and reasoning.
   - **Workspace Tabs (`FindingsPanel.tsx`, `ClientQuestionsPanel.tsx`, `EditableBriefPanel.tsx`, `ExportBriefModal.tsx`)**: Collapsible hairline findings accordions, localized prioritized client questions with answer capture, full brief & checklist editor (Objectives, Confirmed/Excluded Scope, Timeline, Technical Notes, Assumptions), visible **Download PDF** and **Download DOCX** triggers exporting the latest edited workspace state, and a sanitized Markdown/plain-text Export Modal with unresolved-item checks.
   - **Hardened Proxy, Document Export & State (`app/api/analyze/route.ts`, `app/api/export/pdf/route.ts`, `app/api/export/docx/route.ts`, `lib/documentExport.ts`, `lib/backendProxy.ts`, `lib/workspaceState.ts`)**: Validates `BRIEFREADY_BACKEND_URL` against SSRF targets, generates real binary PDFs (PDFKit with bundled `NotoSans` + `NotoSansDevanagari` TrueType fonts for clean English/Hindi/Hinglish rendering) and editable OOXML Word documents (`docx`), enforces payload size & rate limits, uses `AbortController` + monotonic request sequencing, guards unsaved edits, and restores active workspace edits across browser refresh via `localStorage`.
2. **Backend API (`backend/`)**: FastAPI v1.2.0 validates incoming requests (max `50,000` characters, streamed `128 KB` limit on `/analyze` and `512 KB` limit on document exports), enforces per-IP sliding-window rate limits (`429`), configures origin-safe CORS and API security headers, invokes `briefready_ai.pipeline.analyze_request`, exposes `POST /export/pdf` (ReportLab + Unicode Devanagari TTFs) and `POST /export/docx` (`python-docx`), neutralizes HTML/unsafe URIs in `/export/markdown`, and shields internal exceptions behind a safe `500` handler.
3. **AI engine (`ai-engine/briefready_ai/`)** and **TypeScript Parity Mirror (`frontend/src/lib/briefreadyAnalyzer.ts`)**: Both run an identical linear-time deterministic pipeline verified by automated cross-language parity tests across all 18 QA fixtures (`TC-01`–`TC-18`):
   - `language.py`: Deterministic language detection (`en`, `hi`, `hinglish`, `mixed`), human-readable labels, Devanagari token boundaries (`DEV_WB_L`/`DEV_WB_R`), and localized clarification question templates.
   - `extraction/requirements.py`: Combines 13 multilingual static domain patterns (English, Hindi Devanagari, and Hinglish), general compound deliverable noun-phrase extraction, and grammatical actor-capability extraction with Devanagari danda (`।`/`॥`) segmentation and exact `[source_start, source_end]` offsets.
   - `evidence/validator.py`: Independently asserts every candidate ID, category, offset, and exact slice match before classification.
   - `classification/classifier.py`: Detects clause-level prefix, coordinated (`and`/`or`/`nor`/`aur`/`ya`), and SOV trailing negations (`nahi chahiye`, `नहीं चाहिए`, `mat banao`) as `Excluded`, conditional/optional clauses (`optional if budget allows`, `agar budget ho`) and subjective terms as `Unclear`, and explicit requirements as `Confirmed`.
   - `ambiguity/detector.py`: Flags subjective adjectives across English, Hindi, and Hinglish with localized clarification questions.
   - `contradictions/detector.py`: Detects conflicts across authentication, contact forms, mobile support, online payments, admin dashboards, and booking systems in English, Hindi, and Hinglish with prefix & SOV trailing negation guards, bounded amplification caps (`25` per category), conditional-statement guards, and multilingual project-phase awareness (`Phase 1 vs Phase 2`, `abhi vs baad mein`, `पहले चरण vs बाद में`).
   - `completeness/missing.py`: Checks core and context-justified missing decisions across English, Hindi, and Hinglish (including `₹`/lakh/हजार/रुपये budgets and Hindi/Hinglish deadlines) without fabricating quotes (`evidence: null`).
   - `client_questions/generator.py`: Merges and deduplicates localized follow-up questions with Unicode-safe Devanagari normalization (`[^\w\u0900-\u097F]+`), assigning `High`, `Medium`, or `Low` priority.
   - `generation/brief.py`: Separates `confirmed_requirements`, `excluded_requirements`, `unclear_requirements`, and `disputed_requirements`, populates structured brief sections, and emits the verification checklist.

## Completed vs. Planned Features

### Completed
- Multilingual deterministic requirement analysis supporting **English**, **Hindi (Devanagari)**, **Hinglish**, and **Mixed Hindi-English** with automatic language detection and localized clarification questions.
- General three-layer deterministic requirement extraction (13 domains + compound deliverables + grammatical actor-capability clauses) with strict offset verification and ReDoS hardening.
- Clause-level prefix, coordinated, and SOV trailing negative requirement & permission detection (`Excluded` scope) plus conditional/optional requirement classification (`Unclear`).
- Project-phase-aware contradiction detection across English, Hindi, and Hinglish (`Phase 1` vs. `Phase 2`, `abhi` vs. `baad mein`).
- Full Python/TypeScript analyzer parity verified by automated cross-language tests across `TC-01`–`TC-18`.
- Real binary **PDF** (Unicode/Devanagari embedded `NotoSans` + `NotoSansDevanagari` TTFs) and editable **DOCX** (OOXML headings, tables, verbatim quotes, checklist states, and recorded client answers) export on both FastAPI (`reportlab`, `python-docx`) and standalone Next.js (`pdfkit`, `docx`).
- Accessible Next.js application with SSRF-guarded proxies, CSP security headers, unsaved-edits guards, and browser refresh workspace persistence.
- Render deployment Blueprint (`render.yaml`) and least-privilege GitHub Actions CI pipeline (`.github/workflows/ci.yml`).

### Planned (Not Yet Implemented)
- Optional server-side multi-user persistence and shareable brief links.
- Team collaboration comments and versioned brief diff history.
