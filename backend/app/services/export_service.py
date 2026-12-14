"""Real binary PDF (ReportLab + Noto Unicode) and editable DOCX (python-docx) export service."""

from datetime import date
import io
from pathlib import Path
import re
from typing import Any, Dict, Tuple
from xml.sax.saxutils import escape as xml_escape

REPO_ROOT = Path(__file__).resolve().parents[3]
FONT_DIRS = [
    REPO_ROOT / "frontend" / "assets" / "fonts",
    REPO_ROOT / "backend" / "app" / "assets" / "fonts",
]

CONTROL_CHAR_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]+")
DEVANAGARI_SPLIT_RE = re.compile(r"([\u0900-\u097F]+)")


def clean_text(value: Any, max_len: int = 10_000) -> str:
    if not isinstance(value, str):
        return ""
    return CONTROL_CHAR_RE.sub("", value)[:max_len].strip()


def sanitize_export_filename(title: str, ext: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", clean_text(title, 120).lower()).strip("-")[:64]
    base = f"briefready-{slug}" if slug else "briefready-project-brief"
    return f"{base}.{ext}"


def _resolve_fonts() -> Dict[str, Path]:
    for directory in FONT_DIRS:
        latin_reg = directory / "NotoSans-Regular.ttf"
        latin_bold = directory / "NotoSans-Bold.ttf"
        dev_reg = directory / "NotoSansDevanagari-Regular.ttf"
        dev_bold = directory / "NotoSansDevanagari-Bold.ttf"
        if latin_reg.exists() and dev_reg.exists():
            return {
                "latin_regular": latin_reg,
                "latin_bold": latin_bold if latin_bold.exists() else latin_reg,
                "dev_regular": dev_reg,
                "dev_bold": dev_bold if dev_bold.exists() else dev_reg,
            }
    return {}


def _format_mixed_markup(text: str, bold: bool = False, has_noto: bool = False) -> str:
    """Escape text for ReportLab Paragraph XML and wrap Devanagari runs in NotoSansDevanagari."""
    escaped = xml_escape(clean_text(text, 50_000)).replace("\n", "<br/>")
    if not has_noto:
        return escaped
    dev_font = "NotoDevBold" if bold else "NotoDev"
    parts = DEVANAGARI_SPLIT_RE.split(escaped)
    styled = []
    for part in parts:
        if not part:
            continue
        if DEVANAGARI_SPLIT_RE.fullmatch(part):
            styled.append(f'<font name="{dev_font}">{part}</font>')
        else:
            styled.append(part)
    return "".join(styled)


def generate_pdf_bytes(payload: Dict[str, Any]) -> Tuple[bytes, str]:
    """Generate a real binary PDF brief with Unicode/Hindi Devanagari support and page numbers."""
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
    from reportlab.lib.units import mm
    from reportlab.pdfbase import pdfmetrics
    from reportlab.pdfbase.ttfonts import TTFont
    from reportlab.platypus import (
        Paragraph,
        SimpleDocTemplate,
        Spacer,
        Table,
        TableStyle,
    )

    fonts = _resolve_fonts()
    has_noto = bool(fonts)
    if has_noto:
        registered = set(pdfmetrics.getRegisteredFontNames())
        if "NotoLatin" not in registered:
            pdfmetrics.registerFont(TTFont("NotoLatin", str(fonts["latin_regular"])))
        if "NotoLatinBold" not in registered:
            pdfmetrics.registerFont(TTFont("NotoLatinBold", str(fonts["latin_bold"])))
        if "NotoDev" not in registered:
            pdfmetrics.registerFont(TTFont("NotoDev", str(fonts["dev_regular"])))
        if "NotoDevBold" not in registered:
            pdfmetrics.registerFont(TTFont("NotoDevBold", str(fonts["dev_bold"])))

    base_font = "NotoLatin" if has_noto else "Helvetica"
    bold_font = "NotoLatinBold" if has_noto else "Helvetica-Bold"

    title = clean_text(payload.get("title"), 200) or "Project Scope & Deliverables Brief"
    filename = sanitize_export_filename(title, "pdf")
    buf = io.BytesIO()

    doc = SimpleDocTemplate(
        buf,
        pagesize=A4,
        leftMargin=16 * mm,
        rightMargin=16 * mm,
        topMargin=18 * mm,
        bottomMargin=18 * mm,
        title=title,
        author="BriefReady — Midnight Rebels",
    )

    styles = getSampleStyleSheet()
    style_title = ParagraphStyle(
        "BRTitle", parent=styles["Heading1"], fontName=bold_font, fontSize=15, leading=20, textColor=colors.HexColor("#14171A")
    )
    style_h2 = ParagraphStyle(
        "BRH2", parent=styles["Heading2"], fontName=bold_font, fontSize=11, leading=15, textColor=colors.HexColor("#0F766E"), spaceBefore=10, spaceAfter=4
    )
    style_body = ParagraphStyle(
        "BRBody", parent=styles["Normal"], fontName=base_font, fontSize=9.2, leading=13.5, textColor=colors.HexColor("#1F2937")
    )
    style_muted = ParagraphStyle(
        "BRMuted", parent=style_body, fontSize=8.5, textColor=colors.HexColor("#6B7280")
    )
    style_bold = ParagraphStyle(
        "BRBold", parent=style_body, fontName=bold_font
    )

    story = []
    story.append(Paragraph("BRIEFREADY · EVIDENCE-BACKED PROJECT BRIEF", style_muted))
    story.append(Paragraph(_format_mixed_markup(title, bold=True, has_noto=has_noto), style_title))
    lang_label = clean_text(payload.get("language_label"), 100) or "English"
    story.append(
        Paragraph(
            f"Generated: {date.today().isoformat()}  |  Detected Language: {xml_escape(lang_label)}  |  Team Midnight Rebels",
            style_muted,
        )
    )
    story.append(Spacer(1, 8))

    # 1. Overview & Objectives
    story.append(Paragraph("1. Project Overview & Objectives", style_h2))
    overview = clean_text(payload.get("overview"), 10_000) or "Generated from the original client request."
    story.append(Paragraph(_format_mixed_markup(overview, has_noto=has_noto), style_body))
    objectives = clean_text(payload.get("objectives"), 10_000)
    if objectives:
        for line in [l.strip() for l in objectives.splitlines() if l.strip()]:
            story.append(Paragraph(_format_mixed_markup(f"• {line}", has_noto=has_noto), style_body))

    # 2. Original Client Request
    story.append(Paragraph("2. Original Client Request (Verbatim Source)", style_h2))
    source_req = clean_text(payload.get("source_request"), 50_000)
    story.append(Paragraph(_format_mixed_markup(f'"{source_req}"', has_noto=has_noto), style_body))

    # 3. Confirmed Requirements
    confirmed = payload.get("confirmed_requirements") or []
    story.append(Paragraph(f"3. Confirmed Scope & Deliverables ({len(confirmed)})", style_h2))
    if not confirmed:
        story.append(Paragraph("To be confirmed — no uncontested deliverables confirmed yet.", style_muted))
    else:
        for idx, req in enumerate(confirmed, start=1):
            ev = clean_text(req.get("evidence"), 2000)
            cite = f' [Evidence: "{ev}"]' if ev else " [Confirmed manually]"
            story.append(Paragraph(_format_mixed_markup(f'{idx}. {req.get("text", "")}{cite}', has_noto=has_noto), style_body))

    # 4. Excluded Requirements
    excluded = payload.get("excluded_requirements") or []
    story.append(Paragraph(f"4. Excluded Scope ({len(excluded)})", style_h2))
    if not excluded:
        story.append(Paragraph("No explicit scope exclusions recorded.", style_muted))
    else:
        for idx, ex in enumerate(excluded, start=1):
            ev = clean_text(ex.get("evidence"), 2000)
            cite = f' [Evidence: "{ev}"]' if ev else ""
            story.append(Paragraph(_format_mixed_markup(f'{idx}. {ex.get("text", "")}{cite}', has_noto=has_noto), style_body))

    # 5. Unclear Requirements
    unclear = payload.get("unclear_requirements") or []
    story.append(Paragraph(f"5. Unclear Requirements & Ambiguities ({len(unclear)})", style_h2))
    if not unclear:
        story.append(Paragraph("No unresolved unclear requirements remaining.", style_muted))
    else:
        for idx, u in enumerate(unclear, start=1):
            story.append(
                Paragraph(
                    _format_mixed_markup(f'{idx}. {u.get("item", "")} — To be confirmed: {u.get("explanation", "")}', has_noto=has_noto),
                    style_body,
                )
            )

    # 6. Missing Information
    missing = payload.get("missing_information") or []
    story.append(Paragraph(f"6. Missing Information ({len(missing)})", style_h2))
    if not missing:
        story.append(Paragraph("No missing project details flagged.", style_muted))
    else:
        for idx, m in enumerate(missing, start=1):
            q_note = f' (Ask: {m.get("clarification_question")})' if m.get("clarification_question") else ""
            story.append(
                Paragraph(
                    _format_mixed_markup(f'{idx}. {m.get("item", "")}: {m.get("explanation", "")}{q_note}', has_noto=has_noto),
                    style_body,
                )
            )

    # 7. Contradictions & Disputed
    contradictions = payload.get("contradictions") or []
    story.append(Paragraph(f"7. Disputed Requirements & Contradictions ({len(contradictions)})", style_h2))
    if not contradictions:
        story.append(Paragraph("No conflicting requirements detected.", style_muted))
    else:
        for idx, c in enumerate(contradictions, start=1):
            story.append(
                Paragraph(
                    _format_mixed_markup(
                        f'{idx}. [{c.get("category", "")}] "{c.get("first_statement", "")}" vs. "{c.get("second_statement", "")}" — {c.get("clarification_question", "")}',
                        has_noto=has_noto,
                    ),
                    style_body,
                )
            )

    # 8. Timeline, Technical & Assumptions
    story.append(Paragraph("8. Timeline, Technical Notes & Assumptions", style_h2))
    timeline = payload.get("timeline") or ["To be confirmed"]
    acceptance = payload.get("acceptance_criteria") or ["To be confirmed"]
    story.append(Paragraph(_format_mixed_markup(f"Timeline: {', '.join(timeline)}", has_noto=has_noto), style_body))
    story.append(Paragraph(_format_mixed_markup(f"Acceptance Criteria: {'; '.join(acceptance)}", has_noto=has_noto), style_body))
    assumptions = clean_text(payload.get("assumptions"), 10_000)
    if assumptions:
        story.append(Paragraph(_format_mixed_markup(f"Assumptions: {assumptions}", has_noto=has_noto), style_body))

    # 9. Checklist Table
    checklist = payload.get("checklist") or []
    story.append(Paragraph(f"9. Deliverables & Verification Checklist ({len(checklist)})", style_h2))
    if not checklist:
        story.append(Paragraph("No checklist items recorded.", style_muted))
    else:
        rows = [[
            Paragraph("State", style_bold),
            Paragraph("Item", style_bold),
            Paragraph("Status", style_bold),
            Paragraph("Action", style_bold),
        ]]
        for row in checklist:
            rows.append([
                Paragraph("Done" if row.get("done") else "Open", style_body),
                Paragraph(_format_mixed_markup(row.get("item", ""), has_noto=has_noto), style_body),
                Paragraph(_format_mixed_markup(row.get("status", ""), has_noto=has_noto), style_body),
                Paragraph(_format_mixed_markup(row.get("action", ""), has_noto=has_noto), style_body),
            ])
        tbl = Table(rows, colWidths=[18 * mm, 52 * mm, 30 * mm, 76 * mm], repeatRows=1)
        tbl.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#F2F0EB")),
            ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#E4E1DA")),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("LEFTPADDING", (0, 0), (-1, -1), 5),
            ("RIGHTPADDING", (0, 0), (-1, -1), 5),
            ("TOPPADDING", (0, 0), (-1, -1), 4),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ]))
        story.append(tbl)

    # 10. Client Questions Table
    questions = payload.get("client_questions") or []
    story.append(Paragraph(f"10. Prioritized Client Clarification Questions ({len(questions)})", style_h2))
    if not questions:
        story.append(Paragraph("No open clarification questions remaining.", style_muted))
    else:
        q_rows = [[
            Paragraph("Priority", style_bold),
            Paragraph("Question", style_bold),
            Paragraph("Client Answer", style_bold),
        ]]
        for q in questions:
            ans = clean_text(q.get("answer"), 4000) or "Pending client response"
            q_rows.append([
                Paragraph(_format_mixed_markup(q.get("priority", "Medium"), bold=True, has_noto=has_noto), style_bold),
                Paragraph(_format_mixed_markup(q.get("question", ""), has_noto=has_noto), style_body),
                Paragraph(_format_mixed_markup(ans, has_noto=has_noto), style_body),
            ])
        q_tbl = Table(q_rows, colWidths=[22 * mm, 92 * mm, 62 * mm], repeatRows=1)
        q_tbl.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#F2F0EB")),
            ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#E4E1DA")),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("LEFTPADDING", (0, 0), (-1, -1), 5),
            ("RIGHTPADDING", (0, 0), (-1, -1), 5),
            ("TOPPADDING", (0, 0), (-1, -1), 4),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ]))
        story.append(q_tbl)

    def _draw_footer(canvas, doc_obj):
        canvas.saveState()
        canvas.setFont(base_font, 8)
        canvas.setFillColor(colors.HexColor("#6B7280"))
        canvas.drawString(16 * mm, 10 * mm, "BriefReady · Deterministic Evidence-First Project Brief")
        canvas.drawRightString(A4[0] - 16 * mm, 10 * mm, f"Page {doc_obj.page}")
        canvas.restoreState()

    doc.build(story, onFirstPage=_draw_footer, onLaterPages=_draw_footer)
    return buf.getvalue(), filename


def generate_docx_bytes(payload: Dict[str, Any]) -> Tuple[bytes, str]:
    """Generate a real editable Word (.docx) document reflecting the latest edited workspace brief."""
    from docx import Document

    title = clean_text(payload.get("title"), 200) or "Project Scope & Deliverables Brief"
    filename = sanitize_export_filename(title, "docx")
    document = Document()

    header = document.sections[0].header
    header.paragraphs[0].text = f"BriefReady  |  {title}"
    footer = document.sections[0].footer
    footer.paragraphs[0].text = "BriefReady · Deterministic Evidence-First Project Brief"

    document.add_heading(title, level=0)
    lang_label = clean_text(payload.get("language_label"), 100) or "English"
    document.add_paragraph(
        f"Generated: {date.today().isoformat()} | Detected Language: {lang_label} | Team Midnight Rebels"
    )

    # 1. Overview & Objectives
    document.add_heading("1. Project Overview & Objectives", level=1)
    document.add_paragraph(clean_text(payload.get("overview"), 10_000) or "Generated from the original client request.")
    objectives = clean_text(payload.get("objectives"), 10_000)
    if objectives:
        for line in [l.strip() for l in objectives.splitlines() if l.strip()]:
            document.add_paragraph(line, style="List Bullet")

    # 2. Original Request
    document.add_heading("2. Original Client Request (Verbatim Source)", level=1)
    document.add_paragraph(clean_text(payload.get("source_request"), 50_000))

    # 3. Confirmed Scope
    confirmed = payload.get("confirmed_requirements") or []
    document.add_heading(f"3. Confirmed Scope & Deliverables ({len(confirmed)})", level=1)
    if not confirmed:
        document.add_paragraph("To be confirmed — no uncontested deliverables confirmed yet.")
    else:
        for req in confirmed:
            ev = clean_text(req.get("evidence"), 2000)
            cite = f' (Evidence: "{ev}")' if ev else " (Confirmed manually)"
            document.add_paragraph(f'{req.get("text", "")}{cite}', style="List Bullet")

    # 4. Excluded Scope
    excluded = payload.get("excluded_requirements") or []
    document.add_heading(f"4. Excluded Scope ({len(excluded)})", level=1)
    if not excluded:
        document.add_paragraph("No explicit exclusions recorded.")
    else:
        for ex in excluded:
            ev = clean_text(ex.get("evidence"), 2000)
            cite = f' (Evidence: "{ev}")' if ev else ""
            document.add_paragraph(f'{ex.get("text", "")}{cite}', style="List Bullet")

    # 5. Unclear Requirements
    unclear = payload.get("unclear_requirements") or []
    document.add_heading(f"5. Unclear Requirements & Ambiguities ({len(unclear)})", level=1)
    if not unclear:
        document.add_paragraph("No unresolved unclear requirements remaining.")
    else:
        for u in unclear:
            document.add_paragraph(
                f'{u.get("item", "")} [To be confirmed]: {u.get("explanation", "")}',
                style="List Bullet",
            )

    # 6. Missing Information
    missing = payload.get("missing_information") or []
    document.add_heading(f"6. Missing Information ({len(missing)})", level=1)
    if not missing:
        document.add_paragraph("No missing project details flagged.")
    else:
        for m in missing:
            q_note = f' — Ask: {m.get("clarification_question")}' if m.get("clarification_question") else ""
            document.add_paragraph(
                f'{m.get("item", "")}: {m.get("explanation", "")}{q_note}',
                style="List Bullet",
            )

    # 7. Disputed & Contradictions
    contradictions = payload.get("contradictions") or []
    document.add_heading(f"7. Disputed Requirements & Contradictions ({len(contradictions)})", level=1)
    if not contradictions:
        document.add_paragraph("No conflicting requirements detected.")
    else:
        for c in contradictions:
            document.add_paragraph(
                f'[{c.get("category", "")}] "{c.get("first_statement", "")}" vs. "{c.get("second_statement", "")}" — {c.get("clarification_question", "")}',
                style="List Bullet",
            )

    # 8. Timeline, Technical & Assumptions
    document.add_heading("8. Timeline, Technical Notes & Assumptions", level=1)
    timeline = payload.get("timeline") or ["To be confirmed"]
    acceptance = payload.get("acceptance_criteria") or ["To be confirmed"]
    document.add_paragraph(f"Timeline: {', '.join(timeline)}")
    document.add_paragraph(f"Acceptance Criteria: {'; '.join(acceptance)}")
    assumptions = clean_text(payload.get("assumptions"), 10_000)
    if assumptions:
        document.add_paragraph(f"Assumptions: {assumptions}")

    # 9. Checklist Table
    checklist = payload.get("checklist") or []
    document.add_heading(f"9. Deliverables & Verification Checklist ({len(checklist)})", level=1)
    if not checklist:
        document.add_paragraph("No checklist items recorded.")
    else:
        table = document.add_table(rows=1, cols=4)
        table.style = "Table Grid"
        hdr = table.rows[0].cells
        hdr[0].text = "State"
        hdr[1].text = "Deliverable / Item"
        hdr[2].text = "Status"
        hdr[3].text = "Verification Action"
        for row in checklist:
            cells = table.add_row().cells
            cells[0].text = "Done" if row.get("done") else "Open"
            cells[1].text = clean_text(row.get("item"), 2000)
            cells[2].text = clean_text(row.get("status"), 120)
            cells[3].text = clean_text(row.get("action"), 2000)

    # 10. Client Questions Table
    questions = payload.get("client_questions") or []
    document.add_heading(f"10. Prioritized Client Clarification Questions ({len(questions)})", level=1)
    if not questions:
        document.add_paragraph("No open clarification questions remaining.")
    else:
        q_table = document.add_table(rows=1, cols=3)
        q_table.style = "Table Grid"
        q_hdr = q_table.rows[0].cells
        q_hdr[0].text = "Priority"
        q_hdr[1].text = "Question"
        q_hdr[2].text = "Client Answer"
        for q in questions:
            cells = q_table.add_row().cells
            cells[0].text = clean_text(q.get("priority"), 40) or "Medium"
            cells[1].text = clean_text(q.get("question"), 2000)
            cells[2].text = clean_text(q.get("answer"), 4000) or "Pending client response"

    buf = io.BytesIO()
    document.save(buf)
    return buf.getvalue(), filename
