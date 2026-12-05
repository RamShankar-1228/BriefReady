# QA test cases and sample scenarios

The `qa/` suite validates BriefReady on realistic client project messages stored in [sample_requests.json](sample_requests.json).

## Scenarios covered

1. `TC-01` (Vague brochure website request): Checks that explicit pages (`homepage`, `contact section`, `services page`) become `Confirmed`, subjective words (`modern`, `simple`, `quickly`) become `Unclear` with quoted phrases, and absent details (deadline, brand name, acceptance criteria, contact form behavior, content date) land in `Missing`.
2. `TC-02` (Contradictory store request): Checks that positive and negative statements for `login` and `online payments` trigger two `Contradiction` findings and move those items into `Disputed` instead of `Confirmed`.
3. `TC-03` (Detailed booking portal): Verifies that concrete timelines (`within 4 weeks`), explicit brand naming (`business name is ZenithDental`), acceptance criteria (`Considered complete when`), and working contact form phrasing clear the missing-information warnings cleanly (`0` missing items).
4. `TC-04` (Mobile contradiction check): Confirms `mobile-friendly` paired with `desktop-only` triggers a `mobile_support` contradiction and marks the constraint `Disputed`.

## Running QA checks

```powershell
python -m pytest qa/test_end_to_end.py -v
```
