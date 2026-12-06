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
  "feature",
  "design_constraint",
  "timeline",
  "content_dependency",
]);

const EXTRACTION_PATTERNS: Array<[string, RegExp]> = [
  [
    "deliverable",
    /\b(?:website|web\s+application|web\s+app|landing\s+page|homepage|home\s+page|contact\s+section|contact\s+page|services\s+page|about\s+page|pricing\s+page|portfolio\s+page|dashboard|admin\s+panel|blog)\b/gi,
  ],
  [
    "feature",
    /\b(?:contact\s+form|login(?:\s+functionality)?|sign\s*up|authentication|search|online\s+payments?|shopping\s+cart|checkout|booking\s+system|email\s+notifications?)\b/gi,
  ],
  [
    "design_constraint",
    /\b(?:mobile[- ]friendly|responsive|simple|modern|minimal|minimalist|desktop[- ]only)\b/gi,
  ],
  [
    "timeline",
    /\b(?:quickly|asap|as\s+soon\s+as\s+possible|within\s+\d+\s+(?:hours?|days?|weeks?|months?)|in\s+\d+\s+(?:days?|weeks?|months?)|by\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:,?\s+\d{4})?|by\s+\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?)\b/gi,
  ],
  [
    "content_dependency",
    /\b(?:provide|send|share|supply)\s+(?:some\s+|the\s+)?(?:content|text|images|copy|details)\s+(?:later|afterwards|soon)\b/gi,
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
    "What is the exact expected delivery date?",
  ],
  [
    "timeline",
    /\basap\b/gi,
    "ASAP does not define a measurable delivery deadline.",
    "What is the exact expected delivery date?",
  ],
  [
    "timeline",
    /\bas\s+soon\s+as\s+possible\b/gi,
    "This phrase does not define a measurable delivery deadline.",
    "What is the exact expected delivery date?",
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
    "scope",
    /\bfull[- ]featured\b/gi,
    "The complete set of expected features is not listed.",
    "Which specific features must be included?",
  ],
  [
    "design",
    /\bminimal(?:ist)?\b/gi,
    "Minimal design expectations are subjective without layout references.",
    "Can you share 1-2 visual layout references you want us to match?",
  ],
];

const CONTRADICTION_RULES: Array<[string, RegExp, RegExp, string, string]> = [
  [
    "authentication",
    /\b(?:must include|include|needs?|requires?|with)\s+(?:a\s+)?login(?:\s+functionality)?\b/gi,
    /\b(?:must not include|must not support|no|without|exclude|does not need|do not need|not required|not require)\s+(?:a\s+)?login(?:\s+functionality)?\b/gi,
    "The request both requires and excludes login functionality.",
    "Should the project include login functionality or not?",
  ],
  [
    "contact_form",
    /\b(?:must include|include|needs?|requires?|with)\s+(?:a\s+)?contact form\b/gi,
    /\b(?:must not include|must not support|no|without|exclude|does not need|do not need|not required|not require)\s+(?:a\s+)?contact form\b/gi,
    "The request both requires and excludes a contact form.",
    "Should the project include a working contact form?",
  ],
  [
    "mobile_support",
    /\b(?:mobile[- ]friendly|responsive|support mobile devices)\b/gi,
    /\b(?:desktop[- ]only|mobile support is not required|does not need to support mobile)\b/gi,
    "The request asks for mobile support but also excludes it.",
    "Should the application support mobile devices?",
  ],
  [
    "online_payments",
    /\b(?:must include|include|support|enable|with)\s+(?:online\s+)?payments?\b/gi,
    /\b(?:must not include|must not support|no|without|exclude|do not support|does not support)\s+(?:online\s+)?payments?\b/gi,
    "The request both requires and excludes online payments.",
    "Should online payment functionality be included?",
  ],
];

const DEADLINE_PATTERN =
  /\b(?:within\s+\d+\s+(?:hours?|days?|weeks?|months?)|in\s+\d+\s+(?:days?|weeks?|months?)|by\s+\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?|(?:by|before|on)\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:,?\s+\d{4})?)\b/i;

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

const PRIORITY_ORDER: Record<PriorityLevel, number> = {
  High: 0,
  Medium: 1,
  Low: 2,
};

function padId(prefix: string, index: number): string {
  return `${prefix}-${String(index).padStart(3, "0")}`;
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

  // Filter exact duplicate spans and avoid extracting sub-spans inside a longer match
  // when exact start matches (e.g., prefer "contact form" or keep non-identical spans).
  const uniqueMatches: typeof matches = [];
  const seenSpans = new Set<string>();

  for (const match of matches) {
    const spanKey = `${match.start}:${match.end}`;
    if (seenSpans.has(spanKey)) continue;
    seenSpans.add(spanKey);
    uniqueMatches.push(match);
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

    let status: "Confirmed" | "Unclear" = "Confirmed";
    let explanation =
      "The request explicitly states this requirement. Detailed acceptance criteria may still need clarification.";

    if (normalized in UNCLEAR_TERMS) {
      status = "Unclear";
      explanation = UNCLEAR_TERMS[normalized];
    } else if (candidate.category === "content_dependency") {
      status = "Unclear";
      explanation =
        "The content dependency is stated, but the exact content and delivery date need clarification.";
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

    const positives = Array.from(sourceText.matchAll(posPattern));
    const negatives = Array.from(sourceText.matchAll(negPattern));

    for (const pos of positives) {
      for (const neg of negatives) {
        const posStart = pos.index ?? 0;
        const posEnd = posStart + pos[0].length;
        const negStart = neg.index ?? 0;
        const negEnd = negStart + neg[0].length;

        if (posStart < negEnd && negStart < posEnd) continue;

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

  return missing;
}

function normalizeQuestion(q: string): string {
  return q.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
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
    const prio: PriorityLevel =
      item.category === "timeline" || item.category === "content_dependency" ? "High" : "Medium";
    addQuestion(item.clarification_question, prio, item.category, "Missing", item.requirement_id, []);
  }

  for (const item of ambiguities) {
    const prio: PriorityLevel =
      item.category === "timeline" || item.category === "security" ? "High" : "Medium";
    addQuestion(item.clarification_question, prio, item.category, "Ambiguity", item.ambiguity_id, [
      {
        text: item.evidence,
        source_start: item.source_start,
        source_end: item.source_end,
      },
    ]);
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

export function analyzeRequest(sourceText: string): AnalysisResult {
  if (typeof sourceText !== "string") {
    throw new TypeError("source_text must be a string");
  }
  if (!sourceText.trim()) {
    throw new Error("source_text cannot be empty");
  }

  const candidates = extractRequirements(sourceText);
  const classified = classifyRequirements(sourceText, candidates);
  const ambiguities = detectAmbiguities(sourceText);
  const contradictions = detectContradictions(sourceText);
  const missing = identifyMissingInformation(sourceText);
  const questions = generateClientQuestions(missing, ambiguities, contradictions);

  const disputedTerms = new Set<string>();
  for (const conflict of contradictions) {
    if (conflict.category === "authentication") disputedTerms.add("login");
    else if (conflict.category === "contact_form") disputedTerms.add("contact form");
    else if (conflict.category === "online_payments") {
      disputedTerms.add("payment");
      disputedTerms.add("payments");
    } else if (conflict.category === "mobile_support") {
      disputedTerms.add("mobile");
    }
  }

  const disputed: ClassifiedRequirement[] = [];
  const confirmed: ClassifiedRequirement[] = [];
  const unclear: ClassifiedRequirement[] = [];

  for (const item of classified) {
    const itemLower = item.item.toLowerCase();
    let isDisputed = false;
    disputedTerms.forEach((term) => {
      if (itemLower.includes(term)) isDisputed = true;
    });

    if (isDisputed) {
      disputed.push({
        ...item,
        status: "Disputed",
        explanation:
          "This requirement is involved in a detected contradiction. Do not treat it as confirmed until the client clarifies.",
      });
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

  const brief = {
    source_request: sourceText,
    project_overview:
      "This brief is generated from the client's original request. No additional project details have been assumed.",
    confirmed_requirements: confirmed,
    unclear_requirements: unclear,
    disputed_requirements: disputed,
    missing_information: missing,
    ambiguities,
    contradictions,
    checklist,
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
