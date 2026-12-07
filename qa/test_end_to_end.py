"""QA verification suite validating sample requests against backend and AI engine contracts."""

import json
import sys
from pathlib import Path
from fastapi.testclient import TestClient

REPO_ROOT = Path(__file__).resolve().parents[1]
BACKEND_ROOT = REPO_ROOT / "backend"
SAMPLES_PATH = Path(__file__).resolve().parent / "sample_requests.json"

if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.main import app  # noqa: E402

client = TestClient(app)


def test_all_sample_requests_satisfy_evidence_and_bounds():
    samples = json.loads(SAMPLES_PATH.read_text(encoding="utf-8"))
    assert len(samples) >= 8

    for case in samples:
        res = client.post("/analyze", json={"source_text": case["source_text"]})
        assert res.status_code == 200, f"{case['id']} failed with HTTP {res.status_code}"
        data = res.json()

        # Source request must stay intact verbatim
        assert data["source_request"] == case["source_text"]

        # Every candidate evidence slice must match source_text offsets exactly
        for cand in data["extracted_candidates"]:
            start = cand["source_start"]
            end = cand["source_end"]
            assert case["source_text"][start:end] == cand["evidence"], case["id"]

        # Missing items must never fabricate source evidence
        for miss in data["missing_information"]:
            assert miss["evidence"] is None

        summary = data["summary"]
        expected = case["expected"]
        if "min_confirmed" in expected:
            assert summary["confirmed"] >= expected["min_confirmed"], case["id"]
        if "min_excluded" in expected:
            assert summary.get("excluded", 0) >= expected["min_excluded"], case["id"]
        if "min_unclear" in expected:
            assert summary["unclear"] >= expected["min_unclear"], case["id"]
        if "min_disputed" in expected:
            assert summary["disputed"] >= expected["min_disputed"], case["id"]
        if "min_missing" in expected:
            assert summary["missing"] >= expected["min_missing"], case["id"]
        if "max_missing" in expected:
            assert summary["missing"] <= expected["max_missing"], case["id"]
        if "min_contradictions" in expected:
            assert summary["contradictions"] >= expected["min_contradictions"], case["id"]
        if "max_contradictions" in expected:
            assert summary["contradictions"] <= expected["max_contradictions"], case["id"]
        if "min_questions" in expected:
            assert summary["client_questions"] >= expected["min_questions"], case["id"]
