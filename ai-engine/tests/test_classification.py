import sys
import unittest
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
        from dataclasses import replace

        tampered = replace(
            self.candidates[0],
            evidence="fabricated evidence",
        )

        with self.assertRaises(ValueError):
            classify_requirements(SAMPLE_REQUEST, [tampered])

    def test_evidence_remains_exact(self):
        for result in self.results:
            self.assertIn(result.evidence, SAMPLE_REQUEST)


if __name__ == "__main__":
    unittest.main()
