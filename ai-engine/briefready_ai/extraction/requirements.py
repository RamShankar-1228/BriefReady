"""Deterministic requirement candidate extraction for BriefReady.

Combines three linear-time, evidence-preserving layers:
1. Static domain-term patterns (platforms, deliverables, features, integrations, etc.).
2. General compound deliverable noun-phrase extraction (e.g., "online food delivery platform").
3. General grammatical functional-capability extraction (actor + modal/capability + coordinated actions).

Every extracted candidate strictly preserves verbatim substrings and exact [source_start, source_end] offsets.
"""

from dataclasses import asdict, dataclass
import re
from typing import Dict, List, Tuple


@dataclass(frozen=True)
class RequirementCandidate:
    """A requirement phrase found verbatim in the source request."""

    requirement_id: str
    item: str
    category: str
    evidence: str
    source_start: int
    source_end: int

    def to_dict(self) -> dict:
        return asdict(self)


from briefready_ai.language import DEV_WB_L, DEV_WB_R


PLATFORM_DEVICE = r"(?:mobile|desktop|web|ios|android|tablet|windows|macos|linux)"

# Layer 1: Conservative static domain patterns (English, Hindi Devanagari, Hinglish).
# Every evidence value must be an exact source slice.
PATTERNS = [
    (
        "platform",
        re.compile(
            r"\b(?:"
            r"cross[- ]platform\s+(?:mobile\s+)?app(?:lication)?|"
            r"progressive\s+web\s+app(?:lication)?|pwa|"
            r"mobile\s+application|mobile\s+app|"
            r"ios\s+app(?:lication)?|android\s+app(?:lication)?|"
            r"desktop\s+application|desktop\s+app|"
            rf"(?:(?:works?|runs?|operates?|available|accessible|supported?)\s+(?:on|across)\s+)?"
            rf"{PLATFORM_DEVICE}(?:\s*,\s*{PLATFORM_DEVICE}){{0,3}}(?:,?\s+(?:and|&|or)\s+{PLATFORM_DEVICE})|"
            rf"(?:works?|runs?|operates?|available|accessible|supported?)\s+(?:on|across)\s+{PLATFORM_DEVICE}(?:\s+devices?)?"
            r")\b|"
            rf"{DEV_WB_L}(?:"
            r"मोबाइल\s+एप्लिकेशन|मोबाइल\s+ऐप|एंड्रॉइड\s+ऐप|आईओएस\s+ऐप|"
            r"क्रॉस[- ]प्लेटफॉर्म\s+ऐप|डेस्कटॉप\s+ऐप|वेब\s+एप्लिकेशन|वेब\s+ऐप"
            rf"){DEV_WB_R}",
            re.IGNORECASE,
        ),
    ),
    (
        "deliverable",
        re.compile(
            r"\b(?:e-?commerce\s+(?:store|website|web\s+app(?:lication)?|platform)|"
            r"online\s+(?:store|shop|marketplace|portal)|customer\s+portal|"
            r"booking\s+(?:portal|website|app(?:lication)?)|portfolio\s+(?:website|site|page)|"
            r"business\s+website|company\s+website|saas\s+(?:platform|dashboard|web\s+app(?:lication)?)|"
            r"online\s+dukan|online\s+dokan|"
            r"web\s+application|web\s+app|web\s+portal|website|"
            r"landing\s+page|homepage|home\s+page|contact\s+section|"
            r"contact\s+page|services\s+page|about\s+page|pricing\s+page|"
            r"admin\s+dashboard|admin\s+panel|analytics\s+dashboard|dashboard|blog)\b|"
            rf"{DEV_WB_L}(?:"
            r"ई-?कॉमर्स\s+(?:वेबसाइट|स्टोर|ऐप|प्लेटफॉर्म)|ऑनलाइन\s+(?:स्टोर|शॉप|दुकान|पोर्टल|मार्केटप्लेस)|"
            r"पोर्टफोलियो\s+(?:वेबसाइट|साइट|पेज)|बुकिंग\s+(?:पोर्टल|वेबसाइट|ऐप)|"
            r"फूड\s+डिलीवरी\s+(?:ऐप|प्लेटफॉर्म|वेबसाइट)|कोर्स\s+(?:प्लेटफॉर्म|वेबसाइट|पोर्टल)|"
            r"हॉस्पिटल\s+(?:पोर्टल|सिस्टम)|क्लिनिक\s+(?:वेबसाइट|पोर्टल|ऐप)|"
            r"एडमिन\s+(?:डैशबोर्ड|पैनल)|डैशबोर्ड|होमपेज|होम\s+पेज|लैंडिंग\s+पेज|"
            r"कॉन्टैक्ट\s+(?:पेज|सेक्शन)|संपर्क\s+(?:पेज|फॉर्म|सेक्शन)|"
            r"सर्विस(?:ेस|ेज|ेज़)?\s+पेज|सेवाएं\s+पेज|अबाउट\s+पेज|प्राइसिंग\s+पेज|ब्लॉग|वेबसाइट|पोर्टल|ऐप"
            rf"){DEV_WB_R}",
            re.IGNORECASE,
        ),
    ),
    (
        "feature",
        re.compile(
            r"\b(?:contact\s+form|user\s+authentication|login\s+(?:functionality|system)|"
            r"user\s+login|login|sign\s*up|user\s+registration|registration|authentication|"
            r"search\s+functionality|search|online\s+payments?|"
            r"payment\s+(?:processing|gateway|system)|payments?|"
            r"shopping\s+cart|checkout|booking\s+system|appointment\s+booking|online\s+booking|"
            r"order\s+tracking|delivery\s+tracking|inventory\s+management|product\s+catalog(?:ue)?|"
            r"menu\s+management|order\s+management|course\s+upload|progress\s+tracking|"
            r"email\s+notifications?|push\s+notifications?|notifications?|"
            r"file\s+uploads?|document\s+uploads?|analytics|reporting|"
            r"live\s+chat|chat\s+support|invoice\s+generation|subscription\s+billing)\b|"
            rf"{DEV_WB_L}(?:"
            r"कॉन्टैक्ट\s+फॉर्म|संपर्क\s+फॉर्म|यूजर\s+लॉगिन|लॉगिन(?:\s+(?:सुविधा|सिस्टम))?|साइन\s*अप|"
            r"रजिस्ट्रेशन|पंजीकरण|ऑथेंटिकेशन|प्रमाणीकरण|"
            r"ऑनलाइन\s+(?:पेमेंट|भुगतान)(?:\s+(?:गेटवे|सिस्टम))?|पेमेंट\s+(?:गेटवे|सिस्टम)|भुगतान\s+(?:गेटवे|सुविधा|प्रणाली|सिस्टम)|पेमेंट|भुगतान|"
            r"शॉपिंग\s+कार्ट|चेकआउट|बुकिंग\s+सिस्टम|अपॉइंटमेंट\s+बुकिंग|ऑनलाइन\s+बुकिंग|टिकट\s+बुकिंग|होटल\s+बुकिंग|"
            r"सर्च(?:\s+सुविधा)?|खोज\s+सुविधा|नोटिफिकेशन|ईमेल\s+नोटिफिकेशन|"
            r"फाइल\s+अपलोड|एनालिटिक्स|रिपोर्टिंग|लाइव\s+चैट|चैट\s+सपोर्ट|"
            r"ऑर्डर\s+ट्रैकिंग|डिलीवरी\s+ट्रैकिंग|इन्वेंट्री\s+मैनेजमेंट|प्रोडक्ट\s+कैटलॉग|इनवॉइस\s+जनरेशन|बिलिंग"
            rf"){DEV_WB_R}",
            re.IGNORECASE,
        ),
    ),
    (
        "user_role",
        re.compile(
            r"\b(?:role[- ]based\s+access(?:\s+control)?|rbac|user\s+roles?|"
            r"admin\s+role|customer\s+role|staff\s+role|multi[- ]tenant|"
            r"permissions?\s+management)\b|"
            rf"{DEV_WB_L}(?:"
            r"रोल[- ]बेस्ड\s+एक्सेस|यूजर\s+रोल्स?|एडमिन\s+रोल|ग्राहक\s+रोल|स्टाफ\s+रोल|मल्टी[- ]टेनेंट"
            rf"){DEV_WB_R}",
            re.IGNORECASE,
        ),
    ),
    (
        "integration",
        re.compile(
            r"\b(?:rest\s+api|graphql\s+api|api\s+integrations?|"
            r"third[- ]party\s+(?:apis?|integrations?)|crm\s+integration|"
            r"erp\s+integration|stripe(?:\s+integration)?|paypal(?:\s+integration)?|"
            r"razorpay(?:\s+integration)?|upi(?:\s+payments?|\s+integration)?|"
            r"paytm(?:\s+integration)?|phonepe(?:\s+integration)?|whatsapp(?:\s+integration)?|"
            r"google\s+analytics|webhooks?|\bapis?\b)\b|"
            rf"{DEV_WB_L}(?:"
            r"रेज़रपे|स्ट्राइप|पेपाल|यूपीआई(?:\s+भुगतान)?|पेटीएम|फोनपे|व्हाट्सएप\s+इंटीग्रेशन|एपीआई\s+इंटीग्रेशन|थर्ड[- ]पार्टी\s+इंटीग्रेशन"
            rf"){DEV_WB_R}",
            re.IGNORECASE,
        ),
    ),
    (
        "database",
        re.compile(
            r"\b(?:postgresql|postgres|mysql|mongodb|firebase|supabase|"
            r"sql\s+database|nosql\s+database|database)\b|"
            rf"{DEV_WB_L}(?:डेटाबेस|माईएसक्यूएल|पोस्टग्रेएसक्यूएल|मोंगोडीबी|फायरबेस){DEV_WB_R}",
            re.IGNORECASE,
        ),
    ),
    (
        "security",
        re.compile(
            r"\b(?:two[- ]factor\s+authentication|multi[- ]factor\s+authentication|"
            r"2fa|mfa|single\s+sign[- ]on|sso|oauth(?:\s*2(?:\.0)?)?|"
            r"data\s+encryption|encryption|https|ssl|"
            r"gdpr(?:\s+compliance)?|hipaa(?:\s+compliance)?|soc\s*2)\b|"
            rf"{DEV_WB_L}(?:डेटा\s+एन्क्रिप्शन|एन्क्रिप्शन|टू[- ]फैक्टर\s+ऑथेंटिकेशन|एसएसएल){DEV_WB_R}",
            re.IGNORECASE,
        ),
    ),
    (
        "performance",
        re.compile(
            r"\b(?:under\s+\d+(?:\.\d+)?\s*(?:seconds?|secs?|ms)|sub[- ]second|"
            r"99\.9%\s*uptime|high\s+availability|caching|cdn|"
            r"seo\s+optimization|seo[- ]friendly)\b|"
            rf"{DEV_WB_L}(?:एसईओ\s+फ्रेंडली|एसईओ\s+ऑप्टिमाइजेशन|हाई\s+अवेलेबिलिटी){DEV_WB_R}",
            re.IGNORECASE,
        ),
    ),
    (
        "accessibility",
        re.compile(
            r"\b(?:wcag(?:\s+2\.[012](?:\s+(?:aa|aaa))?)?|"
            r"screen\s+reader(?:\s+support)?|keyboard\s+navigation|"
            r"ada\s+compliant|accessibility)\b|"
            rf"{DEV_WB_L}(?:एक्सेसिबिलिटी|स्क्रीन\s+रीडर\s+सपोर्ट){DEV_WB_R}",
            re.IGNORECASE,
        ),
    ),
    (
        "design_constraint",
        re.compile(
            r"\b(?:mobile[- ]friendly|mobile\s+responsive|responsive|simple|modern|minimalist|"
            r"minimal|desktop[- ]only|dark\s+mode|brand\s+guidelines|sirf\s+desktop|aasaan|asan)\b|"
            rf"{DEV_WB_L}(?:"
            r"मोबाइल\s+रिस्पॉन्सिव|मोबाइल[- ]फ्रेंडली|रिस्पॉन्सिव|आधुनिक|मॉडर्न|"
            r"सरल|आसान|सिंपल|मिनिमल|डार्क\s+मोड|केवल\s+डेस्कटॉप|सिर्फ\s+डेस्कटॉप"
            rf"){DEV_WB_R}",
            re.IGNORECASE,
        ),
    ),
    (
        "timeline",
        re.compile(
            r"\b(?:quickly|asap|as\s+soon\s+as\s+possible|jaldi(?:\s+se\s+jaldi)?|"
            r"deadline\s+abhi\s+(?:confirm|fix|final|decide)\s+(?:nahi|nahin|nhi)\s+(?:hai|hui)|"
            r"within\s+\d+\s+(?:hours?|days?|weeks?|months?)|"
            r"in\s+\d+\s+(?:days?|weeks?|months?)|"
            r"\d+\s+(?:din|dino|hafte|hafto|mahine|mahino|week|weeks|days?|months?)\s+(?:me|mein|ke\s+andar)|"
            r"(?:by|before)\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|"
            r"may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|"
            r"nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:,?\s+\d{4})?|"
            r"(?:by|before)\s+\d{1,2}\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|"
            r"may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|"
            r"nov(?:ember)?|dec(?:ember)?)(?:,?\s+\d{4})?|"
            r"\d{1,2}\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|"
            r"may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|"
            r"nov(?:ember)?|dec(?:ember)?)\s+tak|"
            r"(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|"
            r"may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|"
            r"nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}\s+tak|"
            r"(?:by|before)\s+\d{4}-\d{2}-\d{2}|"
            r"(?:by|before)\s+\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?|"
            r"(?:by|before)\s+q[1-4]\s+\d{4})\b|"
            rf"{DEV_WB_L}(?:"
            r"जल्दी(?:\s+से\s+जल्दी)?|तुरंत|"
            r"डेडलाइन\s+अभी\s+(?:तय|कन्फर्म|फिक्स)\s+नहीं\s+है|"
            r"तारीख\s+अभी\s+(?:तय|कन्फर्म)\s+नहीं\s+है|"
            r"\d+\s+(?:दिन|दिनों|हफ्ते|हफ्तों|सप्ताह|महीने|महीनों)\s+(?:में|के\s+अंदर)|"
            r"\d{1,2}\s+(?:जनवरी|फरवरी|मार्च|अप्रैल|मई|जून|जुलाई|अगस्त|सितंबर|अक्टूबर|नवंबर|दिसंबर)\s+तक"
            rf"){DEV_WB_R}",
            re.IGNORECASE,
        ),
    ),
    (
        "content_dependency",
        re.compile(
            r"\b(?:provide|send|share|supply)\s+(?:some\s+|the\s+|all\s+)?"
            r"(?:content|text|images|copy|details|assets)\s+"
            r"(?:later|afterwards|soon)\b|"
            r"\b(?:content|text|images|photos|details)\s+(?:baad\s+me|baad\s+mein)\s+"
            r"(?:bhejenge|bhejunga|denge|dunga|share\s+karenge|provide\s+karenge)\b|"
            rf"{DEV_WB_L}(?:सामग्री|कंटेंट|टेक्स्ट|इमेज|फोटो)\s+बाद\s+में\s+(?:भेजेंगे|देंगे|शेयर\s+करेंगे){DEV_WB_R}",
            re.IGNORECASE,
        ),
    ),
    (
        "budget",
        re.compile(
            r"(?:\bbudget\s+(?:of\s+|is\s+|around\s+|under\s+|up\s+to\s+|lagbhag\s+|karib\s+)?"
            r"(?:[$€£₹]\s?\d[\d,]*(?:\.\d+)?[kKmM]?|\d[\d,]*(?:\.\d+)?\s*(?:USD|EUR|GBP|INR|rs\.?|rupees?|lakh|lakhs|hazar|hazaar))\b|"
            r"\b(?:under|below|max(?:imum)?|up\s+to)\s+[$€£₹]\s?\d[\d,]*(?:\.\d+)?[kKmM]?\b|"
            r"[$€£₹]\s?\d[\d,]*(?:\.\d+)?[kKmM]?\s*(?:-|to)\s*[$€£₹]?\s?\d[\d,]*(?:\.\d+)?[kKmM]?\b|"
            rf"{DEV_WB_L}बजट\s+(?:लगभग\s+|करीब\s+)?(?:₹\s?\d[\d,]*(?:\.\d+)?|\d[\d,]*(?:\.\d+)?\s*(?:रुपये|लाख|हजार|हज़ार)){DEV_WB_R})",
            re.IGNORECASE,
        ),
    ),
]

# Layer 2: General compound deliverable noun-phrase extraction (e.g., "online food delivery platform").
DELIVERABLE_HEAD_PATTERN = re.compile(
    r"\b(?:platform|marketplace|portal|management\s+system|"
    r"delivery\s+app(?:lication)?|booking\s+app(?:lication)?|"
    r"ordering\s+system|saas\s+app(?:lication)?)\b",
    re.IGNORECASE,
)

DELIVERABLE_QUALIFIER_STOPWORDS = frozenset({
    "a", "an", "the", "this", "that", "these", "those", "our", "my", "your",
    "their", "its", "some", "any", "each", "every", "with", "for", "in", "on",
    "of", "to", "by", "from", "into", "over", "under", "and", "or", "but",
    "where", "which", "who", "when", "while", "is", "are", "was", "were", "be",
    "build", "create", "develop", "make", "design", "launch", "need", "needs",
    "want", "wants", "require", "requires", "have", "has", "include", "includes",
    "support", "supports", "use", "using", "new", "modern", "simple", "fast",
    "scalable", "affordable", "working", "clean", "good", "great", "best",
    "full", "complete", "entire", "basic", "advanced", "small", "large",
    "ek", "mujhe", "chahiye", "banana", "banani", "banao", "jisme", "jismein",
    "aur", "ya", "ke", "ki", "ka", "liye", "mein", "me",
})

TOKEN_PATTERN = re.compile(r"[A-Za-z0-9][A-Za-z0-9'-]*")

# Layer 3: General grammatical functional-capability extraction.
SENTENCE_BOUNDARY_PATTERN = re.compile(r"[.!?;:।॥\n]+")

ACTOR_NOUN_ALTERNATIVES = (
    r"team\s+members?|customers?|users?|buyers?|sellers?|vendors?|merchants?|"
    r"restaurants?|drivers?|couriers?|patients?|doctors?|clinicians?|nurses?|"
    r"students?|learners?|teachers?|instructors?|tutors?|employees?|staff|"
    r"managers?|admins?|administrators?|guests?|visitors?|clients?|members?|"
    r"agents?|operators?|owners?|hosts?|applicants?|recruiters?|teams?|"
    r"subscribers?|tenants?|authors?|editors?|moderators?|organizers?|"
    r"attendees?|passengers?|riders?|shoppers?|dispatchers?|suppliers?|"
    r"partners?|freelancers?|contractors?|mentors?|coaches?|creators?|"
    r"viewers?|players?"
)

FUNCTIONAL_VERB_LIST = (
    "browse", "search", "filter", "sort", "view", "watch", "read", "preview",
    "explore", "discover", "compare", "select", "order", "purchase", "buy",
    "book", "reserve", "schedule", "enroll", "register", "subscribe", "apply",
    "request", "submit", "upload", "download", "export", "import", "share",
    "send", "receive", "message", "chat", "notify", "alert", "track",
    "monitor", "follow", "trace", "locate", "manage", "create", "add", "edit",
    "update", "modify", "delete", "remove", "archive", "approve", "reject",
    "review", "rate", "comment", "publish", "unpublish", "assign", "invite",
    "verify", "configure", "customize", "sync", "integrate", "connect",
    "generate", "calculate", "report", "analyze", "log", "record", "save",
    "bookmark", "favorite", "cancel", "refund", "checkout", "pay", "process",
    "issue", "accept", "decline", "complete", "deliver", "dispatch", "fulfill",
    "ship", "return", "redeem", "claim", "transfer", "withdraw", "deposit",
    "grade", "evaluate", "prescribe", "consult", "stream", "host", "join",
    "vote", "tag", "categorize", "organize", "list", "post", "reply", "flag",
    "moderate", "suspend", "reset", "print", "scan",
)

FUNCTIONAL_VERBS = frozenset(FUNCTIONAL_VERB_LIST)
LIGHT_WRAPPER_VERBS = frozenset({"make", "do", "perform"})
ALL_ACTION_START_VERBS = FUNCTIONAL_VERBS | LIGHT_WRAPPER_VERBS

# Match "<actor> <modal>" (e.g., "customers can", "Restaurants should", "Guests cannot")
ACTOR_MODAL_PATTERN = re.compile(
    rf"\b(?P<actor>{ACTOR_NOUN_ALTERNATIVES})\s+"
    r"(?:(?:can|could|should|must|shall|will|may|need\s+to|needs\s+to|"
    r"have\s+to|has\s+to|cannot|can't|should\s+not|shouldn't|must\s+not|"
    r"mustn't|will\s+not|won't|do\s+not|don't|does\s+not|doesn't)"
    r"(?:\s+(?:also|easily|securely|quickly|directly))?(?:\s+be\s+able\s+to)?|"
    r"(?:are|is)\s+able\s+to)\s+",
    re.IGNORECASE,
)

# Match "allow/enable/let <actor> to <actions>"
ALLOW_ACTOR_PATTERN = re.compile(
    rf"\b(?:allow|enable|let|permit)\s+(?:the\s+)?(?P<actor>{ACTOR_NOUN_ALTERNATIVES})\s+"
    r"(?:to\s+)?",
    re.IGNORECASE,
)

# Match actor-less capability introducers ("ability to <actions>", "users' ability to")
ABILITY_INTRO_PATTERN = re.compile(
    r"\b(?:ability\s+to|be\s+able\s+to)\s+",
    re.IGNORECASE,
)

ACTION_SEPARATOR_PATTERN = re.compile(
    r",\s*(?:and|or)\s+|,\s+|\s+(?:and|or)\s+",
    re.IGNORECASE,
)

CLAUSE_TAIL_STOP_PATTERN = re.compile(
    r"\b(?:where|which|that|when|while|because|if|unless|although|though|"
    r"however|but|whereas|so\s+that|in\s+order\s+to|"
    r"within\s+\d|by\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|\d))\b",
    re.IGNORECASE,
)

TRAILING_OBJECT_STOPWORDS = frozenset({
    "and", "or", "the", "a", "an", "to", "for", "with", "in", "on", "of",
    "by", "from", "at", "as", "into", "their", "our", "my", "your", "his", "her",
})

LEADING_ACTION_WORD_PATTERN = re.compile(r"^([A-Za-z]+)\b")


def _overlaps_any(start: int, end: int, spans: List[Tuple[int, int]]) -> bool:
    for s, e in spans:
        if start < e and s < end:
            return True
    return False


def _contains_static_span(start: int, end: int, spans: List[Tuple[int, int]]) -> bool:
    for s, e in spans:
        if start <= s and e <= end:
            return True
    return False


def _extract_deliverable_phrases(
    source_text: str,
    static_spans: List[Tuple[int, int]],
) -> List[Dict]:
    """Extract general compound deliverable noun phrases (e.g., 'online food delivery platform')."""
    results: List[Dict] = []

    for match in DELIVERABLE_HEAD_PATTERN.finditer(source_text):
        head_start, head_end = match.span()

        # Skip hyphenated modifiers like "cross-platform".
        if head_start > 0 and source_text[head_start - 1] == "-":
            continue

        # Skip if already covered by a static pattern match.
        if _overlaps_any(head_start, head_end, static_spans):
            continue

        # Walk backward up to 3 qualifier words inside the same clause.
        lookback_start = max(0, head_start - 64)
        prefix = source_text[lookback_start:head_start]
        # Stop at any punctuation boundary in the prefix.
        punct_breaks = list(re.finditer(r"[,.;:!?\n()\[\]{}]", prefix))
        if punct_breaks:
            prefix = prefix[punct_breaks[-1].end():]
            prefix_offset = lookback_start + punct_breaks[-1].end()
        else:
            prefix_offset = lookback_start

        tokens = list(TOKEN_PATTERN.finditer(prefix))
        phrase_start = head_start
        qualifiers_taken = 0

        for tok in reversed(tokens):
            if qualifiers_taken >= 3:
                break
            word = tok.group(0).lower()
            if word in DELIVERABLE_QUALIFIER_STOPWORDS:
                break
            # Ensure only whitespace separates this qualifier from the current phrase_start.
            tok_abs_end = prefix_offset + tok.end()
            between = source_text[tok_abs_end:phrase_start]
            if not between or not between.isspace():
                break
            phrase_start = prefix_offset + tok.start()
            qualifiers_taken += 1

        # Require at least one domain qualifier OR standalone marketplace/portal/management system.
        head_lower = source_text[head_start:head_end].lower()
        if qualifiers_taken == 0 and head_lower == "platform":
            continue

        if _overlaps_any(phrase_start, head_end, static_spans):
            continue

        results.append(
            {
                "start": phrase_start,
                "end": head_end,
                "category": "deliverable",
                "evidence": source_text[phrase_start:head_end],
            }
        )

    return results


def _trim_action_span(source_text: str, raw_start: int, raw_end: int) -> Tuple[int, int]:
    """Trim whitespace, trailing punctuation, and dangling stopwords while preserving exact offsets."""
    start, end = raw_start, raw_end
    while start < end and source_text[start].isspace():
        start += 1
    while end > start and (source_text[end - 1].isspace() or source_text[end - 1] in ",.;:!?"):
        end -= 1

    # Cap overly long action phrases to keep spans crisp (max 6 words).
    segment = source_text[start:end]
    words = list(TOKEN_PATTERN.finditer(segment))
    if len(words) > 6:
        end = start + words[5].end()
        words = words[:6]

    while len(words) > 1 and words[-1].group(0).lower() in TRAILING_OBJECT_STOPWORDS:
        words.pop()
        end = start + words[-1].end()

    return start, end


def _extract_action_list(
    source_text: str,
    tail_start: int,
    tail_end: int,
    static_spans: List[Tuple[int, int]],
) -> List[Dict]:
    """Parse a coordinated list of functional action phrases starting at tail_start."""
    tail = source_text[tail_start:tail_end]
    stop_match = CLAUSE_TAIL_STOP_PATTERN.search(tail)
    if stop_match:
        tail_end = tail_start + stop_match.start()
        tail = source_text[tail_start:tail_end]

    # Verify the tail actually starts with an explicit action verb.
    first_word_match = LEADING_ACTION_WORD_PATTERN.match(tail)
    if not first_word_match:
        return []
    first_verb = first_word_match.group(1).lower()
    if first_verb not in ALL_ACTION_START_VERBS:
        return []

    # Split coordinated action phrases only where the next segment also starts with an action verb.
    # This preserves coordinated noun objects like "manage menus and orders" as one coherent span
    # while splitting "browse restaurants, order food, and track their deliveries" into 3 spans.
    split_points: List[Tuple[int, int]] = []
    for sep in ACTION_SEPARATOR_PATTERN.finditer(tail):
        after_sep = tail[sep.end():]
        next_word_match = LEADING_ACTION_WORD_PATTERN.match(after_sep)
        if next_word_match and next_word_match.group(1).lower() in ALL_ACTION_START_VERBS:
            split_points.append((sep.start(), sep.end()))

    raw_chunks: List[Tuple[int, int]] = []
    cursor = 0
    for sep_start, sep_end in split_points:
        raw_chunks.append((tail_start + cursor, tail_start + sep_start))
        cursor = sep_end
    raw_chunks.append((tail_start + cursor, tail_end))

    extracted: List[Dict] = []
    for raw_s, raw_e in raw_chunks:
        s, e = _trim_action_span(source_text, raw_s, raw_e)
        if e <= s:
            continue
        phrase = source_text[s:e]
        words = list(TOKEN_PATTERN.finditer(phrase))
        # Require at least verb + object (2+ words) so standalone verbs aren't falsely extracted.
        if len(words) < 2:
            continue
        lead_verb = words[0].group(0).lower()
        if lead_verb not in ALL_ACTION_START_VERBS:
            continue

        # If a light verb like "make" wraps an existing static feature (e.g., "make online payments"),
        # skip the wrapper so the canonical static span ("online payments") is preserved cleanly.
        if lead_verb in LIGHT_WRAPPER_VERBS and _contains_static_span(s, e, static_spans):
            continue

        # Skip if already strictly covered by or overlapping a static span (e.g., "search functionality").
        if _overlaps_any(s, e, static_spans):
            continue

        extracted.append(
            {
                "start": s,
                "end": e,
                "category": "feature",
                "evidence": phrase,
            }
        )

    return extracted


def _extract_functional_capabilities(
    source_text: str,
    static_spans: List[Tuple[int, int]],
) -> List[Dict]:
    """Extract role subjects and functional action capabilities from natural-language clauses."""
    results: List[Dict] = []
    seen_role_spans: List[Tuple[int, int]] = []

    # Iterate over sentence segments with exact offsets in linear O(N) time.
    seg_start = 0
    boundaries = list(SENTENCE_BOUNDARY_PATTERN.finditer(source_text))
    segments: List[Tuple[int, int]] = []
    for b in boundaries:
        if b.start() > seg_start:
            segments.append((seg_start, b.start()))
        seg_start = b.end()
    if seg_start < len(source_text):
        segments.append((seg_start, len(source_text)))

    for s_start, s_end in segments:
        segment = source_text[s_start:s_end]
        if len(segment) > 600:
            # Bound single-sentence scan for DoS safety on pathological inputs.
            segment = segment[:600]
            s_end = s_start + len(segment)

        # 1. Actor + modal + actions (e.g., "customers can browse restaurants, order food...")
        for pattern in (ACTOR_MODAL_PATTERN, ALLOW_ACTOR_PATTERN):
            for match in pattern.finditer(segment):
                tail_start = s_start + match.end()
                actions = _extract_action_list(
                    source_text, tail_start, s_end, static_spans
                )
                if not actions:
                    continue

                actor_s = s_start + match.start("actor")
                actor_e = s_start + match.end("actor")
                if (
                    not _overlaps_any(actor_s, actor_e, static_spans)
                    and not _overlaps_any(actor_s, actor_e, seen_role_spans)
                ):
                    seen_role_spans.append((actor_s, actor_e))
                    results.append(
                        {
                            "start": actor_s,
                            "end": actor_e,
                            "category": "user_role",
                            "evidence": source_text[actor_s:actor_e],
                        }
                    )

                results.extend(actions)

        # 2. Actor-less capability introducers ("ability to export reports and invite members")
        for match in ABILITY_INTRO_PATTERN.finditer(segment):
            tail_start = s_start + match.end()
            actions = _extract_action_list(
                source_text, tail_start, s_end, static_spans
            )
            results.extend(actions)

    return results


def extract_requirements(source_text: str) -> List[RequirementCandidate]:
    """
    Extract candidate requirement phrases from the original request.

    Evidence is always copied directly from source_text using match offsets.
    This function does not infer missing requirements or assign confidence.
    """
    if not isinstance(source_text, str):
        raise TypeError("source_text must be a string")

    if not source_text.strip():
        return []

    static_matches: List[Dict] = []

    for category, pattern in PATTERNS:
        for match in pattern.finditer(source_text):
            start, end = match.span()
            static_matches.append(
                {
                    "start": start,
                    "end": end,
                    "category": category,
                    "evidence": source_text[start:end],
                }
            )

    static_spans = [(m["start"], m["end"]) for m in static_matches]

    deliverable_matches = _extract_deliverable_phrases(source_text, static_spans)
    known_spans = static_spans + [(m["start"], m["end"]) for m in deliverable_matches]

    capability_matches = _extract_functional_capabilities(source_text, known_spans)

    matches = static_matches + deliverable_matches + capability_matches

    # Sort by original position, then prefer the longer phrase at the same start.
    matches.sort(key=lambda item: (item["start"], -(item["end"] - item["start"])))

    # Remove duplicate, nested, or partially overlapping spans in O(M) while preserving longest match.
    unique_matches = []
    max_end = -1

    for match in matches:
        if match["start"] < max_end:
            continue

        unique_matches.append(match)
        max_end = match["end"]

    return [
        RequirementCandidate(
            requirement_id=f"REQ-{index:03d}",
            item=match["evidence"],
            category=match["category"],
            evidence=match["evidence"],
            source_start=match["start"],
            source_end=match["end"],
        )
        for index, match in enumerate(unique_matches, start=1)
    ]
