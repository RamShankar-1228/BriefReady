"""Extended regression and edge-case tests for the BriefReady Python AI engine."""

import sys
import unittest
from pathlib import Path

AI_ENGINE_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(AI_ENGINE_ROOT))

from briefready_ai.ambiguity.detector import detect_ambiguities
from briefready_ai.classification.classifier import classify_requirements
from briefready_ai.completeness.missing import identify_missing_information
from briefready_ai.contradictions.detector import detect_contradictions
from briefready_ai.evidence.validator import verify_evidence
from briefready_ai.extraction.requirements import (
    RequirementCandidate,
    extract_requirements,
)
from briefready_ai.pipeline import analyze_request


class NegativeRequirementTests(unittest.TestCase):
    def test_should_not_include_login_is_excluded(self):
        source = "The website should not include login."
        result = analyze_request(source)

        login_reqs = [r for r in result.requirements if r["item"].lower() == "login"]
        self.assertEqual(len(login_reqs), 1)
        self.assertEqual(login_reqs[0]["status"], "Excluded")
        self.assertEqual(result.summary["excluded"], 1)
        self.assertEqual(len(result.brief["excluded_requirements"]), 1)
        self.assertNotIn(
            "login",
            [r["item"].lower() for r in result.brief["confirmed_requirements"]],
        )

    def test_payments_are_not_required_is_excluded(self):
        source = "Build a website with a homepage. Payments are not required."
        result = analyze_request(source)

        payment_reqs = [
            r for r in result.requirements if "payment" in r["item"].lower()
        ]
        self.assertEqual(len(payment_reqs), 1)
        self.assertEqual(payment_reqs[0]["status"], "Excluded")
        self.assertEqual(
            source[payment_reqs[0]["source_start"]:payment_reqs[0]["source_end"]],
            payment_reqs[0]["evidence"],
        )

    def test_do_not_build_admin_dashboard_is_excluded(self):
        source = "Build a landing page. Do not build an admin dashboard."
        result = analyze_request(source)

        admin_reqs = [
            r for r in result.requirements if "admin dashboard" in r["item"].lower()
        ]
        self.assertEqual(len(admin_reqs), 1)
        self.assertEqual(admin_reqs[0]["status"], "Excluded")
        self.assertIn(
            "landing page",
            [r["item"].lower() for r in result.brief["confirmed_requirements"]],
        )
        self.assertIn(
            "admin dashboard",
            [r["item"].lower() for r in result.brief["excluded_requirements"]],
        )


class PhaseAndContextContradictionTests(unittest.TestCase):
    def test_phased_roadmap_is_not_flagged_as_contradiction(self):
        source = (
            "Phase 1 does not support payments. "
            "Phase 2 will support payments."
        )
        conflicts = detect_contradictions(source)
        self.assertEqual(conflicts, [])

        result = analyze_request(source)
        self.assertEqual(result.summary["contradictions"], 0)
        statuses = [
            r["status"]
            for r in result.requirements
            if "payment" in r["item"].lower()
        ]
        self.assertEqual(statuses, ["Excluded", "Confirmed"])

    def test_mvp_vs_v2_is_not_flagged_as_contradiction(self):
        source = "MVP excludes login functionality. v2 will include login functionality."
        self.assertEqual(detect_contradictions(source), [])

    def test_same_phase_conflict_is_flagged(self):
        source = "Phase 1 must include login, and Phase 1 must not include login."
        conflicts = detect_contradictions(source)
        self.assertEqual(len(conflicts), 1)
        self.assertEqual(conflicts[0].category, "authentication")

    def test_responsive_vs_desktop_only_marks_responsive_disputed(self):
        source = "Build a responsive website. Launch as desktop-only."
        result = analyze_request(source)

        self.assertEqual(result.summary["contradictions"], 1)
        disputed_items = {
            r["item"].lower() for r in result.brief["disputed_requirements"]
        }
        confirmed_items = {
            r["item"].lower() for r in result.brief["confirmed_requirements"]
        }
        self.assertIn("responsive", disputed_items)
        self.assertIn("desktop-only", disputed_items)
        self.assertNotIn("responsive", confirmed_items)


class ExpandedDomainAndCompletenessTests(unittest.TestCase):
    def test_multiple_requirements_in_single_sentence(self):
        source = (
            "Build a cross-platform mobile app with user roles, PostgreSQL, "
            "REST API, file uploads, push notifications, 2FA, WCAG 2.1 AA, "
            "under 2 seconds load time, and budget of $15,000 by 2026-12-15."
        )
        result = analyze_request(source)
        categories = {r["category"] for r in result.requirements}
        for expected in {
            "platform",
            "user_role",
            "database",
            "integration",
            "feature",
            "security",
            "accessibility",
            "performance",
            "budget",
            "timeline",
        }:
            self.assertIn(expected, categories)

        # Verify every offset slices cleanly
        for cand in result.extracted_candidates:
            self.assertEqual(
                source[cand["source_start"]:cand["source_end"]],
                cand["evidence"],
            )

    def test_day_first_and_iso_deadlines_clear_missing_timeline(self):
        for text in [
            "Build a website with a homepage by 12 December.",
            "Build a website with a homepage by 2026-12-15.",
            "Build a website with a homepage by Q2 2027.",
        ]:
            missing_cats = {m.category for m in identify_missing_information(text)}
            self.assertNotIn("timeline", missing_cats, text)

    def test_context_triggered_missing_checks(self):
        source = (
            "Build an affordable secure mobile app with third-party integrations "
            "and ongoing support."
        )
        missing_cats = {m.category for m in identify_missing_information(source)}
        self.assertIn("budget", missing_cats)
        self.assertIn("platform", missing_cats)
        self.assertIn("integrations", missing_cats)
        self.assertIn("security", missing_cats)
        self.assertIn("maintenance", missing_cats)

    def test_ambiguous_language_and_deduplicated_timeline_questions(self):
        source = (
            "Build a modern, simple, fast, secure, affordable, professional, "
            "user-friendly, scalable, easy to use, minimalist website quickly."
        )
        ambiguities = detect_ambiguities(source)
        found = {a.term.lower() for a in ambiguities}
        for term in {
            "modern",
            "simple",
            "fast",
            "secure",
            "affordable",
            "professional",
            "user-friendly",
            "scalable",
            "easy to use",
            "minimalist",
            "quickly",
        }:
            self.assertIn(term, found)

        # Timeline question from missing deadline and 'quickly' ambiguity should merge cleanly.
        result = analyze_request(source)
        timeline_questions = [
            q for q in result.client_questions if q["category"] == "timeline"
        ]
        self.assertEqual(len(timeline_questions), 1)
        self.assertEqual(
            set(timeline_questions[0]["source_types"]),
            {"Missing", "Ambiguity"},
        )

    def test_structured_brief_sections_populated(self):
        source = (
            "The goal is to automate clinic bookings. Build a web application "
            "with user roles, PostgreSQL, HTTPS, and booking system within 4 weeks. "
            "Do not build an admin dashboard. Considered complete when booking works."
        )
        result = analyze_request(source)
        brief = result.brief
        self.assertTrue(brief["goals"])
        self.assertIn("automate clinic bookings", brief["goals"][0].lower())
        self.assertIn("user roles", [u.lower() for u in brief["target_users"]])
        self.assertTrue(brief["technical_considerations"])
        self.assertTrue(brief["timeline"])
        self.assertTrue(brief["acceptance_criteria"])
        self.assertEqual(len(brief["excluded_requirements"]), 1)


class RobustnessAndEdgeCaseTests(unittest.TestCase):
    def test_unicode_input_preserves_exact_offsets(self):
        source = (
            "🚀 Build a modern café website for naïve users — "
            "with a homepage, booking system, and résumé file uploads by 2026-11-30."
        )
        result = analyze_request(source)
        self.assertEqual(result.source_request, source)
        for cand in result.extracted_candidates:
            self.assertEqual(
                source[cand["source_start"]:cand["source_end"]],
                cand["evidence"],
            )
        for amb in result.ambiguities:
            self.assertEqual(
                source[amb["source_start"]:amb["source_end"]],
                amb["evidence"],
            )

    def test_very_long_input_completes_cleanly(self):
        repeated = (
            "The client needs a responsive website with a homepage, services page, "
            "and contact form within 3 weeks. "
        )
        source = repeated * 200  # ~20,000 characters
        result = analyze_request(source)
        self.assertEqual(result.source_request, source)
        self.assertGreater(result.summary["confirmed"], 100)
        for cand in result.extracted_candidates[:50]:
            self.assertEqual(
                source[cand["source_start"]:cand["source_end"]],
                cand["evidence"],
            )

    def test_invalid_evidence_offsets_rejected(self):
        source = "Build a website."
        bad_candidates = [
            RequirementCandidate("REQ-001", "website", "deliverable", "website", 10, 5),
            RequirementCandidate("REQ-002", "website", "deliverable", "website", 0, 999),
            RequirementCandidate("REQ-003", "website", "deliverable", "website", -2, 4),
        ]
        for cand in bad_candidates:
            with self.assertRaises(ValueError):
                verify_evidence(source, [cand])
            with self.assertRaises(ValueError):
                classify_requirements(source, [cand])


if __name__ == "__main__":
    unittest.main()
