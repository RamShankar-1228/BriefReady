# BriefReady architecture

## Problem overview

Freelancers and small product teams frequently start builds from short chat messages or emails ("Build a modern website quickly for my business"). Important decisions such as page count, login behavior, payment handling, deadline, content ownership, and acceptance criteria are left out. BriefReady separates what the client actually wrote from what needs clarification before work begins.

## Component flow

1. **Frontend (`frontend/`)**: Next.js 14 (TypeScript, Tailwind CSS) renders a two-column workspace. The left panel shows the original request verbatim with clickable color-coded character spans (`Confirmed`, `Unclear`, `Disputed`). The right panel splits into four views: Findings & Evidence, Editable Brief & Checklist, Client Questions, and the raw `AnalysisResult` JSON contract.
2. **Backend API (`backend/`)**: FastAPI validates incoming requests, invokes `briefready_ai.pipeline.analyze_request`, enriches requirements with character offsets for UI span highlighting, and formats Markdown brief exports.
3. **AI engine (`ai-engine/briefready_ai/`)**: Runs a fixed deterministic sequence:
   - `extraction/requirements.py`: Extracts candidate phrases along with `[source_start, source_end]` offsets.
   - `evidence/validator.py`: Independently asserts every candidate offset slices back to the exact phrase in `source_request`.
   - `classification/classifier.py`: Labels subjective terms (`modern`, `simple`, `quickly`, `asap`) as `Unclear` and explicit items as `Confirmed`.
   - `ambiguity/detector.py` & `contradictions/detector.py`: Flags subjective adjectives and opposing positive/negative clauses (login, contact form, mobile support, online payments).
   - `completeness/missing.py`: Checks for missing deadline, brand name, content delivery date, acceptance criteria, and contact section behavior without assigning fake source quotes (`evidence: null`).
   - `client_questions/generator.py`: Merges and deduplicates follow-up questions by normalized text, assigning `High`, `Medium`, or `Low` priority.
   - `generation/brief.py`: Moves contradicted requirements out of `Confirmed` into `Disputed`, produces the brief overview, and outputs the verification checklist.

## Design and privacy choices

- **Zero silent assumptions**: Every confirmed or unclear requirement must carry an exact character-offset match from `source_request`. Unresolved items render as `To be confirmed`.
- **No external accounts required**: BriefReady runs completely locally with no database logins, OAuth, or external third-party SaaS hooks. Recent reviews save only inside the user's browser `localStorage`.
- **Human sign-off**: All brief sections, scope bullets, checklist tasks, and outgoing client questions remain editable before copying or exporting `.md`.
- **Accessibility**: High-contrast text (`#0f172a` ink on `#faf9f6` background), status labels paired with borders and text badges (never color alone), and keyboard-accessible controls (`Ctrl+Enter` to analyze).

## Known limitations and next steps

- Current extraction and contradiction detection rely on curated deterministic patterns so zero hallucination can occur; adding an optional local or cloud LLM adapter gated by `verify_evidence()` is the next step for phrasing outside current patterns.
- No multi-user server persistence is included yet; teams wanting shared brief links can wire PostgreSQL storage behind `backend/`.
