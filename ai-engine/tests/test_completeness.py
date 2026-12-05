import sys
import unittest
from pathlib import Path

AI_ENGINE_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(AI_ENGINE_ROOT))

from briefready_ai.completeness.missing import identify_missing_information


SAMPLE_REQUEST = (
    "Build a modern website quickly for my business. "
    "It should have a homepage, contact section and services page. "
    "Make it simple and mobile-friendly. "
    "I will provide some content later."
)


class MissingInformationTests(unittest.TestCase):

    def test_sample_request_identifies_expected_missing_details(self):
        results = identify_missing_information(SAMPLE_REQUEST)

        categories = {item.category for item in results}

        self.assertEqual(
            categories,
            {
                "timeline",
                "business_context",
                "content_dependency",
                "acceptance_criteria",
                "feature_clarification",
            },
        )

    def test_all_results_have_missing_status(self):
        results = identify_missing_information(SAMPLE_REQUEST)

        for item in results:
            self.assertEqual(item.status, "Missing")

    def test_missing_information_has_no_fabricated_evidence(self):
        results = identify_missing_information(SAMPLE_REQUEST)

        for item in results:
            self.assertIsNone(item.evidence)

    def test_specific_deadline_is_not_flagged(self):
        source = "Build a website within 5 days."

        results = identify_missing_information(source)

        self.assertNotIn(
            "timeline",
            {item.category for item in results},
        )

    def test_named_business_is_not_flagged(self):
        source = "Build a website. Business name is Acme."

        results = identify_missing_information(source)

        self.assertNotIn(
            "business_context",
            {item.category for item in results},
        )

    def test_content_delivery_date_is_not_flagged(self):
        source = "I will provide content by 12 December."

        results = identify_missing_information(source)

        self.assertNotIn(
            "content_dependency",
            {item.category for item in results},
        )

    def test_contact_form_is_not_flagged_as_unspecified(self):
        source = "Build a website with a working contact form."

        results = identify_missing_information(source)

        self.assertNotIn(
            "feature_clarification",
            {item.category for item in results},
        )

    def test_empty_request_returns_empty_list(self):
        self.assertEqual(identify_missing_information(""), [])

    def test_non_string_input_is_rejected(self):
        with self.assertRaises(TypeError):
            identify_missing_information(None)


if __name__ == "__main__":
    unittest.main()
