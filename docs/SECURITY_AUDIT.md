# BriefReady Security Audit Report

**Project:** BriefReady (`https://github.com/RamShankar-1228/BriefReady`)  
**Audit Scope:** `ai-engine/`, `backend/`, `frontend/`, `qa/`, `docs/`, `.env.example`, `.github/workflows/ci.yml`, and dependency manifests (`frontend/package.json`, `frontend/package-lock.json`, `backend/requirements.txt`).  
**Repository State:** Audited on an exported workspace snapshot (`.git` directory is not present in this container; `main` branch was untouched).

---

## 1. Executive Summary

BriefReady is a deterministic, evidence-first requirements analysis application with a Python AI engine (`ai-engine/`), a FastAPI API (`backend/`), and a Next.js 14 / TypeScript frontend (`frontend/`). Because BriefReady operates without a database or user login in its current MVP, the highest-impact attack surfaces are:

1. **Algorithmic Denial of Service (ReDoS & Quadratic Amplification)** in both the Python and TypeScript regex pipelines.
2. **Server-Side Request Forgery (SSRF) & Unvalidated Upstream Proxy Payloads** in the Next.js `/api/analyze` proxy route.
3. **Unbounded Chunked Request Bodies & Missing Rate Limiting** in the FastAPI backend and Next.js API route.
4. **Missing HTTP Security Headers & Content Security Policy (CSP)** across both frontend and backend services.
5. **Markdown / HTML Injection** in exported `.md` briefs rendered by downstream Markdown viewers.
6. **Known Upstream Dependency Vulnerabilities** in `next@14.2.35` and its transitive `postcss@8.4.31` package.

All application-level Critical, High, and Medium findings were verified, fixed in code, and covered by automated regression tests. The remaining upstream `next@14.2.35` advisories are mitigated in part (Image Optimization API disabled) and documented for a planned Next.js 15/16 major upgrade.

---

## 2. Audit Methodology

- **Manual Code Review:** Line-by-line inspection of all Python modules in `ai-engine/` and `backend/`, all TypeScript/TSX modules in `frontend/src/`, Next.js configuration (`next.config.mjs`), and GitHub Actions CI (`ci.yml`).
- **Static Pattern Scanning:** Regex scan for hardcoded secrets, unsafe DOM sinks (`dangerouslySetInnerHTML`, `innerHTML`, `eval`, `new Function`, `document.write`), `subprocess`/`os.system`, `pickle`/`yaml.load`, and `window.alert`/`window.open`.
- **Dynamic PoC Benchmarking:** Measured worst-case execution time of `analyze_request()` on crafted ReDoS and contradiction-amplification inputs before and after remediation.
- **Dependency Audit:** Ran `bun audit` against `frontend/package.json` and `frontend/package-lock.json` (`pip-audit` was unavailable in this container; added to CI in `.github/workflows/ci.yml`).

---

## 3. Verified Findings & Remediation Matrix

| ID | Severity | OWASP / CWE | Location | Status |
| --- | --- | --- | --- | --- |
| SEC-01 | **Critical** | A05 / CWE-1333 (ReDoS & Quadratic DoS) | `ai-engine/briefready_ai/classification/classifier.py`, `extraction/requirements.py`, `contradictions/detector.py`, `generation/brief.py`, `pipeline/analyzer.py`, `frontend/src/lib/briefreadyAnalyzer.ts` | **Fixed & Verified** |
| SEC-02 | **High** | A06 / CWE-1395 (Vulnerable Dependencies) | `frontend/package.json` (`next@14.2.35`, transitive `postcss@8.4.31`) | **Partially Mitigated** (Next.js 15/16 major upgrade planned) |
| SEC-03 | **High** | A10 / CWE-918 (SSRF & Upstream Trust) | `frontend/src/app/api/analyze/route.ts`, `frontend/src/lib/backendProxy.ts` | **Fixed & Verified** |
| SEC-04 | **High** | A04 / CWE-770 (Chunked Body Bypass & Missing Rate Limit) | `backend/app/main.py`, `frontend/src/app/api/analyze/route.ts` | **Fixed & Verified** |
| SEC-05 | **Medium** | A05 / CWE-693 (Missing HTTP Security Headers & CSP) | `frontend/next.config.mjs`, `backend/app/main.py` | **Fixed & Verified** |
| SEC-06 | **Medium** | A03 / CWE-79 / CWE-80 (Markdown HTML & URI Injection) | `backend/app/services/analysis_service.py`, `frontend/src/lib/workspaceState.ts` | **Fixed & Verified** |
| SEC-07 | **Medium** | A05 / CWE-200 (Unrestricted OpenAPI Docs & Default Permissive CORS Guidance) | `backend/app/main.py`, `.env.example` | **Fixed & Verified** |
| SEC-08 | **Low** | A08 / CWE-250 (CI Workflow Default Token Permissions & Missing Security Gate) | `.github/workflows/ci.yml` | **Fixed & Verified** |
| SEC-09 | **Informational** | A01 / CWE-306 (Public Unauthenticated MVP Endpoints) | `backend/app/main.py`, `frontend/src/app/api/analyze/route.ts` | **Documented** (Intentional MVP design) |

---

## 4. Detailed Findings

### SEC-01 — Catastrophic Regex Backtracking (ReDoS) & Quadratic Output Amplification (Critical)
- **Evidence (Before Fix):**
  - `LEADING_NEGATION_PATTERN` and `NEGATIVE_PREFIX_GUARD` ended with unbounded `\s*$`, causing quadratic backtracking on trailing whitespace or repeated negation tokens.
  - `ACCEPTANCE_SENTENCE_PATTERN` and `GOAL_SENTENCE_PATTERN` used leading negated character classes (`[^.!?\n]*\b(...)\b[^.!?\n]*`), causing `O(N^2)` backtracking on long single-line inputs.
  - `_deduplicate_requirements()` performed `O(M^2)` nested-span comparisons.
  - `detect_contradictions()` generated `O(P * N)` pairs without an upper cap.
  - `analyze_request()` had no internal length cap when invoked directly as a library.
  - **Measured PoC Latency (Python 3.11 before fix):**
    - 45 KB repeated spaces + keyword: **170,050 ms** (~2.8 minutes)
    - 21 KB repeated `"modern "`: **28,118 ms**
    - 10 KB repeated `"without "` negation: **9,929 ms**
    - 200 alternating login statements: **40,000** contradiction records generated
- **Remediation:**
  - Eliminated `\s*$` backtracking, bounded quantifiers (`{0,4}`), capped clause/sentence lookaround windows to `240` chars, replaced `O(N^2)` sentence regexes with linear `SENTENCE_SPLIT_PATTERN.split()` + keyword matching, replaced `O(M^2)` span dedupe with `O(M)` `max_end` tracking, capped `MAX_CONTRADICTIONS_PER_CATEGORY = 25`, and enforced `MAX_SOURCE_TEXT_LENGTH = 50_000` in both Python and TypeScript.
- **Measured PoC Latency (After Fix):**
  - 45 KB repeated spaces + keyword: **45.9 ms** (~3,700x faster)
  - 10 KB repeated `"without "` negation: **57.8 ms**
  - Contradiction stress payload: capped at **25** contradictions in **432.9 ms**

### SEC-02 — Known Vulnerabilities in `next@14.2.35` (High)
- **Evidence:** `bun audit` reported 30 advisories against `next@14.2.35` (latest release on the 14.x line) and transitive `postcss@8.4.31` inside `next`, including Image Optimization DoS/RCE and middleware/cache advisories fixed in `next@15.5.29+` / `16.x`.
- **Mitigation Applied:**
  - Disabled the Next.js Image Optimization API (`images: { unoptimized: true }`), disabled `X-Powered-By` (`poweredByHeader: false`), and confirmed BriefReady does not use Next.js Middleware (`middleware.ts`), Server Actions, or ISR/App Router image proxying.
  - Top-level `postcss` is already `8.4.49` (above `8.4.31`).
- **Remaining Risk & Recommended Action:** Schedule a dedicated `security/next-15-upgrade` branch to migrate `next` to `>=15.5.29` (or `16.x`) and React 19 with full build and Playwright verification.

### SEC-03 — SSRF Exposure & Unvalidated Upstream JSON in `/api/analyze` (High)
- **Evidence:** `frontend/src/app/api/analyze/route.ts` previously passed `process.env.BRIEFREADY_BACKEND_URL` directly to `fetch()` without validating the scheme, host, credentials, redirects, or upstream JSON structure.
- **Remediation:** Extracted pure validators in `frontend/src/lib/backendProxy.ts` (`parseConfiguredBackendUrl` and `isValidAnalysisPayload`):
  - Enforces `http:`/`https:` schemes only.
  - Rejects embedded username/password credentials.
  - Blocks cloud metadata and link-local hosts (`169.254.169.254`, `169.254.*`, `metadata.google.internal`, `metadata.goog`, `fe80:*`, `0.0.0.0`, `::`).
  - Sets `redirect: "error"` on upstream `fetch()`.
  - Validates upstream response payloads with `isValidAnalysisPayload()` before returning them to the client.

### SEC-04 — Chunked Request Body Limit Bypass & Missing Rate Limiting (High)
- **Evidence:** `backend/app/main.py` only inspected the optional `Content-Length` header (bypassable via `Transfer-Encoding: chunked`) and neither FastAPI nor Next.js `/api/analyze` enforced request rate limits.
- **Remediation:**
  - FastAPI now streams and counts actual request body bytes up to `BRIEFREADY_MAX_BODY_BYTES` (default `131,072` bytes) and returns `413 Payload Too Large` even on chunked transfers.
  - Added per-IP sliding-window rate limiting (default `60 req/min`, configurable via `BRIEFREADY_RATE_LIMIT_PER_MINUTE`) returning `429 Too Many Requests` with `Retry-After` headers on both FastAPI and Next.js `/api/analyze`.
  - Next.js `/api/analyze` reads raw text first and rejects bodies exceeding `128 KB` with `413` before `JSON.parse()`.

### SEC-05 — Missing HTTP Security Headers & CSP (Medium)
- **Remediation:**
  - Configured global security headers in `frontend/next.config.mjs`: `Content-Security-Policy` (`default-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Strict-Transport-Security`, and `poweredByHeader: false`. (`X-Frame-Options: DENY` is intentionally omitted to avoid breaking iframe preview hosting; production standalone deployments can add `frame-ancestors 'none'` via reverse proxy.)
  - Added API security headers in `backend/app/main.py`: `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Cache-Control: no-store`, `X-Robots-Tag: noindex`, and `Permissions-Policy`.

### SEC-06 — Markdown / HTML Injection in Exported Briefs (Medium)
- **Evidence:** Client requests containing raw `<script>`, `<img onerror=...>`, `<iframe ...>`, or `[click](javascript:alert(1))` were copied verbatim into exported Markdown documents.
- **Remediation:** Added `_sanitize_markdown_text()` in `backend/app/services/analysis_service.py` and `sanitizeMarkdownText()` in `frontend/src/lib/workspaceState.ts` to escape dangerous HTML tags (`<script>`, `<iframe`, `<object>`, `<embed>`, `<svg>`, `<img`, `<style>`, `<link>`, `<meta>`, `<form>`, `<input>`, `<a`) and neutralize `javascript:`, `vbscript:`, and `data:text/html` URI schemes while preserving normal project text.

### SEC-07 — Production OpenAPI Docs Exposure & Environment Hardening (Medium)
- **Remediation:** Added `BRIEFREADY_ENABLE_DOCS` (toggleable to `false` in production to disable `/docs`, `/redoc`, and `/openapi.json`) and documented all security environment variables in `.env.example`. CORS continues to reject wildcard origins with credentials and explicitly restricts allowed methods (`GET`, `POST`, `OPTIONS`) and headers (`Content-Type`, `Accept`).

### SEC-08 — CI Workflow Permissions & Automated Security Gate (Low)
- **Remediation:** Restricted `.github/workflows/ci.yml` to `permissions: contents: read`, added triggers for `security/**` branches, and added a `security-audit-checks` job running static sink/secret verification plus `npm audit` and `pip-audit`.

### SEC-09 — Unauthenticated Public MVP Design (Informational)
- **Assessment:** BriefReady intentionally allows public, unauthenticated analysis of pasted project text in the MVP without storing server-side user data. Because there is no database or cross-user session storage, no tenant data leaks occur.
- **Recommended Production Evolution:** When introducing multi-user workspaces, saved cloud briefs, or paid AI tiers, add OAuth2/OIDC authentication (e.g., Auth.js / Firebase Auth / OIDC JWTs), server-side authorization checks per workspace ID, and distributed Redis-backed rate limiting (replacing in-memory per-process rate limits).

---

## 5. Checks With Zero Findings

- **Hardcoded Secrets / API Keys:** None detected across the repository.
- **Unsafe DOM Sinks (`dangerouslySetInnerHTML`, `innerHTML`, `eval`, `document.write`):** Zero instances in `frontend/src/`.
- **Command Injection / Unsafe Deserialization (`subprocess`, `os.system`, `pickle`, `yaml.load`):** Zero instances in `ai-engine/` or `backend/`.
- **SQL Injection / Path Traversal:** Not applicable in current stateless MVP (no SQL database or server-side file read/write from user input).
- **Cross-Session State Isolation:** Verified via `test_no_cross_session_state_leakage` (no shared mutable global state in `analyze_request()`).
