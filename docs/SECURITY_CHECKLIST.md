# BriefReady Security Checklist

Use this checklist during feature development, pull request review, and production deployment.

---

## 1. Local Development Checklist

- [ ] Never commit `.env`, `.env.local`, API keys, tokens, or private certificates; only commit placeholders in `.env.example`.
- [ ] Keep regex patterns in `ai-engine/` and `frontend/src/lib/briefreadyAnalyzer.ts` linear-time (no unbounded `\s*$`, no nested quantifiers, no leading `[^.!?\n]*` backtracking).
- [ ] Enforce `MAX_SOURCE_TEXT_LENGTH = 50_000` in both Python and TypeScript entry points.
- [ ] Never introduce `dangerouslySetInnerHTML`, `innerHTML`, `eval`, `new Function`, `window.alert`, or `window.open` in `frontend/src/`.
- [ ] Keep all Markdown export helpers passing user-controlled text through `_sanitize_markdown_text()` (Python) and `sanitizeMarkdownText()` (TypeScript).
- [ ] Run local test suites before opening a PR:
  - `PYTHONPATH=ai-engine python3 -m unittest discover -s ai-engine/tests -v`
  - `python3 -m unittest discover -s qa -p "test_contracts_*.py" -v`
  - `npm --prefix frontend test`
  - `npm --prefix frontend run lint && npm --prefix frontend run build`

---

## 2. Pull Request Review Checklist

- [ ] Target branch is a feature or security branch (never direct commits or force pushes to `main`).
- [ ] Every new API input validates type, non-empty bounds, and maximum byte/character size.
- [ ] Error responses return safe, generic messages without stack traces, internal file paths, or environment values.
- [ ] Any outbound server-side URL configuration uses `parseConfiguredBackendUrl()` (blocks metadata IPs, embedded credentials, non-HTTP(S) schemes) and `redirect: "error"`.
- [ ] Security regression tests cover every bug fix or new input-parsing path.
- [ ] CI workflow `.github/workflows/ci.yml` passes all Python, frontend, QA, and `security-audit-checks` jobs.

---

## 3. Production Deployment Checklist

- [ ] Set `BRIEFREADY_CORS_ORIGINS` to the exact production frontend origin(s) (never `*` with credentials).
- [ ] Set `BRIEFREADY_ENABLE_DOCS=false` on the FastAPI backend so `/docs`, `/redoc`, and `/openapi.json` are not publicly exposed.
- [ ] Verify `BRIEFREADY_MAX_BODY_BYTES` (`131072`) and `BRIEFREADY_RATE_LIMIT_PER_MINUTE` (`60` or lower) are configured appropriately; deploy Redis-backed or reverse-proxy rate limiting if running multiple worker instances.
- [ ] Serve both frontend and backend strictly over HTTPS (TLS 1.2+) behind a reverse proxy.
- [ ] Verify response headers on `/` and `/api/analyze`:
  - `Content-Security-Policy` present
  - `X-Content-Type-Options: nosniff`
  - `Referrer-Policy` present
  - `Cache-Control: no-store` on API responses
  - `X-Powered-By` absent
- [ ] Run `npm audit` and `pip-audit` prior to release and track the planned `next@15.5.29+` / `16.x` upgrade.
- [ ] Enable GitHub Private Vulnerability Reporting and fill in the security contact email in `docs/SECURITY_POLICY.md`.
