# BriefReady architecture

## Problem overview

Freelancers and small product teams frequently start builds from short chat messages or emails ("Build a modern website quickly for my business"). Important decisions such as page count, login behavior, payment handling, deadline, exclusions, content ownership, and acceptance criteria are often ambiguous, contradictory, or left out. BriefReady separates what the client explicitly requested or ruled out from what needs clarification before work begins.

## Component flow

1. **Frontend (`frontend/`)**: Next.js 14 (TypeScript, Tailwind CSS) renders a responsive two-column workspace:
   - **Left sticky evidence viewer (`EvidenceViewer.tsx`)**: Preserves the original request verbatim with keyboard-accessible, color-coded character spans (`Confirmed`, `Excluded`, `Unclear`, `Disputed`) and status filters.
   - **Right four-tab review studio**:
     - `Findings & Evidence` (`FindingsPanel.tsx`): Categorizes contradictions/disputed items, confirmed scope, explicitly excluded scope, deduplicated unclear/vague wording, and missing decisions with inline clarification promotion.
     - `Editable Brief & Checklist` (`EditableBriefPanel.tsx`): Editable title, overview, confirmed scope, excluded scope, timeline/technical summary, unresolved `To be confirmed` list, interactive checklist, and sanitized Markdown/plain-text export.
     - `Client Questions` (`ClientQuestionsPanel.tsx`): Prioritized (`High`, `Medium`, `Low`) follow-up questions with evidence links, answer capture, and client-ready copy export.
     - `Contract JSON`: Inspect and copy the raw `AnalysisResult` payload.
   - **State & Persistence (`lib/workspaceState.ts`)**: Uses `AbortController` + monotonic request sequencing to eliminate stale responses, deduplicates unclear spans for accurate metrics/clarity scores, and persists full workspace edits (title, scope, exclusions, checklist `done` state, answers) in browser `localStorage`.
2. **Backend API (`backend/`)**: FastAPI validates incoming requests (max 50,000 characters, max 128 KB HTTP body), configures origin-safe CORS, invokes `briefready_ai.pipeline.analyze_request`, attaches character offsets across both top-level and nested brief requirements, sanitizes Markdown export titles, and shields internal exceptions behind a safe `500` handler.
3. **AI engine (`ai-engine/briefready_ai/`)** and **TypeScript Parity Mirror (`frontend/src/lib/briefreadyAnalyzer.ts`)**: Both run an identical deterministic eight-stage pipeline verified by automated cross-language parity tests:
   - `extraction/requirements.py`: Extracts candidate phrases across 13 categories (`deliverable`, `platform`, `feature`, `user_role`, `integration`, `database`, `security`, `performance`, `accessibility`, `design_constraint`, `timeline`, `content_dependency`, `budget`) with longest-span deduplication and exact `[source_start, source_end]` offsets.
   - `evidence/validator.py`: Independently asserts every candidate ID, category, offset, and exact slice match before classification.
   - `classification/classifier.py`: Detects clause-level prefix, coordinated, and trailing negations (`Excluded`), subjective terms (`Unclear`), and explicit requirements (`Confirmed`), preserving `source_start` and `source_end`.
   - `ambiguity/detector.py`: Flags subjective adjectives (`modern`, `simple`, `quickly`, `fast`, `secure`, `affordable`, `professional`, `user-friendly`, `scalable`, `easy to use`, `minimalist`, `robust`, `intuitive`, `seamless`) with aligned clarification questions for clean deduplication.
   - `contradictions/detector.py`: Detects conflicts across authentication, contact forms, mobile support, online payments, admin dashboards, and booking systems with negation guards and explicit project-phase awareness (e.g., Phase 1 vs. Phase 2 is treated as phased scope, not a contradiction).
   - `completeness/missing.py`: Checks core completeness (`timeline` including day-first/ISO/quarter dates, `business_context`, `content_dependency`, `acceptance_criteria`, `feature_clarification`) plus context-justified domain checks (`budget`, `platform`, `required_features`, `target_audience`, `design_references`, `integrations`, `security`, `maintenance`) without fabricating quotes (`evidence: null`).
   - `client_questions/generator.py`: Merges and deduplicates follow-up questions by normalized text, assigning `High`, `Medium`, or `Low` priority.
   - `generation/brief.py`: Separates `confirmed_requirements`, `excluded_requirements`, `unclear_requirements`, and `disputed_requirements`, populates structured brief sections (`goals`, `target_users`, `technical_considerations`, `dependencies`, `timeline`, `open_questions`, `acceptance_criteria`), and emits the verification checklist.

## Completed vs. Planned Features

### Completed
- Deterministic 13-domain requirement extraction with strict offset verification.
- Clause-level negative requirement detection (`Excluded` scope).
- Project-phase-aware contradiction detection (Phase 1 / MVP vs. Phase 2 / v2).
- Context-justified missing-information checks and deduplicated prioritized client questions.
- Full Python/TypeScript analyzer parity verified by automated cross-language tests.
- Hardened FastAPI API (`GET /health`, `POST /analyze`, `POST /export/markdown`) with input limits and safe error handling.
- Accessible Next.js workspace with race-condition-safe requests, full edit persistence in browser history, and sanitized Markdown export.
- GitHub Actions CI pipeline (`.github/workflows/ci.yml`).

### Planned (Not Yet Implemented)
- Optional LLM-assisted extraction adapter gated by `verify_evidence()` for phrasing outside deterministic patterns.
- Multi-user server-side persistence (PostgreSQL/Cloud SQL) and shareable brief links.
- Formatted PDF / DOCX export alongside Markdown and plain text.
