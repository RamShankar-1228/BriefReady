"""Context-aware, multilingual missing information detection for BriefReady."""

from dataclasses import asdict, dataclass
import re
from typing import List, Optional

from briefready_ai.language import (
    DEV_WB_L,
    DEV_WB_R,
    detect_language,
    localize_question,
)


@dataclass(frozen=True)
class MissingInformation:
    requirement_id: str
    item: str
    category: str
    status: str
    evidence: Optional[str]
    explanation: str
    clarification_question: str

    def to_dict(self) -> dict:
        return asdict(self)


MONTH_NAMES = (
    r"jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|"
    r"may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|"
    r"oct(?:ober)?|nov(?:ember)?|dec(?:ember)?"
)

HINDI_MONTH_NAMES = (
    r"जनवरी|फरवरी|मार्च|अप्रैल|मई|जून|जुलाई|अगस्त|सितंबर|अक्टूबर|नवंबर|दिसंबर"
)

DEADLINE_PATTERN = re.compile(
    rf"\b(?:"
    rf"within\s+\d+\s+(?:hours?|days?|weeks?|months?)"
    rf"|in\s+\d+\s+(?:days?|weeks?|months?)"
    rf"|\d+\s+(?:din|dino|hafte|hafto|mahine|mahino|days?|weeks?|months?)\s+(?:me|mein|ke\s+andar)"
    rf"|(?:by|before|on)\s+\d{{4}}-\d{{2}}-\d{{2}}"
    rf"|(?:by|before|on)\s+\d{{1,2}}[/-]\d{{1,2}}(?:[/-]\d{{2,4}})?"
    rf"|(?:by|before|on)\s+(?:{MONTH_NAMES})\s+\d{{1,2}}(?:,?\s+\d{{4}})?"
    rf"|(?:by|before|on)\s+\d{{1,2}}\s+(?:{MONTH_NAMES})(?:,?\s+\d{{4}})?"
    rf"|\d{{1,2}}\s+(?:{MONTH_NAMES})\s+tak"
    rf"|(?:{MONTH_NAMES})\s+\d{{1,2}}\s+tak"
    rf"|(?:by|before|in)\s+q[1-4]\s+\d{{4}}"
    rf")\b|"
    rf"{DEV_WB_L}(?:"
    rf"\d+\s+(?:दिन|दिनों|हफ्ते|हफ्तों|सप्ताह|महीने|महीनों)\s+(?:में|के\s+अंदर)"
    rf"|\d{{1,2}}\s+(?:{HINDI_MONTH_NAMES})\s+तक"
    rf"){DEV_WB_R}",
    re.IGNORECASE,
)

BUSINESS_MENTION_PATTERN = re.compile(
    rf"\b(?:business|company|brand|dukan|dokan|vyapar|karobar)\b|"
    rf"{DEV_WB_L}(?:व्यवसाय|बिजनेस|कंपनी|ब्रांड|दुकान|व्यापार|कारोबार){DEV_WB_R}",
    re.IGNORECASE,
)

BUSINESS_NAME_PATTERN = re.compile(
    r"\b(?:business|company|brand|dukan|dokan)\s+"
    r"(?:name\s+is|is|called|ka\s+naam)\s*[:=-]?\s*[\w&.-]+|"
    rf"{DEV_WB_L}(?:व्यवसाय|कंपनी|ब्रांड|दुकान)\s+का\s+नाम\s*[:=-]?\s*[\u0900-\u097F\w&.-]+",
    re.IGNORECASE,
)

CONTENT_PROMISE_PATTERN = re.compile(
    r"\b(?:provide|send|share|supply)\b.{0,50}"
    r"\b(?:content|text|images|copy|details)\b|"
    r"\b(?:content|text|images|photos|details)\b.{0,40}"
    r"\b(?:bhejenge|bhejunga|denge|dunga|share\s+karenge|provide\s+karenge)\b|"
    rf"{DEV_WB_L}(?:सामग्री|कंटेंट|टेक्स्ट|इमेज|फोटो){DEV_WB_R}.{{0,40}}"
    rf"{DEV_WB_L}(?:भेजेंगे|देंगे|शेयर\s+करेंगे|उपलब्ध\s+कराएंगे){DEV_WB_R}",
    re.IGNORECASE,
)

CONTENT_DATE_PATTERN = re.compile(
    r"\b(?:content|text|images|copy|photos)\b.{0,50}"
    r"(?:\b(?:by|before|on|within)\b|\b\d+\s+(?:din|hafte|days?|weeks?)\s+(?:me|mein)\b)|"
    rf"{DEV_WB_L}(?:सामग्री|कंटेंट|टेक्स्ट|इमेज|फोटो){DEV_WB_R}.{{0,50}}"
    rf"{DEV_WB_L}(?:\d+\s+(?:दिन|हफ्ते|सप्ताह)\s+में|तक){DEV_WB_R}",
    re.IGNORECASE,
)

ACCEPTANCE_PATTERN = re.compile(
    r"\b(?:acceptance criteria|success criteria|definition of done|"
    r"done when|considered complete|complete\s+mana\s+jayega)\b|"
    rf"{DEV_WB_L}(?:स्वीकृति\s+मापदंड|पूर्ण\s+माना\s+जाएगा){DEV_WB_R}",
    re.IGNORECASE,
)

CONTACT_PATTERN = re.compile(
    r"\b(?:contact section|contact page|contact area|contact form)\b|"
    rf"{DEV_WB_L}(?:कॉन्टैक्ट\s+(?:सेक्शन|पेज|फॉर्म)|संपर्क\s+(?:सेक्शन|पेज|फॉर्म)){DEV_WB_R}",
    re.IGNORECASE,
)

CONTACT_FUNCTIONALITY_PATTERN = re.compile(
    r"\b(?:contact form|submit(?:ting)? a message|send a message|"
    r"email submission|working contact form)\b|"
    rf"{DEV_WB_L}(?:कॉन्टैक्ट\s+फॉर्म|संपर्क\s+फॉर्म|ईमेल\s+सबमिशन){DEV_WB_R}",
    re.IGNORECASE,
)

# Context-justified additional completeness patterns (only triggered when the request signals relevance).
BUDGET_SIGNAL_PATTERN = re.compile(
    r"\b(?:budget|affordable|cheap|cost[- ]effective|low[- ]cost|quote|pricing\s+estimate|"
    r"sasta|sasti|kam\s+budget|kharcha|paise)\b|"
    rf"{DEV_WB_L}(?:बजट|सस्ता|सस्ती|कम\s+बजट|खर्च){DEV_WB_R}",
    re.IGNORECASE,
)
BUDGET_VALUE_PATTERN = re.compile(
    r"(?:[$€£₹]\s?\d[\d,]*(?:\.\d+)?[kKmM]?|\b\d[\d,]*(?:\.\d+)?\s*(?:USD|EUR|GBP|INR|dollars?|euros?|rs\.?|rupees?|lakh|lakhs|hazar|hazaar)\b|"
    rf"{DEV_WB_L}\d[\d,]*(?:\.\d+)?\s*(?:रुपये|लाख|हजार|हज़ार){DEV_WB_R})",
    re.IGNORECASE,
)

MOBILE_APP_SIGNAL_PATTERN = re.compile(
    r"\b(?:mobile\s+app(?:lication)?)\b|"
    rf"{DEV_WB_L}(?:मोबाइल\s+ऐप|मोबाइल\s+एप्लिकेशन){DEV_WB_R}",
    re.IGNORECASE,
)
MOBILE_PLATFORM_SPEC_PATTERN = re.compile(
    r"\b(?:ios|android|cross[- ]platform|react\s+native|flutter|pwa|progressive\s+web\s+app)\b|"
    rf"{DEV_WB_L}(?:एंड्रॉइड|आईओएस|क्रॉस[- ]प्लेटफॉर्म){DEV_WB_R}",
    re.IGNORECASE,
)

GENERIC_CONTAINER_PATTERN = re.compile(
    r"\b(?:website|web\s+app(?:lication)?|mobile\s+app(?:lication)?|platform|portal|system|software|online\s+(?:store|dukan|dokan))\b|"
    rf"{DEV_WB_L}(?:वेबसाइट|वेब\s+ऐप|मोबाइल\s+ऐप|ऐप|प्लेटफॉर्म|पोर्टल|ऑनलाइन\s+(?:स्टोर|दुकान)){DEV_WB_R}",
    re.IGNORECASE,
)
CONCRETE_FEATURE_OR_PAGE_PATTERN = re.compile(
    r"\b(?:homepage|home\s+page|landing\s+page|contact\s+(?:section|page|form)|services\s+page|"
    r"about\s+page|pricing\s+page|portfolio\s+page|dashboard|admin\s+panel|blog|login|"
    r"sign\s*up|authentication|search|payments?|payment\s+gateway|shopping\s+cart|checkout|booking|"
    r"notifications?|uploads?|analytics|reporting|chat|api|database)\b|"
    rf"{DEV_WB_L}(?:होमपेज|होम\s+पेज|लैंडिंग\s+पेज|कॉन्टैक्ट\s+(?:सेक्शन|पेज|फॉर्म)|संपर्क\s+(?:सेक्शन|पेज|फॉर्म)|"
    rf"सर्विस(?:ेस)?\s+पेज|सेवाएं\s+पेज|डैशबोर्ड|एडमिन\s+(?:डैशबोर्ड|पैनल)|ब्लॉग|लॉगिन|साइन\s*अप|"
    rf"पेमेंट|भुगतान|शॉपिंग\s+कार्ट|चेकआउट|बुकिंग|सर्च|नोटिफिकेशन|एनालिटिक्स|चैट|डेटाबेस){DEV_WB_R}",
    re.IGNORECASE,
)

DESIGN_REF_SIGNAL_PATTERN = re.compile(
    r"\b(?:redesign|mockup|wireframe|brand\s+guidelines|visual\s+identity|look\s+and\s+feel)\b|"
    rf"{DEV_WB_L}(?:रीडिज़ाइन|मॉकअप|वायरफ्रेम|ब्रांड\s+गाइडलाइंस){DEV_WB_R}",
    re.IGNORECASE,
)
DESIGN_REF_PROVIDED_PATTERN = re.compile(
    r"\b(?:figma|sketch|attached|provided|share\s+(?:the\s+)?(?:mockup|wireframe|brand|figma)|existing\s+brand\s+guidelines)\b",
    re.IGNORECASE,
)

INTEGRATION_SIGNAL_PATTERN = re.compile(
    r"\b(?:third[- ]party\s+(?:api|integration)s?|crm\s+integration|erp\s+integration|"
    r"payment\s+gateway|integrate\s+with\s+(?:our|a|an|external))\b|"
    rf"{DEV_WB_L}(?:थर्ड[- ]पार्टी\s+इंटीग्रेशन|पेमेंट\s+गेटवे|भुगतान\s+गेटवे|एपीआई\s+इंटीग्रेशन){DEV_WB_R}",
    re.IGNORECASE,
)
INTEGRATION_PROVIDER_PATTERN = re.compile(
    r"\b(?:stripe|paypal|razorpay|upi|paytm|phonepe|whatsapp|salesforce|hubspot|shopify|twilio|sendgrid|slack|zapier|google\s+(?:analytics|calendar|maps)|rest\s+api|graphql)\b|"
    rf"{DEV_WB_L}(?:रेज़रपे|स्ट्राइप|पेपाल|यूपीआई|पेटीएम|फोनपे|व्हाट्सएप){DEV_WB_R}",
    re.IGNORECASE,
)

SECURITY_SIGNAL_PATTERN = re.compile(
    r"\b(?:secure|sensitive\s+data|compliance|healthcare|financial\s+data|personal\s+data)\b|"
    rf"{DEV_WB_L}(?:सुरक्षित|संवेदनशील\s+डेटा|अनुपालन){DEV_WB_R}",
    re.IGNORECASE,
)
SECURITY_CONTROL_PATTERN = re.compile(
    r"\b(?:https|ssl|oauth|2fa|two[- ]factor|mfa|encryption|gdpr|hipaa|soc\s*2|rbac|role[- ]based)\b|"
    rf"{DEV_WB_L}(?:डेटा\s+एन्क्रिप्शन|एन्क्रिप्शन|टू[- ]फैक्टर|एसएसएल){DEV_WB_R}",
    re.IGNORECASE,
)

MAINTENANCE_SIGNAL_PATTERN = re.compile(
    r"\b(?:hosting|maintenance|ongoing\s+support|post[- ]launch\s+support|sla)\b|"
    rf"{DEV_WB_L}(?:होस्टिंग|रखरखाव|मेंटेनेंस){DEV_WB_R}",
    re.IGNORECASE,
)
MAINTENANCE_SPEC_PATTERN = re.compile(
    r"\b(?:aws|gcp|azure|vercel|netlify|render|self[- ]hosted|in[- ]house|monthly\s+retainer|99\.\d+%\s*uptime)\b",
    re.IGNORECASE,
)

TARGET_AUDIENCE_SIGNAL_PATTERN = re.compile(
    r"\b(?:target\s+audience|target\s+users)\b|"
    rf"{DEV_WB_L}(?:लक्षित\s+उपयोगकर्ता|टारगेट\s+यूजर्स){DEV_WB_R}",
    re.IGNORECASE,
)
TARGET_AUDIENCE_SPEC_PATTERN = re.compile(
    r"\b(?:target\s+(?:audience|users)\s+(?:is|are)\s+(?!tbd|unknown|unclear|to\s+be)\w+)\b",
    re.IGNORECASE,
)


def identify_missing_information(
    source_text: str,
) -> List[MissingInformation]:
    """
    Identify missing project details using conservative completeness checks.

    Missing items are questions for clarification, not invented requirements.
    No source evidence is assigned to information that is absent.
    Optional domain checks trigger only when the request itself signals relevance.
    Supports English, Hindi (Devanagari), Hinglish, and mixed-language requests.
    """
    if not isinstance(source_text, str):
        raise TypeError("source_text must be a string")

    if not source_text.strip():
        return []

    language = detect_language(source_text)
    missing = []

    def add_missing(
        item: str,
        category: str,
        explanation: str,
        q_key: str,
        fallback_en: str,
    ) -> None:
        missing.append(
            MissingInformation(
                requirement_id=f"MISS-{len(missing) + 1:03d}",
                item=item,
                category=category,
                status="Missing",
                evidence=None,
                explanation=explanation,
                clarification_question=localize_question(q_key, language, fallback_en),
            )
        )

    if not DEADLINE_PATTERN.search(source_text):
        add_missing(
            "Exact project deadline",
            "timeline",
            "No specific delivery date or duration was identified.",
            "missing_deadline",
            "What is the exact expected project delivery date?",
        )

    if BUSINESS_MENTION_PATTERN.search(source_text) and not BUSINESS_NAME_PATTERN.search(source_text):
        add_missing(
            "Business or brand details",
            "business_context",
            "The request mentions a business but does not identify it.",
            "missing_business",
            "What is the business or brand name, and what does it do?",
        )

    if (
        CONTENT_PROMISE_PATTERN.search(source_text)
        and not CONTENT_DATE_PATTERN.search(source_text)
    ):
        add_missing(
            "Content delivery date",
            "content_dependency",
            "Content will be supplied, but its expected delivery date is absent.",
            "missing_content_date",
            "When will the content, text and images be provided?",
        )

    if not ACCEPTANCE_PATTERN.search(source_text):
        add_missing(
            "Project acceptance criteria",
            "acceptance_criteria",
            "The conditions for considering the project complete are unspecified.",
            "missing_acceptance",
            "What conditions must be met for you to approve the completed project?",
        )

    if (
        CONTACT_PATTERN.search(source_text)
        and not CONTACT_FUNCTIONALITY_PATTERN.search(source_text)
    ):
        add_missing(
            "Contact section functionality",
            "feature_clarification",
            "A contact section is requested, but its expected functionality is unspecified.",
            "missing_contact_func",
            "Should the contact section display static details or include a working contact form?",
        )

    if (
        BUDGET_SIGNAL_PATTERN.search(source_text)
        and not BUDGET_VALUE_PATTERN.search(source_text)
    ):
        add_missing(
            "Project budget range",
            "budget",
            "Cost sensitivity or budget was mentioned without specifying a numeric range.",
            "missing_budget",
            "What is your approximate project budget?",
        )

    if (
        MOBILE_APP_SIGNAL_PATTERN.search(source_text)
        and not MOBILE_PLATFORM_SPEC_PATTERN.search(source_text)
    ):
        add_missing(
            "Target mobile platform",
            "platform",
            "A mobile application is requested without specifying iOS, Android, or cross-platform support.",
            "missing_mobile_platform",
            "Which mobile platforms should be supported (iOS, Android, or both)?",
        )

    if (
        GENERIC_CONTAINER_PATTERN.search(source_text)
        and not CONCRETE_FEATURE_OR_PAGE_PATTERN.search(source_text)
    ):
        from briefready_ai.extraction.requirements import extract_requirements

        has_extracted_features = any(
            candidate.category == "feature"
            for candidate in extract_requirements(source_text)
        )
        if not has_extracted_features:
            add_missing(
                "Required features and pages",
                "required_features",
                "A high-level product was requested without listing specific pages or features.",
                "missing_required_features",
                "Which specific pages or core features must be included in the initial release?",
            )

    if (
        TARGET_AUDIENCE_SIGNAL_PATTERN.search(source_text)
        and not TARGET_AUDIENCE_SPEC_PATTERN.search(source_text)
    ):
        add_missing(
            "Target audience definition",
            "target_audience",
            "Target users were referenced without defining who they are.",
            "missing_target_audience",
            "Who are the primary target users and what roles will they have?",
        )

    if (
        DESIGN_REF_SIGNAL_PATTERN.search(source_text)
        and not DESIGN_REF_PROVIDED_PATTERN.search(source_text)
    ):
        add_missing(
            "Design references or wireframes",
            "design_references",
            "Design assets or guidelines were mentioned without indicating whether they are ready.",
            "missing_design_refs",
            "Do you have existing wireframes, mockups, or brand guidelines to share?",
        )

    if (
        INTEGRATION_SIGNAL_PATTERN.search(source_text)
        and not INTEGRATION_PROVIDER_PATTERN.search(source_text)
    ):
        add_missing(
            "Third-party integration details",
            "integrations",
            "External integrations were mentioned without naming the provider or API specification.",
            "missing_integrations",
            "Which specific third-party services or APIs must be integrated?",
        )

    if (
        SECURITY_SIGNAL_PATTERN.search(source_text)
        and not SECURITY_CONTROL_PATTERN.search(source_text)
    ):
        add_missing(
            "Security and compliance standards",
            "security",
            "Security or sensitive data was mentioned without specifying required controls or compliance standards.",
            "missing_security",
            "Which security requirements or compliance standards (e.g., HTTPS, 2FA, GDPR, HIPAA) apply?",
        )

    if (
        MAINTENANCE_SIGNAL_PATTERN.search(source_text)
        and not MAINTENANCE_SPEC_PATTERN.search(source_text)
    ):
        add_missing(
            "Hosting and maintenance ownership",
            "maintenance",
            "Hosting or ongoing support was mentioned without specifying infrastructure or support terms.",
            "missing_maintenance",
            "Who will manage hosting, deployment, and ongoing maintenance after launch?",
        )

    return missing
