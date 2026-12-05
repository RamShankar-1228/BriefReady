import sys
import unittest
from dataclasses import replace
from pathlib import Path

AI_ENGINE_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(AI_ENGINE_ROOT))

from briefready_ai.extraction.requirements import extract_requirements
from briefready_ai.evidence.validator import verify_evidence


SOURCE = (
    "Build a modern website quickly. "
    "Make it mobile-friendly."
)


class EvidenceVerificationTests(unittest.TestCase):

    def setUp(self):
        self.candidates = extract_requirements(SOURCE)

    def test_valid_evidence_passes(self):
        result = verify_evidence(SOURCE, self.candidates)
        self.assertEqual(result, self.candidates)

    def test_fabricated_evidence_is_rejected(self):
        tampered = replace(
            self.candidates[0],
            evidence="fake evidence",
        )

        with self.assertRaises(ValueError):
            verify_evidence(SOURCE, [tampered])

    def test_invalid_offsets_are_rejected(self):
        tampered = replace(
            self.candidates[0],
            source_start=-1,
        )

        with self.assertRaises(ValueError):
            verify_evidence(SOURCE, [tampered])

    def test_duplicate_ids_are_rejected(self):
        duplicate = replace(
            self.candidates[1],
            requirement_id=self.candidates[0].requirement_id,
        )

        with self.assertRaises(ValueError):
            verify_evidence(
                SOURCE,
                [self.candidates[0], duplicate],
            )

    def test_unsupported_category_is_rejected(self):
        tampered = replace(
            self.candidates[0],
            category="invented_category",
        )

        with self.assertRaises(ValueError):
            verify_evidence(SOURCE, [tampered])

    def test_modified_item_is_rejected(self):
        tampered = replace(
            self.candidates[0],
            item="different requirement",
        )

        with self.assertRaises(ValueError):
            verify_evidence(SOURCE, [tampered])

    def test_non_list_candidates_are_rejected(self):
        with self.assertRaises(TypeError):
            verify_evidence(SOURCE, None)


if __name__ == "__main__":
    unittest.main()
