# QA test cases and sample scenarios

The `qa/` suite validates BriefReady across realistic client project messages stored in [sample_requests.json](sample_requests.json). These shared fixtures are executed against both the Python `briefready_ai` engine and the TypeScript fallback engine to guarantee parity.

## Scenarios covered

1. `TC-01` (Vague brochure website request): Checks that explicit pages (`homepage`, `contact section`, `services page`) become `Confirmed`, subjective words (`modern`, `simple`, `quickly`) become `Unclear` with quoted phrases, and absent details (deadline, brand name, acceptance criteria, contact form behavior, content date) land in `Missing`.
2. `TC-02` (Contradictory store request): Checks that unscoped positive requirements paired with negative statements for `login` and `online payments` trigger two `Contradiction` findings and move those items into `Disputed` instead of `Confirmed`.
3. `TC-03` (Detailed booking portal): Verifies that concrete timelines (`within 4 weeks`), explicit brand naming (`business name is ZenithDental`), acceptance criteria (`Considered complete when`), and working contact form phrasing clear missing-information warnings cleanly (`0` missing items).
4. `TC-04` (Mobile contradiction check): Confirms `mobile-friendly` paired with `desktop-only` triggers a `mobile_support` contradiction and marks the constraint `Disputed`.
5. `TC-05` (Negative / excluded requirements): Confirms `"should not include login"`, `"Payments are not required"`, and `"Do not build an admin dashboard"` are classified as `Excluded` and kept out of `Confirmed` scope.
6. `TC-06` (Phased roadmap without false contradiction): Confirms `"Phase 1 does not support payments. Phase 2 will support payments."` yields `0` contradictions while marking Phase 1 payments `Excluded` and Phase 2 payments `Confirmed`.
7. `TC-07` (Multi-domain technical specification): Verifies extraction of mobile platform, user roles, PostgreSQL, REST API, 2FA, WCAG 2.1 AA, file uploads, push notifications, budget, ISO deadline, and acceptance criteria with `0` missing items.
8. `TC-08` (Unicode & accented characters): Verifies accented terms (`café`, `résumé`) and day-first deadlines (`by 12 December`) preserve exact source character offsets.

## Running QA checks

```bash
# Stdlib contract checks (no pip dependencies required)
python3 -m unittest discover -s qa -p "test_contracts_*.py" -v

# FastAPI end-to-end checks (requires backend/requirements.txt)
python3 -m pytest qa/test_end_to_end.py -v

# Python vs. TypeScript parity checks
npm test
```
