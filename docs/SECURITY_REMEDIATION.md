# BriefReady Security Remediation Log

This document records the verified security improvements implemented during the security audit and hardening pass.

---

## Summary of Remediations

| Area | Before Hardening | After Hardening | Primary Files Changed |
| --- | --- | --- | --- |
| **AI Engine (Python)** | Catastrophic regex backtracking (`45 KB` spaces took `170,050 ms`); `O(M^2)` span dedupe; unbounded contradiction cross-product; no direct length cap in `analyze_request()`. | Linear-time regexes and sentence splitting (`45 KB` spaces takes `45.9 ms`, ~3,700x faster); `O(M)` `max_end` span dedupe; `MAX_CONTRADICTIONS_PER_CATEGORY = 25`; `MAX_SOURCE_TEXT_LENGTH = 50_000`. | `ai-engine/briefready_ai/classification/classifier.py`, `extraction/requirements.py`, `contradictions/detector.py`, `generation/brief.py`, `pipeline/analyzer.py` |
| **Frontend Analyzer (TS)** | Mirrored the same regex backtracking, `O(M^2)` dedupe, and unbounded contradiction amplification as Python. | Exact linear-time, bounded-window, contradiction-capped, and 50,000-char-capped parity with Python. | `frontend/src/lib/briefreadyAnalyzer.ts` |
| **FastAPI Backend** | `Content-Length`-only size check (chunked bypass); no rate limiting; missing API security headers; always-on `/docs` & `/openapi.json`. | Streamed byte-count body enforcement (`413` on chunked payloads); per-IP sliding-window rate limiter (`429` + `Retry-After`); `X-Content-Type-Options`, `Referrer-Policy`, `Cache-Control: no-store`, `X-Robots-Tag`, `Permissions-Policy`; toggleable `BRIEFREADY_ENABLE_DOCS`. | `backend/app/main.py`, `.env.example` |
| **Next.js `/api/analyze` Proxy** | Unvalidated `BRIEFREADY_BACKEND_URL` fetch (SSRF risk); no redirect blocking; no upstream schema validation; no raw byte limit or rate limit. | Strict `parseConfiguredBackendUrl()` (blocks metadata/link-local hosts, embedded creds, non-HTTP(S) schemes); `redirect: "error"`; `isValidAnalysisPayload()` schema check; `128 KB` raw body cap; per-IP rate limiting (`429` + `Retry-After`); `no-store` + `nosniff` headers. | `frontend/src/lib/backendProxy.ts`, `frontend/src/app/api/analyze/route.ts` |
| **Next.js HTTP Hardening** | No custom HTTP security headers, `X-Powered-By: Next.js` exposed, default Next.js Image Optimization API active. | `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`, `poweredByHeader: false`, `images: { unoptimized: true }`. | `frontend/next.config.mjs` |
| **Markdown Export** | Raw `<script>`, `<img>`, `<iframe>`, and `javascript:` links passed through into exported `.md`. | `_sanitize_markdown_text()` (Python) and `sanitizeMarkdownText()` (TypeScript) neutralize dangerous HTML tags and executable URI schemes. | `backend/app/services/analysis_service.py`, `frontend/src/lib/workspaceState.ts` |
| **CI/CD Security Gate** | Default workflow permissions; no `security/**` triggers; no automated security audit job. | `permissions: contents: read`; triggers on `security/**`; added `security-audit-checks` job with static sink/secret scan, `npm audit`, and `pip-audit`. | `.github/workflows/ci.yml` |

---

## Verification Matrix

| Test Suite | Command | Result |
| --- | --- | --- |
| Python AI Engine + Security Unit Tests | `PYTHONPATH=ai-engine python3 -m unittest discover -s ai-engine/tests -v` | **PASSED** (`111` tests, `0` failures, `0.975s`) |
| QA Stdlib Contract & Markdown Security Tests | `python3 -m unittest discover -s qa -p "test_contracts_*.py" -v` | **PASSED** (`4` tests, `0` failures, `0.037s`) |
| Backend Python Syntax Compilation | `python3 -m py_compile backend/app/*.py backend/app/services/*.py backend/tests/test_api.py qa/*.py` | **PASSED** (exit code `0`) |
| Frontend Analyzer, Workspace & Security Tests | `npm --prefix frontend test` | **PASSED** (`21` tests, `0` failures, `1.317s`) |
| FastAPI Endpoint Tests (`pytest` + `httpx`) | `pytest backend/tests/test_api.py qa/test_end_to_end.py` | **NOT RUN** in this container (`fastapi`/`pytest`/`httpx` not installed; runs in CI) |
| Python Dependency Audit (`pip-audit`) | `pip-audit -r backend/requirements.txt` | **NOT RUN** in this container (`pip-audit` not installed; runs in CI) |
| Frontend Dependency Audit (`bun audit`) | `bun audit` | **EXECUTED** — `30` advisories reported on `next@14.2.35` / transitive `postcss@8.4.31` |

---

## Remaining Open Items

1. **Next.js Major Version Upgrade (`next@14.2.35` → `15.5.29+` / `16.x`):** Required to clear the remaining upstream advisories reported by `bun audit`. Image Optimization API attack surface has already been disabled (`images: { unoptimized: true }`).
2. **Distributed Rate Limiting for Multi-Worker Production:** Current rate limiting is in-memory per process; move to Redis or an edge/API gateway before scaling horizontally.
3. **Authentication for Future Multi-Tenant Releases:** Not required for the stateless public MVP, but mandatory before adding server-side saved projects or team accounts.
4. **Repository Owner Security Contact:** Add a real security email and enable GitHub Private Vulnerability Reporting in `docs/SECURITY_POLICY.md`.
