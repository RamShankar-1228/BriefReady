# Team contributions and submission disclosures

## Team Midnight Rebels

- **Mukul Sharma (AI pipeline & requirement analysis)**: Implemented the `ai-engine/briefready_ai` package (`extraction`, `evidence`, `classification`, `ambiguity`, `contradictions`, `completeness`, `client_questions`, `generation`, and `pipeline`) and its 89-test Python `unittest` suite on `feature/ai-pipeline`.
- **Pallavi Singh (UI/UX & frontend engineering)**: Designed and built the Next.js App Router workspace (`frontend/`), clickable original-request phrase highlighter (`EvidenceViewer`), findings & resolution panels, inline editable brief/checklist builder with Markdown export, prioritized client question workspace, and local fallback analyzer parity tests.
- **Ram Shankar Singh (Backend & integration)**: Set up the repository structure, FastAPI integration layer (`backend/app/main.py`, Pydantic schemas, `analysis_service.py`, `/export/markdown`), CORS configuration, and backend API tests.
- **Agamya Jain (QA, sample scenarios & documentation)**: Authored regression fixtures in `qa/sample_requests.json`, end-to-end validation checks (`qa/test_end_to_end.py`), API documentation, architecture overview, and test records.

## Disclosure of tools and reused components

- **Core libraries and frameworks**: Built using Next.js 14, React 18, Tailwind CSS, Lucide Icons, FastAPI, Pydantic, and Python standard library (`re`, `dataclasses`, `unittest`).
- **AI coding assistance**: AI coding tools (Antigravity / LLM coding assistant) were used to scaffold Next.js UI components, FastAPI endpoint glue, TypeScript parity mirroring of `briefready_ai`, QA test boilerplate, and documentation cleanup, with all outputs tested locally by the team.
- **External services**: None required at runtime. Analysis runs locally without third-party LLM API calls.
