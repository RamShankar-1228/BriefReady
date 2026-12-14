import fs from "node:fs";
import path from "node:path";
import PDFDocument from "pdfkit";
import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  Packer,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import type { ExportBriefPayload } from "../types/briefready";

const CONTROL_CHAR_RE = /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]+/g;
const DEVANAGARI_RUN_RE = /([\u0900-\u097F]+|[^\u0900-\u097F]+)/g;
const HAS_DEVANAGARI_RE = /[\u0900-\u097F]/;

export function cleanText(value: unknown, maxLen = 10_000): string {
  if (typeof value !== "string") return "";
  return value.replace(CONTROL_CHAR_RE, "").slice(0, maxLen).trim();
}

export function sanitizeExportFilename(title: string, ext: "pdf" | "docx"): string {
  const slug = cleanText(title, 120)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  const base = slug ? `briefready-${slug}` : "briefready-project-brief";
  return `${base}.${ext}`;
}

export function validateExportPayload(raw: unknown): ExportBriefPayload {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Export payload must be a JSON object.");
  }
  const obj = raw as Record<string, unknown>;
  const sourceRequest = cleanText(obj.source_request, 50_000);
  if (!sourceRequest) {
    throw new Error("source_request is required for export.");
  }

  const arr = <T,>(val: unknown, maxItems = 500): T[] =>
    Array.isArray(val) ? (val.slice(0, maxItems) as T[]) : [];

  return {
    title: cleanText(obj.title, 200) || "Project Scope & Deliverables Brief",
    overview:
      cleanText(obj.overview, 10_000) ||
      "This brief is generated from the client's original request. No additional project details have been assumed.",
    objectives: cleanText(obj.objectives, 10_000),
    assumptions: cleanText(obj.assumptions, 10_000),
    source_request: sourceRequest,
    detected_language: cleanText(obj.detected_language, 32) || "en",
    language_label: cleanText(obj.language_label, 100) || "English",
    confirmed_requirements: arr<Record<string, unknown>>(obj.confirmed_requirements).map((r) => ({
      text: cleanText(r?.text, 2000),
      category: cleanText(r?.category, 120),
      evidence: typeof r?.evidence === "string" ? cleanText(r.evidence, 2000) : null,
    })).filter((r) => r.text.length > 0),
    excluded_requirements: arr<Record<string, unknown>>(obj.excluded_requirements).map((r) => ({
      text: cleanText(r?.text, 2000),
      category: cleanText(r?.category, 120),
      evidence: typeof r?.evidence === "string" ? cleanText(r.evidence, 2000) : null,
    })).filter((r) => r.text.length > 0),
    unclear_requirements: arr<Record<string, unknown>>(obj.unclear_requirements).map((r) => ({
      item: cleanText(r?.item, 2000),
      category: cleanText(r?.category, 120),
      evidence: typeof r?.evidence === "string" ? cleanText(r.evidence, 2000) : null,
      explanation: cleanText(r?.explanation, 2000),
    })).filter((r) => r.item.length > 0),
    missing_information: arr<Record<string, unknown>>(obj.missing_information).map((r) => ({
      item: cleanText(r?.item, 2000),
      category: cleanText(r?.category, 120),
      explanation: cleanText(r?.explanation, 2000),
      clarification_question: cleanText(r?.clarification_question, 2000),
    })).filter((r) => r.item.length > 0),
    disputed_requirements: arr<Record<string, unknown>>(obj.disputed_requirements).map((r) => ({
      item: cleanText(r?.item, 2000),
      category: cleanText(r?.category, 120),
      evidence: typeof r?.evidence === "string" ? cleanText(r.evidence, 2000) : null,
      explanation: cleanText(r?.explanation, 2000),
    })).filter((r) => r.item.length > 0),
    contradictions: arr<Record<string, unknown>>(obj.contradictions, 200).map((c) => ({
      category: cleanText(c?.category, 120),
      first_statement: cleanText(c?.first_statement, 2000),
      second_statement: cleanText(c?.second_statement, 2000),
      explanation: cleanText(c?.explanation, 2000),
      clarification_question: cleanText(c?.clarification_question, 2000),
    })).filter((c) => c.first_statement.length > 0 || c.second_statement.length > 0),
    checklist: arr<Record<string, unknown>>(obj.checklist).map((row) => ({
      item: cleanText(row?.item, 2000),
      status: cleanText(row?.status, 120) || "Confirmed",
      action: cleanText(row?.action, 2000),
      done: Boolean(row?.done),
    })).filter((row) => row.item.length > 0),
    client_questions: arr<Record<string, unknown>>(obj.client_questions).map((q) => ({
      priority: cleanText(q?.priority, 40) || "Medium",
      category: cleanText(q?.category, 120),
      question: cleanText(q?.question, 2000),
      answer: cleanText(q?.answer, 4000),
      answered: Boolean(q?.answered),
    })).filter((q) => q.question.length > 0),
    timeline: arr<unknown>(obj.timeline, 100).map((t) => cleanText(t, 500)).filter(Boolean),
    technical_considerations: arr<unknown>(obj.technical_considerations, 200)
      .map((t) => cleanText(t, 500))
      .filter(Boolean),
    acceptance_criteria: arr<unknown>(obj.acceptance_criteria, 100)
      .map((t) => cleanText(t, 1000))
      .filter(Boolean),
  };
}

function resolveFontPaths(): {
  latinRegular: string | null;
  latinBold: string | null;
  devRegular: string | null;
  devBold: string | null;
} {
  const candidates = [
    path.join(process.cwd(), "assets", "fonts"),
    path.join(process.cwd(), "frontend", "assets", "fonts"),
    path.resolve(process.cwd(), "..", "frontend", "assets", "fonts"),
  ];
  for (const dir of candidates) {
    const latinRegular = path.join(dir, "NotoSans-Regular.ttf");
    const latinBold = path.join(dir, "NotoSans-Bold.ttf");
    const devRegular = path.join(dir, "NotoSansDevanagari-Regular.ttf");
    const devBold = path.join(dir, "NotoSansDevanagari-Bold.ttf");
    if (fs.existsSync(latinRegular) && fs.existsSync(devRegular)) {
      return {
        latinRegular,
        latinBold: fs.existsSync(latinBold) ? latinBold : latinRegular,
        devRegular,
        devBold: fs.existsSync(devBold) ? devBold : devRegular,
      };
    }
  }
  return { latinRegular: null, latinBold: null, devRegular: null, devBold: null };
}

/**
 * Render mixed Latin + Devanagari Unicode text cleanly inside PDFKit by switching
 * between NotoSans and NotoSansDevanagari per script run so Hindi glyphs never render as empty squares.
 */
function writeMixedText(
  doc: PDFKit.PDFDocument,
  text: string,
  options: {
    fontSize?: number;
    bold?: boolean;
    color?: string;
    x?: number;
    y?: number;
    width?: number;
    lineGap?: number;
    align?: "left" | "center" | "right" | "justify";
    hasNoto: boolean;
  }
) {
  const fontSize = options.fontSize ?? 9.5;
  const color = options.color ?? "#1F2937";
  const latinFont = options.hasNoto
    ? options.bold
      ? "NotoLatinBold"
      : "NotoLatin"
    : options.bold
      ? "Helvetica-Bold"
      : "Helvetica";
  const devFont = options.hasNoto
    ? options.bold
      ? "NotoDevBold"
      : "NotoDev"
    : latinFont;

  const normalized = (text || "").replace(/\r\n/g, "\n");
  const lines = normalized.split("\n");

  doc.fillColor(color).fontSize(fontSize);

  const baseOpts: PDFKit.Mixins.TextOptions = {
    width: options.width,
    lineGap: options.lineGap ?? 2.5,
    align: options.align ?? "left",
  };

  lines.forEach((line, lineIdx) => {
    const startX = lineIdx === 0 ? options.x : options.x;
    const startY = lineIdx === 0 ? options.y : undefined;

    if (!line) {
      doc.font(latinFont).text(" ", startX, startY, baseOpts);
      return;
    }

    if (!HAS_DEVANAGARI_RE.test(line) || !options.hasNoto) {
      doc.font(latinFont).text(line, startX, startY, baseOpts);
      return;
    }

    const runs = line.match(DEVANAGARI_RUN_RE) ?? [line];
    runs.forEach((run, runIdx) => {
      const isLast = runIdx === runs.length - 1;
      const runFont = HAS_DEVANAGARI_RE.test(run) ? devFont : latinFont;
      const runOpts: PDFKit.Mixins.TextOptions = {
        ...baseOpts,
        continued: !isLast,
      };
      if (runIdx === 0 && (startX !== undefined || startY !== undefined)) {
        doc.font(runFont).text(run, startX, startY, runOpts);
      } else {
        doc.font(runFont).text(run, runOpts);
      }
    });
  });
}

export async function generateBriefPdfBuffer(payload: ExportBriefPayload): Promise<Buffer> {
  const fonts = resolveFontPaths();
  const hasNoto = Boolean(fonts.latinRegular && fonts.devRegular);

  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margin: 46,
      bufferPages: true,
      info: {
        Title: payload.title,
        Author: "BriefReady — Midnight Rebels",
        Subject: "Evidence-Backed Project Requirements Brief",
      },
    });

    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    if (hasNoto && fonts.latinRegular && fonts.latinBold && fonts.devRegular && fonts.devBold) {
      doc.registerFont("NotoLatin", fonts.latinRegular);
      doc.registerFont("NotoLatinBold", fonts.latinBold);
      doc.registerFont("NotoDev", fonts.devRegular);
      doc.registerFont("NotoDevBold", fonts.devBold);
    }

    const pageWidth = doc.page.width;
    const contentWidth = pageWidth - 92;
    const leftX = 46;
    const bottomLimit = doc.page.height - 68;

    const ensureSpace = (neededHeight: number) => {
      if (doc.y + neededHeight > bottomLimit) {
        doc.addPage();
      }
    };

    const drawSectionHeader = (title: string, badge?: string) => {
      ensureSpace(42);
      doc.moveDown(0.5);
      const y = doc.y;
      doc
        .rect(leftX, y, 3, 15)
        .fill("#0F766E");
      writeMixedText(doc, title, {
        x: leftX + 10,
        y: y - 1,
        width: contentWidth - 90,
        fontSize: 11.5,
        bold: true,
        color: "#14171A",
        hasNoto,
      });
      if (badge) {
        doc
          .font(hasNoto ? "NotoLatin" : "Helvetica")
          .fontSize(8.5)
          .fillColor("#4B525C")
          .text(badge, leftX + contentWidth - 110, y + 2, {
            width: 110,
            align: "right",
          });
      }
      doc.y = Math.max(doc.y, y + 18);
      doc
        .moveTo(leftX, doc.y)
        .lineTo(leftX + contentWidth, doc.y)
        .lineWidth(0.6)
        .strokeColor("#E4E1DA")
        .stroke();
      doc.moveDown(0.45);
    };

    // 1. BriefReady Branded Header Banner
    const headerY = doc.y;
    doc
      .roundedRect(leftX, headerY, contentWidth, 74, 6)
      .fill("#14171A");

    doc
      .font(hasNoto ? "NotoLatinBold" : "Helvetica-Bold")
      .fontSize(9)
      .fillColor("#5EEAD4")
      .text("BRIEFREADY  ·  EVIDENCE-BACKED PROJECT BRIEF", leftX + 16, headerY + 12, {
        width: contentWidth - 32,
      });

    writeMixedText(doc, payload.title, {
      x: leftX + 16,
      y: headerY + 26,
      width: contentWidth - 32,
      fontSize: 15,
      bold: true,
      color: "#FFFFFF",
      hasNoto,
    });

    const dateStr = new Date().toISOString().slice(0, 10);
    doc
      .font(hasNoto ? "NotoLatin" : "Helvetica")
      .fontSize(8.5)
      .fillColor("#CBD5E1")
      .text(
        `Generated: ${dateStr}   |   Detected Language: ${payload.language_label || "English"}   |   Team Midnight Rebels`,
        leftX + 16,
        headerY + 54,
        { width: contentWidth - 32 }
      );

    doc.y = headerY + 86;

    // Compact Summary Metrics Bar
    const metrics = [
      { label: "Confirmed", value: payload.confirmed_requirements.length, color: "#047857" },
      { label: "Excluded", value: payload.excluded_requirements.length, color: "#475569" },
      { label: "Unclear", value: payload.unclear_requirements.length, color: "#B45309" },
      { label: "Disputed", value: payload.disputed_requirements.length, color: "#BE123C" },
      { label: "Missing", value: payload.missing_information.length, color: "#4338CA" },
      { label: "Questions", value: payload.client_questions.length, color: "#0F766E" },
    ];
    const boxW = contentWidth / metrics.length;
    const stripY = doc.y;
    doc
      .roundedRect(leftX, stripY, contentWidth, 38, 4)
      .fillAndStroke("#F8F7F4", "#E4E1DA");
    metrics.forEach((m, idx) => {
      const bx = leftX + idx * boxW;
      if (idx > 0) {
        doc
          .moveTo(bx, stripY + 6)
          .lineTo(bx, stripY + 32)
          .lineWidth(0.5)
          .strokeColor("#E4E1DA")
          .stroke();
      }
      doc
        .font(hasNoto ? "NotoLatinBold" : "Helvetica-Bold")
        .fontSize(12)
        .fillColor(m.color)
        .text(String(m.value), bx, stripY + 6, { width: boxW, align: "center" });
      doc
        .font(hasNoto ? "NotoLatin" : "Helvetica")
        .fontSize(7.5)
        .fillColor("#4B525C")
        .text(m.label, bx, stripY + 23, { width: boxW, align: "center" });
    });
    doc.y = stripY + 46;

    // 2. Project Overview & Objectives
    drawSectionHeader("1. Project Overview & Objectives");
    writeMixedText(doc, payload.overview, {
      x: leftX,
      width: contentWidth,
      fontSize: 9.5,
      color: "#1F2937",
      hasNoto,
    });
    if (payload.objectives) {
      doc.moveDown(0.35);
      writeMixedText(doc, "Objectives:", {
        x: leftX,
        width: contentWidth,
        fontSize: 9.5,
        bold: true,
        color: "#14171A",
        hasNoto,
      });
      for (const line of payload.objectives.split("\n").map((l) => l.trim()).filter(Boolean)) {
        ensureSpace(18);
        writeMixedText(doc, `• ${line}`, {
          x: leftX + 10,
          width: contentWidth - 10,
          fontSize: 9.2,
          color: "#374151",
          hasNoto,
        });
      }
    }

    // 3. Original Client Request (Verbatim)
    drawSectionHeader("2. Original Client Request (Verbatim Source)");
    ensureSpace(48);
    const quoteBoxY = doc.y;
    writeMixedText(doc, `"${payload.source_request}"`, {
      x: leftX + 12,
      y: quoteBoxY + 6,
      width: contentWidth - 20,
      fontSize: 9.2,
      color: "#1F2937",
      hasNoto,
    });
    const quoteBoxEnd = doc.y + 6;
    doc
      .rect(leftX, quoteBoxY, 3, Math.max(20, quoteBoxEnd - quoteBoxY))
      .fill("#0F766E");
    doc.y = quoteBoxEnd + 4;

    // 4. Confirmed Scope & Deliverables
    drawSectionHeader(
      "3. Confirmed Scope & Deliverables",
      `${payload.confirmed_requirements.length} confirmed`
    );
    if (payload.confirmed_requirements.length === 0) {
      writeMixedText(doc, "To be confirmed — no uncontested deliverables confirmed yet.", {
        x: leftX,
        width: contentWidth,
        fontSize: 9.2,
        color: "#6B7280",
        hasNoto,
      });
    } else {
      payload.confirmed_requirements.forEach((item, idx) => {
        ensureSpace(28);
        const cite = item.evidence ? `  [Evidence: "${item.evidence}"]` : "  [Confirmed manually]";
        writeMixedText(doc, `${idx + 1}. ${item.text}${cite}`, {
          x: leftX + 4,
          width: contentWidth - 4,
          fontSize: 9.2,
          color: "#14171A",
          hasNoto,
        });
        doc.moveDown(0.18);
      });
    }

    // 5. Excluded Scope
    drawSectionHeader(
      "4. Excluded Scope (Explicitly Out of Scope)",
      `${payload.excluded_requirements.length} excluded`
    );
    if (payload.excluded_requirements.length === 0) {
      writeMixedText(doc, "No explicit scope exclusions recorded.", {
        x: leftX,
        width: contentWidth,
        fontSize: 9.2,
        color: "#6B7280",
        hasNoto,
      });
    } else {
      payload.excluded_requirements.forEach((item, idx) => {
        ensureSpace(24);
        const cite = item.evidence ? `  [Evidence: "${item.evidence}"]` : "";
        writeMixedText(doc, `${idx + 1}. ${item.text}${cite}`, {
          x: leftX + 4,
          width: contentWidth - 4,
          fontSize: 9.2,
          color: "#475569",
          hasNoto,
        });
        doc.moveDown(0.15);
      });
    }

    // 6. Unclear Requirements & Ambiguities
    drawSectionHeader(
      "5. Unclear Requirements & Ambiguities (To Be Confirmed)",
      `${payload.unclear_requirements.length} open`
    );
    if (payload.unclear_requirements.length === 0) {
      writeMixedText(doc, "No unresolved vague or unclear requirements remaining.", {
        x: leftX,
        width: contentWidth,
        fontSize: 9.2,
        color: "#047857",
        hasNoto,
      });
    } else {
      payload.unclear_requirements.forEach((u, idx) => {
        ensureSpace(32);
        const quote = u.evidence ? ` ("${u.evidence}")` : "";
        writeMixedText(doc, `${idx + 1}. ${u.item}${quote} — To be confirmed`, {
          x: leftX + 4,
          width: contentWidth - 4,
          fontSize: 9.2,
          bold: true,
          color: "#92400E",
          hasNoto,
        });
        if (u.explanation) {
          writeMixedText(doc, `   ${u.explanation}`, {
            x: leftX + 10,
            width: contentWidth - 10,
            fontSize: 8.8,
            color: "#4B525C",
            hasNoto,
          });
        }
        doc.moveDown(0.2);
      });
    }

    // 7. Missing Information
    drawSectionHeader(
      "6. Missing Information (To Be Confirmed)",
      `${payload.missing_information.length} missing`
    );
    if (payload.missing_information.length === 0) {
      writeMixedText(doc, "No missing project details flagged.", {
        x: leftX,
        width: contentWidth,
        fontSize: 9.2,
        color: "#047857",
        hasNoto,
      });
    } else {
      payload.missing_information.forEach((m, idx) => {
        ensureSpace(34);
        writeMixedText(doc, `${idx + 1}. ${m.item} — ${m.explanation}`, {
          x: leftX + 4,
          width: contentWidth - 4,
          fontSize: 9.2,
          bold: true,
          color: "#3730A3",
          hasNoto,
        });
        if (m.clarification_question) {
          writeMixedText(doc, `   Ask client: ${m.clarification_question}`, {
            x: leftX + 10,
            width: contentWidth - 10,
            fontSize: 8.8,
            color: "#4B525C",
            hasNoto,
          });
        }
        doc.moveDown(0.2);
      });
    }

    // 8. Disputed Requirements & Contradictions
    drawSectionHeader(
      "7. Disputed Requirements & Contradictions",
      `${payload.contradictions.length} conflicts`
    );
    if (payload.contradictions.length === 0 && payload.disputed_requirements.length === 0) {
      writeMixedText(doc, "No conflicting or disputed requirements detected.", {
        x: leftX,
        width: contentWidth,
        fontSize: 9.2,
        color: "#047857",
        hasNoto,
      });
    } else {
      payload.contradictions.forEach((c, idx) => {
        ensureSpace(46);
        writeMixedText(
          doc,
          `${idx + 1}. Conflict (${c.category.replace(/_/g, " ")}): "${c.first_statement}"  vs.  "${c.second_statement}"`,
          {
            x: leftX + 4,
            width: contentWidth - 4,
            fontSize: 9.2,
            bold: true,
            color: "#BE123C",
            hasNoto,
          }
        );
        if (c.explanation) {
          writeMixedText(doc, `   Reason: ${c.explanation}`, {
            x: leftX + 10,
            width: contentWidth - 10,
            fontSize: 8.8,
            color: "#4B525C",
            hasNoto,
          });
        }
        if (c.clarification_question) {
          writeMixedText(doc, `   Resolution Question: ${c.clarification_question}`, {
            x: leftX + 10,
            width: contentWidth - 10,
            fontSize: 8.8,
            color: "#14171A",
            hasNoto,
          });
        }
        doc.moveDown(0.25);
      });
    }

    // 9. Timeline, Technical Notes & Assumptions
    drawSectionHeader("8. Timeline, Technical Considerations & Assumptions");
    const timelineStr =
      payload.timeline && payload.timeline.length > 0
        ? payload.timeline.join(", ")
        : "To be confirmed";
    const acceptanceStr =
      payload.acceptance_criteria && payload.acceptance_criteria.length > 0
        ? payload.acceptance_criteria.join("; ")
        : "To be confirmed";

    writeMixedText(doc, `Timeline: ${timelineStr}`, {
      x: leftX,
      width: contentWidth,
      fontSize: 9.2,
      color: "#1F2937",
      hasNoto,
    });
    doc.moveDown(0.15);
    writeMixedText(doc, `Acceptance Criteria: ${acceptanceStr}`, {
      x: leftX,
      width: contentWidth,
      fontSize: 9.2,
      color: "#1F2937",
      hasNoto,
    });
    if (payload.technical_considerations && payload.technical_considerations.length > 0) {
      doc.moveDown(0.15);
      writeMixedText(
        doc,
        `Technical Notes: ${payload.technical_considerations.join(" · ")}`,
        {
          x: leftX,
          width: contentWidth,
          fontSize: 9.2,
          color: "#1F2937",
          hasNoto,
        }
      );
    }
    if (payload.assumptions) {
      doc.moveDown(0.25);
      writeMixedText(doc, "Assumptions & Reviewer Notes:", {
        x: leftX,
        width: contentWidth,
        fontSize: 9.2,
        bold: true,
        color: "#14171A",
        hasNoto,
      });
      for (const a of payload.assumptions.split("\n").map((l) => l.trim()).filter(Boolean)) {
        ensureSpace(18);
        writeMixedText(doc, `• ${a}`, {
          x: leftX + 10,
          width: contentWidth - 10,
          fontSize: 9,
          color: "#374151",
          hasNoto,
        });
      }
    }

    // 10. Actionable Deliverables & Verification Checklist
    const doneCount = payload.checklist.filter((c) => c.done).length;
    drawSectionHeader(
      "9. Deliverables & Verification Checklist",
      `${doneCount}/${payload.checklist.length} completed`
    );
    if (payload.checklist.length === 0) {
      writeMixedText(doc, "No checklist items recorded.", {
        x: leftX,
        width: contentWidth,
        fontSize: 9.2,
        color: "#6B7280",
        hasNoto,
      });
    } else {
      // Table header row
      ensureSpace(26);
      const thY = doc.y;
      doc.rect(leftX, thY, contentWidth, 18).fill("#F2F0EB");
      doc
        .font(hasNoto ? "NotoLatinBold" : "Helvetica-Bold")
        .fontSize(8.2)
        .fillColor("#14171A");
      doc.text("State", leftX + 6, thY + 4, { width: 46 });
      doc.text("Deliverable / Item", leftX + 54, thY + 4, { width: 170 });
      doc.text("Status", leftX + 228, thY + 4, { width: 78 });
      doc.text("Verification Action", leftX + 310, thY + 4, { width: contentWidth - 316 });
      doc.y = thY + 21;

      payload.checklist.forEach((row) => {
        ensureSpace(28);
        const rowY = doc.y;
        const stateText = row.done ? "[Done]" : "[Open]";
        doc
          .font(hasNoto ? "NotoLatinBold" : "Helvetica-Bold")
          .fontSize(8.2)
          .fillColor(row.done ? "#047857" : "#4B525C")
          .text(stateText, leftX + 6, rowY, { width: 46 });

        writeMixedText(doc, row.item, {
          x: leftX + 54,
          y: rowY,
          width: 170,
          fontSize: 8.5,
          bold: true,
          color: "#14171A",
          hasNoto,
        });
        const yAfterItem = doc.y;

        writeMixedText(doc, row.status, {
          x: leftX + 228,
          y: rowY,
          width: 78,
          fontSize: 8.2,
          color: "#4B525C",
          hasNoto,
        });
        const yAfterStatus = doc.y;

        writeMixedText(doc, row.action || "-", {
          x: leftX + 310,
          y: rowY,
          width: contentWidth - 316,
          fontSize: 8.3,
          color: "#374151",
          hasNoto,
        });
        const yAfterAction = doc.y;

        doc.y = Math.max(yAfterItem, yAfterStatus, yAfterAction, rowY + 14) + 3;
        doc
          .moveTo(leftX, doc.y)
          .lineTo(leftX + contentWidth, doc.y)
          .lineWidth(0.35)
          .strokeColor("#ECE9E2")
          .stroke();
        doc.y += 4;
      });
    }

    // 11. Prioritized Client Questions & Recorded Answers
    drawSectionHeader(
      "10. Prioritized Client Clarification Questions",
      `${payload.client_questions.length} questions`
    );
    if (payload.client_questions.length === 0) {
      writeMixedText(doc, "No open clarification questions remaining.", {
        x: leftX,
        width: contentWidth,
        fontSize: 9.2,
        color: "#047857",
        hasNoto,
      });
    } else {
      payload.client_questions.forEach((q, idx) => {
        ensureSpace(36);
        const priColor =
          q.priority === "High" ? "#BE123C" : q.priority === "Medium" ? "#B45309" : "#475569";
        writeMixedText(doc, `${idx + 1}. [${q.priority}] ${q.question}`, {
          x: leftX + 4,
          width: contentWidth - 4,
          fontSize: 9.2,
          bold: true,
          color: priColor,
          hasNoto,
        });
        const answerText = q.answer
          ? `Client Answer: ${q.answer}`
          : "Client Answer: Pending client response";
        writeMixedText(doc, `   ${answerText}`, {
          x: leftX + 10,
          width: contentWidth - 10,
          fontSize: 8.8,
          color: q.answer ? "#047857" : "#6B7280",
          hasNoto,
        });
        doc.moveDown(0.22);
      });
    }

    // 12. Page Numbers & Footer on Every Page
    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i += 1) {
      doc.switchToPage(i);
      const footerY = doc.page.height - 34;
      doc
        .moveTo(leftX, footerY - 6)
        .lineTo(leftX + contentWidth, footerY - 6)
        .lineWidth(0.5)
        .strokeColor("#E4E1DA")
        .stroke();
      doc
        .font(hasNoto ? "NotoLatin" : "Helvetica")
        .fontSize(8)
        .fillColor("#6B7280")
        .text("BriefReady · Deterministic Evidence-First Project Brief", leftX, footerY, {
          width: contentWidth / 2,
          align: "left",
        });
      doc
        .font(hasNoto ? "NotoLatin" : "Helvetica")
        .fontSize(8)
        .fillColor("#6B7280")
        .text(`Page ${i + 1} of ${range.count}`, leftX + contentWidth / 2, footerY, {
          width: contentWidth / 2,
          align: "right",
        });
    }

    doc.end();
  });
}

function makeDocxSectionHeading(text: string): Paragraph {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 280, after: 100 },
    border: {
      bottom: { color: "0F766E", space: 4, style: BorderStyle.SINGLE, size: 6 },
    },
    children: [
      new TextRun({
        text,
        bold: true,
        color: "14171A",
        size: 24,
        font: "Noto Sans",
      }),
    ],
  });
}

function makeDocxBodyParagraph(text: string, opts?: { bold?: boolean; color?: string; italic?: boolean; indent?: number }): Paragraph {
  return new Paragraph({
    spacing: { after: 80 },
    indent: opts?.indent ? { left: opts.indent } : undefined,
    children: [
      new TextRun({
        text,
        bold: opts?.bold,
        italics: opts?.italic,
        color: opts?.color ?? "1F2937",
        size: 20,
        font: "Noto Sans",
      }),
    ],
  });
}

function makeDocxCell(text: string, opts?: { bold?: boolean; fill?: string; color?: string; widthPct?: number }): TableCell {
  return new TableCell({
    width: opts?.widthPct ? { size: opts.widthPct, type: WidthType.PERCENTAGE } : undefined,
    shading: opts?.fill ? { fill: opts.fill, type: ShadingType.CLEAR, color: "auto" } : undefined,
    margins: { top: 80, bottom: 80, left: 100, right: 100 },
    children: [
      new Paragraph({
        children: [
          new TextRun({
            text: text || "-",
            bold: opts?.bold,
            color: opts?.color ?? "1F2937",
            size: 18,
            font: "Noto Sans",
          }),
        ],
      }),
    ],
  });
}

export async function generateBriefDocxBuffer(payload: ExportBriefPayload): Promise<Buffer> {
  const dateStr = new Date().toISOString().slice(0, 10);
  const children: Array<Paragraph | Table> = [];

  // Title Block
  children.push(
    new Paragraph({
      spacing: { after: 60 },
      children: [
        new TextRun({
          text: "BRIEFREADY  ·  EVIDENCE-BACKED PROJECT BRIEF",
          bold: true,
          color: "0F766E",
          size: 18,
          font: "Noto Sans",
        }),
      ],
    }),
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 80 },
      children: [
        new TextRun({
          text: payload.title,
          bold: true,
          color: "14171A",
          size: 32,
          font: "Noto Sans",
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 200 },
      children: [
        new TextRun({
          text: `Generated: ${dateStr}  |  Detected Language: ${payload.language_label || "English"}  |  Confirmed: ${payload.confirmed_requirements.length}  |  Excluded: ${payload.excluded_requirements.length}  |  Unclear: ${payload.unclear_requirements.length}  |  Disputed: ${payload.disputed_requirements.length}  |  Missing: ${payload.missing_information.length}`,
          color: "4B525C",
          size: 18,
          font: "Noto Sans",
        }),
      ],
    })
  );

  // 1. Overview & Objectives
  children.push(makeDocxSectionHeading("1. Project Overview & Objectives"));
  children.push(makeDocxBodyParagraph(payload.overview));
  if (payload.objectives) {
    children.push(makeDocxBodyParagraph("Objectives:", { bold: true, color: "14171A" }));
    for (const line of payload.objectives.split("\n").map((l) => l.trim()).filter(Boolean)) {
      children.push(makeDocxBodyParagraph(`• ${line}`, { indent: 360 }));
    }
  }

  // 2. Original Client Request
  children.push(makeDocxSectionHeading("2. Original Client Request (Verbatim Source)"));
  children.push(
    new Paragraph({
      spacing: { before: 60, after: 140 },
      indent: { left: 240, right: 240 },
      shading: { fill: "F8F7F4", type: ShadingType.CLEAR, color: "auto" },
      border: {
        left: { color: "0F766E", space: 10, style: BorderStyle.SINGLE, size: 18 },
      },
      children: [
        new TextRun({
          text: payload.source_request,
          color: "14171A",
          size: 20,
          font: "Noto Sans",
        }),
      ],
    })
  );

  // 3. Confirmed Scope & Deliverables
  children.push(makeDocxSectionHeading("3. Confirmed Scope & Deliverables"));
  if (payload.confirmed_requirements.length === 0) {
    children.push(
      makeDocxBodyParagraph("To be confirmed — no uncontested deliverables confirmed yet.", {
        italic: true,
        color: "6B7280",
      })
    );
  } else {
    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            tableHeader: true,
            children: [
              makeDocxCell("#", { bold: true, fill: "F2F0EB", widthPct: 8 }),
              makeDocxCell("Deliverable / Requirement", { bold: true, fill: "F2F0EB", widthPct: 50 }),
              makeDocxCell("Verbatim Source Evidence", { bold: true, fill: "F2F0EB", widthPct: 42 }),
            ],
          }),
          ...payload.confirmed_requirements.map(
            (req, idx) =>
              new TableRow({
                children: [
                  makeDocxCell(String(idx + 1), { widthPct: 8 }),
                  makeDocxCell(req.text, { bold: true, widthPct: 50 }),
                  makeDocxCell(
                    req.evidence ? `"${req.evidence}"` : "Confirmed manually during review",
                    { color: "047857", widthPct: 42 }
                  ),
                ],
              })
          ),
        ],
      })
    );
  }

  // 4. Excluded Scope
  children.push(makeDocxSectionHeading("4. Excluded Scope (Explicitly Out of Scope)"));
  if (payload.excluded_requirements.length === 0) {
    children.push(
      makeDocxBodyParagraph("No explicit exclusions recorded.", { italic: true, color: "6B7280" })
    );
  } else {
    payload.excluded_requirements.forEach((ex, idx) => {
      const cite = ex.evidence ? ` (Evidence: "${ex.evidence}")` : "";
      children.push(makeDocxBodyParagraph(`${idx + 1}. ${ex.text}${cite}`, { color: "475569" }));
    });
  }

  // 5. Unclear Requirements
  children.push(makeDocxSectionHeading("5. Unclear Requirements & Ambiguities (To Be Confirmed)"));
  if (payload.unclear_requirements.length === 0) {
    children.push(
      makeDocxBodyParagraph("No unresolved unclear requirements remaining.", { color: "047857" })
    );
  } else {
    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            tableHeader: true,
            children: [
              makeDocxCell("Term / Item", { bold: true, fill: "FEF3C7", widthPct: 30 }),
              makeDocxCell("Status", { bold: true, fill: "FEF3C7", widthPct: 18 }),
              makeDocxCell("Clarification Needed", { bold: true, fill: "FEF3C7", widthPct: 52 }),
            ],
          }),
          ...payload.unclear_requirements.map(
            (u) =>
              new TableRow({
                children: [
                  makeDocxCell(u.evidence ? `${u.item} ("${u.evidence}")` : u.item, {
                    bold: true,
                    color: "92400E",
                    widthPct: 30,
                  }),
                  makeDocxCell("To be confirmed", { widthPct: 18 }),
                  makeDocxCell(u.explanation, { widthPct: 52 }),
                ],
              })
          ),
        ],
      })
    );
  }

  // 6. Missing Information
  children.push(makeDocxSectionHeading("6. Missing Information (To Be Confirmed)"));
  if (payload.missing_information.length === 0) {
    children.push(makeDocxBodyParagraph("No missing project details flagged.", { color: "047857" }));
  } else {
    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            tableHeader: true,
            children: [
              makeDocxCell("Missing Detail", { bold: true, fill: "EEF2FF", widthPct: 28 }),
              makeDocxCell("Explanation", { bold: true, fill: "EEF2FF", widthPct: 34 }),
              makeDocxCell("Client Question", { bold: true, fill: "EEF2FF", widthPct: 38 }),
            ],
          }),
          ...payload.missing_information.map(
            (m) =>
              new TableRow({
                children: [
                  makeDocxCell(m.item, { bold: true, color: "3730A3", widthPct: 28 }),
                  makeDocxCell(m.explanation, { widthPct: 34 }),
                  makeDocxCell(m.clarification_question || "To be confirmed", { widthPct: 38 }),
                ],
              })
          ),
        ],
      })
    );
  }

  // 7. Disputed Requirements & Contradictions
  children.push(makeDocxSectionHeading("7. Disputed Requirements & Contradictions"));
  if (payload.contradictions.length === 0 && payload.disputed_requirements.length === 0) {
    children.push(
      makeDocxBodyParagraph("No conflicting or disputed requirements detected.", { color: "047857" })
    );
  } else {
    payload.contradictions.forEach((c, idx) => {
      children.push(
        makeDocxBodyParagraph(
          `${idx + 1}. [${c.category.replace(/_/g, " ")}] "${c.first_statement}" vs. "${c.second_statement}"`,
          { bold: true, color: "BE123C" }
        )
      );
      if (c.explanation) {
        children.push(makeDocxBodyParagraph(`Reason: ${c.explanation}`, { indent: 360 }));
      }
      if (c.clarification_question) {
        children.push(
          makeDocxBodyParagraph(`Resolution Question: ${c.clarification_question}`, {
            indent: 360,
            bold: true,
          })
        );
      }
    });
  }

  // 8. Timeline, Technical & Assumptions
  children.push(makeDocxSectionHeading("8. Timeline, Technical Considerations & Assumptions"));
  children.push(
    makeDocxBodyParagraph(
      `Timeline: ${payload.timeline && payload.timeline.length > 0 ? payload.timeline.join(", ") : "To be confirmed"}`
    )
  );
  children.push(
    makeDocxBodyParagraph(
      `Acceptance Criteria: ${payload.acceptance_criteria && payload.acceptance_criteria.length > 0 ? payload.acceptance_criteria.join("; ") : "To be confirmed"}`
    )
  );
  if (payload.technical_considerations && payload.technical_considerations.length > 0) {
    children.push(
      makeDocxBodyParagraph(
        `Technical Notes: ${payload.technical_considerations.join(" · ")}`
      )
    );
  }
  if (payload.assumptions) {
    children.push(makeDocxBodyParagraph("Assumptions & Reviewer Notes:", { bold: true }));
    for (const a of payload.assumptions.split("\n").map((l) => l.trim()).filter(Boolean)) {
      children.push(makeDocxBodyParagraph(`• ${a}`, { indent: 360 }));
    }
  }

  // 9. Deliverables & Verification Checklist
  children.push(makeDocxSectionHeading("9. Deliverables & Verification Checklist"));
  if (payload.checklist.length === 0) {
    children.push(makeDocxBodyParagraph("No checklist rows recorded.", { italic: true, color: "6B7280" }));
  } else {
    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            tableHeader: true,
            children: [
              makeDocxCell("Done", { bold: true, fill: "F2F0EB", widthPct: 12 }),
              makeDocxCell("Item", { bold: true, fill: "F2F0EB", widthPct: 30 }),
              makeDocxCell("Status", { bold: true, fill: "F2F0EB", widthPct: 18 }),
              makeDocxCell("Verification Action", { bold: true, fill: "F2F0EB", widthPct: 40 }),
            ],
          }),
          ...payload.checklist.map(
            (row) =>
              new TableRow({
                children: [
                  makeDocxCell(row.done ? "Done" : "Open", {
                    bold: true,
                    color: row.done ? "047857" : "4B525C",
                    widthPct: 12,
                  }),
                  makeDocxCell(row.item, { bold: true, widthPct: 30 }),
                  makeDocxCell(row.status, { widthPct: 18 }),
                  makeDocxCell(row.action, { widthPct: 40 }),
                ],
              })
          ),
        ],
      })
    );
  }

  // 10. Prioritized Client Questions
  children.push(makeDocxSectionHeading("10. Prioritized Client Clarification Questions"));
  if (payload.client_questions.length === 0) {
    children.push(makeDocxBodyParagraph("No open clarification questions remaining.", { color: "047857" }));
  } else {
    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            tableHeader: true,
            children: [
              makeDocxCell("Priority", { bold: true, fill: "F2F0EB", widthPct: 14 }),
              makeDocxCell("Question", { bold: true, fill: "F2F0EB", widthPct: 50 }),
              makeDocxCell("Client Answer", { bold: true, fill: "F2F0EB", widthPct: 36 }),
            ],
          }),
          ...payload.client_questions.map(
            (q) =>
              new TableRow({
                children: [
                  makeDocxCell(q.priority, {
                    bold: true,
                    color: q.priority === "High" ? "BE123C" : q.priority === "Medium" ? "B45309" : "475569",
                    widthPct: 14,
                  }),
                  makeDocxCell(q.question, { bold: true, widthPct: 50 }),
                  makeDocxCell(q.answer || "Pending client response", {
                    color: q.answer ? "047857" : "6B7280",
                    widthPct: 36,
                  }),
                ],
              })
          ),
        ],
      })
    );
  }

  const doc = new Document({
    creator: "BriefReady — Midnight Rebels",
    title: payload.title,
    description: "Evidence-Backed Project Brief generated by BriefReady",
    sections: [
      {
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: `BriefReady  |  ${payload.title}`,
                    color: "6B7280",
                    size: 16,
                    font: "Noto Sans",
                  }),
                ],
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: "BriefReady Deterministic Project Brief  ·  Page ",
                    color: "6B7280",
                    size: 16,
                    font: "Noto Sans",
                  }),
                  new TextRun({
                    children: [PageNumber.CURRENT],
                    color: "6B7280",
                    size: 16,
                  }),
                  new TextRun({
                    text: " of ",
                    color: "6B7280",
                    size: 16,
                    font: "Noto Sans",
                  }),
                  new TextRun({
                    children: [PageNumber.TOTAL_PAGES],
                    color: "6B7280",
                    size: 16,
                  }),
                ],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });

  const buffer = await Packer.toBuffer(doc);
  return Buffer.from(buffer);
}
