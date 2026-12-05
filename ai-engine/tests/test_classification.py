import sys
import unittest
from dataclasses import replace
from pathlib import Path

AI_ENGINE_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(AI_ENGINE_ROOT))

from briefready_ai.extraction.requirements import extract_requirements
from briefready_ai.classification.classifier import classify_requirements


SAMPLE_REQUEST = (
    "Build a modern website quickly for my business. "
    "It should have a homepage, contact section and services page. "
    "Make it simple and mobile-friendly. "
    "I will provide some content later."
)


class ClassificationTests(unittest.TestCase):

    def setUp(self):
        self.candidates = extract_requirements(SAMPLE_REQUEST)
        self.results = classify_requirements(
            SAMPLE_REQUEST,
            self.candidates,
        )

    def test_only_valid_statuses_are_returned(self):
        allowed = {"Confirmed", "Unclear", "Missing"}

        for result in self.results:
            self.assertIn(result.status, allowed)

    def test_explicit_deliverables_are_confirmed(self):
        confirmed_items = {
            result.item.lower()
            for result in self.results
            if result.status == "Confirmed"
        }

        self.assertIn("website", confirmed_items)
        self.assertIn("homepage", confirmed_items)
        self.assertIn("contact section", confirmed_items)
        self.assertIn("services page", confirmed_items)

    def test_vague_terms_are_unclear(self):
        unclear_items = {
            result.item.lower()
            for result in self.results
            if result.status == "Unclear"
        }

        self.assertIn("modern", unclear_items)
        self.assertIn("simple", unclear_items)
        self.assertIn("quickly", unclear_items)

    def test_content_dependency_is_unclear(self):
        content_results = [
            result for result in self.results
            if result.category == "content_dependency"
        ]

        self.assertEqual(len(content_results), 1)
        self.assertEqual(content_results[0].status, "Unclear")

    def test_tampered_evidence_is_rejected(self):
        tampered = replace(
            self.candidates[0],
            evidence="fabricated evidence",
        )

        with self.assertRaises(ValueError):
            classify_requirements(SAMPLE_REQUEST, [tampered])

    def test_evidence_remains_exact(self):
        for result in self.results:
            self.assertIn(result.evidence, SAMPLE_REQUEST)

    def test_classifier_rejects_unsupported_category(self):
        invalid = replace(
            self.candidates[0],
            category="unsupported_category",
        )

        with self.assertRaises(ValueError):
            classify_requirements(SAMPLE_REQUEST, [invalid])

    def test_classifier_rejects_duplicate_ids(self):
        duplicate_candidates = [
            self.candidates[0],
            replace(
                self.candidates[1],
                requirement_id=self.candidates[0].requirement_id,
            ),
        ]

        with self.assertRaises(ValueError):
            classify_requirements(SAMPLE_REQUEST, duplicate_candidates)

    def test_classifier_rejects_invalid_offset_types(self):
        invalid = replace(
            self.candidates[0],
            source_start=True,
        )

        with self.assertRaises(ValueError):
            classify_requirements(SAMPLE_REQUEST, [invalid])

    def test_classifier_rejects_non_list_candidates(self):
        with self.assertRaises(TypeError):
            classify_requirements(SAMPLE_REQUEST, None)


if __name__ == "__main__":
    unittest.main()
