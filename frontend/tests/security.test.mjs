import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendRoot = path.resolve(__dirname, "..");

function loadTsModule(relativePath) {
  const fullPath = path.join(frontendRoot, relativePath);
  const source = fs.readFileSync(fullPath, "utf8");
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  });
  const moduleObj = { exports: {} };
  const fn = new Function("exports", "module", "require", transpiled.outputText);
  fn(moduleObj.exports, moduleObj, () => ({}));
  return moduleObj.exports;
}

const analyzer = loadTsModule("src/lib/briefreadyAnalyzer.ts");
const workspace = loadTsModule("src/lib/workspaceState.ts");
const backendProxy = loadTsModule("src/lib/backendProxy.ts");

test("SSRF guard rejects cloud metadata hosts, credentials, and non-http schemes", () => {
  assert.equal(
    backendProxy.parseConfiguredBackendUrl("http://169.254.169.254/latest/meta-data"),
    null
  );
  assert.equal(
    backendProxy.parseConfiguredBackendUrl("http://metadata.google.internal/computeMetadata"),
    null
  );
  assert.equal(
    backendProxy.parseConfiguredBackendUrl("https://user:secret@example.com"),
    null
  );
  assert.equal(
    backendProxy.parseConfiguredBackendUrl("file:///etc/passwd"),
    null
  );
  assert.equal(
    backendProxy.parseConfiguredBackendUrl("javascript:alert(1)"),
    null
  );
  assert.equal(
    backendProxy.parseConfiguredBackendUrl("http://127.0.0.1:8000/"),
    "http://127.0.0.1:8000"
  );
  assert.equal(
    backendProxy.parseConfiguredBackendUrl("https://api.briefready.example.com/"),
    "https://api.briefready.example.com"
  );
});

test("Upstream AnalysisResult schema validation rejects malformed objects and partial briefs", () => {
  assert.equal(backendProxy.isValidAnalysisPayload(null), false);
  assert.equal(backendProxy.isValidAnalysisPayload({ unexpected: true }), false);
  const valid = analyzer.analyzeRequest("Build a website with a homepage.");
  assert.equal(backendProxy.isValidAnalysisPayload(valid), true);

  const partialBrief = { ...valid, brief: { project_overview: "Missing required arrays" } };
  assert.equal(backendProxy.isValidAnalysisPayload(partialBrief), false);

  const invalidSummary = { ...valid, summary: [] };
  assert.equal(backendProxy.isValidAnalysisPayload(invalidSummary), false);
});

test("TypeScript analyzer rejects oversized input and resists ReDoS payloads", () => {
  assert.throws(
    () => analyzer.analyzeRequest("Build a website " + "x".repeat(50_010)),
    /exceeds maximum length/
  );

  const spacesPayload = "Build a modern website " + " ".repeat(45_000) + "with login.";
  const t0 = performance.now();
  const res = analyzer.analyzeRequest(spacesPayload);
  const elapsedMs = performance.now() - t0;
  assert.ok(elapsedMs < 1000, `TS ReDoS regression: ${elapsedMs.toFixed(1)}ms`);
  assert.equal(res.summary.total_requirements, 3);

  const conflictFlood = "include login no login. ".repeat(1500).slice(0, 36_000);
  const t1 = performance.now();
  const conflictRes = analyzer.analyzeRequest(conflictFlood);
  const elapsedFloodMs = performance.now() - t1;
  assert.ok(elapsedFloodMs < 1500, `TS conflict amplification: ${elapsedFloodMs.toFixed(1)}ms`);
  assert.ok(conflictRes.summary.contradictions <= 25);
});

test("Markdown export neutralizes HTML tags, javascript URIs, and heading injections", () => {
  const md = workspace.buildMarkdownBriefDocument({
    title: "# Acme <img src=x onerror=alert(1)>\n## Injected",
    overview: "Overview with <script>alert(1)</script> and [bad](javascript:alert(1))",
    objectives: "Launch MVP cleanly\n<iframe src='https://evil.example'></iframe>",
    assumptions: "Client supplies assets",
    scopeItems: [
      {
        id: "REQ-001",
        text: "homepage",
        category: "deliverable",
        evidence: "homepage",
        confirmedByClient: true,
      },
    ],
    excludedItems: [],
    unresolvedItems: [],
    checklist: [
      {
        id: "chk-1",
        item: "homepage",
        status: "Confirmed",
        action: "Verify layout",
        done: false,
      },
    ],
    sourceRequest: "<svg onload=alert(1)> Build a homepage.",
  });

  assert.ok(!md.includes("<script>"));
  assert.ok(!md.includes("<img "));
  assert.ok(!md.includes("<iframe"));
  assert.ok(!md.includes("<svg "));
  assert.ok(!md.toLowerCase().includes("javascript:"));
  assert.ok(md.includes("## Objectives"));
  assert.ok(md.includes("## Assumptions & Notes"));
  assert.ok(md.includes("[blocked-scheme]:"));
});

test("hasWorkspaceEdits tracks unsaved edits accurately", () => {
  const result = analyzer.analyzeRequest("Build a website with a homepage.");
  const initial = workspace.createInitialWorkspaceState(result);
  assert.equal(workspace.hasWorkspaceEdits(initial, initial), false);
  const edited = { ...initial, briefTitle: "Updated Scope Brief" };
  assert.equal(workspace.hasWorkspaceEdits(initial, edited), true);
});

test("Frontend source files contain no unsafe DOM sinks, alerts, or hardcoded secrets", () => {
  const srcRoot = path.join(frontendRoot, "src");
  const files = [];
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) files.push(full);
    }
  }
  walk(srcRoot);

  const bannedPatterns = [
    /dangerouslySetInnerHTML/,
    /\binnerHTML\b/,
    /\bouterHTML\b/,
    /document\.write\(/,
    /window\.alert\(/,
    /AIza[0-9A-Za-z_-]{35}/,
    /sk-[0-9A-Za-z]{20,}/,
  ];

  for (const file of files) {
    const content = fs.readFileSync(file, "utf8");
    for (const pattern of bannedPatterns) {
      assert.equal(
        pattern.test(content),
        false,
        `Forbidden pattern ${pattern} found in ${path.relative(frontendRoot, file)}`
      );
    }
  }
});

test("next.config.mjs declares security headers and disables Image Optimization API", () => {
  const configText = fs.readFileSync(path.join(frontendRoot, "next.config.mjs"), "utf8");
  assert.ok(configText.includes("X-Content-Type-Options"));
  assert.ok(configText.includes("Content-Security-Policy"));
  assert.ok(configText.includes("Referrer-Policy"));
  assert.ok(configText.includes("poweredByHeader: false"));
  assert.ok(configText.includes("unoptimized: true"));
});
