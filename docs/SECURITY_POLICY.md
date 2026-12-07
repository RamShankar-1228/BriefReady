# BriefReady Security Policy

## Supported Versions

| Component | Version | Security Support Status |
| --- | --- | --- |
| `ai-engine` (`briefready_ai`) | `1.2.x` | Supported |
| `backend` (FastAPI API) | `1.2.x` | Supported |
| `frontend` (Next.js 14) | `0.1.x` | Supported (Next.js 15/16 upgrade planned) |

## Reporting a Vulnerability

> **Action Required by Repository Owner (`RamShankar-1228`):** Configure a dedicated security contact email address (e.g., `security@<your-domain>`) and enable **GitHub Private Vulnerability Reporting** in repository settings before public production launch. No placeholder contact address or SLA has been fabricated in this policy.

To report a suspected security vulnerability responsibly:

1. **Do not** open a public GitHub Issue containing exploit details, proof-of-concept payloads, or sensitive logs.
2. Report privately through GitHub's **Security Advisories → Report a vulnerability** workflow (once enabled by the repository owner) or contact the repository owner directly through a private channel.
3. Include:
   - Affected component (`ai-engine`, `backend`, `frontend`, or CI/deployment config).
   - Clear reproduction steps or a minimal proof of concept.
   - Expected vs. actual security impact.
   - Any suggested mitigation, if known.

## Disclosure Process

1. Maintainers verify the report in an isolated branch (never committing unverified fixes directly to `main`).
2. A minimal regression test is written to reproduce and lock down the fix.
3. Fixes are released alongside updated entries in `docs/SECURITY_REMEDIATION.md`.
4. Public disclosure is coordinated only after the patched version is merged and deployed.

## Scope & Data Handling

- BriefReady's current MVP is stateless on the server: submitted client requests are analyzed in memory and returned in the HTTP response without database persistence.
- Browser history in the frontend is stored strictly in the user's own browser (`window.localStorage`) and can be cleared at any time from the Local History modal.
- Users should avoid pasting secrets, API keys, credentials, or regulated personal health/financial data into sample requests.
