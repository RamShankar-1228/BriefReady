import sys
import unittest
from pathlib import Path

AI_ENGINE_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(AI_ENGINE_ROOT))

from briefready_ai.client_questions.generator import (
    generate_client_questions,
)
from briefready_ai.completeness.missing import MissingInformation
from briefready_ai.ambiguity.detector import AmbiguityFinding
from briefready_ai.contradictions.detector import ContradictionFinding


class ClientQuestionTests(unittest.TestCase):

    def setUp(self):
        self.missing = MissingInformation(
            requirement_id="MISS-001",
            item="Exact project deadline",
            category="timeline",
            status="Missing",
            evidence=None,
            explanation="No specific deadline was identified.",
            clarification_question="What is the exact expected project delivery date?",
        )

        self.ambiguity = AmbiguityFinding(
            ambiguity_id="AMB-001",
            term="quickly",
            category="timeline",
            evidence="quickly",
            source_start=20,
            source_end=27,
            explanation="The word does not specify an actual deadline.",
            clarification_question="What is the exact expected project delivery date?",
        )

        self.contradiction = ContradictionFinding(
            contradiction_id="CON-001",
            category="authentication",
            first_statement="include login",
            first_start=10,
            first_end=23,
            second_statement="without login",
            second_start=40,
            second_end=53,
            explanation="The request both requires and excludes login.",
            clarification_question="Should the project include login functionality or not?",
        )

    def test_combines_all_finding_types(self):
        results = generate_client_questions(
            [self.missing],
            [self.ambiguity],
            [self.contradiction],
        )

        self.assertEqual(len(results), 2)

    def test_contradictions_receive_high_priority(self):
        results = generate_client_questions(
            [],
            [],
            [self.contradiction],
        )

        self.assertEqual(results[0].priority, "High")

    def test_timeline_questions_receive_high_priority(self):
        results = generate_client_questions(
            [self.missing],
            [],
            [],
        )

        self.assertEqual(results[0].priority, "High")

    def test_duplicate_questions_are_merged(self):
        results = generate_client_questions(
            [self.missing],
            [self.ambiguity],
            [],
        )

        self.assertEqual(len(results), 1)
        self.assertEqual(
            set(results[0].source_types),
            {"Missing", "Ambiguity"},
        )

    def test_duplicate_merge_preserves_source_references(self):
        results = generate_client_questions(
            [self.missing],
            [self.ambiguity],
            [],
        )

        self.assertEqual(len(results[0].source_references), 2)

    def test_missing_information_has_no_fabricated_evidence(self):
        results = generate_client_questions(
            [self.missing],
            [],
            [],
        )

        self.assertEqual(results[0].evidence, [])

    def test_ambiguity_evidence_is_preserved(self):
        results = generate_client_questions(
            [],
            [self.ambiguity],
            [],
        )

        self.assertEqual(
            results[0].evidence[0]["text"],
            "quickly",
        )
        self.assertEqual(
            results[0].evidence[0]["source_start"],
            20,
        )
        self.assertEqual(
            results[0].evidence[0]["source_end"],
            27,
        )

    def test_both_contradiction_statements_are_preserved(self):
        results = generate_client_questions(
            [],
            [],
            [self.contradiction],
        )

        evidence_text = [
            item["text"] for item in results[0].evidence
        ]

        self.assertEqual(
            evidence_text,
            ["include login", "without login"],
        )

    def test_invalid_input_list_is_rejected(self):
        with self.assertRaises(TypeError):
            generate_client_questions(None, [], [])

    def test_invalid_finding_type_is_rejected(self):
        with self.assertRaises(TypeError):
            generate_client_questions(["not a finding"], [], [])

    def test_question_ids_are_unique(self):
        results = generate_client_questions(
            [self.missing],
            [],
            [self.contradiction],
        )

        ids = [item.question_id for item in results]
        self.assertEqual(len(ids), len(set(ids)))

    def test_empty_inputs_return_empty_list(self):
        results = generate_client_questions([], [], [])
        self.assertEqual(results, [])


if __name__ == "__main__":
    unittest.main()
