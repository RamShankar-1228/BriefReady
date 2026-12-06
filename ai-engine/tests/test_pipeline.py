import json
import sys
import unittest
from pathlib import Path

AI_ENGINE_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(AI_ENGINE_ROOT))

from briefready_ai.pipeline import analyze_request, AnalysisResult


SAMPLE_REQUEST = (
    "Build a modern website quickly for my business. "
    "It should have a homepage, contact section and services page. "
    "Make it simple and mobile-friendly. "
    "I will provide some content later."
)


class UnifiedPipelineTests(unittest.TestCase):

    def test_returns_analysis_result(self):
        result = analyze_request(SAMPLE_REQUEST)
        self.assertIsInstance(result, AnalysisResult)

    def test_preserves_original_request(self):
        result = analyze_request(SAMPLE_REQUEST)
        self.assertEqual(result.source_request, SAMPLE_REQUEST)

    def test_extracts_requirements(self):
        result = analyze_request(SAMPLE_REQUEST)
        self.assertGreater(len(result.extracted_candidates), 0)

    def test_every_extracted_evidence_matches_source(self):
        result = analyze_request(SAMPLE_REQUEST)

        for item in result.extracted_candidates:
            start = item["source_start"]
            end = item["source_end"]

            self.assertEqual(
                SAMPLE_REQUEST[start:end],
                item["evidence"],
            )

    def test_generates_missing_information(self):
        result = analyze_request(SAMPLE_REQUEST)
        self.assertGreater(len(result.missing_information), 0)

    def test_generates_client_questions(self):
        result = analyze_request(SAMPLE_REQUEST)
        self.assertGreater(len(result.client_questions), 0)

    def test_generates_brief_and_checklist(self):
        result = analyze_request(SAMPLE_REQUEST)

        self.assertEqual(
            result.brief["source_request"],
            SAMPLE_REQUEST,
        )
        self.assertIsInstance(result.checklist, list)

    def test_summary_counts_match_requirements(self):
        result = analyze_request(SAMPLE_REQUEST)

        self.assertEqual(
            result.summary["total_requirements"],
            len(result.requirements),
        )
        self.assertEqual(
            result.summary["missing"],
            len(result.missing_information),
        )
        self.assertEqual(
            result.summary["client_questions"],
            len(result.client_questions),
        )

    def test_contradictory_login_is_disputed(self):
        request = (
            "The website must include login, "
            "but it must not include login."
        )

        result = analyze_request(request)

        self.assertGreaterEqual(result.summary["contradictions"], 1)
        self.assertGreaterEqual(result.summary["disputed"], 1)

        disputed = [
            item for item in result.requirements
            if item["status"] == "Disputed"
        ]

        self.assertTrue(
            any("login" in item["item"].lower() for item in disputed)
        )

    def test_online_payment_plural_is_disputed(self):
        request = (
            "The website must support online payments, "
            "but it must not support online payments."
        )

        result = analyze_request(request)

        extracted = [
            item for item in result.extracted_candidates
            if item["item"].lower() == "online payments"
        ]

        self.assertTrue(extracted, "Plural payment requirement was not extracted.")
        self.assertGreaterEqual(result.summary["contradictions"], 1)

        disputed = [
            item for item in result.requirements
            if item["status"] == "Disputed"
        ]

        self.assertTrue(
            any("online payments" in item["item"].lower() for item in disputed),
            "Online payment requirement was not marked Disputed.",
        )

        self.assertEqual(result.summary["disputed"], len(disputed))

    def test_result_is_json_serializable(self):
        result = analyze_request(SAMPLE_REQUEST)
        encoded = json.dumps(result.to_dict())

        self.assertIsInstance(encoded, str)

    def test_non_string_input_is_rejected(self):
        with self.assertRaises(TypeError):
            analyze_request(None)

    def test_empty_input_is_rejected(self):
        with self.assertRaises(ValueError):
            analyze_request("   ")


if __name__ == "__main__":
    unittest.main()
