import test from "node:test";
import assert from "node:assert/strict";
import { analyzeRequest } from "../src/lib/briefreadyAnalyzer.ts";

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

test("generates missing items, client questions, and summary counts", () => {
  const result = analyzeRequest(SAMPLE_REQUEST);
  assert.ok(result.missing_information.length > 0);
  assert.ok(result.client_questions.length > 0);
  assert.equal(result.summary.total_requirements, result.requirements.length);
  assert.equal(result.summary.missing, result.missing_information.length);
  assert.equal(result.summary.client_questions, result.client_questions.length);
});

test("rejects empty request input", () => {
  assert.throws(() => analyzeRequest("   "), /cannot be empty/);
});
