import sys
import unittest
from pathlib import Path

AI_ENGINE_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(AI_ENGINE_ROOT))

from briefready_ai.generation.brief import generate_brief
from briefready_ai.extraction.requirements import extract_requirements
from briefready_ai.classification.classifier import classify_requirements
from briefready_ai.completeness.missing import identify_missing_information
from briefready_ai.ambiguity.detector import detect_ambiguities
from briefready_ai.contradictions.detector import detect_contradictions


class BriefGenerationTests(unittest.TestCase):

    def setUp(self):
        self.source = (
            "Build a modern website with login functionality. "
            "The website must not include login. "
            "Make it mobile-friendly."
        )

        candidates = extract_requirements(self.source)
        self.classified = classify_requirements(self.source, candidates)
        self.missing = identify_missing_information(self.source)
        self.ambiguities = detect_ambiguities(self.source)
        self.contradictions = detect_contradictions(self.source)

        self.brief = generate_brief(
            self.source,
            self.classified,
            self.missing,
            self.ambiguities,
            self.contradictions,
        )

    def test_original_request_is_preserved(self):
        self.assertEqual(self.brief.source_request, self.source)

    def test_project_overview_is_present(self):
        self.assertTrue(self.brief.project_overview.strip())

    def test_confirmed_requirements_are_separated(self):
        for item in self.brief.confirmed_requirements:
            self.assertEqual(item["status"], "Confirmed")

    def test_unclear_requirements_are_separated(self):
        for item in self.brief.unclear_requirements:
            self.assertEqual(item["status"], "Unclear")

    def test_missing_information_is_separated(self):
        for item in self.brief.missing_information:
            self.assertEqual(item["status"], "Missing")

    def test_contradictions_are_preserved(self):
        self.assertEqual(len(self.brief.contradictions), 1)
        self.assertEqual(
            self.brief.contradictions[0]["category"],
            "authentication",
        )

    def test_checklist_contains_open_actions(self):
        self.assertTrue(self.brief.checklist)
        self.assertTrue(
            all("action" in item for item in self.brief.checklist)
        )

    def test_output_is_dictionary_serializable(self):
        result = self.brief.to_dict()
        self.assertIsInstance(result, dict)
        self.assertIn("source_request", result)
        self.assertIn("checklist", result)

    def test_empty_request_is_rejected(self):
        with self.assertRaises(ValueError):
            generate_brief("", [], [], [], [])

    def test_non_string_request_is_rejected(self):
        with self.assertRaises(TypeError):
            generate_brief(None, [], [], [], [])

    def test_invalid_analysis_list_is_rejected(self):
        with self.assertRaises(TypeError):
            generate_brief(self.source, None, [], [], [])


    def test_contradictory_login_is_not_confirmed(self):
        confirmed_items = [
            item["item"].lower()
            for item in self.brief.confirmed_requirements
        ]

        disputed_items = [
            item["item"].lower()
            for item in self.brief.disputed_requirements
        ]

        self.assertNotIn("login", confirmed_items)
        self.assertIn("login", disputed_items)


if __name__ == "__main__":
    unittest.main()
