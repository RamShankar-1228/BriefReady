import sys
import unittest
from pathlib import Path

AI_ENGINE_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(AI_ENGINE_ROOT))

from briefready_ai.contradictions.detector import detect_contradictions


class ContradictionDetectionTests(unittest.TestCase):

    def test_detects_login_conflict(self):
        source = "Include login. No login is required."

        results = detect_contradictions(source)

        self.assertEqual(len(results), 1)
        self.assertEqual(results[0].category, "authentication")

    def test_detects_contact_form_conflict(self):
        source = "Include a contact form. No contact form is required."

        results = detect_contradictions(source)

        self.assertEqual(len(results), 1)
        self.assertEqual(results[0].category, "contact_form")

    def test_detects_mobile_support_conflict(self):
        source = "Make it mobile-friendly. The application is desktop-only."

        results = detect_contradictions(source)

        self.assertEqual(len(results), 1)
        self.assertEqual(results[0].category, "mobile_support")

    def test_detects_payment_conflict(self):
        source = "Include online payments. Do not support online payments."

        results = detect_contradictions(source)

        self.assertEqual(len(results), 1)
        self.assertEqual(results[0].category, "online_payments")

    def test_preserves_both_exact_statements(self):
        source = "Include login. No login is required."

        result = detect_contradictions(source)[0]

        self.assertEqual(
            source[result.first_start:result.first_end],
            result.first_statement,
        )

        self.assertEqual(
            source[result.second_start:result.second_end],
            result.second_statement,
        )

    def test_both_statements_have_valid_offsets(self):
        source = "Include login. No login is required."

        for result in detect_contradictions(source):
            self.assertEqual(
                source[result.first_start:result.first_end],
                result.first_statement,
            )
            self.assertEqual(
                source[result.second_start:result.second_end],
                result.second_statement,
            )

    def test_clarification_question_is_present(self):
        source = "Include login. No login is required."

        for result in detect_contradictions(source):
            self.assertTrue(result.clarification_question.strip())

    def test_no_conflict_returns_empty_list(self):
        source = "Build a mobile-friendly website with a homepage."

        self.assertEqual(detect_contradictions(source), [])

    def test_empty_request_returns_empty_list(self):
        self.assertEqual(detect_contradictions(""), [])

    def test_non_string_input_is_rejected(self):
        with self.assertRaises(TypeError):
            detect_contradictions(None)


if __name__ == "__main__":
    unittest.main()
