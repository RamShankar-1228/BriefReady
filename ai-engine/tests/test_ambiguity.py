import sys
import unittest
from pathlib import Path

AI_ENGINE_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(AI_ENGINE_ROOT))

from briefready_ai.ambiguity.detector import detect_ambiguities


SAMPLE_REQUEST = (
    "Build a modern website quickly. "
    "Make it simple, user-friendly and fast."
)


class AmbiguityDetectionTests(unittest.TestCase):

    def test_detects_expected_vague_terms(self):
        results = detect_ambiguities(SAMPLE_REQUEST)

        terms = {item.term.lower() for item in results}

        self.assertEqual(
            terms,
            {"modern", "quickly", "simple", "user-friendly", "fast"},
        )

    def test_evidence_is_exact_source_text(self):
        results = detect_ambiguities(SAMPLE_REQUEST)

        for item in results:
            self.assertEqual(
                SAMPLE_REQUEST[item.source_start:item.source_end],
                item.evidence,
            )

    def test_every_finding_has_a_clarification_question(self):
        results = detect_ambiguities(SAMPLE_REQUEST)

        for item in results:
            self.assertTrue(item.clarification_question.strip())

    def test_ids_are_unique(self):
        results = detect_ambiguities(SAMPLE_REQUEST)

        ids = [item.ambiguity_id for item in results]

        self.assertEqual(len(ids), len(set(ids)))

    def test_case_insensitive_detection(self):
        results = detect_ambiguities("Build a MODERN website.")

        self.assertEqual(len(results), 1)
        self.assertEqual(results[0].term, "MODERN")

    def test_repeated_terms_are_preserved(self):
        results = detect_ambiguities("Make a modern and modern website.")

        self.assertEqual(len(results), 2)

    def test_specific_language_without_known_vague_terms_returns_empty(self):
        results = detect_ambiguities(
            "Build a website with a homepage and contact page."
        )

        self.assertEqual(results, [])

    def test_empty_request_returns_empty_list(self):
        self.assertEqual(detect_ambiguities(""), [])

    def test_non_string_input_is_rejected(self):
        with self.assertRaises(TypeError):
            detect_ambiguities(None)

    def test_offsets_point_to_exact_phrase(self):
        source = "We need an affordable and secure website."

        results = detect_ambiguities(source)

        for item in results:
            self.assertEqual(
                source[item.source_start:item.source_end],
                item.term,
            )


if __name__ == "__main__":
    unittest.main()
