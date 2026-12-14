import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { analyzeRequest, verifyEvidence } from "../src/lib/briefreadyAnalyzer.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..", "..");
const SAMPLES_PATH = path.join(REPO_ROOT, "qa", "sample_requests.json");

const SAMPLE_REQUEST =
  "Build a modern website quickly for my business. " +
  "It should have a homepage, contact section and services page. " +
  "Make it simple and mobile-friendly. " +
  "I will provide some content later.";

test("preserves original request and extracts evidence-backed candidates", () => {
  const result = analyzeRequest(SAMPLE_REQUEST);
  assert.equal(result.source_request, SAMPLE_REQUEST);
  assert.ok(result.extracted_candidates.length > 0);
  for (const cand of result.extracted_candidates) {
    assert.equal(
      SAMPLE_REQUEST.slice(cand.source_start, cand.source_end),
      cand.evidence
    );
  }
});

test("detects contradictory login as Disputed", () => {
  const request = "The website must include login, but it must not include login.";
  const result = analyzeRequest(request);
  assert.ok(result.summary.contradictions >= 1);
  assert.ok(result.summary.disputed >= 1);
  const disputed = result.requirements.filter((r) => r.status === "Disputed");
  assert.ok(disputed.some((r) => r.item.toLowerCase().includes("login")));
});

test("detects plural online payments contradiction as Disputed", () => {
  const request =
    "The website must support online payments, but it must not support online payments.";
  const result = analyzeRequest(request);
  assert.ok(
    result.extracted_candidates.some(
      (c) => c.item.toLowerCase() === "online payments"
    )
  );
  assert.ok(result.summary.contradictions >= 1);
  const disputed = result.requirements.filter((r) => r.status === "Disputed");
  assert.ok(disputed.some((r) => r.item.toLowerCase().includes("online payments")));
  assert.equal(result.summary.disputed, disputed.length);
});

test("classifies negative requirements as Excluded and never Confirmed", () => {
  const request =
    "Build a website with a homepage. The website should not include login. Payments are not required. Do not build an admin dashboard.";
  const result = analyzeRequest(request);
  assert.equal(result.summary.excluded, 3);
  const excludedItems = new Set(
    (result.brief.excluded_requirements ?? []).map((r) => r.item.toLowerCase())
  );
  assert.ok(excludedItems.has("login"));
  assert.ok(excludedItems.has("payments"));
  assert.ok(excludedItems.has("admin dashboard"));
  const confirmedItems = new Set(
    result.brief.confirmed_requirements.map((r) => r.item.toLowerCase())
  );
  assert.ok(!confirmedItems.has("login"));
  assert.ok(!confirmedItems.has("payments"));
  assert.ok(!confirmedItems.has("admin dashboard"));
});

test("treats distinct project phases as phased roadmap rather than contradiction", () => {
  const request = "Phase 1 does not support payments. Phase 2 will support payments.";
  const result = analyzeRequest(request);
  assert.equal(result.summary.contradictions, 0);
  const paymentStatuses = result.requirements
    .filter((r) => r.item.toLowerCase().includes("payment"))
    .map((r) => r.status);
  assert.deepEqual(paymentStatuses, ["Excluded", "Confirmed"]);
});

test("marks responsive as Disputed when paired with desktop-only", () => {
  const request = "Build a responsive website. Launch as desktop-only.";
  const result = analyzeRequest(request);
  assert.equal(result.summary.contradictions, 1);
  const disputed = new Set(
    result.brief.disputed_requirements.map((r) => r.item.toLowerCase())
  );
  assert.ok(disputed.has("responsive"));
  assert.ok(disputed.has("desktop-only"));
});

test("generates missing items, client questions, and summary counts", () => {
  const result = analyzeRequest(SAMPLE_REQUEST);
  assert.ok(result.missing_information.length > 0);
  assert.ok(result.client_questions.length > 0);
  assert.equal(result.summary.total_requirements, result.requirements.length);
  assert.equal(result.summary.missing, result.missing_information.length);
  assert.equal(result.summary.client_questions, result.client_questions.length);
});

test("rejects empty request input and invalid evidence offsets", () => {
  assert.throws(() => analyzeRequest("   "), /cannot be empty/);
  assert.throws(
    () =>
      verifyEvidence("Build a website.", [
        {
          requirement_id: "REQ-001",
          item: "website",
          category: "deliverable",
          evidence: "website",
          source_start: 12,
          source_end: 5,
        },
      ]),
    /outside the source text/
  );
});

test("handles Unicode and very long inputs without offset drift", () => {
  const unicodeReq =
    "Build a modern café website with a homepage, booking system, and résumé file uploads by 12 December.";
  const uRes = analyzeRequest(unicodeReq);
  for (const cand of uRes.extracted_candidates) {
    assert.equal(unicodeReq.slice(cand.source_start, cand.source_end), cand.evidence);
  }

  const longReq =
    "Build a responsive website with a homepage and contact form within 4 weeks. ".repeat(150);
  const lRes = analyzeRequest(longReq);
  assert.ok(lRes.summary.confirmed >= 100);
});

test("matches Python briefready_ai output across all shared QA fixtures (Python/TS parity)", () => {
  const samples = JSON.parse(fs.readFileSync(SAMPLES_PATH, "utf-8"));
  const pyScript = `
import json, sys
sys.path.insert(0, ${JSON.stringify(path.join(REPO_ROOT, "ai-engine"))})
from briefready_ai.pipeline import analyze_request
samples = json.loads(open(${JSON.stringify(SAMPLES_PATH)}, encoding="utf-8").read())
out = {case["id"]: analyze_request(case["source_text"]).to_dict() for case in samples}
print(json.dumps(out))
`;
  const pyRaw = execFileSync("python3", ["-c", pyScript], { encoding: "utf-8" });
  const pyResults = JSON.parse(pyRaw);

  for (const sample of samples) {
    const py = pyResults[sample.id];
    const ts = analyzeRequest(sample.source_text);

    assert.deepEqual(
      ts.requirements.map((r) => ({
        id: r.requirement_id,
        item: r.item,
        category: r.category,
        status: r.status,
        start: r.source_start,
        end: r.source_end,
      })),
      py.requirements.map((r) => ({
        id: r.requirement_id,
        item: r.item,
        category: r.category,
        status: r.status,
        start: r.source_start,
        end: r.source_end,
      })),
      `Requirements parity mismatch on ${sample.id}`
    );

    assert.deepEqual(
      ts.ambiguities.map((a) => [a.ambiguity_id, a.term, a.category, a.source_start, a.source_end]),
      py.ambiguities.map((a) => [a.ambiguity_id, a.term, a.category, a.source_start, a.source_end]),
      `Ambiguities parity mismatch on ${sample.id}`
    );

    assert.deepEqual(
      ts.contradictions.map((c) => [c.contradiction_id, c.category, c.first_start, c.first_end, c.second_start, c.second_end]),
      py.contradictions.map((c) => [c.contradiction_id, c.category, c.first_start, c.first_end, c.second_start, c.second_end]),
      `Contradictions parity mismatch on ${sample.id}`
    );

    assert.deepEqual(
      ts.missing_information.map((m) => [m.requirement_id, m.item, m.category]),
      py.missing_information.map((m) => [m.requirement_id, m.item, m.category]),
      `Missing information parity mismatch on ${sample.id}`
    );

    assert.deepEqual(
      ts.client_questions.map((q) => [q.question_id, q.priority, q.category, q.question]),
      py.client_questions.map((q) => [q.question_id, q.priority, q.category, q.question]),
      `Client questions parity mismatch on ${sample.id}`
    );

    assert.deepEqual(ts.summary, py.summary, `Summary parity mismatch on ${sample.id}`);
    assert.equal(
      ts.detected_language,
      py.detected_language,
      `Language detection parity mismatch on ${sample.id}`
    );
    assert.equal(
      ts.language_label,
      py.language_label,
      `Language label parity mismatch on ${sample.id}`
    );
  }
});

test("extracts all explicit functional requirements and platforms on food-delivery request", () => {
  const req =
    "I want to build an online food delivery platform where customers can browse restaurants, " +
    "order food, make online payments, and track their deliveries. " +
    "Restaurants should manage menus and orders. " +
    "Admin should manage users and restaurants. " +
    "The app should work on mobile and desktop.";
  const res = analyzeRequest(req);
  const items = new Set(res.requirements.map((r) => r.item.toLowerCase()));

  for (const phrase of [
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
  ]) {
    assert.ok(items.has(phrase), `Expected "${phrase}" in extracted requirements`);
  }

  for (const cand of res.extracted_candidates) {
    assert.equal(req.slice(cand.source_start, cand.source_end), cand.evidence);
  }
  assert.equal(res.summary.contradictions, 0);
});

test("handles varied natural-language domains, excluded permissions, and missing deadline/budget", () => {
  const req =
    "Build an affordable telehealth patient portal where patients can schedule appointments and view lab results. " +
    "Guests cannot edit settings or delete accounts. Available on iOS and Android.";
  const res = analyzeRequest(req);

  const confirmed = new Set(
    res.brief.confirmed_requirements.map((r) => r.item.toLowerCase())
  );
  const excluded = new Set(
    (res.brief.excluded_requirements ?? []).map((r) => r.item.toLowerCase())
  );
  const missingCats = new Set(res.missing_information.map((m) => m.category));

  assert.ok(confirmed.has("telehealth patient portal"));
  assert.ok(confirmed.has("schedule appointments"));
  assert.ok(confirmed.has("view lab results"));
  assert.ok(confirmed.has("available on ios and android"));
  assert.ok(excluded.has("edit settings"));
  assert.ok(excluded.has("delete accounts"));
  assert.ok(missingCats.has("timeline"));
  assert.ok(missingCats.has("budget"));
  assert.ok(!missingCats.has("required_features"));
});
