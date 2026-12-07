# BriefReady testing report

Testing covers five layers: the Python AI engine, stdlib QA & backend service contracts, FastAPI HTTP endpoints, frontend workspace & TypeScript analyzer tests, and cross-language Python-vs-TypeScript parity checks.

## Test suites

1. **AI engine (`ai-engine/tests/`)**
   - `104` unit tests across 10 test modules (`test_extraction`, `test_evidence`, `test_classification`, `test_ambiguity`, `test_contradictions`, `test_completeness`, `test_client_questions`, `test_generation`, `test_pipeline`, and `test_advanced_analysis`).
   - Covers 13 requirement domains, negative requirement exclusion (`Excluded`), phased roadmaps (Phase 1 vs. Phase 2), responsive vs. desktop-only contradictions, day-first/ISO/quarter deadlines, context-triggered missing checks, Unicode offsets, 20,000+ char inputs, and invalid offset rejection.
   - Command:
     ```bash
     PYTHONPATH=ai-engine python3 -m unittest discover -s ai-engine/tests -v
     ```

2. **Stdlib QA & backend service contracts (`qa/test_contracts_stdlib.py`)**
   - `3` contract test methods running all 8 shared fixtures (`TC-01` through `TC-08`) through `backend/app/services/analysis_service.py`, verifying evidence offsets, `Excluded` counts, Markdown title sanitization, and oversized/empty input rejection using Python stdlib only.
   - Command:
     ```bash
     python3 -m unittest discover -s qa -p "test_contracts_*.py" -v
     ```

3. **FastAPI backend & end-to-end HTTP suite (`backend/tests/test_api.py`, `qa/test_end_to_end.py`)**
   - `10` pytest tests via `fastapi.testclient.TestClient` covering `/health`, `/analyze` valid/empty/malformed/oversized payloads, negative requirements, phased scope, multi-contradiction `Disputed` marking, `/export/markdown` sanitization, and all 8 QA fixtures.
   - Requires `pip install -r backend/requirements.txt` (`fastapi`, `uvicorn`, `pydantic`, `httpx`, `pytest`).
   - Command:
     ```bash
     python3 -m pytest backend/tests qa/test_end_to_end.py -v
     ```

4. **Frontend analyzer, workspace state & Python/TS parity (`frontend/tests/`)**
   - `14` Node.js `node:test` tests across `analyzer.test.mjs` (10 tests, including live cross-language parity asserting identical Python and TypeScript outputs on all 8 shared QA fixtures) and `workspace.test.mjs` (4 tests covering unclear span deduplication, clarity score updates, full browser history edit persistence, and sanitized Markdown export).
   - Command:
     ```bash
     npm test
     ```

5. **Static type checking & production build**
   - Commands:
     ```bash
     npm run lint
     npm run build
     ```
