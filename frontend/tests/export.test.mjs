import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import {
  generateBriefDocxBuffer,
  generateBriefPdfBuffer,
  sanitizeExportFilename,
  validateExportPayload,
} from "../src/lib/documentExport.ts";
import { analyzeRequest } from "../src/lib/briefreadyAnalyzer.ts";
import {
  buildExportBriefPayload,
  createInitialWorkspaceState,
} from "../src/lib/workspaceState.ts";

function buildSampleEditedMultilingualPayload() {
  const source =
    "हमें अपने बिजनेस के लिए एक सिंपल और मॉडर्न वेबसाइट जल्दी बनवानी है। " +
    "इसमें होमपेज, सर्विसेज पेज और कॉन्टैक्ट फॉर्म होना चाहिए। पेमेंट सिस्टम नहीं चाहिए।";
  const analysis = analyzeRequest(source);
  const state = createInitialWorkspaceState(analysis);

  // Simulate user editing title, overview, checklist completion, and answering a question
  const editedTitle = "Custom Edited Brief — हिंदी वेबसाइट प्रोजेक्ट";
  const editedOverview = "Updated overview reflecting client sign-off on Phase 1 scope.";
  const editedChecklist = state.checklistRows.map((row, idx) =>
    idx === 0 ? { ...row, done: true } : row
  );
  const editedQuestions = state.questionRows.map((q, idx) =>
    idx === 0
      ? { ...q, answer: "15 जनवरी तक लाइव करना है", answered: true }
      : q
  );

  return buildExportBriefPayload({
    analysis,
    title: editedTitle,
    overview: editedOverview,
    objectives: "Launch Hindi business website cleanly\nCollect verified customer leads",
    assumptions: "Client provides brand logo before staging",
    scopeItems: [
      ...state.scopeItems,
      {
        id: "custom-1",
        text: "Custom WhatsApp inquiry button (added by reviewer)",
        category: "custom",
        evidence: null,
        confirmedByClient: true,
      },
    ],
    excludedItems: state.excludedItems,
    checklistRows: editedChecklist,
    questionRows: editedQuestions,
    resolvedFindingIds: [],
  });
}

test("sanitizeExportFilename blocks path traversal and produces clean extensions", () => {
  assert.equal(
    sanitizeExportFilename("../../etc/passwd <script>", "pdf"),
    "briefready-etc-passwd-script.pdf"
  );
  assert.equal(sanitizeExportFilename("   ", "docx"), "briefready-project-brief.docx");
  assert.equal(
    sanitizeExportFilename("Project Scope Brief 2026!", "pdf"),
    "briefready-project-scope-brief-2026.pdf"
  );
});

test("validateExportPayload accepts valid edited payload and rejects empty payloads", () => {
  assert.throws(
    () => validateExportPayload(null),
    /Export payload must be a JSON object/
  );
  assert.throws(
    () => validateExportPayload({ title: "", overview: "", source_request: "" }),
    /required/i
  );
  const valid = validateExportPayload(buildSampleEditedMultilingualPayload());
  assert.equal(valid.detected_language, "hi");
  assert.ok(valid.title.includes("Custom Edited Brief"));
});

test("generateBriefPdfBuffer produces a valid binary PDF with Devanagari font embedded", async () => {
  const payload = buildSampleEditedMultilingualPayload();
  const buffer = await generateBriefPdfBuffer(payload);

  assert.ok(Buffer.isBuffer(buffer));
  assert.ok(buffer.length > 2000, `Expected substantial PDF size, got ${buffer.length}`);
  assert.equal(buffer.subarray(0, 5).toString("ascii"), "%PDF-");
  assert.ok(buffer.includes(Buffer.from("%%EOF")), "PDF should contain EOF trailer");

  // Confirm embedded Unicode / Devanagari font descriptor so Hindi glyphs render cleanly
  const latin1 = buffer.toString("latin1");
  assert.ok(
    latin1.includes("NotoSansDevanagari"),
    "Expected NotoSansDevanagari font to be embedded in the PDF for Devanagari script"
  );
});

test("generateBriefDocxBuffer produces an editable OOXML DOCX containing latest edits and Hindi text", async () => {
  const payload = buildSampleEditedMultilingualPayload();
  const buffer = await generateBriefDocxBuffer(payload);

  assert.ok(Buffer.isBuffer(buffer));
  assert.ok(buffer.length > 2000, `Expected substantial DOCX size, got ${buffer.length}`);
  // OOXML DOCX is a ZIP container starting with PK\x03\x04
  assert.equal(buffer[0], 0x50);
  assert.equal(buffer[1], 0x4b);

  // Write to a temporary file and inspect word/document.xml using Python stdlib zipfile
  const tmpPath = path.join(os.tmpdir(), `briefready-verify-${Date.now()}.docx`);
  fs.writeFileSync(tmpPath, buffer);
  try {
    const extractedText = execFileSync(
      "python3",
      [
        "-c",
        `
import sys, zipfile, xml.etree.ElementTree as ET
with zipfile.ZipFile(sys.argv[1], "r") as zf:
    assert "word/document.xml" in zf.namelist()
    xml_bytes = zf.read("word/document.xml")
root = ET.fromstring(xml_bytes)
texts = [el.text for el in root.iter() if el.tag.endswith("}t") and el.text]
print(" ".join(texts))
`,
        tmpPath,
      ],
      { encoding: "utf-8" }
    );

    assert.ok(
      extractedText.includes("Custom Edited Brief — हिंदी वेबसाइट प्रोजेक्ट"),
      "DOCX must include the latest user-edited title with Devanagari text"
    );
    assert.ok(
      extractedText.includes("Custom WhatsApp inquiry button (added by reviewer)"),
      "DOCX must include user-added confirmed scope items"
    );
    assert.ok(
      extractedText.includes("15 जनवरी तक लाइव करना है"),
      "DOCX must include recorded client question answers in Hindi"
    );
    assert.ok(
      extractedText.includes("पेमेंट सिस्टम नहीं चाहिए"),
      "DOCX must preserve verbatim Hindi source request"
    );
    assert.ok(
      extractedText.includes("Done"),
      "DOCX checklist table must reflect completed checklist item state"
    );
  } finally {
    if (fs.existsSync(tmpPath)) {
      fs.unlinkSync(tmpPath);
    }
  }
});
