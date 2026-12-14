# BriefReady API contract

Base URL (local FastAPI backend): `http://127.0.0.1:8000`  
Next.js proxy endpoint: `POST /api/analyze` (forwards to `BRIEFREADY_BACKEND_URL` when configured; otherwise runs the parity-verified local TypeScript engine in `frontend/src/lib/briefreadyAnalyzer.ts`).

## Request Limits, Rate Limiting & Validation

- Maximum `source_text` length: **50,000 characters** (`413 Payload Too Large` or `422 Unprocessable Entity` if exceeded).
- Maximum HTTP body size (FastAPI & Next.js `/api/analyze`): **128 KB** (`BRIEFREADY_MAX_BODY_BYTES`, enforced on streamed bytes including chunked requests, returning `413 Payload Too Large`).
- Rate limiting: sliding-window per-IP limit (`BRIEFREADY_RATE_LIMIT_PER_MINUTE`, default `60 req/min`), returning `429 Too Many Requests` with a `Retry-After` header when exceeded.
- Security response headers: `X-Content-Type-Options: nosniff`, `Cache-Control: no-store`, `Referrer-Policy` (`no-referrer` on FastAPI), and `X-Robots-Tag: noindex` (FastAPI).
- Proxy URL validation (Next.js `/api/analyze`): `BRIEFREADY_BACKEND_URL` is validated by `parseConfiguredBackendUrl()` to allow only `http:`/`https:` origins without embedded credentials or cloud metadata/link-local hosts, with redirects disabled (`redirect: "error"`).
- Maximum Markdown export `title` length: **200 characters** (control characters and newlines are stripped; exported Markdown escapes raw executable HTML tags and neutralizes `javascript:`/`vbscript:`/`data:text/html` URIs).
- Empty or whitespace-only `source_text`: returns `400 Bad Request`.
- Malformed JSON or missing required fields: returns `400 Bad Request` (Next.js) or `422 Unprocessable Entity` (FastAPI).
- Internal server errors return a generic `500 Internal Server Error` without exposing stack traces.

## Endpoints

### `GET /health`

Returns service health and loaded analysis engine identifier.

Response `200 OK`:

```json
{
  "status": "ok",
  "engine": "briefready_ai",
  "version": "1.2.0"
}
```

### `POST /analyze`

Runs deterministic requirement extraction, offset validation, clause-level negation (`Excluded`), ambiguity detection, phase-aware contradiction detection, completeness checks, deduplicated question prioritization, and structured brief generation.

Request body:

```json
{
  "source_text": "Build a modern website quickly for my business..."
}
```

Response `200 OK`:

- `source_request` (string): Exact verbatim input string.
- `requirements` (array): Classified requirements (`REQ-001`, ...), each with `item`, `category`, `status` (`Confirmed` | `Excluded` | `Unclear` | `Disputed`), `evidence`, `explanation`, `source_start`, and `source_end`.
- `extracted_candidates` (array): Raw verified spans before contradiction promotion.
- `missing_information` (array): Absent decisions (`MISS-001`, ...) with `evidence: null` and `clarification_question`.
- `ambiguities` (array): Flagged subjective phrases (`AMB-001`, ...) with exact character spans and questions.
- `contradictions` (array): Conflicting pairs (`CON-001`, ...) carrying `first_statement` / `second_statement` offsets (distinct project phases such as Phase 1 vs. Phase 2 are not flagged as contradictions).
- `client_questions` (array): Prioritized, deduplicated follow-up questions (`Q-001`, ...) with `priority` (`High` | `Medium` | `Low`), `source_types`, `source_references`, and `evidence`.
- `brief` (object): Structured scope containing `source_request`, `project_overview`, `confirmed_requirements`, `excluded_requirements`, `unclear_requirements`, `disputed_requirements`, `missing_information`, `ambiguities`, `contradictions`, `checklist`, `goals`, `target_users`, `technical_considerations`, `dependencies`, `timeline`, `open_questions`, and `acceptance_criteria`.
- `checklist` (array): Actionable review and build verification items (`Confirmed`, `Excluded`, `Needs clarification`, `Disputed`, `Missing`, `Contradiction`).
- `summary` (object): Integer counts for `total_requirements`, `confirmed`, `excluded`, `unclear`, `disputed`, `missing`, `ambiguities`, `contradictions`, `client_questions`, and `checklist_items`.
- `detected_language` (string): `"en"` | `"hi"` | `"hinglish"` | `"mixed"`.
- `language_label` (string): Human-readable label (`"English"`, `"Hindi (Devanagari)"`, `"Hinglish"`, or `"Mixed (English + Hindi/Hinglish)"`).
- `engine_source` (string): `"fastapi-ai-engine"` or `"local-deterministic-engine"`.
- `backend_warning` (optional string, Next.js `/api/analyze` only): Present when `BRIEFREADY_BACKEND_URL` was configured but unreachable or returned `5xx`, indicating local TypeScript fallback was used.

### `POST /export/markdown`

Builds a clean Markdown document from `source_text` and an optional `title`, preserving confirmed and excluded evidence quotes, technical considerations, timeline/acceptance criteria, and marking unresolved entries `To be confirmed`.

Request body:

```json
{
  "source_text": "...",
  "title": "Project Scope & Deliverables Brief"
}
```

Response `200 OK`:

```json
{
  "title": "Project Scope & Deliverables Brief",
  "markdown": "# Project Scope & Deliverables Brief\n...",
  "summary": { "...": 0 }
}
```

### `POST /export/pdf` (FastAPI) / `POST /api/export/pdf` (Next.js)

Generates a real, binary PDF (`application/pdf`, `%PDF-` header) reflecting the **latest user-edited workspace state**, with bundled `NotoSans` and `NotoSansDevanagari` TrueType fonts so English, Hinglish, and Hindi Devanagari render cleanly without missing-glyph boxes.

- Maximum request body size: **512 KB**.
- Response headers: `Content-Type: application/pdf`, `Content-Disposition: attachment; filename="briefready-<slug>.pdf"`, `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`.
- Request payload (`ExportBriefPayload` / `DocumentExportRequest`): `title`, `overview`, `objectives`, `assumptions`, `source_request`, `detected_language`, `language_label`, `confirmed_requirements`, `excluded_requirements`, `unclear_requirements`, `missing_information`, `disputed_requirements`, `contradictions`, `checklist` (including `done` states), `client_questions` (including recorded `answer` text), `timeline`, `technical_considerations`, and `acceptance_criteria`.

### `POST /export/docx` (FastAPI) / `POST /api/export/docx` (Next.js)

Generates a real, editable OOXML Word document (`application/vnd.openxmlformats-officedocument.wordprocessingml.document`, `PK` ZIP container) reflecting the **latest user-edited workspace state** with styled headings, structured scope/checklist/question tables, shaded verbatim request callout, header branding, and page-numbered footer.

- Maximum request body size: **512 KB**.
- Response headers: `Content-Type: application/vnd.openxmlformats-officedocument.wordprocessingml.document`, `Content-Disposition: attachment; filename="briefready-<slug>.docx"`, `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`.
- Accepts the same `ExportBriefPayload` / `DocumentExportRequest` JSON schema as `/export/pdf`.
