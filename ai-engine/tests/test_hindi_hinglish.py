"""Comprehensive unit and regression tests for Hindi, Hinglish, Mixed, and Round 3 accuracy."""

import unittest

from briefready_ai.language import detect_language, get_language_label
from briefready_ai.pipeline import analyze_request


class HindiHinglishPipelineTests(unittest.TestCase):
    def test_language_detection_english_hindi_hinglish_mixed(self):
        self.assertEqual(
            detect_language("Build a modern website with homepage and contact form."),
            "en",
        )
        self.assertEqual(get_language_label("en"), "English")

        self.assertEqual(
            detect_language("हमें अपने बिजनेस के लिए एक सिंपल वेबसाइट बनवानी है।"),
            "hi",
        )
        self.assertEqual(get_language_label("hi"), "Hindi (Devanagari)")

        self.assertEqual(
            detect_language(
                "Mujhe ek modern ecommerce website banwani hai jaldi. Admin panel nahi chahiye."
            ),
            "hinglish",
        )
        self.assertEqual(get_language_label("hinglish"), "Hinglish")

        self.assertEqual(
            detect_language(
                "हमें 4 weeks में एक web application और online payment system बनवानी है।"
            ),
            "mixed",
        )
        self.assertEqual(get_language_label("mixed"), "Mixed (English + Hindi/Hinglish)")

    def test_hinglish_ecommerce_prompt_example(self):
        req = (
            "Mujhe ek modern ecommerce website banwani hai jaldi. "
            "Isme homepage, product catalog, cart, aur online payment hona chahiye. "
            "Admin panel nahi chahiye. Mobile friendly aur simple rakho. "
            "Content baad me bhej dunga."
        )
        res = analyze_request(req)
        self.assertEqual(res.detected_language, "hinglish")
        self.assertEqual(res.language_label, "Hinglish")
        self.assertEqual(res.summary["contradictions"], 0)
        self.assertGreaterEqual(res.summary["confirmed"], 5)
        self.assertGreaterEqual(res.summary["excluded"], 1)
        self.assertGreaterEqual(res.summary["unclear"], 3)
        self.assertGreaterEqual(res.summary["missing"], 3)

        # Admin panel must be Excluded and never Confirmed
        excluded_items = {r["item"].lower() for r in res.brief["excluded_requirements"]}
        confirmed_items = {r["item"].lower() for r in res.brief["confirmed_requirements"]}
        self.assertTrue(any("admin panel" in item for item in excluded_items))
        self.assertFalse(any("admin panel" in item for item in confirmed_items))

        # Exact verbatim evidence check
        for cand in res.extracted_candidates:
            self.assertEqual(req[cand["source_start"]:cand["source_end"]], cand["evidence"])

        # Clarification questions should be localized in Hinglish (not pure English)
        self.assertGreaterEqual(len(res.client_questions), 5)
        joined_q = " ".join(q["question"].lower() for q in res.client_questions)
        self.assertTrue(
            any(tok in joined_q for tok in ("kya", "kab", "kitna", "kaun", "ke liye")),
            f"Expected Hinglish clarification questions, got: {joined_q}",
        )

    def test_hindi_devanagari_website_prompt_example(self):
        req = (
            "हमें अपने बिजनेस के लिए एक सिंपल और मॉडर्न वेबसाइट जल्दी बनवानी है। "
            "इसमें होमपेज, सर्विसेज पेज और कॉन्टैक्ट फॉर्म होना चाहिए। "
            "पेमेंट सिस्टम नहीं चाहिए। कंटेंट बाद में देंगे।"
        )
        res = analyze_request(req)
        self.assertEqual(res.detected_language, "hi")
        self.assertEqual(res.language_label, "Hindi (Devanagari)")
        self.assertEqual(res.summary["contradictions"], 0)
        self.assertGreaterEqual(res.summary["confirmed"], 4)
        self.assertGreaterEqual(res.summary["excluded"], 1)
        self.assertGreaterEqual(res.summary["unclear"], 3)
        self.assertGreaterEqual(res.summary["missing"], 3)

        # Payment system must be Excluded
        excluded_items = {r["item"] for r in res.brief["excluded_requirements"]}
        self.assertTrue(any("पेमेंट" in item for item in excluded_items))

        # Exact verbatim Devanagari offsets
        for cand in res.extracted_candidates:
            self.assertEqual(req[cand["source_start"]:cand["source_end"]], cand["evidence"])
        for amb in res.ambiguities:
            self.assertEqual(req[amb["source_start"]:amb["source_end"]], amb["evidence"])

        # Clarification questions must be in Hindi Devanagari
        self.assertGreaterEqual(len(res.client_questions), 4)
        self.assertTrue(
            all(any("\u0900" <= ch <= "\u097F" for ch in q["question"]) for q in res.client_questions),
            "Expected Devanagari Hindi clarification questions.",
        )

    def test_hinglish_contradiction_prompt_example(self):
        req = (
            "Website me online payment aur login system chahiye, "
            "lekin payment gateway nahi chahiye aur login bhi nahi hona chahiye."
        )
        res = analyze_request(req)
        self.assertEqual(res.detected_language, "hinglish")
        self.assertEqual(res.summary["contradictions"], 2)
        self.assertGreaterEqual(res.summary["disputed"], 2)

        categories = {c["category"] for c in res.contradictions}
        self.assertEqual(categories, {"online_payments", "authentication"})

        # Exact offsets for both sides of each contradiction
        for c in res.contradictions:
            self.assertEqual(req[c["first_start"]:c["first_end"]], c["first_statement"])
            self.assertEqual(req[c["second_start"]:c["second_end"]], c["second_statement"])

    def test_hinglish_and_hindi_phased_roadmap_no_false_contradiction(self):
        hinglish_phased = (
            "Abhi online payment nahi chahiye. Baad mein online payment add karenge."
        )
        res1 = analyze_request(hinglish_phased)
        self.assertEqual(res1.summary["contradictions"], 0)

        mixed_phased = (
            "पहले चरण में ऑनलाइन पेमेंट नहीं चाहिए। दूसरे चरण में ऑनलाइन पेमेंट जोड़ेंगे।"
        )
        res2 = analyze_request(mixed_phased)
        self.assertEqual(res2.summary["contradictions"], 0)

    def test_conditional_optional_requirement_is_unclear_not_confirmed(self):
        req = (
            "Build a web application with a homepage within 4 weeks. "
            "Online payments are optional if budget allows."
        )
        res = analyze_request(req)
        self.assertEqual(res.summary["contradictions"], 0)
        payment_reqs = [
            r for r in res.requirements if "payment" in r["item"].lower()
        ]
        self.assertTrue(payment_reqs)
        self.assertTrue(all(r["status"] == "Unclear" for r in payment_reqs))

    def test_deterministic_idempotency_across_languages(self):
        inputs = [
            "Mujhe ek ecommerce website banwani hai jaldi. Admin panel nahi chahiye.",
            "हमें अपने बिजनेस के लिए वेबसाइट बनवानी है। पेमेंट सिस्टम नहीं चाहिए।",
        ]
        for text in inputs:
            first = analyze_request(text).to_dict()
            second = analyze_request(text).to_dict()
            self.assertEqual(first, second)

    def test_hindi_budget_and_deadline_detected_as_present(self):
        req = (
            "हमें अपने बिजनेस नाम आरोग्य के लिए वेबसाइट और बुकिंग सिस्टम बनवाना है। "
            "बजट 50000 रुपये है और 4 हफ्ते में चाहिए। "
            "जब बुकिंग फॉर्म और ईमेल सबमिशन सही काम करे तब काम पूरा माना जाएगा।"
        )
        res = analyze_request(req)
        missing_cats = {m["category"] for m in res.missing_information}
        self.assertNotIn("timeline", missing_cats)
        self.assertNotIn("budget", missing_cats)


if __name__ == "__main__":
    unittest.main()
