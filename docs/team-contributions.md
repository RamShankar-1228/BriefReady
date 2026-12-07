# Team contributions and submission disclosures

## Team Midnight Rebels

- **Mukul Sharma (AI pipeline & requirement analysis — `feature/ai-pipeline`)**: Designed and built the `ai-engine/briefready_ai` deterministic pipeline (`extraction`, `evidence`, `classification`, `ambiguity`, `contradictions`, `completeness`, `client_questions`, `generation`, and `pipeline`), including 13-domain extraction, clause-level negative requirement detection (`Excluded`), phase-aware contradiction detection, structured brief sections, and the 104-test Python `unittest` suite.
- **Pallavi Singh (UI/UX & frontend engineering — `feature/frontend`)**: Designed and built the Next.js App Router workspace (`frontend/`), clickable keyboard-accessible source-text highlighter (`EvidenceViewer`), categorized findings & excluded-scope panels (`FindingsPanel`), inline editable brief/checklist builder with sanitized Markdown export (`EditableBriefPanel`), prioritized client questions (`ClientQuestionsPanel`), race-condition-safe request handling, full edit persistence in browser history, and parity-verified TypeScript analyzer tests.
- **Ram Shankar Singh (Backend, integration & DevOps — `feature/backend`)**: Built the repository structure, FastAPI integration layer (`backend/app/main.py`, Pydantic schemas with length bounds, `analysis_service.py`, `/export/markdown`), origin-safe CORS & request-size middleware, safe global error handling, FastAPI `TestClient` suite, `.env.example`, and GitHub Actions CI workflow (`.github/workflows/ci.yml`).
- **Agamya Jain (QA, shared fixtures & documentation — `feature/qa-docs`)**: Authored the 8 shared regression fixtures (`qa/sample_requests.json`), FastAPI end-to-end checks (`qa/test_end_to_end.py`), stdlib contract checks (`qa/test_contracts_stdlib.py`), cross-language parity verification, API contract, architecture guide, testing report, and project report.

## Disclosure of tools and reused components

- **Core libraries and frameworks**: Next.js 14, React 18, TypeScript, Tailwind CSS, Lucide Icons, FastAPI, Pydantic, Uvicorn, and Python standard library (`re`, `dataclasses`, `unittest`, `logging`).
- **External services**: None required at runtime. Analysis runs deterministically without third-party LLM API calls or external databases.
