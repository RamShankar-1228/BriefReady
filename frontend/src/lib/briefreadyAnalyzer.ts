import type {
  AmbiguityFinding,
  AnalysisResult,
  ChecklistItem,
  ClassifiedRequirement,
  ClientQuestion,
  ContradictionFinding,
  EvidenceSpan,
  MissingInformation,
  PriorityLevel,
  RequirementCandidate,
  SourceReference,
} from "../types/briefready";

const ALLOWED_CATEGORIES = new Set([
  "deliverable",
  "platform",
  "feature",
  "user_role",
  "integration",
  "database",
  "security",
  "performance",
  "accessibility",
  "design_constraint",
  "timeline",
  "content_dependency",
  "budget",
]);

const MONTH_NAMES =
  "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";

const EXTRACTION_PATTERNS: Array<[string, RegExp]> = [
  [
    "platform",
    /\b(?:cross[- ]platform\s+(?:mobile\s+)?app(?:lication)?|progressive\s+web\s+app(?:lication)?|pwa|mobile\s+application|mobile\s+app|ios\s+app(?:lication)?|android\s+app(?:lication)?|desktop\s+application|desktop\s+app)\b/gi,
  ],
  [
    "deliverable",
    /\b(?:e-?commerce\s+store|online\s+store|customer\s+portal|booking\s+portal|web\s+application|web\s+app|website|landing\s+page|homepage|home\s+page|contact\s+section|contact\s+page|services\s+page|about\s+page|pricing\s+page|portfolio\s+page|admin\s+dashboard|admin\s+panel|analytics\s+dashboard|dashboard|blog)\b/gi,
  ],
  [
    "feature",
    /\b(?:contact\s+form|user\s+authentication|login\s+functionality|login|sign\s*up|user\s+registration|registration|authentication|search\s+functionality|search|online\s+payments?|payment\s+processing|payment\s+gateway|payments?|shopping\s+cart|checkout|booking\s+system|appointment\s+booking|email\s+notifications?|push\s+notifications?|notifications?|file\s+uploads?|document\s+uploads?|analytics|reporting|live\s+chat|chat\s+support)\b/gi,
  ],
  [
    "user_role",
    /\b(?:role[- ]based\s+access(?:\s+control)?|rbac|user\s+roles?|admin\s+role|customer\s+role|staff\s+role|multi[- ]tenant|permissions?\s+management)\b/gi,
  ],
  [
    "integration",
    /\b(?:rest\s+api|graphql\s+api|api\s+integrations?|third[- ]party\s+(?:apis?|integrations?)|crm\s+integration|erp\s+integration|stripe(?:\s+integration)?|paypal(?:\s+integration)?|google\s+analytics|webhooks?|apis?)\b/gi,
  ],
  [
    "database",
    /\b(?:postgresql|postgres|mysql|mongodb|firebase|supabase|sql\s+database|nosql\s+database|database)\b/gi,
  ],
  [
    "security",
    /\b(?:two[- ]factor\s+authentication|multi[- ]factor\s+authentication|2fa|mfa|single\s+sign[- ]on|sso|oauth(?:\s*2(?:\.0)?)?|data\s+encryption|encryption|https|ssl|gdpr(?:\s+compliance)?|hipaa(?:\s+compliance)?|soc\s*2)\b/gi,
  ],
  [
    "performance",
    /\b(?:under\s+\d+(?:\.\d+)?\s*(?:seconds?|secs?|ms)|sub[- ]second|99\.9%\s*uptime|high\s+availability|caching|cdn|seo\s+optimization|seo[- ]friendly)\b/gi,
  ],
  [
    "accessibility",
    /\b(?:wcag(?:\s+2\.[012](?:\s+(?:aa|aaa))?)?|screen\s+reader(?:\s+support)?|keyboard\s+navigation|ada\s+compliant|accessibility)\b/gi,
  ],
  [
    "design_constraint",
    /\b(?:mobile[- ]friendly|responsive|simple|modern|minimalist|minimal|desktop[- ]only|dark\s+mode|brand\s+guidelines)\b/gi,
  ],
  [
    "timeline",
    new RegExp(
      `\\b(?:quickly|asap|as\\s+soon\\s+as\\s+possible|` +
        `within\\s+\\d+\\s+(?:hours?|days?|weeks?|months?)|` +
        `in\\s+\\d+\\s+(?:days?|weeks?|months?)|` +
        `(?:by|before)\\s+(?:${MONTH_NAMES})\\s+\\d{1,2}(?:,?\\s+\\d{4})?|` +
        `(?:by|before)\\s+\\d{1,2}\\s+(?:${MONTH_NAMES})(?:,?\\s+\\d{4})?|` +
        `(?:by|before)\\s+\\d{4}-\\d{2}-\\d{2}|` +
        `(?:by|before)\\s+\\d{1,2}[/-]\\d{1,2}(?:[/-]\\d{2,4})?|` +
        `(?:by|before)\\s+q[1-4]\\s+\\d{4})\\b`,
      "gi"
    ),
  ],
  [
    "content_dependency",
    /\b(?:provide|send|share|supply)\s+(?:some\s+|the\s+|all\s+)?(?:content|text|images|copy|details|assets)\s+(?:later|afterwards|soon)\b/gi,
  ],
  [
    "budget",
    /(?:\bbudget\s+(?:of\s+|is\s+|around\s+|under\s+|up\s+to\s+)?(?:[$€£₹]\s?\d[\d,]*(?:\.\d+)?[kKmM]?|\d[\d,]*(?:\.\d+)?\s*(?:USD|EUR|GBP|INR))\b|\b(?:under|below|max(?:imum)?|up\s+to)\s+[$€£₹]\s?\d[\d,]*(?:\.\d+)?[kKmM]?\b|[$€£₹]\s?\d[\d,]*(?:\.\d+)?[kKmM]?\s*(?:-|to)\s*[$€£₹]?\s?\d[\d,]*(?:\.\d+)?[kKmM]?\b)/gi,
  ],
];

const UNCLEAR_TERMS: Record<string, string> = {
  modern: "The term 'modern' is subjective and needs design clarification.",
  simple: "The term 'simple' is subjective and needs a clearer definition.",
  quickly: "The timeline is vague. A specific deadline is required.",
  asap: "The timeline is vague. A specific deadline is required.",
  "as soon as possible": "The timeline is vague. A specific deadline is required.",
  minimal: "The term 'minimal' is subjective and needs visual references.",
  minimalist: "The term 'minimalist' is subjective and needs visual references.",
};

const LEADING_NEGATION_PATTERN =
  /(?:\b(?:do\s+not|don't|does\s+not|doesn't|should\s+not|shouldn't|must\s+not|mustn't|will\s+not|won't|cannot|can't|need\s+not|not\s+(?:required|needed|necessary|want|include|support|build|add|have))\b(?:\s+(?:include|support|build|add|have|need|require|implement|create|want|use|offer|provide))?|\b(?:exclude|excluding|without|skip|omit|avoid|no\s+need\s+for|no)\b)(?:\s+(?:a|an|the|any|support\s+for|online)){0,4}$/i;

const COORDINATED_NEGATION_PATTERN =
  /\b(?:do\s+not|don't|does\s+not|doesn't|should\s+not|shouldn't|must\s+not|mustn't|will\s+not|won't|without|exclude|excluding|no)\b[^.!?;,\n]{0,45}\b(?:and|or|nor)(?:\s+(?:a|an|the|any))?$/i;

const TRAILING_NEGATION_PATTERN =
  /^(?:(?:functionality|feature|features|support|system|module|page|section)\s+)?(?:(?:is|are|will\s+be|should\s+be)\s+(?:not\s+(?:required|needed|necessary|included|supported|wanted|in\s+scope)|excluded|omitted|out\s+of\s+scope|unnecessary)|(?:not\s+required|not\s+needed|out\s+of\s+scope))\b/i;

const CLAUSE_SPLIT_PATTERN =
  /[.!?;:\n]+|\b(?:but|however|although|though|whereas|while)\b/gi;
const MAX_CLAUSE_LOOKAROUND = 240;
const MAX_CONTRADICTIONS_PER_CATEGORY = 25;
export const MAX_SOURCE_TEXT_LENGTH = 50_000;

const AMBIGUOUS_PATTERNS: Array<[string, RegExp, string, string]> = [
  [
    "design",
    /\bmodern\b/gi,
    "The design style is subjective and needs a clearer reference.",
    "What design style or visual reference do you prefer?",
  ],
  [
    "scope",
    /\bsimple\b/gi,
    "The expected scope and level of functionality are not defined.",
    "Which features should be included in the initial version?",
  ],
  [
    "timeline",
    /\bquickly\b/gi,
    "The word does not specify an actual deadline.",
    "What is the exact expected project delivery date?",
  ],
  [
    "timeline",
    /\basap\b/gi,
    "ASAP does not define a measurable delivery deadline.",
    "What is the exact expected project delivery date?",
  ],
  [
    "timeline",
    /\bas\s+soon\s+as\s+possible\b/gi,
    "This phrase does not define a measurable delivery deadline.",
    "What is the exact expected project delivery date?",
  ],
  [
    "usability",
    /\buser[- ]friendly\b/gi,
    "The expected user experience is not described.",
    "Which user actions should be especially easy to complete?",
  ],
  [
    "usability",
    /\beasy\s+to\s+use\b/gi,
    "The expected usability requirements are not specified.",
    "What tasks should users be able to complete easily?",
  ],
  [
    "usability",
    /\bintuitive\b/gi,
    "Intuitive usability expectations are subjective.",
    "Which user workflows should be prioritized for simplicity?",
  ],
  [
    "performance",
    /\bfast\b/gi,
    "No measurable performance expectation is provided.",
    "What loading time or performance target do you expect?",
  ],
  [
    "budget",
    /\baffordable\b/gi,
    "The expected budget range is not defined.",
    "What is your approximate project budget?",
  ],
  [
    "budget",
    /\bcheap\b/gi,
    "The acceptable cost range is subjective.",
    "What is your approximate project budget?",
  ],
  [
    "quality",
    /\bhigh[- ]quality\b/gi,
    "The expected quality standard is not measurable.",
    "What specific quality standards or acceptance criteria should be met?",
  ],
  [
    "quality",
    /\brobust\b/gi,
    "The expected reliability or fault-tolerance level is unspecified.",
    "What reliability, uptime, or error-handling standards are required?",
  ],
  [
    "security",
    /\bsecure\b/gi,
    "The required security controls are not specified.",
    "Which security requirements or protections are expected?",
  ],
  [
    "scalability",
    /\bscalable\b/gi,
    "The expected scale and growth requirements are undefined.",
    "What user volume or workload should the system support?",
  ],
  [
    "design",
    /\bprofessional\b/gi,
    "The expected professional appearance is subjective.",
    "Do you have brand guidelines or design references?",
  ],
  [
    "design",
    /\bminimal(?:ist)?\b/gi,
    "Minimal design expectations are subjective without layout references.",
    "Can you share 1-2 visual layout references you want us to match?",
  ],
  [
    "scope",
    /\bfull[- ]featured\b/gi,
    "The complete set of expected features is not listed.",
    "Which specific features must be included?",
  ],
  [
    "usability",
    /\bseamless\b/gi,
    "The expected integration or handoff experience is not defined.",
    "Which workflows or integrations need to work without manual steps?",
  ],
];

const NEGATIVE_PREFIX_GUARD =
  /\b(?:do\s+not|don't|does\s+not|doesn't|should\s+not|shouldn't|must\s+not|mustn't|will\s+not|won't|cannot|can't|not|no|without|exclude|excluding)$/i;

const SENTENCE_BOUNDARY = /[.!?;:\n]+/g;

const PHASE_PATTERNS: Array<[RegExp, string]> = [
  [
    /\b(?:phase\s*(?:1|one|i)\b|first\s+phase\b|initial\s+(?:phase|release|version)\b|mvp\b|v1(?:\.0)?\b|version\s*1\b)/i,
    "phase_1",
  ],
  [
    /\b(?:phase\s*(?:2|two|ii)\b|second\s+phase\b|next\s+phase\b|later\s+phase\b|future\s+(?:phase|release|version)\b|post[- ]launch\b|v2(?:\.0)?\b|version\s*2\b)/i,
    "phase_2",
  ],
  [
    /\b(?:phase\s*(?:3|three|iii)\b|third\s+phase\b|v3(?:\.0)?\b|version\s*3\b)/i,
    "phase_3",
  ],
  [
    /\b(?:phase\s*(?:4|four|iv)\b|fourth\s+phase\b|v4(?:\.0)?\b|version\s*4\b)/i,
    "phase_4",
  ],
];

const CONTRADICTION_RULES: Array<[string, RegExp, RegExp, string, string]> = [
  [
    "authentication",
    /\b(?:must\s+include|should\s+include|will\s+include|include|needs?|requires?|with|support|add|build)\s+(?:a\s+|user\s+)?(?:login(?:\s+functionality)?|authentication)\b/gi,
    /(?:\b(?:must\s+not\s+(?:include|support|have|require)|should\s+not\s+(?:include|support|have|require)|do\s+not\s+(?:include|support|need|require|build|add)|does\s+not\s+(?:include|support|need|require)|don't\s+(?:include|support|need|require|build)|doesn't\s+(?:include|support|need|require)|will\s+not\s+(?:include|support)|no|without|exclude|not\s+required|not\s+require)\s+(?:a\s+|user\s+)?(?:login(?:\s+functionality)?|authentication)\b|\b(?:login(?:\s+functionality)?|authentication)\s+(?:is|are)\s+(?:not\s+(?:required|needed|included|supported)|excluded|out\s+of\s+scope)\b)/gi,
    "The request both requires and excludes login functionality.",
    "Should the project include login functionality or not?",
  ],
  [
    "contact_form",
    /\b(?:must\s+include|should\s+include|will\s+include|include|needs?|requires?|with|add|build)\s+(?:a\s+|working\s+)?contact\s+form\b/gi,
    /(?:\b(?:must\s+not\s+(?:include|support|have)|should\s+not\s+(?:include|support|have)|do\s+not\s+(?:include|support|need|require|build|add)|does\s+not\s+(?:include|support|need|require)|will\s+not\s+(?:include|support)|no|without|exclude|not\s+required|not\s+require)\s+(?:a\s+|working\s+)?contact\s+form\b|\bcontact\s+form\s+(?:is|are)\s+(?:not\s+(?:required|needed|included|supported)|excluded|out\s+of\s+scope)\b)/gi,
    "The request both requires and excludes a contact form.",
    "Should the project include a working contact form?",
  ],
  [
    "mobile_support",
    /\b(?:mobile[- ]friendly|responsive|support\s+mobile\s+devices)\b/gi,
    /\b(?:desktop[- ]only|mobile\s+support\s+is\s+not\s+required|does\s+not\s+need\s+to\s+support\s+mobile|no\s+mobile\s+support|without\s+mobile\s+support)\b/gi,
    "The request asks for mobile support but also excludes it.",
    "Should the application support mobile devices?",
  ],
  [
    "online_payments",
    /\b(?:must\s+include|should\s+include|will\s+(?:include|support|enable|add)|include|support|enable|with|add|needs?|requires?)\s+(?:online\s+)?payments?\b/gi,
    /(?:\b(?:must\s+not\s+(?:include|support|enable|have)|should\s+not\s+(?:include|support|enable|have)|do\s+not\s+(?:include|support|enable|need|require|build)|does\s+not\s+(?:include|support|enable|need|require)|don't\s+(?:include|support|need|require)|doesn't\s+(?:include|support|need|require)|will\s+not\s+(?:include|support|enable)|no|without|exclude|not\s+required|not\s+require)\s+(?:online\s+)?payments?\b|\b(?:online\s+)?payments?\s+(?:is|are)\s+(?:not\s+(?:required|needed|included|supported)|excluded|out\s+of\s+scope)\b)/gi,
    "The request both requires and excludes online payments.",
    "Should online payment functionality be included?",
  ],
  [
    "admin_dashboard",
    /\b(?:must\s+include|should\s+include|will\s+include|include|needs?|requires?|with|build|add)\s+(?:an?\s+)?admin\s+(?:dashboard|panel)\b/gi,
    /(?:\b(?:must\s+not\s+(?:include|support|build|have)|should\s+not\s+(?:include|support|build|have)|do\s+not\s+(?:include|support|need|require|build|add)|does\s+not\s+(?:include|support|need|require)|will\s+not\s+(?:include|support|build)|no|without|exclude)\s+(?:an?\s+)?admin\s+(?:dashboard|panel)\b|\badmin\s+(?:dashboard|panel)\s+(?:is|are)\s+(?:not\s+(?:required|needed|included|supported)|excluded|out\s+of\s+scope)\b)/gi,
    "The request both requires and excludes an admin dashboard.",
    "Should the project include an admin dashboard?",
  ],
  [
    "booking_system",
    /\b(?:must\s+include|should\s+include|will\s+include|include|needs?|requires?|with|build|add)\s+(?:a\s+)?(?:booking\s+system|appointment\s+booking)\b/gi,
    /(?:\b(?:must\s+not\s+(?:include|support|build|have)|should\s+not\s+(?:include|support|build|have)|do\s+not\s+(?:include|support|need|require|build|add)|does\s+not\s+(?:include|support|need|require)|will\s+not\s+(?:include|support|build)|no|without|exclude)\s+(?:a\s+)?(?:booking\s+system|appointment\s+booking)\b|\b(?:booking\s+system|appointment\s+booking)\s+(?:is|are)\s+(?:not\s+(?:required|needed|included|supported)|excluded|out\s+of\s+scope)\b)/gi,
    "The request both requires and excludes booking functionality.",
    "Should the project include a booking system?",
  ],
];

const CONFLICT_CATEGORY_TERMS: Record<string, string[]> = {
  authentication: ["login", "sign up", "signup", "authentication", "registration"],
  contact_form: ["contact form"],
  online_payments: ["payment", "payments", "checkout"],
  mobile_support: ["mobile", "responsive", "desktop-only", "desktop only"],
  admin_dashboard: ["admin dashboard", "admin panel"],
  booking_system: ["booking"],
};

const TECHNICAL_CATEGORIES = new Set([
  "platform",
  "integration",
  "database",
  "security",
  "performance",
  "accessibility",
]);

const DEADLINE_PATTERN = new RegExp(
  `\\b(?:within\\s+\\d+\\s+(?:hours?|days?|weeks?|months?)|` +
    `in\\s+\\d+\\s+(?:days?|weeks?|months?)|` +
    `(?:by|before|on)\\s+\\d{4}-\\d{2}-\\d{2}|` +
    `(?:by|before|on)\\s+\\d{1,2}[/-]\\d{1,2}(?:[/-]\\d{2,4})?|` +
    `(?:by|before|on)\\s+(?:${MONTH_NAMES})\\s+\\d{1,2}(?:,?\\s+\\d{4})?|` +
    `(?:by|before|on)\\s+\\d{1,2}\\s+(?:${MONTH_NAMES})(?:,?\\s+\\d{4})?|` +
    `(?:by|before|in)\\s+q[1-4]\\s+\\d{4})\\b`,
  "i"
);

const BUSINESS_NAME_PATTERN =
  /\b(?:business|company|brand)\s+(?:name\s+is|is|called)\s*[:=-]?\s*[\w&.-]+/i;

const CONTENT_PROMISE_PATTERN =
  /\b(?:provide|send|share|supply)\b.{0,50}\b(?:content|text|images|copy|details)\b/i;

const CONTENT_DATE_PATTERN =
  /\b(?:content|text|images|copy)\b.{0,50}\b(?:by|before|on|within)\b/i;

const ACCEPTANCE_PATTERN =
  /\b(?:acceptance criteria|success criteria|definition of done|done when|considered complete)\b/i;

const CONTACT_PATTERN = /\b(?:contact section|contact page|contact area|contact form)\b/i;

const CONTACT_FUNCTIONALITY_PATTERN =
  /\b(?:contact form|submitting a message|submit a message|send a message|email submission|working contact form)\b/i;

const BUDGET_SIGNAL_PATTERN =
  /\b(?:budget|affordable|cheap|cost[- ]effective|low[- ]cost|quote|pricing\s+estimate)\b/i;
const BUDGET_VALUE_PATTERN =
  /(?:[$€£₹]\s?\d[\d,]*(?:\.\d+)?[kKmM]?|\b\d[\d,]*(?:\.\d+)?\s*(?:USD|EUR|GBP|INR|dollars?|euros?)\b)/i;

const MOBILE_APP_SIGNAL_PATTERN = /\b(?:mobile\s+app(?:lication)?)\b/i;
const MOBILE_PLATFORM_SPEC_PATTERN =
  /\b(?:ios|android|cross[- ]platform|react\s+native|flutter|pwa|progressive\s+web\s+app)\b/i;

const GENERIC_CONTAINER_PATTERN =
  /\b(?:website|web\s+app(?:lication)?|mobile\s+app(?:lication)?|platform|portal|system|software)\b/i;
const CONCRETE_FEATURE_OR_PAGE_PATTERN =
  /\b(?:homepage|home\s+page|landing\s+page|contact\s+(?:section|page|form)|services\s+page|about\s+page|pricing\s+page|portfolio\s+page|dashboard|admin\s+panel|blog|login|sign\s*up|authentication|search|payments?|shopping\s+cart|checkout|booking|notifications?|uploads?|analytics|reporting|chat|api|database)\b/i;

const DESIGN_REF_SIGNAL_PATTERN =
  /\b(?:redesign|mockup|wireframe|brand\s+guidelines|visual\s+identity|look\s+and\s+feel)\b/i;
const DESIGN_REF_PROVIDED_PATTERN =
  /\b(?:figma|sketch|attached|provided|share\s+(?:the\s+)?(?:mockup|wireframe|brand|figma)|existing\s+brand\s+guidelines)\b/i;

const INTEGRATION_SIGNAL_PATTERN =
  /\b(?:third[- ]party\s+(?:api|integration)s?|crm\s+integration|erp\s+integration|payment\s+gateway|integrate\s+with\s+(?:our|a|an|external))\b/i;
const INTEGRATION_PROVIDER_PATTERN =
  /\b(?:stripe|paypal|salesforce|hubspot|shopify|twilio|sendgrid|slack|zapier|google\s+(?:analytics|calendar|maps)|rest\s+api|graphql)\b/i;

const SECURITY_SIGNAL_PATTERN =
  /\b(?:secure|sensitive\s+data|compliance|healthcare|financial\s+data|personal\s+data)\b/i;
const SECURITY_CONTROL_PATTERN =
  /\b(?:https|ssl|oauth|2fa|two[- ]factor|mfa|encryption|gdpr|hipaa|soc\s*2|rbac|role[- ]based)\b/i;

const MAINTENANCE_SIGNAL_PATTERN =
  /\b(?:hosting|maintenance|ongoing\s+support|post[- ]launch\s+support|sla)\b/i;
const MAINTENANCE_SPEC_PATTERN =
  /\b(?:aws|gcp|azure|vercel|netlify|self[- ]hosted|in[- ]house|monthly\s+retainer|99\.\d+%\s*uptime)\b/i;

const TARGET_AUDIENCE_SIGNAL_PATTERN = /\b(?:target\s+audience|target\s+users)\b/i;
const TARGET_AUDIENCE_SPEC_PATTERN =
  /\b(?:target\s+(?:audience|users)\s+(?:is|are)\s+(?!tbd|unknown|unclear|to\s+be)\w+)\b/i;

const SENTENCE_SPLIT_PATTERN = /[.!?\n]+/;

const ACCEPTANCE_KEYWORD_PATTERN =
  /\b(?:acceptance criteria|success criteria|definition of done|done when|considered complete)\b/i;

const GOAL_KEYWORD_PATTERN =
  /\b(?:goal is|objective is|aim is|purpose is|in order to|to help)\b/i;

function extractMatchingSentences(sourceText: string, keywordPattern: RegExp): string[] {
  const matched: string[] = [];
  for (const rawSentence of sourceText.split(SENTENCE_SPLIT_PATTERN)) {
    const cleaned = rawSentence.trim();
    if (cleaned && keywordPattern.test(cleaned)) {
      matched.push(cleaned);
    }
  }
  return matched;
}

const PRIORITY_ORDER: Record<PriorityLevel, number> = {
  High: 0,
  Medium: 1,
  Low: 2,
};

function padId(prefix: string, index: number): string {
  return `${prefix}-${String(index).padStart(3, "0")}`;
}

function getClauseContext(sourceText: string, start: number, end: number): [string, string] {
  const leftStart = Math.max(0, start - MAX_CLAUSE_LOOKAROUND);
  const rightEnd = Math.min(sourceText.length, end + MAX_CLAUSE_LOOKAROUND);
  const leftWindow = sourceText.slice(leftStart, start);
  const rightWindow = sourceText.slice(end, rightEnd);

  CLAUSE_SPLIT_PATTERN.lastIndex = 0;
  let lastBreakEnd = 0;
  let match: RegExpExecArray | null;
  while ((match = CLAUSE_SPLIT_PATTERN.exec(leftWindow)) !== null) {
    lastBreakEnd = match.index + match[0].length;
  }
  const before = leftWindow.slice(lastBreakEnd);

  CLAUSE_SPLIT_PATTERN.lastIndex = 0;
  const rightMatch = CLAUSE_SPLIT_PATTERN.exec(rightWindow);
  const after = rightMatch ? rightWindow.slice(0, rightMatch.index) : rightWindow;

  return [before, after];
}

function isNegatedRequirement(sourceText: string, start: number, end: number): boolean {
  const [before, after] = getClauseContext(sourceText, start, end);
  const trimmedBefore = before.trimEnd();
  const trimmedAfter = after.trimStart();
  if (LEADING_NEGATION_PATTERN.test(trimmedBefore)) return true;
  if (COORDINATED_NEGATION_PATTERN.test(trimmedBefore)) return true;
  if (TRAILING_NEGATION_PATTERN.test(trimmedAfter)) return true;
  return false;
}

function getSentenceBounds(sourceText: string, start: number, end: number): [number, number] {
  const leftLimit = Math.max(0, start - MAX_CLAUSE_LOOKAROUND);
  const rightLimit = Math.min(sourceText.length, end + MAX_CLAUSE_LOOKAROUND);
  const left = sourceText.slice(leftLimit, start);
  const right = sourceText.slice(end, rightLimit);

  SENTENCE_BOUNDARY.lastIndex = 0;
  let sentStart = leftLimit;
  let match: RegExpExecArray | null;
  while ((match = SENTENCE_BOUNDARY.exec(left)) !== null) {
    sentStart = leftLimit + match.index + match[0].length;
  }

  SENTENCE_BOUNDARY.lastIndex = 0;
  const rightMatch = SENTENCE_BOUNDARY.exec(right);
  const sentEnd = rightMatch ? end + rightMatch.index : rightLimit;

  return [sentStart, sentEnd];
}

function detectPhaseLabel(sourceText: string, start: number, end: number): string | null {
  const [sentStart, sentEnd] = getSentenceBounds(sourceText, start, end);
  const sentence = sourceText.slice(sentStart, sentEnd);
  for (const [pattern, label] of PHASE_PATTERNS) {
    if (pattern.test(sentence)) return label;
  }
  return null;
}

function isActuallyNegatedPositive(sourceText: string, posStart: number): boolean {
  const [sentStart] = getSentenceBounds(sourceText, posStart, posStart);
  const prefix = sourceText.slice(sentStart, posStart).trimEnd();
  return NEGATIVE_PREFIX_GUARD.test(prefix);
}

export function extractRequirements(sourceText: string): RequirementCandidate[] {
  if (!sourceText.trim()) return [];

  const matches: Array<{
    start: number;
    end: number;
    category: string;
    evidence: string;
  }> = [];

  for (const [category, pattern] of EXTRACTION_PATTERNS) {
    pattern.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(sourceText)) !== null) {
      const start = match.index;
      const end = start + match[0].length;
      matches.push({
        start,
        end,
        category,
        evidence: sourceText.slice(start, end),
      });
    }
  }

  matches.sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start));

  const uniqueMatches: typeof matches = [];
  let maxEnd = -1;

  for (const match of matches) {
    if (match.end <= maxEnd) continue;
    uniqueMatches.push(match);
    maxEnd = match.end;
  }

  return uniqueMatches.map((match, idx) => ({
    requirement_id: padId("REQ", idx + 1),
    item: match.evidence,
    category: match.category,
    evidence: match.evidence,
    source_start: match.start,
    source_end: match.end,
  }));
}

export function verifyEvidence(
  sourceText: string,
  candidates: RequirementCandidate[]
): RequirementCandidate[] {
  const seenIds = new Set<string>();

  for (const candidate of candidates) {
    if (!candidate.requirement_id || seenIds.has(candidate.requirement_id)) {
      throw new Error("Missing or duplicate requirement ID");
    }
    seenIds.add(candidate.requirement_id);

    if (!ALLOWED_CATEGORIES.has(candidate.category)) {
      throw new Error(`Unsupported category: ${candidate.category}`);
    }

    const start = candidate.source_start;
    const end = candidate.source_end;

    if (!Number.isInteger(start) || !Number.isInteger(end)) {
      throw new Error("Evidence offsets must be integers");
    }
    if (start < 0 || end <= start || end > sourceText.length) {
      throw new Error("Evidence offsets are outside the source text");
    }

    const actual = sourceText.slice(start, end);
    if (!candidate.evidence || actual !== candidate.evidence) {
      throw new Error(`Evidence mismatch for ${candidate.requirement_id}`);
    }
    if (candidate.item !== candidate.evidence) {
      throw new Error(`Requirement item does not match evidence for ${candidate.requirement_id}`);
    }
  }

  return candidates;
}

export function classifyRequirements(
  sourceText: string,
  candidates: RequirementCandidate[]
): ClassifiedRequirement[] {
  const verified = verifyEvidence(sourceText, candidates);

  return verified.map((candidate) => {
    const actualEvidence = sourceText.slice(candidate.source_start, candidate.source_end);
    const normalized = candidate.evidence.trim().toLowerCase();

    let status: "Confirmed" | "Excluded" | "Unclear" = "Confirmed";
    let explanation =
      "The request explicitly states this requirement. Detailed acceptance criteria may still need clarification.";

    if (
      candidate.category !== "timeline" &&
      candidate.category !== "content_dependency" &&
      candidate.category !== "budget" &&
      isNegatedRequirement(sourceText, candidate.source_start, candidate.source_end)
    ) {
      status = "Excluded";
      explanation = "The request explicitly excludes this requirement from scope.";
    } else if (normalized in UNCLEAR_TERMS) {
      status = "Unclear";
      explanation = UNCLEAR_TERMS[normalized];
    } else if (candidate.category === "content_dependency") {
      status = "Unclear";
      explanation =
        "The content dependency is stated, but the content and its delivery date need clarification.";
    }

    return {
      requirement_id: candidate.requirement_id,
      item: candidate.item,
      category: candidate.category,
      status,
      evidence: actualEvidence,
      explanation,
      source_start: candidate.source_start,
      source_end: candidate.source_end,
    };
  });
}

export function detectAmbiguities(sourceText: string): AmbiguityFinding[] {
  if (!sourceText.trim()) return [];

  const findings: Array<Omit<AmbiguityFinding, "ambiguity_id">> = [];

  for (const [category, expression, explanation, question] of AMBIGUOUS_PATTERNS) {
    expression.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = expression.exec(sourceText)) !== null) {
      const start = match.index;
      const end = start + match[0].length;
      const evidence = sourceText.slice(start, end);

      findings.push({
        term: evidence,
        category,
        evidence,
        source_start: start,
        source_end: end,
        explanation,
        clarification_question: question,
      });
    }
  }

  findings.sort(
    (a, b) => a.source_start - b.source_start || (b.source_end - b.source_start) - (a.source_end - a.source_start)
  );

  const results: AmbiguityFinding[] = [];
  const seenSpans = new Set<string>();

  for (const finding of findings) {
    const span = `${finding.source_start}:${finding.source_end}`;
    if (seenSpans.has(span)) continue;
    seenSpans.add(span);

    results.push({
      ambiguity_id: padId("AMB", results.length + 1),
      ...finding,
    });
  }

  return results;
}

export function detectContradictions(sourceText: string): ContradictionFinding[] {
  if (!sourceText.trim()) return [];

  const findings: Array<Omit<ContradictionFinding, "contradiction_id">> = [];

  for (const [category, posPattern, negPattern, explanation, question] of CONTRADICTION_RULES) {
    posPattern.lastIndex = 0;
    negPattern.lastIndex = 0;

    const positives = Array.from(sourceText.matchAll(posPattern)).filter(
      (pos) => !isActuallyNegatedPositive(sourceText, pos.index ?? 0)
    );
    const negatives = Array.from(sourceText.matchAll(negPattern));

    let categoryCount = 0;
    for (const pos of positives) {
      if (categoryCount >= MAX_CONTRADICTIONS_PER_CATEGORY) break;
      const posStart = pos.index ?? 0;
      const posEnd = posStart + pos[0].length;
      const posPhase = detectPhaseLabel(sourceText, posStart, posEnd);

      for (const neg of negatives) {
        if (categoryCount >= MAX_CONTRADICTIONS_PER_CATEGORY) break;
        const negStart = neg.index ?? 0;
        const negEnd = negStart + neg[0].length;

        if (posStart < negEnd && negStart < posEnd) continue;

        const negPhase = detectPhaseLabel(sourceText, negStart, negEnd);
        if (posPhase && negPhase && posPhase !== negPhase) continue;

        categoryCount += 1;
        findings.push({
          category,
          first_statement: sourceText.slice(posStart, posEnd),
          first_start: posStart,
          first_end: posEnd,
          second_statement: sourceText.slice(negStart, negEnd),
          second_start: negStart,
          second_end: negEnd,
          explanation,
          clarification_question: question,
        });
      }
    }
  }

  findings.sort((a, b) => a.first_start - b.first_start || a.second_start - b.second_start);

  const results: ContradictionFinding[] = [];
  const seenPairs = new Set<string>();

  for (const finding of findings) {
    const key = `${finding.category}:${finding.first_start}:${finding.second_start}`;
    if (seenPairs.has(key)) continue;
    seenPairs.add(key);

    results.push({
      contradiction_id: padId("CON", results.length + 1),
      ...finding,
    });
  }

  return results;
}

export function identifyMissingInformation(sourceText: string): MissingInformation[] {
  if (!sourceText.trim()) return [];

  const missing: MissingInformation[] = [];

  const addMissing = (
    item: string,
    category: string,
    explanation: string,
    clarificationQuestion: string
  ) => {
    missing.push({
      requirement_id: padId("MISS", missing.length + 1),
      item,
      category,
      status: "Missing",
      evidence: null,
      explanation,
      clarification_question: clarificationQuestion,
    });
  };

  if (!DEADLINE_PATTERN.test(sourceText)) {
    addMissing(
      "Exact project deadline",
      "timeline",
      "No specific delivery date or duration was identified.",
      "What is the exact expected project delivery date?"
    );
  }

  const mentionsBusiness = /\b(?:business|company|brand)\b/i.test(sourceText);
  if (mentionsBusiness && !BUSINESS_NAME_PATTERN.test(sourceText)) {
    addMissing(
      "Business or brand details",
      "business_context",
      "The request mentions a business but does not identify it.",
      "What is the business or brand name, and what does it do?"
    );
  }

  if (CONTENT_PROMISE_PATTERN.test(sourceText) && !CONTENT_DATE_PATTERN.test(sourceText)) {
    addMissing(
      "Content delivery date",
      "content_dependency",
      "Content will be supplied, but its expected delivery date is absent.",
      "When will the content, text and images be provided?"
    );
  }

  if (!ACCEPTANCE_PATTERN.test(sourceText)) {
    addMissing(
      "Project acceptance criteria",
      "acceptance_criteria",
      "The conditions for considering the project complete are unspecified.",
      "What conditions must be met for you to approve the completed project?"
    );
  }

  if (CONTACT_PATTERN.test(sourceText) && !CONTACT_FUNCTIONALITY_PATTERN.test(sourceText)) {
    addMissing(
      "Contact section functionality",
      "feature_clarification",
      "A contact section is requested, but its expected functionality is unspecified.",
      "Should the contact section display static details or include a working contact form?"
    );
  }

  if (BUDGET_SIGNAL_PATTERN.test(sourceText) && !BUDGET_VALUE_PATTERN.test(sourceText)) {
    addMissing(
      "Project budget range",
      "budget",
      "Cost sensitivity or budget was mentioned without specifying a numeric range.",
      "What is your approximate project budget?"
    );
  }

  if (MOBILE_APP_SIGNAL_PATTERN.test(sourceText) && !MOBILE_PLATFORM_SPEC_PATTERN.test(sourceText)) {
    addMissing(
      "Target mobile platform",
      "platform",
      "A mobile application is requested without specifying iOS, Android, or cross-platform support.",
      "Which mobile platforms should be supported (iOS, Android, or both)?"
    );
  }

  if (
    GENERIC_CONTAINER_PATTERN.test(sourceText) &&
    !CONCRETE_FEATURE_OR_PAGE_PATTERN.test(sourceText)
  ) {
    addMissing(
      "Required features and pages",
      "required_features",
      "A high-level product was requested without listing specific pages or features.",
      "Which specific pages or core features must be included in the initial release?"
    );
  }

  if (
    TARGET_AUDIENCE_SIGNAL_PATTERN.test(sourceText) &&
    !TARGET_AUDIENCE_SPEC_PATTERN.test(sourceText)
  ) {
    addMissing(
      "Target audience definition",
      "target_audience",
      "Target users were referenced without defining who they are.",
      "Who are the primary target users and what roles will they have?"
    );
  }

  if (
    DESIGN_REF_SIGNAL_PATTERN.test(sourceText) &&
    !DESIGN_REF_PROVIDED_PATTERN.test(sourceText)
  ) {
    addMissing(
      "Design references or wireframes",
      "design_references",
      "Design assets or guidelines were mentioned without indicating whether they are ready.",
      "Do you have existing wireframes, mockups, or brand guidelines to share?"
    );
  }

  if (
    INTEGRATION_SIGNAL_PATTERN.test(sourceText) &&
    !INTEGRATION_PROVIDER_PATTERN.test(sourceText)
  ) {
    addMissing(
      "Third-party integration details",
      "integrations",
      "External integrations were mentioned without naming the provider or API specification.",
      "Which specific third-party services or APIs must be integrated?"
    );
  }

  if (
    SECURITY_SIGNAL_PATTERN.test(sourceText) &&
    !SECURITY_CONTROL_PATTERN.test(sourceText)
  ) {
    addMissing(
      "Security and compliance standards",
      "security",
      "Security or sensitive data was mentioned without specifying required controls or compliance standards.",
      "Which security requirements or compliance standards (e.g., HTTPS, 2FA, GDPR, HIPAA) apply?"
    );
  }

  if (
    MAINTENANCE_SIGNAL_PATTERN.test(sourceText) &&
    !MAINTENANCE_SPEC_PATTERN.test(sourceText)
  ) {
    addMissing(
      "Hosting and maintenance ownership",
      "maintenance",
      "Hosting or ongoing support was mentioned without specifying infrastructure or support terms.",
      "Who will manage hosting, deployment, and ongoing maintenance after launch?"
    );
  }

  return missing;
}

function normalizeQuestion(q: string): string {
  return q.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function getMissingPriority(category: string): PriorityLevel {
  if (
    category === "timeline" ||
    category === "content_dependency" ||
    category === "budget" ||
    category === "platform" ||
    category === "required_features" ||
    category === "security"
  ) {
    return "High";
  }
  if (category === "design_references" || category === "maintenance") {
    return "Low";
  }
  return "Medium";
}

function getAmbiguityPriority(category: string): PriorityLevel {
  if (category === "timeline" || category === "security" || category === "budget") {
    return "High";
  }
  return "Medium";
}

export function generateClientQuestions(
  missingInformation: MissingInformation[],
  ambiguities: AmbiguityFinding[],
  contradictions: ContradictionFinding[]
): ClientQuestion[] {
  const merged = new Map<
    string,
    {
      question: string;
      priority: PriorityLevel;
      category: string;
      source_types: string[];
      source_references: SourceReference[];
      evidence: EvidenceSpan[];
    }
  >();

  const addQuestion = (
    question: string,
    priority: PriorityLevel,
    category: string,
    sourceType: string,
    sourceId: string,
    evidence: EvidenceSpan[]
  ) => {
    const key = normalizeQuestion(question);
    if (!key) return;

    let record = merged.get(key);
    if (!record) {
      record = {
        question: question.trim(),
        priority,
        category,
        source_types: [],
        source_references: [],
        evidence: [],
      };
      merged.set(key, record);
    }

    if (PRIORITY_ORDER[priority] < PRIORITY_ORDER[record.priority]) {
      record.priority = priority;
    }

    if (!record.source_types.includes(sourceType)) {
      record.source_types.push(sourceType);
    }

    if (!record.source_references.some((r) => r.source_type === sourceType && r.source_id === sourceId)) {
      record.source_references.push({ source_type: sourceType, source_id: sourceId });
    }

    for (const ev of evidence) {
      if (
        !record.evidence.some(
          (e) => e.text === ev.text && e.source_start === ev.source_start && e.source_end === ev.source_end
        )
      ) {
        record.evidence.push(ev);
      }
    }
  };

  for (const item of missingInformation) {
    addQuestion(
      item.clarification_question,
      getMissingPriority(item.category),
      item.category,
      "Missing",
      item.requirement_id,
      []
    );
  }

  for (const item of ambiguities) {
    addQuestion(
      item.clarification_question,
      getAmbiguityPriority(item.category),
      item.category,
      "Ambiguity",
      item.ambiguity_id,
      [
        {
          text: item.evidence,
          source_start: item.source_start,
          source_end: item.source_end,
        },
      ]
    );
  }

  for (const item of contradictions) {
    addQuestion(item.clarification_question, "High", item.category, "Contradiction", item.contradiction_id, [
      {
        text: item.first_statement,
        source_start: item.first_start,
        source_end: item.first_end,
      },
      {
        text: item.second_statement,
        source_start: item.second_start,
        source_end: item.second_end,
      },
    ]);
  }

  return Array.from(merged.values())
    .sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority])
    .map((item, idx) => ({
      question_id: padId("Q", idx + 1),
      ...item,
    }));
}

function spansOverlap(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export function analyzeRequest(sourceText: string): AnalysisResult {
  if (typeof sourceText !== "string") {
    throw new TypeError("source_text must be a string");
  }
  if (!sourceText.trim()) {
    throw new Error("source_text cannot be empty");
  }
  if (sourceText.length > MAX_SOURCE_TEXT_LENGTH) {
    throw new Error(
      `source_text exceeds maximum length of ${MAX_SOURCE_TEXT_LENGTH} characters`
    );
  }

  const candidates = extractRequirements(sourceText);
  const classified = classifyRequirements(sourceText, candidates);
  const ambiguities = detectAmbiguities(sourceText);
  const contradictions = detectContradictions(sourceText);
  const missing = identifyMissingInformation(sourceText);
  const questions = generateClientQuestions(missing, ambiguities, contradictions);

  const disputedTerms = new Set<string>();
  const conflictSpans: Array<[number, number]> = [];
  for (const conflict of contradictions) {
    for (const term of CONFLICT_CATEGORY_TERMS[conflict.category] ?? []) {
      disputedTerms.add(term);
    }
    conflictSpans.push([conflict.first_start, conflict.first_end]);
    conflictSpans.push([conflict.second_start, conflict.second_end]);
  }

  const disputed: ClassifiedRequirement[] = [];
  const confirmed: ClassifiedRequirement[] = [];
  const excluded: ClassifiedRequirement[] = [];
  const unclear: ClassifiedRequirement[] = [];

  for (const item of classified) {
    const itemLower = item.item.toLowerCase();
    let matchesTerm = false;
    disputedTerms.forEach((term) => {
      if (itemLower.includes(term)) matchesTerm = true;
    });
    const matchesSpan =
      typeof item.source_start === "number" &&
      typeof item.source_end === "number" &&
      conflictSpans.some(([cStart, cEnd]) =>
        spansOverlap(item.source_start!, item.source_end!, cStart, cEnd)
      );

    if (matchesTerm || matchesSpan) {
      disputed.push({
        ...item,
        status: "Disputed",
        explanation:
          "This requirement is involved in a detected contradiction. Do not treat it as confirmed until the client clarifies.",
      });
    } else if (item.status === "Excluded") {
      excluded.push(item);
    } else if (item.status === "Confirmed") {
      confirmed.push(item);
    } else {
      unclear.push(item);
    }
  }

  const disputedIds = new Set(disputed.map((d) => d.requirement_id));
  const requirements: ClassifiedRequirement[] = classified.map((item) =>
    disputedIds.has(item.requirement_id)
      ? {
          ...item,
          status: "Disputed",
          explanation:
            "This requirement conflicts with another statement in the request and needs client clarification.",
        }
      : item
  );

  const checklist: ChecklistItem[] = [
    ...confirmed.map((item) => ({
      item: item.item,
      status: "Confirmed",
      action: "Include in project scope and define acceptance criteria.",
    })),
    ...excluded.map((item) => ({
      item: item.item,
      status: "Excluded",
      action: "Keep out of scope unless the client explicitly reverses this decision.",
    })),
    ...unclear.map((item) => ({
      item: item.item,
      status: "Needs clarification",
      action: item.explanation,
    })),
    ...disputed.map((item) => ({
      item: item.item,
      status: "Disputed",
      action: "Resolve the contradiction with the client before implementation.",
    })),
    ...missing.map((item) => ({
      item: item.item,
      status: "Missing",
      action: item.clarification_question,
    })),
    ...contradictions.map((item) => ({
      item: item.category,
      status: "Contradiction",
      action: item.clarification_question,
    })),
  ];

  const goals = extractMatchingSentences(sourceText, GOAL_KEYWORD_PATTERN);

  const targetUsers = confirmed
    .filter((item) => item.category === "user_role")
    .map((item) => item.item);

  const technicalConsiderations = confirmed
    .filter((item) => TECHNICAL_CATEGORIES.has(item.category))
    .map((item) => `${item.item} (${item.category})`);

  const dependencies = [...confirmed, ...unclear]
    .filter((item) => item.category === "content_dependency" || item.category === "integration")
    .map((item) => item.item);

  const timeline = [...confirmed, ...unclear]
    .filter((item) => item.category === "timeline")
    .map((item) => `${item.item} (${item.status})`);

  const acceptanceCriteria = extractMatchingSentences(sourceText, ACCEPTANCE_KEYWORD_PATTERN);

  const openQuestions: string[] = [];
  const seenOpenQ = new Set<string>();
  for (const q of [
    ...contradictions.map((c) => c.clarification_question),
    ...missing.map((m) => m.clarification_question),
    ...ambiguities.map((a) => a.clarification_question),
  ]) {
    const trimmed = q.trim();
    const key = trimmed.toLowerCase();
    if (trimmed && !seenOpenQ.has(key)) {
      seenOpenQ.add(key);
      openQuestions.push(trimmed);
    }
  }

  const brief = {
    source_request: sourceText,
    project_overview:
      "This brief is generated from the client's original request. No additional project details have been assumed.",
    confirmed_requirements: confirmed,
    excluded_requirements: excluded,
    unclear_requirements: unclear,
    disputed_requirements: disputed,
    missing_information: missing,
    ambiguities,
    contradictions,
    checklist,
    goals: goals.length > 0 ? goals : ["To be confirmed"],
    target_users: targetUsers.length > 0 ? targetUsers : ["To be confirmed"],
    technical_considerations: technicalConsiderations,
    dependencies,
    timeline: timeline.length > 0 ? timeline : ["To be confirmed"],
    open_questions: openQuestions,
    acceptance_criteria: acceptanceCriteria.length > 0 ? acceptanceCriteria : ["To be confirmed"],
  };

  return {
    source_request: sourceText,
    requirements,
    extracted_candidates: candidates,
    missing_information: missing,
    ambiguities,
    contradictions,
    client_questions: questions,
    brief,
    checklist,
    summary: {
      total_requirements: requirements.length,
      confirmed: confirmed.length,
      excluded: excluded.length,
      unclear: unclear.length,
      disputed: disputed.length,
      missing: missing.length,
      ambiguities: ambiguities.length,
      contradictions: contradictions.length,
      client_questions: questions.length,
      checklist_items: checklist.length,
    },
    engine_source: "local-deterministic-engine",
  };
}
