"""FastAPI endpoint tests for the BriefReady backend."""

import sys
from pathlib import Path
from fastapi.testclient import TestClient

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.main import app  # noqa: E402

client = TestClient(app)

SAMPLE_REQUEST = (
    "Build a modern website quickly for my business. "
    "It should have a homepage, contact section and services page. "
    "Make it simple and mobile-friendly. "
    "I will provide some content later."
)


def test_health_endpoint():
    res = client.get("/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["engine"] == "briefready_ai"


def test_analyze_valid_request_preserves_evidence():
    res = client.post("/analyze", json={"source_text": SAMPLE_REQUEST})
    assert res.status_code == 200
    body = res.json()
    assert body["source_request"] == SAMPLE_REQUEST
    assert body["engine_source"] == "fastapi-ai-engine"
    assert body["summary"]["confirmed"] >= 4
    assert body["summary"]["unclear"] >= 4
    assert body["summary"]["missing"] >= 4
    for cand in body["extracted_candidates"]:
        assert SAMPLE_REQUEST[cand["source_start"]:cand["source_end"]] == cand["evidence"]


def test_analyze_rejects_empty_text():
    res = client.post("/analyze", json={"source_text": "   "})
    assert res.status_code == 400


def test_analyze_marks_contradictions_disputed():
    conflict = (
        "The website must support online payments and include login, "
        "but it must not support online payments and must not include login."
    )
    res = client.post("/analyze", json={"source_text": conflict})
    assert res.status_code == 200
    body = res.json()
    assert body["summary"]["contradictions"] == 2
    assert body["summary"]["disputed"] >= 2


def test_export_markdown_includes_to_be_confirmed():
    res = client.post(
        "/export/markdown",
        json={"source_text": SAMPLE_REQUEST, "title": "Acme Demo Brief"},
    )
    assert res.status_code == 200
    body = res.json()
    assert "# Acme Demo Brief" in body["markdown"]
    assert "To be confirmed" in body["markdown"]
    assert SAMPLE_REQUEST in body["markdown"]
