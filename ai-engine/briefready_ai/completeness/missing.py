"""Context-aware missing information detection for BriefReady."""

from dataclasses import asdict, dataclass
import re
from typing import List, Optional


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

DEADLINE_PATTERN = re.compile(
    rf"\b(?:"
    rf"within\s+\d+\s+(?:hours?|days?|weeks?|months?)"
    rf"|in\s+\d+\s+(?:days?|weeks?|months?)"
    rf"|(?:by|before|on)\s+\d{{4}}-\d{{2}}-\d{{2}}"
    rf"|(?:by|before|on)\s+\d{{1,2}}[/-]\d{{1,2}}(?:[/-]\d{{2,4}})?"
    rf"|(?:by|before|on)\s+(?:{MONTH_NAMES})\s+\d{{1,2}}(?:,?\s+\d{{4}})?"
    rf"|(?:by|before|on)\s+\d{{1,2}}\s+(?:{MONTH_NAMES})(?:,?\s+\d{{4}})?"
    rf"|(?:by|before|in)\s+q[1-4]\s+\d{{4}}"
    rf")\b",
    re.IGNORECASE,
)

BUSINESS_NAME_PATTERN = re.compile(
    r"\b(?:business|company|brand)\s+"
    r"(?:name\s+is|is|called)\s*[:=-]?\s*[\w&.-]+",
    re.IGNORECASE,
)

CONTENT_PROMISE_PATTERN = re.compile(
    r"\b(?:provide|send|share|supply)\b.{0,50}"
    r"\b(?:content|text|images|copy|details)\b",
    re.IGNORECASE,
)

CONTENT_DATE_PATTERN = re.compile(
    r"\b(?:content|text|images|copy)\b.{0,50}"
    r"\b(?:by|before|on|within)\b",
    re.IGNORECASE,
)

ACCEPTANCE_PATTERN = re.compile(
    r"\b(?:acceptance criteria|success criteria|definition of done|"
    r"done when|considered complete)\b",
    re.IGNORECASE,
)

CONTACT_PATTERN = re.compile(
    r"\b(?:contact section|contact page|contact area|contact form)\b",
    re.IGNORECASE,
)

CONTACT_FUNCTIONALITY_PATTERN = re.compile(
    r"\b(?:contact form|submit(?:ting)? a message|send a message|"
    r"email submission|working contact form)\b",
    re.IGNORECASE,
)

# Context-justified additional completeness patterns (only triggered when the request signals relevance).
BUDGET_SIGNAL_PATTERN = re.compile(
    r"\b(?:budget|affordable|cheap|cost[- ]effective|low[- ]cost|quote|pricing\s+estimate)\b",
    re.IGNORECASE,
)
BUDGET_VALUE_PATTERN = re.compile(
    r"(?:[$€£₹]\s?\d[\d,]*(?:\.\d+)?[kKmM]?|\b\d[\d,]*(?:\.\d+)?\s*(?:USD|EUR|GBP|INR|dollars?|euros?)\b)",
    re.IGNORECASE,
)

MOBILE_APP_SIGNAL_PATTERN = re.compile(
    r"\b(?:mobile\s+app(?:lication)?)\b",
    re.IGNORECASE,
)
MOBILE_PLATFORM_SPEC_PATTERN = re.compile(
    r"\b(?:ios|android|cross[- ]platform|react\s+native|flutter|pwa|progressive\s+web\s+app)\b",
    re.IGNORECASE,
)

GENERIC_CONTAINER_PATTERN = re.compile(
    r"\b(?:website|web\s+app(?:lication)?|mobile\s+app(?:lication)?|platform|portal|system|software)\b",
    re.IGNORECASE,
)
CONCRETE_FEATURE_OR_PAGE_PATTERN = re.compile(
    r"\b(?:homepage|home\s+page|landing\s+page|contact\s+(?:section|page|form)|services\s+page|"
    r"about\s+page|pricing\s+page|portfolio\s+page|dashboard|admin\s+panel|blog|login|"
    r"sign\s*up|authentication|search|payments?|shopping\s+cart|checkout|booking|"
    r"notifications?|uploads?|analytics|reporting|chat|api|database)\b",
    re.IGNORECASE,
)

DESIGN_REF_SIGNAL_PATTERN = re.compile(
    r"\b(?:redesign|mockup|wireframe|brand\s+guidelines|visual\s+identity|look\s+and\s+feel)\b",
    re.IGNORECASE,
)
DESIGN_REF_PROVIDED_PATTERN = re.compile(
    r"\b(?:figma|sketch|attached|provided|share\s+(?:the\s+)?(?:mockup|wireframe|brand|figma)|existing\s+brand\s+guidelines)\b",
    re.IGNORECASE,
)

INTEGRATION_SIGNAL_PATTERN = re.compile(
    r"\b(?:third[- ]party\s+(?:api|integration)s?|crm\s+integration|erp\s+integration|"
    r"payment\s+gateway|integrate\s+with\s+(?:our|a|an|external))\b",
    re.IGNORECASE,
)
INTEGRATION_PROVIDER_PATTERN = re.compile(
    r"\b(?:stripe|paypal|salesforce|hubspot|shopify|twilio|sendgrid|slack|zapier|google\s+(?:analytics|calendar|maps)|rest\s+api|graphql)\b",
    re.IGNORECASE,
)

SECURITY_SIGNAL_PATTERN = re.compile(
    r"\b(?:secure|sensitive\s+data|compliance|healthcare|financial\s+data|personal\s+data)\b",
    re.IGNORECASE,
)
SECURITY_CONTROL_PATTERN = re.compile(
    r"\b(?:https|ssl|oauth|2fa|two[- ]factor|mfa|encryption|gdpr|hipaa|soc\s*2|rbac|role[- ]based)\b",
    re.IGNORECASE,
)

MAINTENANCE_SIGNAL_PATTERN = re.compile(
    r"\b(?:hosting|maintenance|ongoing\s+support|post[- ]launch\s+support|sla)\b",
    re.IGNORECASE,
)
MAINTENANCE_SPEC_PATTERN = re.compile(
    r"\b(?:aws|gcp|azure|vercel|netlify|self[- ]hosted|in[- ]house|monthly\s+retainer|99\.\d+%\s*uptime)\b",
    re.IGNORECASE,
)

TARGET_AUDIENCE_SIGNAL_PATTERN = re.compile(
    r"\b(?:target\s+audience|target\s+users)\b",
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
    """
    if not isinstance(source_text, str):
        raise TypeError("source_text must be a string")

    if not source_text.strip():
        return []

    missing = []

    def add_missing(
        item: str,
        category: str,
        explanation: str,
        question: str,
    ) -> None:
        missing.append(
            MissingInformation(
                requirement_id=f"MISS-{len(missing) + 1:03d}",
                item=item,
                category=category,
                status="Missing",
                evidence=None,
                explanation=explanation,
                clarification_question=question,
            )
        )

    if not DEADLINE_PATTERN.search(source_text):
        add_missing(
            "Exact project deadline",
            "timeline",
            "No specific delivery date or duration was identified.",
            "What is the exact expected project delivery date?",
        )

    mentions_business = re.search(
        r"\b(?:business|company|brand)\b",
        source_text,
        re.IGNORECASE,
    )

    if mentions_business and not BUSINESS_NAME_PATTERN.search(source_text):
        add_missing(
            "Business or brand details",
            "business_context",
            "The request mentions a business but does not identify it.",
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
            "When will the content, text and images be provided?",
        )

    if not ACCEPTANCE_PATTERN.search(source_text):
        add_missing(
            "Project acceptance criteria",
            "acceptance_criteria",
            "The conditions for considering the project complete are unspecified.",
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
            "Which mobile platforms should be supported (iOS, Android, or both)?",
        )

    if (
        GENERIC_CONTAINER_PATTERN.search(source_text)
        and not CONCRETE_FEATURE_OR_PAGE_PATTERN.search(source_text)
    ):
        add_missing(
            "Required features and pages",
            "required_features",
            "A high-level product was requested without listing specific pages or features.",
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
            "Who will manage hosting, deployment, and ongoing maintenance after launch?",
        )

    return missing
