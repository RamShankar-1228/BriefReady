"""Stdlib-only QA contract tests verifying sample_requests.json and backend service layer."""

import json
import sys
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]
BACKEND_ROOT = REPO_ROOT / "backend"
SAMPLES_PATH = Path(__file__).resolve().parent / "sample_requests.json"

if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.services.analysis_service import (  # noqa: E402
    build_markdown_brief,
    run_analysis,
)


class QAContractsStdlibTests(unittest.TestCase):
    def test_all_sample_requests_satisfy_contracts(self):
        samples = json.loads(SAMPLES_PATH.read_text(encoding="utf-8"))
        self.assertGreaterEqual(len(samples), 8)

        for case in samples:
            data = run_analysis(case["source_text"])
            self.assertEqual(data["source_request"], case["source_text"], case["id"])
            self.assertEqual(data["engine_source"], "fastapi-ai-engine", case["id"])

            for cand in data["extracted_candidates"]:
                self.assertEqual(
                    case["source_text"][cand["source_start"]:cand["source_end"]],
                    cand["evidence"],
                    case["id"],
                )

            for miss in data["missing_information"]:
                self.assertIsNone(miss["evidence"], case["id"])

            summary = data["summary"]
            expected = case["expected"]
            if "min_confirmed" in expected:
                self.assertGreaterEqual(summary["confirmed"], expected["min_confirmed"], case["id"])
            if "min_excluded" in expected:
                self.assertGreaterEqual(summary["excluded"], expected["min_excluded"], case["id"])
            if "min_unclear" in expected:
                self.assertGreaterEqual(summary["unclear"], expected["min_unclear"], case["id"])
            if "min_disputed" in expected:
                self.assertGreaterEqual(summary["disputed"], expected["min_disputed"], case["id"])
            if "min_missing" in expected:
                self.assertGreaterEqual(summary["missing"], expected["min_missing"], case["id"])
            if "max_missing" in expected:
                self.assertLessEqual(summary["missing"], expected["max_missing"], case["id"])
            if "min_contradictions" in expected:
                self.assertGreaterEqual(summary["contradictions"], expected["min_contradictions"], case["id"])
            if "max_contradictions" in expected:
                self.assertLessEqual(summary["contradictions"], expected["max_contradictions"], case["id"])
            if "min_questions" in expected:
                self.assertGreaterEqual(summary["client_questions"], expected["min_questions"], case["id"])
            if "detected_language" in expected:
                self.assertEqual(data.get("detected_language"), expected["detected_language"], case["id"])

    def test_markdown_service_sanitizes_title_and_renders_excluded(self):
        result = build_markdown_brief(
            "Build a website with a homepage. Do not build an admin dashboard.",
            title="# Demo\n## Injected",
        )
        self.assertNotIn("\n", result["title"])
        self.assertIn("## Excluded Scope", result["markdown"])
        self.assertIn("To be confirmed", result["markdown"])

    def test_service_rejects_oversized_and_empty_inputs(self):
        with self.assertRaises(ValueError):
            run_analysis("   ")
        with self.assertRaises(ValueError):
            run_analysis("a" * 50_001)

    def test_markdown_service_neutralizes_html_and_javascript_links(self):
        result = build_markdown_brief(
            "<script>alert(1)</script> [link](javascript:alert(1)) Build a homepage.",
            title="<img src=x onerror=alert(1)> Scope Brief",
        )
        self.assertNotIn("<script>", result["markdown"])
        self.assertNotIn("<img ", result["markdown"])
        self.assertNotIn("javascript:", result["markdown"].lower())
        self.assertIn("&lt;script&gt;", result["markdown"])
        self.assertIn("[blocked-scheme]:", result["markdown"])


if __name__ == "__main__":
    unittest.main()
