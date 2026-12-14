# BriefReady testing report

Testing covers five layers: the Python AI engine, stdlib QA & backend service contracts, FastAPI HTTP endpoints, frontend workspace & TypeScript analyzer tests, and cross-language Python-vs-TypeScript parity checks.

## Test suites

1. **AI engine (`ai-engine/tests/`)**
   - `125` unit, multilingual, general-extraction & security tests across 13 test modules (`test_extraction`, `test_evidence`, `test_classification`, `test_ambiguity`, `test_contradictions`, `test_completeness`, `test_client_questions`, `test_generation`, `test_pipeline`, `test_advanced_analysis`, `test_general_extraction`, `test_hindi_hinglish`, and `test_security`).
   - Covers English, Hindi (Devanagari), Hinglish, and Mixed Hindi-English detection, 13 requirement domains, compound deliverable phrases, grammatical actor-capability extraction, prefix & SOV trailing negation (`Excluded`), conditional/optional scope (`Unclear`), phased roadmaps (`Phase 1` vs. `Phase 2`, `abhi` vs. `baad mein`, `पहले चरण` vs. `बाद में`), localized clarification questions, Devanagari offset verification, ReDoS resilience, contradiction amplification caps, 50,000-char bounds, and deterministic idempotency.
   - Command:
     ```bash
     PYTHONPATH=ai-engine python3 -m unittest discover -s ai-engine/tests -v
     ```

2. **Stdlib QA & backend service contracts (`qa/test_contracts_stdlib.py`)**
   - `4` contract test methods running all `18` shared fixtures (`TC-01` through `TC-18`) through `backend/app/services/analysis_service.py`, verifying `detected_language`, exact evidence offsets, `Excluded`/`Disputed`/`Missing` counts, Markdown title & HTML/URI sanitization, and oversized/empty input rejection using Python stdlib only.
   - Command:
     ```bash
     python3 -m unittest discover -s qa -p "test_contracts_*.py" -v
     ```

3. **FastAPI backend & end-to-end HTTP suite (`backend/tests/test_api.py`, `qa/test_end_to_end.py`)**
   - `17` pytest tests via `fastapi.testclient.TestClient` covering `/health` (`version == "1.2.0"`), `/analyze` English/Hindi/Hinglish/empty/malformed/oversized payloads, negative requirements, phased scope, multi-contradiction `Disputed` marking, `/export/markdown`, `/export/pdf` (`%PDF-`), `/export/docx` (`PK` OOXML), HTTP security headers, CORS rejection, rate limiting (`429`), and all `18` QA fixtures.
   - Requires `pip install -r backend/requirements.txt` (`fastapi`, `uvicorn`, `pydantic`, `reportlab`, `python-docx`, `httpx`, `pytest`).
   - Command:
     ```bash
     python3 -m pytest backend/tests qa/test_end_to_end.py -v
     ```

4. **Frontend analyzer, workspace state, PDF/DOCX export, security & Python/TS parity (`frontend/tests/`)**
   - `27` Node.js `node:test` tests across:
     - `analyzer.test.mjs` (`12` tests, including live cross-language parity asserting identical Python and TypeScript requirements, ambiguities, contradictions, missing info, localized client questions, summary counts, `detected_language`, and `language_label` across all `18` shared QA fixtures `TC-01`–`TC-18`),
     - `export.test.mjs` (`4` tests verifying `sanitizeExportFilename`, `validateExportPayload`, binary PDF `%PDF-` + embedded `NotoSansDevanagari` font generation, and OOXML DOCX `word/document.xml` content verification for user edits and Hindi Devanagari text),
     - `workspace.test.mjs` (`4` tests), and
     - `security.test.mjs` (`7` tests).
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
