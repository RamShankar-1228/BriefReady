"""Deterministic language detection and localization helpers for BriefReady.

Supports English ("en"), Hindi in Devanagari ("hi"), Romanized Hinglish ("hinglish"),
and mixed English + Hindi/Hinglish ("mixed") without any external NLP/LLM dependencies.
"""

import re
from typing import Dict

DEVANAGARI_CHAR_RE = re.compile(r"[\u0900-\u097F]")
LATIN_WORD_RE = re.compile(r"\b[A-Za-z]{2,}\b")

# Unicode-safe token boundaries that work identically in Python and JS (unlike ASCII-only \b).
DEV_WB_L = r"(?<![\u0900-\u097FA-Za-z0-9_])"
DEV_WB_R = r"(?![\u0900-\u097FA-Za-z0-9_])"

# Unambiguous Romanized Hindi / Hinglish markers (carefully chosen to avoid English collisions).
STRONG_HINGLISH_WORDS = frozenset({
    "mujhe", "mujhko", "hamein", "hame", "hume", "humein", "humko",
    "chahiye", "chaiye", "chahie", "chahta", "chahti", "chahte",
    "jisme", "jismein", "jiske", "jiski", "jiska", "jinme",
    "hona", "honi", "honge", "hoga", "hogi", "hain", "hai",
    "banao", "banani", "banana", "banwana", "banwani", "banaye", "banayein", "banakar",
    "nahi", "nahin", "mat", "abhi", "aur", "bhi", "ek", "kuch",
    "jaldi", "sasta", "sasti", "achha", "accha", "badhiya", "badiya",
    "aasaan", "asan", "tez", "baad", "karna", "karni", "karne", "karo", "karke",
    "sake", "sakein", "sakte", "sakti", "dijiye", "denge", "dunga", "dein",
    "bhejenge", "bhejunga", "bhej", "bhejna",
    "hamare", "humare", "hamara", "humara", "hamari", "humari", "mere", "mera", "meri", "apne", "apna", "apni",
    "liye", "mein", "lekin", "magar", "halanki", "agar", "bina",
    "zaroorat", "zarurat", "jarurat", "jaroorat", "samay", "tarikh", "tithi",
    "hafte", "mahine", "mahino", "din", "dino", "wala", "wali", "wale",
    "paisa", "paise", "rupaye", "rupees", "dukan", "dokan", "grahak", "vyapar", "karobar",
    "shamil", "bhavishya", "pehle", "dusre", "doosre", "kaam", "kam", "jyada", "zyada",
})

# Secondary Hinglish words that can overlap with English in isolation (e.g. "me", "ho", "par", "se", "to")
SECONDARY_HINGLISH_WORDS = frozenset({
    "me", "ho", "par", "se", "ko", "ki", "ka", "ke", "pe", "ya", "hi", "kar", "de", "do",
})

# English grammatical/structural words used to distinguish pure Hinglish from Mixed English+Hinglish.
ENGLISH_STRUCTURAL_WORDS = frozenset({
    "the", "and", "for", "with", "build", "create", "develop", "make",
    "want", "need", "needs", "should", "must", "will", "that", "where",
    "which", "this", "from", "within", "without", "does", "not", "have",
    "has", "are", "can", "please", "include", "support", "require",
    "requires", "allow", "enable", "actually", "however", "although",
})

LANGUAGE_LABELS: Dict[str, str] = {
    "en": "English",
    "hi": "Hindi (Devanagari)",
    "hinglish": "Hinglish",
    "mixed": "Mixed (English + Hindi/Hinglish)",
}


def detect_language(source_text: str) -> str:
    """
    Deterministically detect the primary language of a client request.

    Returns one of: "en", "hi", "hinglish", "mixed".
    """
    if not isinstance(source_text, str) or not source_text.strip():
        return "en"

    devanagari_chars = len(DEVANAGARI_CHAR_RE.findall(source_text))
    latin_words = [w.lower() for w in LATIN_WORD_RE.findall(source_text)]
    latin_count = len(latin_words)

    english_struct_hits = sum(1 for w in latin_words if w in ENGLISH_STRUCTURAL_WORDS)
    strong_hinglish_hits = sum(1 for w in latin_words if w in STRONG_HINGLISH_WORDS)
    secondary_hinglish_hits = sum(1 for w in latin_words if w in SECONDARY_HINGLISH_WORDS)

    if devanagari_chars >= 3:
        # Pure Devanagari Hindi vs Mixed Devanagari + English/Hinglish
        if english_struct_hits >= 2 or (latin_count >= 5 and (latin_count * 6) >= devanagari_chars):
            return "mixed"
        return "hi"

    if strong_hinglish_hits >= 2 or (strong_hinglish_hits >= 1 and secondary_hinglish_hits >= 2):
        # Distinguish English + Hinglish mixed requests from predominantly Hinglish requests.
        if english_struct_hits >= 2:
            return "mixed"
        return "hinglish"

    return "en"


def get_language_label(language: str) -> str:
    """Return a human-readable label for a detected language code."""
    return LANGUAGE_LABELS.get(language, "English")


LOCALIZED_QUESTIONS: Dict[str, Dict[str, str]] = {
    # Completeness / Missing Information
    "missing_deadline": {
        "hi": "प्रोजेक्ट की सटीक डिलीवरी तारीख या समय-सीमा क्या है?",
        "hinglish": "Project ki exact expected delivery date ya timeline kya hai?",
    },
    "missing_business": {
        "hi": "आपके व्यवसाय या ब्रांड का नाम क्या है और यह क्या सेवाएं प्रदान करता है?",
        "hinglish": "Aapke business ya brand ka naam kya hai, aur yeh kya karta hai?",
    },
    "missing_content_date": {
        "hi": "वेबसाइट/ऐप के लिए सामग्री, टेक्स्ट और इमेज किस तारीख तक उपलब्ध कराई जाएंगी?",
        "hinglish": "Content, text aur images kis date tak provide kiye jayenge?",
    },
    "missing_acceptance": {
        "hi": "प्रोजेक्ट को पूर्ण और स्वीकृत मानने के लिए कौन सी शर्तें पूरी होनी चाहिए?",
        "hinglish": "Project ko complete aur approved maanne ke liye kya conditions puri honi chahiye?",
    },
    "missing_contact_func": {
        "hi": "क्या कॉन्टैक्ट सेक्शन में केवल जानकारी दिखानी है या वर्किंग कॉन्टैक्ट फॉर्म भी चाहिए?",
        "hinglish": "Kya contact section me sirf static details chahiye ya ek working contact form bhi hona chahiye?",
    },
    "missing_budget": {
        "hi": "इस प्रोजेक्ट के लिए आपका अनुमानित बजट क्या है?",
        "hinglish": "Is project ke liye aapka approximate budget range kya hai?",
    },
    "missing_mobile_platform": {
        "hi": "मोबाइल ऐप किन प्लेटफॉर्म (iOS, Android, या दोनों) के लिए बनाया जाना है?",
        "hinglish": "Mobile app kin platforms (iOS, Android, ya dono) par support hona chahiye?",
    },
    "missing_required_features": {
        "hi": "प्रारंभिक संस्करण में कौन से विशिष्ट पेज या मुख्य फीचर्स शामिल होने चाहिए?",
        "hinglish": "Initial release me kaunse specific pages ya core features include hone chahiye?",
    },
    "missing_target_audience": {
        "hi": "प्रमुख उपयोगकर्ता (target users) कौन हैं और उनकी क्या भूमिकाएं होंगी?",
        "hinglish": "Primary target users kaun hain aur unke kya roles honge?",
    },
    "missing_design_refs": {
        "hi": "क्या आपके पास कोई वायरफ्रेम, मॉकअप या ब्रांड गाइडलाइंस साझा करने के लिए उपलब्ध हैं?",
        "hinglish": "Kya aapke paas share karne ke liye existing wireframes, mockups ya brand guidelines hain?",
    },
    "missing_integrations": {
        "hi": "कौन सी विशिष्ट थर्ड-पार्टी सेवाएं या पेमेंट/API प्रोवाइडर (जैसे Razorpay, Stripe, UPI) इंटीग्रेट करने हैं?",
        "hinglish": "Kaunse specific third-party services ya payment/API providers (jaise Razorpay, Stripe, UPI) integrate karne hain?",
    },
    "missing_security": {
        "hi": "कौन से सुरक्षा मानक या अनुपालन नियम (जैसे HTTPS, 2FA, डेटा एन्क्रिप्शन) लागू होने चाहिए?",
        "hinglish": "Kaunse security controls ya compliance standards (jaise HTTPS, 2FA, encryption) required hain?",
    },
    "missing_maintenance": {
        "hi": "लॉन्च के बाद होस्टिंग, डिप्लॉयमेंट और नियमित रखरखाव कौन संभालेगा?",
        "hinglish": "Launch ke baad hosting, deployment aur ongoing maintenance kaun manage karega?",
    },
    # Ambiguity questions
    "amb_design": {
        "hi": "आप किस प्रकार की डिज़ाइन शैली या विज़ुअल रेफरेंस पसंद करते हैं?",
        "hinglish": "Aap kis design style ya visual reference ko prefer karte hain?",
    },
    "amb_scope": {
        "hi": "प्रारंभिक संस्करण में कौन से विशिष्ट फीचर्स शामिल किए जाने चाहिए?",
        "hinglish": "Initial version me kaunse exact features include hone chahiye?",
    },
    "amb_timeline": {
        "hi": "प्रोजेक्ट की सटीक डिलीवरी तारीख या समय-सीमा क्या है?",
        "hinglish": "Project ki exact expected delivery date ya timeline kya hai?",
    },
    "amb_usability": {
        "hi": "उपयोगकर्ताओं के लिए कौन से कार्य सबसे सरल और सहज होने चाहिए?",
        "hinglish": "Users ke liye kaunse workflows sabse easy aur simple hone chahiye?",
    },
    "amb_performance": {
        "hi": "आप किस लोडिंग समय या परफॉर्मेंस लक्ष्य की अपेक्षा करते हैं?",
        "hinglish": "Aapka expected loading time ya performance target kya hai?",
    },
    "amb_budget": {
        "hi": "इस प्रोजेक्ट के लिए आपका अनुमानित बजट क्या है?",
        "hinglish": "Is project ke liye aapka approximate budget range kya hai?",
    },
    "amb_quality": {
        "hi": "कौन से विशिष्ट गुणवत्ता मानक या स्वीकृति मापदंड पूरे होने चाहिए?",
        "hinglish": "Kaunse specific quality standards ya acceptance criteria meet hone chahiye?",
    },
    "amb_security": {
        "hi": "कौन सी सुरक्षा आवश्यकताएं या सुरक्षा उपाय अपेक्षित हैं?",
        "hinglish": "Kaunsi specific security requirements ya protections expected hain?",
    },
    "amb_scalability": {
        "hi": "सिस्टम को कितने उपयोगकर्ताओं या ट्रैफिक लोड को सपोर्ट करना चाहिए?",
        "hinglish": "System ko kitne user volume ya traffic load ko support karna chahiye?",
    },
    "amb_design_ref": {
        "hi": "क्या आप 1-2 वेबसाइट या डिज़ाइन रेफरेंस साझा कर सकते हैं जिन्हें हम फॉलो करें?",
        "hinglish": "Kya aap 1-2 visual design references share kar sakte hain jinhe hum match karein?",
    },
    "amb_full_scope": {
        "hi": "कौन से विशिष्ट फीचर्स अनिवार्य रूप से शामिल किए जाने चाहिए?",
        "hinglish": "Kaunse specific features zaroor include hone chahiye?",
    },
    # Contradiction questions
    "con_authentication": {
        "hi": "क्या प्रोजेक्ट में लॉगिन/ऑथेंटिकेशन फीचर शामिल होना चाहिए या नहीं?",
        "hinglish": "Kya project me login/authentication functionality include honi chahiye ya nahi?",
    },
    "con_contact_form": {
        "hi": "क्या प्रोजेक्ट में वर्किंग कॉन्टैक्ट फॉर्म शामिल होना चाहिए या नहीं?",
        "hinglish": "Kya project me working contact form include hona chahiye ya nahi?",
    },
    "con_mobile_support": {
        "hi": "क्या एप्लिकेशन को मोबाइल डिवाइस सपोर्ट करना चाहिए या केवल डेस्कटॉप के लिए होना चाहिए?",
        "hinglish": "Kya application mobile devices par responsive hona chahiye ya sirf desktop-only?",
    },
    "con_online_payments": {
        "hi": "क्या प्रोजेक्ट में ऑनलाइन पेमेंट/भुगतान सुविधा शामिल होनी चाहिए या नहीं?",
        "hinglish": "Kya project me online payment / payment gateway include hona chahiye ya nahi?",
    },
    "con_admin_dashboard": {
        "hi": "क्या प्रोजेक्ट में एडमिन डैशबोर्ड/पैनल शामिल होना चाहिए या नहीं?",
        "hinglish": "Kya project me admin dashboard/panel include hona chahiye ya nahi?",
    },
    "con_booking_system": {
        "hi": "क्या प्रोजेक्ट में बुकिंग सिस्टम शामिल होना चाहिए या नहीं?",
        "hinglish": "Kya project me booking system include hona chahiye ya nahi?",
    },
}


def localize_question(key: str, language: str, fallback_en: str) -> str:
    """
    Return the clarification question in the client's detected language.

    For English ("en"), always returns fallback_en unchanged to preserve exact backwards compatibility.
    """
    if language == "en":
        return fallback_en
    bucket = LOCALIZED_QUESTIONS.get(key)
    if not bucket:
        return fallback_en
    if language == "hi":
        return bucket.get("hi", fallback_en)
    # "hinglish" and "mixed" both get natural Hinglish questions.
    return bucket.get("hinglish", fallback_en)
