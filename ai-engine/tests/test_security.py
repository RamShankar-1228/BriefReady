"""Security, ReDoS resilience, input bounds, and isolation tests for briefready_ai."""

import time
import unittest

from briefready_ai.evidence.validator import verify_evidence
from briefready_ai.extraction.requirements import RequirementCandidate
from briefready_ai.pipeline.analyzer import MAX_SOURCE_TEXT_LENGTH, analyze_request


class TestAIEngineSecurity(unittest.TestCase):
    def test_oversized_input_rejected(self):
        oversized = "Build a website " + ("x" * (MAX_SOURCE_TEXT_LENGTH + 10))
        with self.assertRaises(ValueError):
            analyze_request(oversized)

    def test_redos_repeated_spaces_completes_quickly(self):
        payload = "Build a modern website " + (" " * 45_000) + "with login."
        start = time.perf_counter()
        result = analyze_request(payload)
        elapsed_ms = (time.perf_counter() - start) * 1000
        self.assertLess(elapsed_ms, 1000.0, f"ReDoS regression: took {elapsed_ms:.1f}ms")
        self.assertEqual(result.summary["total_requirements"], 3)

    def test_redos_negation_backtracking_completes_quickly(self):
        payload = "do not " + ("a " * 5000) + "build a login"
        start = time.perf_counter()
        result = analyze_request(payload)
        elapsed_ms = (time.perf_counter() - start) * 1000
        self.assertLess(elapsed_ms, 1000.0, f"Negation ReDoS regression: took {elapsed_ms:.1f}ms")
        self.assertEqual(result.summary["total_requirements"], 1)

    def test_contradiction_amplification_is_capped(self):
        payload = ("include login no login. " * 1500)[:36_000]
        start = time.perf_counter()
        result = analyze_request(payload)
        elapsed_ms = (time.perf_counter() - start) * 1000
        self.assertLess(elapsed_ms, 1500.0)
        self.assertLessEqual(result.summary["contradictions"], 25)

    def test_malicious_html_and_script_input_handled_as_plain_text(self):
        payload = (
            "<script>alert(1)</script> [click](javascript:alert(1)) "
            "Build a homepage and login quickly."
        )
        result = analyze_request(payload)
        self.assertEqual(result.source_request, payload)
        items = [r["item"].lower() for r in result.requirements]
        self.assertIn("homepage", items)
        self.assertIn("login", items)
        self.assertNotIn("<script>", items)

    def test_untrusted_forged_evidence_is_rejected(self):
        source = "Build a homepage."
        forged = [
            RequirementCandidate(
                requirement_id="REQ-001",
                item="admin dashboard",
                category="deliverable",
                evidence="admin dashboard",
                source_start=0,
                source_end=15,
            )
        ]
        with self.assertRaises(ValueError):
            verify_evidence(source, forged)

    def test_no_cross_session_state_leakage(self):
        first = analyze_request(
            "Build a website for business name is SecretClientAlpha with login and payments."
        )
        second = analyze_request("Build a homepage within 2 weeks.")
        second_serialized = str(second.to_dict())
        self.assertNotIn("SecretClientAlpha", second_serialized)
        self.assertNotIn("payments", second_serialized)
        self.assertGreater(first.summary["total_requirements"], 0)


if __name__ == "__main__":
    unittest.main()
