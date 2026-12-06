import sys
import unittest
from pathlib import Path

AI_ENGINE_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(AI_ENGINE_ROOT))

from briefready_ai.extraction.requirements import extract_requirements


SAMPLE_REQUEST = (
    "Build a modern website quickly for my business. "
    "It should have a homepage, contact section and services page. "
    "Make it simple and mobile-friendly. "
    "I will provide some content later."
)


class RequirementExtractionTests(unittest.TestCase):

    def test_extracts_expected_categories(self):
        results = extract_requirements(SAMPLE_REQUEST)
        categories = {item.category for item in results}

        self.assertIn("deliverable", categories)
        self.assertIn("design_constraint", categories)
        self.assertIn("timeline", categories)
        self.assertIn("content_dependency", categories)

    def test_evidence_is_exact_source_text(self):
        results = extract_requirements(SAMPLE_REQUEST)

        for item in results:
            self.assertEqual(
                SAMPLE_REQUEST[item.source_start:item.source_end],
                item.evidence,
            )

    def test_extracts_known_phrases(self):
        results = extract_requirements(SAMPLE_REQUEST)
        evidence = {item.evidence.lower() for item in results}

        expected = {
            "website",
            "modern",
            "quickly",
            "homepage",
            "contact section",
            "services page",
            "simple",
            "mobile-friendly",
            "provide some content later",
        }

        self.assertTrue(expected.issubset(evidence))

    def test_empty_request_returns_empty_list(self):
        self.assertEqual(extract_requirements(""), [])
        self.assertEqual(extract_requirements("   "), [])

    def test_non_string_input_is_rejected(self):
        with self.assertRaises(TypeError):
            extract_requirements(None)

    def test_requirement_ids_are_unique(self):
        results = extract_requirements(SAMPLE_REQUEST)
        ids = [item.requirement_id for item in results]

        self.assertEqual(len(ids), len(set(ids)))


if __name__ == "__main__":
    unittest.main()
