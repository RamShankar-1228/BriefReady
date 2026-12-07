# BriefReady

**From vague project requests to clear, actionable project briefs.**

BriefReady converts pasted client project descriptions into evidence-backed requirements (`Confirmed`, `Excluded`, `Unclear`, `Disputed`), missing-information flags, prioritized client follow-up questions, an editable project brief, and a deliverables checklist without inventing missing details.

## Team (Midnight Rebels)

- **Mukul Sharma**: AI pipeline and requirement analysis (`ai-engine/`)
- **Pallavi Singh**: UI/UX design and Next.js frontend (`frontend/`)
- **Ram Shankar Singh**: FastAPI backend, integration, security, and CI/CD (`backend/`, `.github/`)
- **Agamya Jain**: QA scenarios, parity fixtures, tests, and documentation (`qa/`, `docs/`)

## Project structure

- `ai-engine/` : Deterministic requirement extraction (13 domains), clause-level negation (`Excluded`), offset validation (`verify_evidence`), ambiguity detection, phase-aware contradiction detection, context-justified missing-information checks, prioritized question deduplication, and structured brief synthesis (`briefready_ai`).
- `backend/` : FastAPI API (`GET /health`, `POST /analyze`, `POST /export/markdown`) with Pydantic validation, payload size limits, CORS hardening, and safe error handling.
- `frontend/` : Next.js 14 App Router workspace with verbatim clickable evidence highlighting (`Confirmed`, `Excluded`, `Unclear`, `Disputed`), inline clarification promotion, editable brief & checklist, Markdown/plain-text export, persistent browser workspace history, and a parity-verified TypeScript analyzer fallback (`src/lib/briefreadyAnalyzer.ts`).
- `qa/` : Shared regression fixtures (`sample_requests.json`, `TC-01` through `TC-08`), FastAPI end-to-end tests (`test_end_to_end.py`), and stdlib contract checks (`test_contracts_stdlib.py`).
- `docs/` : Architecture, API contract, test report, team contributions, and project report.
- `.github/workflows/ci.yml` : GitHub Actions CI running Python AI tests, backend `pytest` suite, frontend/parity tests, TypeScript typecheck, and Next.js production build.

## Environment variables

Copy `.env.example` as needed (no external API keys or secrets are required):

| Variable | Default | Purpose |
|---|---|---|
| `BRIEFREADY_BACKEND_URL` | *(empty — uses built-in TS engine)* | Optional FastAPI base URL (e.g. `http://127.0.0.1:8000`) for `/api/analyze` forwarding |
| `BRIEFREADY_CORS_ORIGINS` | `http://localhost:3000,http://127.0.0.1:3000` | Comma-separated allowed frontend origins for FastAPI CORS |
| `BRIEFREADY_MAX_BODY_BYTES` | `131072` (128 KB) | Maximum HTTP payload size accepted by FastAPI |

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

### Option 2: Standalone Next.js mode (built-in parity TypeScript engine)

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser. When `BRIEFREADY_BACKEND_URL` is configured, `/api/analyze` delegates to FastAPI (`engine_source: "fastapi-ai-engine"`) and surfaces a visible warning banner if the backend is unavailable and falls back to the local TypeScript engine (`engine_source: "local-deterministic-engine"`).

## Running all tests

```bash
# 1. Python AI engine unit suite (104 tests)
PYTHONPATH=ai-engine python3 -m unittest discover -s ai-engine/tests -v

# 2. Stdlib QA & backend service contract checks (3 tests)
python3 -m unittest discover -s qa -p "test_contracts_*.py" -v

# 3. FastAPI backend & QA end-to-end tests (requires backend/requirements.txt)
python3 -m pytest backend/tests qa/test_end_to_end.py -v

# 4. Frontend analyzer, workspace, and Python/TS parity tests (14 tests)
npm test

# 5. TypeScript check and Next.js production build
npm run lint
npm run build
```
