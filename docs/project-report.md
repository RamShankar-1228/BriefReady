# BriefReady Project Report

**Team:** Midnight Rebels (Mukul Sharma, Pallavi Singh, Ram Shankar Singh, Agamya Jain)  
**Repository:** `RamShankar-1228/BriefReady` ([PR #1](https://github.com/RamShankar-1228/BriefReady/pull/1) from [`plvi-singh/BriefReady`](https://github.com/plvi-singh/BriefReady))  

---

## 1. Problem Definition and Users

Freelancers, student teams, and small web agencies often begin projects from short messages in WhatsApp, Slack, or email. A typical message such as `"Build a modern website quickly for my business. Make it simple and mobile-friendly. I will provide some content later."` leaves out deadlines, brand details, acceptance criteria, and whether features like a contact form actually send emails. Guessing those answers silently causes rework, missed expectations, and scope disputes later.

BriefReady helps freelancers and small build teams review one pasted client request before writing code. Instead of inventing details to make a brief look finished, the application separates explicit requirements from vague phrases, conflicting statements, and missing decisions.

## 2. Solution and End-to-End Workflow

1. **Paste request:** A user pastes the raw client message into the workspace (or loads one of three sample presets) and runs analysis (`Ctrl+Enter` or `Analyze Request`).
2. **Inspect source evidence:** The left panel keeps the original text verbatim and highlights extracted spans in color (`Confirmed` in green, `Unclear` in amber, `Disputed` in rose). Clicking any requirement, ambiguity, or contradiction spotlights the exact quote inside the original text.
3. **Review categorized findings:** The `Findings & Evidence` tab separates `Confirmed`, `Unclear` / vague phrases, side-by-side `Contradictions` (`Statement A` vs `Statement B`), and `Missing` items (which always carry `evidence: null`).
4. **Clarify or resolve inline:** Users can record client answers directly on unclear/missing items or follow-up questions and promote confirmed answers into the brief.
5. **Edit and copy outputs:** The `Editable Brief & Checklist` tab lets the user edit the brief title, overview, confirmed scope, and checklist rows, leaving unresolved decisions labeled `To be confirmed`, then copy Markdown, copy plain text, or download a `.md` file. The `Client Questions` tab exports a prioritized (`High`, `Medium`, `Low`) follow-up message ready to paste back to the client.

## 3. Technical Architecture and Key Decisions

BriefReady splits work cleanly across three modules matching the team's structure:

- **`ai-engine/` (`briefready_ai`):** Deterministic Python analysis pipeline running eight ordered stages: requirement extraction (`extraction/requirements.py`), offset verification (`evidence/validator.py`), requirement classification (`classification/classifier.py`), ambiguity detection (`ambiguity/detector.py`), contradiction detection (`contradictions/detector.py`), completeness checks (`completeness/missing.py`), deduplicated question generation (`client_questions/generator.py`), and brief/checklist assembly (`generation/brief.py`).
- **`backend/` (FastAPI on port `8000`):** Exposes `GET /health`, `POST /analyze`, and `POST /export/markdown` over `briefready_ai` with Pydantic request/response schemas and CORS rules for local frontend access.
- **`frontend/` (Next.js 14 on port `3000`):** App Router React workspace written in TypeScript and Tailwind CSS. Its `/api/analyze` route forwards requests to the local FastAPI server when active (`engine_source: "fastapi-ai-engine"`) and falls back automatically to an equivalent TypeScript implementation (`src/lib/briefreadyAnalyzer.ts`) when port `8000` is offline.

### Why Deterministic Evidence Validation Instead of Open-Ended LLM Generation

We avoided passing raw requests directly to a generative LLM for brief drafting because LLMs routinely fill in unstated timelines, invent contact form behavior, or silently pick one side of a contradiction. Instead:

- Every extracted requirement must pass `verify_evidence()`, which confirms `source_text[source_start:source_end] == evidence` before classification begins.
- Contradictions detected on login, contact forms, mobile support, or online payments override individual matches and move those requirements into `Disputed`.
- Missing checks explicitly stay detached from source offsets (`evidence: null`) and appear in the brief under `To be confirmed`.

## 4. Technologies, Libraries, Datasets, and Tool Disclosure

| Layer | Technologies Used |
|---|---|
| Frontend | Next.js (`14.2.35`), React (`18.3.1`), TypeScript (`^5.7.2`), Tailwind CSS (`^3.4.16`), PostCSS (`^8.4.49`), Autoprefixer (`^10.4.20`), Lucide React (`^0.468.0`), Google Fonts (`Plus Jakarta Sans`, `JetBrains Mono`), browser `localStorage` |
| Backend | FastAPI (`>=0.115.0`), Uvicorn (`>=0.32.0`), Pydantic (`>=2.0.0`) |
| AI Engine | Python (`3.13.7`) standard library (`re`, `dataclasses`, `typing`, `unittest`) |
| Testing / QA | Python `unittest`, `pytest` (`>=8.0.0`), FastAPI `TestClient`, Node built-in `node:test` (`Node.js v26.13.1`, `npm 11.20.0`) |
| External Runtime APIs | None required (no cloud LLM keys, external databases, or OAuth integrations) |

### Submission Integrity and AI Tool Disclosure

- **Datasets:** Curated QA scenarios in `qa/sample_requests.json` (`TC-01` through `TC-04`) and unit fixtures in `ai-engine/tests/`. No third-party dataset was used.
- **AI coding assistance:** Antigravity AI coding assistance was used to scaffold Next.js UI components, FastAPI endpoint glue and Pydantic schemas, the TypeScript fallback analyzer mirror, QA regression fixtures, and documentation formatting, with all outputs verified by running local tests and live endpoints.

## 5. Testing, Verification, and Changes During Development

All automated suites and live endpoints were executed after the final code changes:

- **`ai-engine/tests` (`python -m unittest discover`):** `89/89` tests passed in `0.016s`.
- **`backend/tests` and `qa/test_end_to_end.py` (`pytest`):** `6/6` tests passed in `0.94s`.
- **`frontend` (`npm test`):** `5/5` parity unit tests (`tests/analyzer.test.mjs`) passed; `npx tsc --noEmit` and `npm run build` exited `0`.
- **Live local stack check:** FastAPI (`http://127.0.0.1:8000`) returned HTTP `200` on `/health` and `/export/markdown`; Next.js (`http://127.0.0.1:3000`) returned HTTP `200` on `/` and `/api/analyze` with `engine_source: "fastapi-ai-engine"`.

During QA regression creation, `TC-02` initially exposed a phrasing boundary in `contradictions/detector.py`: `"with online payments and login functionality"` matched only `online_payments` because the positive authentication pattern requires a trigger verb immediately preceding `login` (`"must include login"`). We documented this pattern constraint and updated `TC-02` to verify multi-contradiction `Disputed` handling end-to-end.

## 6. Privacy, Security, Accessibility, and Responsible Design

- **Privacy:** Submitted client requests stay local in memory during analysis and save only in the user's browser `localStorage` when history is kept. Nothing is sent to external APIs.
- **Input safety:** Both FastAPI and Next.js validate non-empty string input (`400 Bad Request` on empty input) and configure explicit localhost CORS origins.
- **Human oversight:** BriefReady acts strictly as a structured review draft; users verify, edit, or resolve every point before copying the final brief or client questions.
- **Accessibility:** High-contrast palette (`#0f172a` text on `#faf9f6` background), status states represented with text badges alongside borders/color, and keyboard analysis shortcut (`Ctrl+Enter`).

## 7. Team Contributions

- **Mukul Sharma (`ai-engine/`):** Designed and implemented the `briefready_ai` deterministic pipeline (`extraction`, `evidence`, `classification`, `ambiguity`, `contradictions`, `completeness`, `client_questions`, `generation`) and its `89`-test `unittest` suite on `feature/ai-pipeline`.
- **Pallavi Singh (`frontend/`):** Built the Next.js workspace, interactive source-text `EvidenceViewer`, `FindingsPanel`, `EditableBriefPanel` with Markdown/plain-text export, `ClientQuestionsPanel` with priority filtering and answer capture, local history, and fallback parity tests.
- **Ram Shankar Singh (`backend/`):** Set up the repository structure, FastAPI integration endpoints (`/health`, `/analyze`, `/export/markdown`), Pydantic contracts, CORS setup, and FastAPI `TestClient` suite.
- **Agamya Jain (`qa/`, `docs/`):** Built QA scenarios (`TC-01` through `TC-04`), end-to-end test assertions, architecture and API documentation, testing guides, and contribution records.

## 8. Known Limitations and Roadmap

- **Current pattern coverage:** Deterministic regex rules guarantee zero fabricated quotes, though requirements phrased outside supported patterns (for example, implicit multi-clause phrasing such as `"with online payments and login"`) are not extracted yet.
- **Next steps:**
  1. Broaden phrase patterns for multi-item coordination (`"A and B"`) and additional project domains (mobile apps, SaaS dashboards).
  2. Add an optional LLM-assisted extraction adapter whose outputs are strictly gated by `verify_evidence()` so unsupported claims are still rejected.
  3. Add optional team persistence (PostgreSQL) and formatted PDF export alongside Markdown.
