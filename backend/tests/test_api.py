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
    for req in body["brief"]["confirmed_requirements"]:
        assert isinstance(req["source_start"], int)
        assert isinstance(req["source_end"], int)


def test_analyze_rejects_empty_text():
    res = client.post("/analyze", json={"source_text": "   "})
    assert res.status_code == 400


def test_analyze_rejects_malformed_request():
    res = client.post("/analyze", json={"wrong_field": "hello"})
    assert res.status_code == 422


def test_analyze_rejects_oversized_payload():
    huge = "Build a website. " * 10000
    res = client.post("/analyze", json={"source_text": huge})
    assert res.status_code in (413, 422)


def test_analyze_handles_negative_requirements_as_excluded():
    text = "Build a website with a homepage. The website should not include login. Payments are not required."
    res = client.post("/analyze", json={"source_text": text})
    assert res.status_code == 200
    body = res.json()
    assert body["summary"]["excluded"] == 2
    excluded_items = {r["item"].lower() for r in body["brief"]["excluded_requirements"]}
    assert "login" in excluded_items
    assert "payments" in excluded_items


def test_analyze_allows_phased_roadmap_without_false_contradiction():
    text = "Phase 1 does not support payments. Phase 2 will support payments."
    res = client.post("/analyze", json={"source_text": text})
    assert res.status_code == 200
    body = res.json()
    assert body["summary"]["contradictions"] == 0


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


def test_export_markdown_includes_to_be_confirmed_and_sanitizes_title():
    res = client.post(
        "/export/markdown",
        json={
            "source_text": SAMPLE_REQUEST + " Do not build an admin dashboard.",
            "title": "# Acme Demo\n## Injected Heading",
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert "\n" not in body["title"]
    assert body["markdown"].startswith("# Acme Demo")
    assert "## Excluded Scope" in body["markdown"]
    assert "To be confirmed" in body["markdown"]
    assert SAMPLE_REQUEST in body["markdown"]


def test_security_headers_are_present():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.headers.get("x-content-type-options") == "nosniff"
    assert res.headers.get("referrer-policy") == "no-referrer"
    assert res.headers.get("cache-control") == "no-store"
    assert res.headers.get("x-robots-tag") == "noindex"


def test_export_markdown_neutralizes_raw_html_and_javascript_uris():
    res = client.post(
        "/export/markdown",
        json={
            "source_text": (
                "<script>alert(1)</script> [click](javascript:alert(1)) "
                "Build a website with a homepage."
            ),
            "title": "<img src=x onerror=alert(1)> Brief",
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert "<script>" not in body["markdown"]
    assert "<img " not in body["markdown"]
    assert "javascript:" not in body["markdown"].lower()
    assert "&lt;script&gt;" in body["markdown"]


def test_cors_blocks_disallowed_origin():
    res = client.options(
        "/analyze",
        headers={
            "Origin": "https://untrusted.example.com",
            "Access-Control-Request-Method": "POST",
        },
    )
    assert res.headers.get("access-control-allow-origin") != "https://untrusted.example.com"


def test_rate_limiter_enforces_limit_when_exceeded(monkeypatch):
    import app.main as main_module

    main_module.reset_rate_limit_state()
    monkeypatch.setattr(main_module, "RATE_LIMIT_PER_MINUTE", 2)
    try:
        r1 = client.post("/analyze", json={"source_text": "Build a homepage."})
        r2 = client.post("/analyze", json={"source_text": "Build a homepage."})
        r3 = client.post("/analyze", json={"source_text": "Build a homepage."})
        assert r1.status_code == 200
        assert r2.status_code == 200
        assert r3.status_code == 429
        assert "retry-after" in r3.headers
    finally:
        main_module.reset_rate_limit_state()

