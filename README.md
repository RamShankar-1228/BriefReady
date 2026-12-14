# BriefReady

**From vague project requests to clear, actionable project briefs — in English, Hindi, Hinglish, and mixed Hindi-English.**

BriefReady converts pasted client project descriptions into evidence-backed requirements (`Confirmed`, `Excluded`, `Unclear`, `Disputed`), missing-information flags, localized prioritized client follow-up questions, an editable project brief, a verification checklist, and downloadable **PDF**, editable **Word (.docx)**, **Markdown**, and **Plain Text** exports — without inventing missing details or relying on external LLM APIs.

## Team (Midnight Rebels)

- **Mukul Sharma**: AI pipeline and requirement analysis (`ai-engine/`)
- **Pallavi Singh**: UI/UX design and Next.js frontend (`frontend/`)
- **Ram Shankar Singh**: FastAPI backend, integration, security, and CI/CD (`backend/`, `.github/`)
- **Agamya Jain**: QA scenarios, parity fixtures, tests, and documentation (`qa/`, `docs/`)

## Project structure

- `ai-engine/` : Deterministic multilingual requirement analysis (`briefready_ai`) supporting **English**, **Hindi (Devanagari)**, **Hinglish**, and **Mixed Hindi-English** with automatic language detection, Devanagari danda (`।`/`॥`) segmentation, 13 domain patterns, compound deliverables, grammatical actor-capability extraction, prefix & SOV trailing negation (`Excluded`), conditional/optional scope classification (`Unclear`), offset validation (`verify_evidence`), ambiguity detection, phase-aware contradiction detection, completeness checks, localized question generation, and structured brief synthesis.
- `backend/` : FastAPI API v1.2.0 (`GET /health`, `POST /analyze`, `POST /export/markdown`, `POST /export/pdf`, `POST /export/docx`) with Pydantic validation, streamed body limits (128 KB for `/analyze`, 512 KB for document exports), per-IP rate limiting (`429`), CORS hardening, API security headers, ReportLab Unicode/Devanagari PDF generation, and `python-docx` editable DOCX generation.
- `frontend/` : Next.js 14 App Router application with Landing Page, Multilingual Workspace (English, Hindi & Hinglish presets + detected language indicator + refresh persistence), Evidence Explorer, Findings, Client Questions, Editable Brief with **Download PDF** / **Download DOCX** / **Review & Export**, SSRF-hardened `/api/analyze`, `/api/export/pdf` (PDFKit + bundled `NotoSans` & `NotoSansDevanagari` TrueType fonts), `/api/export/docx` (`docx` OOXML), and a 1:1 parity-verified TypeScript analyzer fallback (`src/lib/briefreadyAnalyzer.ts`).
- `qa/` : Shared regression fixtures (`sample_requests.json`, `TC-01` through `TC-18` across English, Hindi, Hinglish, Mixed, phased roadmaps, and conditional clauses), FastAPI end-to-end tests (`test_end_to_end.py`), and stdlib contract checks (`test_contracts_stdlib.py`).
- `docs/` : Architecture, API contract, testing report, team contributions, security docs, and UI/UX design system docs.
- `render.yaml` : Render Blueprint defining both the FastAPI backend web service and Next.js frontend web service.
- `.github/workflows/ci.yml` : Least-privilege GitHub Actions CI running Python AI tests, backend `pytest` suite, frontend/parity/export/security tests, TypeScript typecheck, and Next.js build.

## Environment variables

Copy `.env.example` as needed (no external API keys or secrets are required):

| Variable | Default | Purpose |
|---|---|---|
| `BRIEFREADY_BACKEND_URL` | *(empty — uses built-in TS engine & local PDF/DOCX generator)* | Optional FastAPI base URL (e.g. `http://127.0.0.1:8000`) for `/api/analyze`, `/api/export/pdf`, and `/api/export/docx` |
| `BRIEFREADY_CORS_ORIGINS` | `http://localhost:3000,http://127.0.0.1:3000` | Comma-separated allowed frontend origins for FastAPI CORS |
| `BRIEFREADY_MAX_BODY_BYTES` | `131072` (128 KB) | Maximum HTTP payload size accepted by FastAPI `/analyze` |
| `BRIEFREADY_RATE_LIMIT_PER_MINUTE` | `60` | Sliding-window per-IP request limit on `POST` endpoints (`0` disables) |
| `BRIEFREADY_ENABLE_DOCS` | `true` | Enable/disable FastAPI `/docs`, `/redoc`, and `/openapi.json` (set `false` in production) |

## Running locally

### Option 1: Full stack (FastAPI backend + Next.js frontend)

1. Start the FastAPI backend on port `8000`:

```bash
pip install -r backend/requirements.txt
PYTHONPATH=backend:ai-engine python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

2. Start the Next.js frontend on port `3000` (pointing to the backend):

```bash
npm install
BRIEFREADY_BACKEND_URL=http://127.0.0.1:8000 npm run dev
```

### Option 2: Standalone Next.js mode (built-in parity TypeScript engine + PDF/DOCX export)

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser. When `BRIEFREADY_BACKEND_URL` is configured, `/api/analyze`, `/api/export/pdf`, and `/api/export/docx` delegate to FastAPI and fall back gracefully to the local TypeScript engine and local Node PDFKit/`docx` generators if the backend is unreachable.

## Deploying on Render

Use `render.yaml` (Render Blueprint) or configure two Web Services pointing to this repository:

1. **Backend (`briefready-backend`)**: Python runtime, Build: `pip install -r backend/requirements.txt`, Start: `PYTHONPATH=backend:ai-engine uvicorn app.main:app --host 0.0.0.0 --port $PORT`, Env: `BRIEFREADY_CORS_ORIGINS=https://briefready-frontend-htek.onrender.com`, `BRIEFREADY_ENABLE_DOCS=false`.
2. **Frontend (`briefready-frontend`)**: Node runtime, Build: `npm install && npm run build`, Start: `npm run start`, Env: `BRIEFREADY_BACKEND_URL=https://<your-backend-service>.onrender.com` (optional; standalone Next.js mode also works with zero external backend).

## Running all tests

```bash
# 1. Python AI engine unit, Hindi/Hinglish & security suite (125 tests)
PYTHONPATH=ai-engine python3 -m unittest discover -s ai-engine/tests -v

# 2. Stdlib QA & backend service contract checks (4 tests across TC-01..TC-18)
python3 -m unittest discover -s qa -p "test_contracts_*.py" -v

# 3. FastAPI backend & QA end-to-end tests (17 tests; requires backend/requirements.txt)
python3 -m pytest backend/tests qa/test_end_to_end.py -v

# 4. Frontend analyzer, workspace, PDF/DOCX export, security & Python/TS parity tests (27 tests)
npm test

# 5. TypeScript check and Next.js production build
npm run lint
npm run build
```
