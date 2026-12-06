# BriefReady testing report

Testing covers four layers: the core Python analysis engine, the FastAPI service, the TypeScript fallback analyzer in the frontend, and end-to-end sample scenarios in `qa/`.

## Test suites

1. **AI engine (`ai-engine/tests/`)**
   - 89 unit tests covering requirement extraction, offset validation (`verify_evidence`), classification rules, ambiguity patterns, contradiction pairs (including singular/plural payment cases), missing-information checks, deduplicated question ranking, brief generation, and pipeline orchestration.
   - Command:
     ```powershell
     $env:PYTHONPATH = "$PWD\ai-engine"
     python -m unittest discover -s ai-engine/tests -v
     ```
2. **Backend API (`backend/tests/test_api.py`)**
   - 5 integration tests via `fastapi.testclient.TestClient`: `/health`, `/analyze` valid payload + offset matching, `/analyze` whitespace `400`, `/analyze` multi-contradiction `Disputed` marking, and `/export/markdown` `To be confirmed` formatting.
   - Command:
     ```powershell
     python -m pytest backend/tests -v
     ```
3. **Frontend fallback engine (`frontend/tests/analyzer.test.mjs`)**
   - 5 Node unit tests asserting parity between the browser fallback engine and `briefready_ai` across extraction, evidence offsets, login/payment contradictions, summary counts, and empty input rejection.
   - Command:
     ```powershell
     cd frontend
     npm test
     ```
4. **QA regression suite (`qa/test_end_to_end.py`)**
   - Runs all scenarios in `qa/sample_requests.json` through the FastAPI app and verifies verbatim source preservation, zero fabricated missing-evidence quotes, and expected confirmed/disputed/missing counts.
   - Command:
     ```powershell
     python -m pytest qa/test_end_to_end.py -v
     ```
