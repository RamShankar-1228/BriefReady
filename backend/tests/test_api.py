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
    assert body["version"] == "1.3.0"


def test_analyze_food_delivery_request_extracts_explicit_capabilities():
    req = (
        "I want to build an online food delivery platform where customers can browse restaurants, "
        "order food, make online payments, and track their deliveries. "
        "Restaurants should manage menus and orders. "
        "Admin should manage users and restaurants. "
        "The app should work on mobile and desktop."
    )
    res = client.post("/analyze", json={"source_text": req})
    assert res.status_code == 200
    body = res.json()
    items = {r["item"].lower() for r in body["requirements"]}
    for expected in (
        "online food delivery platform",
        "browse restaurants",
        "order food",
        "online payments",
        "track their deliveries",
        "manage menus and orders",
        "manage users and restaurants",
        "work on mobile and desktop",
    ):
        assert expected in items
    for cand in body["extracted_candidates"]:
        assert req[cand["source_start"]:cand["source_end"]] == cand["evidence"]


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


def test_analyze_hinglish_and_hindi_requests():
    hinglish = (
        "Mujhe ek modern ecommerce website banwani hai jaldi. "
        "Isme homepage, product catalog, cart, aur online payment hona chahiye. "
        "Admin panel nahi chahiye."
    )
    res_hi_en = client.post("/analyze", json={"source_text": hinglish})
    assert res_hi_en.status_code == 200
    body = res_hi_en.json()
    assert body["detected_language"] == "hinglish"
    assert body["language_label"] == "Hinglish"
    assert body["summary"]["excluded"] >= 1
    assert body["summary"]["contradictions"] == 0
    for cand in body["extracted_candidates"]:
        assert hinglish[cand["source_start"]:cand["source_end"]] == cand["evidence"]

    hindi = (
        "हमें अपने बिजनेस के लिए एक सिंपल और मॉडर्न वेबसाइट जल्दी बनवानी है। "
        "इसमें होमपेज, सर्विसेज पेज और कॉन्टैक्ट फॉर्म होना चाहिए। पेमेंट सिस्टम नहीं चाहिए।"
    )
    res_hi = client.post("/analyze", json={"source_text": hindi})
    assert res_hi.status_code == 200
    hi_body = res_hi.json()
    assert hi_body["detected_language"] == "hi"
    assert hi_body["summary"]["excluded"] >= 1
    for cand in hi_body["extracted_candidates"]:
        assert hindi[cand["source_start"]:cand["source_end"]] == cand["evidence"]


def test_export_pdf_and_docx_return_valid_binary_documents():
    payload = {
        "title": "Edited Brief — हिंदी ई-कॉमर्स प्रोजेक्ट",
        "overview": "Edited overview with multilingual details.",
        "objectives": "Launch MVP in 4 weeks",
        "assumptions": "Client provides catalog CSV",
        "source_request": "हमें वेबसाइट बनवानी है। पेमेंट सिस्टम नहीं चाहिए।",
        "detected_language": "hi",
        "language_label": "Hindi (Devanagari)",
        "confirmed_requirements": [
            {"text": "वेबसाइट (deliverable)", "category": "deliverable", "evidence": "वेबसाइट"}
        ],
        "excluded_requirements": [
            {"text": "पेमेंट सिस्टम (feature)", "category": "feature", "evidence": "पेमेंट सिस्टम"}
        ],
        "unclear_requirements": [],
        "missing_information": [
            {"item": "Target deadline", "category": "timeline", "explanation": "No target date."}
        ],
        "disputed_requirements": [],
        "contradictions": [],
        "checklist": [
            {"item": "वेबसाइट", "status": "Confirmed", "action": "Deliver homepage", "done": True}
        ],
        "client_questions": [
            {
                "priority": "High",
                "category": "timeline",
                "question": "आपकी लक्षित लॉन्च तारीख क्या है?",
                "answer": "15 जनवरी",
                "answered": True,
            }
        ],
        "timeline": ["To be confirmed"],
        "technical_considerations": [],
        "acceptance_criteria": ["To be confirmed"],
    }

    pdf_res = client.post("/export/pdf", json=payload)
    assert pdf_res.status_code == 200
    assert pdf_res.headers["content-type"].startswith("application/pdf")
    assert pdf_res.content.startswith(b"%PDF-")
    assert len(pdf_res.content) > 1000

    docx_res = client.post("/export/docx", json=payload)
    assert docx_res.status_code == 200
    assert "wordprocessingml.document" in docx_res.headers["content-type"]
    assert docx_res.content.startswith(b"PK")
    assert len(docx_res.content) > 1000


