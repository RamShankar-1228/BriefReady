"""Regression tests for general natural-language requirement extraction and cross-domain coverage."""

import sys
import unittest
from pathlib import Path

AI_ENGINE_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(AI_ENGINE_ROOT))

from briefready_ai.pipeline.analyzer import analyze_request


FOOD_DELIVERY_REQUEST = (
    "I want to build an online food delivery platform where customers can browse restaurants, "
    "order food, make online payments, and track their deliveries. "
    "Restaurants should manage menus and orders. "
    "Admin should manage users and restaurants. "
    "The app should work on mobile and desktop."
)


class GeneralExtractionTests(unittest.TestCase):
    def test_food_delivery_request_extracts_all_explicit_requirements_with_exact_offsets(self):
        result = analyze_request(FOOD_DELIVERY_REQUEST).to_dict()

        for cand in result["extracted_candidates"]:
            self.assertEqual(
                FOOD_DELIVERY_REQUEST[cand["source_start"]:cand["source_end"]],
                cand["evidence"],
            )
            self.assertEqual(cand["item"], cand["evidence"])

        items_lower = {r["item"].lower() for r in result["requirements"]}
        expected_phrases = {
            "online food delivery platform",
            "customers",
            "browse restaurants",
            "order food",
            "online payments",
            "track their deliveries",
            "restaurants",
            "manage menus and orders",
            "admin",
            "manage users and restaurants",
            "work on mobile and desktop",
        }
        self.assertTrue(
            expected_phrases.issubset(items_lower),
            f"Missing extracted phrases: {expected_phrases - items_lower}",
        )
        self.assertEqual(result["summary"]["confirmed"], len(result["requirements"]))
        self.assertEqual(result["summary"]["contradictions"], 0)
        self.assertEqual(
            {u.lower() for u in result["brief"]["target_users"]},
            {"customers", "restaurants", "admin"},
        )
        self.assertTrue(
            any(
                "mobile and desktop" in tech.lower()
                for tech in result["brief"]["technical_considerations"]
            )
        )

    def test_general_extraction_works_across_edtech_lms_domain(self):
        text = (
            "Build a learning management system. Teachers should be able to upload lessons, "
            "grade assignments, and message students. Students can enroll in courses and "
            "download certificates. Available on iOS and Android."
        )
        result = analyze_request(text).to_dict()
        items = {r["item"].lower() for r in result["requirements"]}

        for phrase in (
            "learning management system",
            "upload lessons",
            "grade assignments",
            "message students",
            "enroll in courses",
            "download certificates",
            "available on ios and android",
        ):
            self.assertIn(phrase, items)

        # Should NOT falsely flag 'required_features' missing when functional features are extracted.
        missing_categories = {m["category"] for m in result["missing_information"]}
        self.assertNotIn("required_features", missing_categories)

    def test_general_extraction_supports_allow_clauses_and_excluded_permissions(self):
        text = (
            "Create a telehealth patient portal where patients can schedule appointments, "
            "view lab results, and download prescriptions. Allow doctors to review charts "
            "and issue prescriptions. Guests cannot edit settings or delete accounts."
        )
        result = analyze_request(text).to_dict()

        confirmed = {r["item"].lower() for r in result["brief"]["confirmed_requirements"]}
        excluded = {r["item"].lower() for r in result["brief"]["excluded_requirements"]}

        self.assertIn("telehealth patient portal", confirmed)
        self.assertIn("schedule appointments", confirmed)
        self.assertIn("view lab results", confirmed)
        self.assertIn("download prescriptions", confirmed)
        self.assertIn("review charts", confirmed)
        self.assertIn("issue prescriptions", confirmed)
        self.assertIn("edit settings", excluded)
        self.assertIn("delete accounts", excluded)

    def test_general_extraction_supports_ability_to_and_three_platforms(self):
        text = (
            "We need a multi-vendor marketplace with the ability to export reports and "
            "invite team members. Sellers can list products, track inventory, and process refunds. "
            "It must run on web, mobile, and desktop."
        )
        result = analyze_request(text).to_dict()
        items = {r["item"].lower() for r in result["requirements"]}

        for phrase in (
            "multi-vendor marketplace",
            "export reports",
            "invite team members",
            "list products",
            "track inventory",
            "process refunds",
            "run on web, mobile, and desktop",
        ):
            self.assertIn(phrase, items)

    def test_missing_deadline_and_budget_flagged_on_affordable_ecommerce_request(self):
        text = (
            "Build an affordable e-commerce store where shoppers can browse products, "
            "add items to cart, and complete checkout."
        )
        result = analyze_request(text).to_dict()
        missing_categories = {m["category"] for m in result["missing_information"]}
        self.assertIn("timeline", missing_categories)
        self.assertIn("budget", missing_categories)
        self.assertIn("acceptance_criteria", missing_categories)
        self.assertNotIn("required_features", missing_categories)

    def test_pipeline_output_matches_backend_api_contract_keys(self):
        result = analyze_request(FOOD_DELIVERY_REQUEST).to_dict()
        required_top_keys = {
            "source_request",
            "requirements",
            "extracted_candidates",
            "missing_information",
            "ambiguities",
            "contradictions",
            "client_questions",
            "brief",
            "checklist",
            "summary",
        }
        self.assertTrue(required_top_keys.issubset(result.keys()))

        required_brief_keys = {
            "source_request",
            "project_overview",
            "confirmed_requirements",
            "excluded_requirements",
            "unclear_requirements",
            "disputed_requirements",
            "missing_information",
            "ambiguities",
            "contradictions",
            "checklist",
            "goals",
            "target_users",
            "technical_considerations",
            "dependencies",
            "timeline",
            "open_questions",
            "acceptance_criteria",
        }
        self.assertTrue(required_brief_keys.issubset(result["brief"].keys()))


if __name__ == "__main__":
    unittest.main()
