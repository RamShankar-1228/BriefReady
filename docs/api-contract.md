# BriefReady API contract

Base URL (local FastAPI backend): `http://127.0.0.1:8000`
Next.js proxy endpoint: `POST /api/analyze` (forwards to `BRIEFREADY_BACKEND_URL` or `http://127.0.0.1:8000`, falling back to `src/lib/briefreadyAnalyzer.ts` if offline).

## Endpoints

### `GET /health`

Returns service health and loaded analysis engine identifier.

Response `200 OK`:

```json
{
  "status": "ok",
  "engine": "briefready_ai",
  "version": "1.0.0"
}
```

### `POST /analyze`

Runs the deterministic requirement extraction, validation, contradiction, ambiguity, completeness, question prioritization, and brief generation pipeline.

Request body:

```json
{
  "source_text": "Build a modern website quickly for my business..."
}
```

Validation errors (`400 Bad Request`): returned when `source_text` is empty or whitespace.

Response `200 OK`:

- `source_request` (string): Exact verbatim input string.
- `requirements` (array): Classified requirements (`REQ-001`, ...), each with `item`, `category`, `status` (`Confirmed` | `Unclear` | `Disputed`), `evidence`, `explanation`, `source_start`, and `source_end`.
- `extracted_candidates` (array): Raw verified spans before contradiction promotion.
- `missing_information` (array): Absent decisions (`MISS-001`, ...) with `evidence: null` and `clarification_question`.
- `ambiguities` (array): Flagged subjective phrases (`AMB-001`, ...) with exact character spans and questions.
- `contradictions` (array): Conflicting pairs (`CON-001`, ...) carrying `first_statement` / `second_statement` offsets.
- `client_questions` (array): Prioritized, deduplicated follow-up questions (`Q-001`, ...) with `priority` (`High` | `Medium` | `Low`), `source_types`, `source_references`, and `evidence`.
- `brief` (object): Grouped scope containing `confirmed_requirements`, `unclear_requirements`, `disputed_requirements`, `missing_information`, `ambiguities`, `contradictions`, and `checklist`.
- `checklist` (array): Actionable review and build verification items.
- `summary` (object): Integer counts for `total_requirements`, `confirmed`, `unclear`, `disputed`, `missing`, `ambiguities`, `contradictions`, `client_questions`, and `checklist_items`.
- `engine_source` (string): `"fastapi-ai-engine"` or `"local-deterministic-engine"`.

### `POST /export/markdown`

Builds a clean Markdown document from `source_text` and an optional `title`, preserving confirmed quotes and marking unresolved entries `To be confirmed`.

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
