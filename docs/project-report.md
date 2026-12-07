# BriefReady Project Report

**Team:** Midnight Rebels (Mukul Sharma, Pallavi Singh, Ram Shankar Singh, Agamya Jain)  
**Repository:** `RamShankar-1228/BriefReady`

---

## 1. Problem Definition and Users

Freelancers, student teams, and small web agencies frequently begin projects from short messages in WhatsApp, Slack, or email. A typical message leaves out deadlines, brand details, acceptance criteria, budget, exclusions, and whether requested sections require dynamic behavior. Guessing those details silently leads to rework, missed expectations, and scope disputes.

BriefReady helps freelancers and small product teams review one pasted client request before writing code. Instead of inventing details to make a brief look finished, the application separates explicit requirements (`Confirmed`) and explicit exclusions (`Excluded`) from vague wording (`Unclear`), conflicting statements (`Disputed`), and absent decisions (`Missing`).

## 2. End-to-End Workflow

1. **Paste request:** Paste the raw client message into the workspace (or load one of four sample presets) and analyze (`Ctrl+Enter` or `Analyze Request`).
2. **Inspect verbatim evidence:** The sticky left panel preserves the original text verbatim and highlights extracted spans (`Confirmed`, `Excluded`, `Unclear`, `Disputed`) with clickable and keyboard-accessible focus.
3. **Review categorized findings:** `Findings & Evidence` separates contradictions (`Statement A` vs. `Statement B`), confirmed requirements, explicitly excluded scope, deduplicated unclear/vague terms, and missing decisions (`evidence: null`).
4. **Resolve & edit inline:** Record client answers directly on findings or prioritized questions, promote confirmed clarifications into the brief, edit brief sections and checklist checkboxes, and automatically preserve all edits in browser history.
5. **Export outputs:** Copy sanitized Markdown, copy plain text, download `.md`, or copy a prioritized client follow-up message.

## 3. Architecture & Key Engineering Improvements

- **AI Engine (`ai-engine/briefready_ai/`):** Eight deterministic stages supporting 13 requirement domains, clause-level negation (`Excluded`), project-phase-aware contradiction detection (e.g., Phase 1 vs. Phase 2 is treated as phased scope), day-first/ISO/quarter deadline parsing, context-justified completeness checks, deduplicated question ranking, and structured brief synthesis.
- **Backend (`backend/`):** Hardened FastAPI API (`GET /health`, `POST /analyze`, `POST /export/markdown`) enforcing a 50,000-character input limit, 128 KB body size middleware (`413`), origin-safe CORS, sanitized Markdown titles, offset enrichment on nested brief items, and a safe `500` exception handler.
- **Frontend (`frontend/`):** Next.js 14 App Router workspace with `AbortController` + request sequence guards against race conditions, deduplicated unclear metrics and accurate clarity scoring, complete `workspaceState` persistence in `localStorage`, visible backend fallback warnings (no silent failures), zero `window.alert` calls, and keyboard/ARIA accessibility.
- **Python / TypeScript Parity:** Shared fixtures in `qa/sample_requests.json` (`TC-01` through `TC-08`) are executed against both Python `briefready_ai` and `frontend/src/lib/briefreadyAnalyzer.ts` in automated parity tests.

## 4. Verification Summary

- **Python AI engine (`unittest`):** `104/104` tests pass.
- **QA & backend service stdlib contracts (`unittest`):** `3/3` tests pass across all 8 shared fixtures (`TC-01`–`TC-08`).
- **Frontend analyzer, workspace state & Python/TS parity (`npm test`):** `14/14` tests pass.
- **TypeScript check (`npm run lint`) & production build (`npm run build`):** Succeed cleanly.
- **FastAPI `pytest` suite (`backend/tests/test_api.py`, `qa/test_end_to_end.py`):** Configured in `.github/workflows/ci.yml` with `httpx` added to `backend/requirements.txt` for full CI and local Python verification.

## 5. Known Limitations & Planned Roadmap

- **Current limitations:** Deterministic pattern matching guarantees zero hallucinated quotes, though highly idiomatic or domain-unusual phrasing outside the 13 supported categories may still require manual addition in the editable brief. Astral Unicode characters (such as 4-byte emoji) use code-point offsets in Python and UTF-16 code-unit offsets in JavaScript, though each runtime slices its own offsets verbatim.
- **Planned next steps:**
  1. Optional LLM extraction adapter strictly gated by `verify_evidence()`.
  2. Shared team persistence via PostgreSQL/Cloud SQL and shareable brief URLs.
  3. PDF export alongside Markdown and plain text.
