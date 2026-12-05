# BriefReady

BriefReady converts a pasted client project request into an editable brief, a deliverables checklist, and a prioritized list of client questions without inventing missing details.

## Team (Midnight Rebels)

- Mukul Sharma: AI pipeline and requirement analysis (`ai-engine/`)
- Pallavi Singh: UI design and Next.js frontend (`frontend/`)
- Ram Shankar Singh: FastAPI backend integration (`backend/`)
- Agamya Jain: QA scenarios, tests, and documentation (`qa/`, `docs/`)

## Project structure

- `ai-engine/` : Deterministic requirement extraction, evidence validation, ambiguity/contradiction detection, and brief synthesis (`briefready_ai`).
- `backend/` : FastAPI server exposing `/health`, `/analyze`, and `/export/markdown` over `briefready_ai`.
- `frontend/` : Next.js App Router interface with verbatim evidence highlighting, inline clarification editing, Markdown export, and local browser history.
- `qa/` : Regression fixtures (`sample_requests.json`) and end-to-end tests.
- `docs/` : System architecture, API contract, test records, and team contribution notes.

## Running locally

### 1. Start the FastAPI backend (port 8000)

```powershell
cd backend
pip install -r requirements.txt
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

### 2. Start the Next.js frontend (port 3000)

```powershell
cd frontend
npm install
npm run build
npm run start
```

Open `http://localhost:3000` in your browser. When the FastAPI server is running on port `8000`, `/api/analyze` delegates to it; when port `8000` is offline, the frontend falls back to its local TypeScript mirror (`src/lib/briefreadyAnalyzer.ts`) so the demo still works standalone.

## Running all tests

```powershell
# Python AI engine unit suite (89 tests)
$env:PYTHONPATH = "$PWD\ai-engine"
python -m unittest discover -s ai-engine/tests -v

# FastAPI backend and QA integration suites
python -m pytest backend/tests qa/test_end_to_end.py -v

# Frontend TypeScript analyzer tests
cd frontend
npm test
```
