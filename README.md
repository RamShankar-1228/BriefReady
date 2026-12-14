# BriefReady — From Vague Requests to Clear Project Briefs

**Team Midnight Rebels | Round 3 Submission**

BriefReady transforms unstructured client project requests into clear, evidence-backed, and actionable project briefs. It supports **English, Hindi, Hinglish, and mixed Hindi-English**, helping freelancers and small teams identify confirmed requirements, exclusions, ambiguities, missing information, and conflicting expectations before development begins.

**Live Application:** https://briefready-frontend-htek.onrender.com  
**Source Repository:** https://github.com/RamShankar-1228/BriefReady

---

## 1. Problem Statement

Client requirements often arrive through informal messages, incomplete descriptions, and conversations. Important details may be missing, unclear, or contradictory.

If these details are misunderstood, developers may make incorrect assumptions, miss important deliverables, or face avoidable rework.

BriefReady addresses this problem by converting client requests into structured requirements while preserving the original evidence. It identifies what is confirmed, excluded, unclear, or disputed instead of treating missing information as confirmed.

## 2. Project Objectives

- Convert unstructured client messages into structured project requirements.
- Support English, Hindi, Hinglish, and mixed Hindi-English input.
- Identify missing details, ambiguities, and contradictions.
- Generate prioritized clarification questions for clients.
- Create an editable project brief and verification checklist.
- Export the final brief in PDF and editable DOCX formats.
- Improve reliability through validation, testing, and secure API handling.

## 3. Complete Feature List

### A. Multilingual Requirement Analysis

- Automatic language detection.
- English, Hindi (Devanagari), Hinglish, and mixed-language support.
- Hindi and Hinglish requirement extraction.
- Sentence segmentation, including Devanagari punctuation.
- Detection of negation and excluded requirements.
- Recognition of conditional and optional requirements.
- Identification of ambiguous or incomplete statements.
- Localized clarification-question generation.

### B. Requirement Classification

BriefReady classifies extracted requirements into four categories:

| Category | Meaning |
|---|---|
| Confirmed | Clearly supported by the client's request |
| Excluded | Explicitly not required |
| Unclear | Needs additional clarification |
| Disputed | Conflicting statements require resolution |

### C. Evidence and Reliability

- Evidence-linked requirement extraction.
- Source text and evidence-offset validation.
- Ambiguity detection.
- Contradiction detection across project messages and phases.
- Completeness checks.
- Compound deliverable recognition.
- Actor and capability extraction.
- Structured brief synthesis without inventing missing requirements.

### D. Client Clarification

- Identification of missing project information.
- Prioritized follow-up questions.
- Language-aware clarification questions.
- Review of unclear and disputed requirements.

### E. Editable Project Workspace

- Multilingual workspace presets.
- Detected-language indicator.
- Evidence Explorer.
- Findings and client questions.
- Editable project brief.
- Verification checklist.
- Workspace state persistence across refreshes.

### F. Document Export

Users can export the prepared project information in:

- **PDF** — downloadable document with Unicode and Devanagari font support.
- **DOCX** — editable Microsoft Word document.
- **Markdown** — structured text format.
- **Plain Text** — simple text export.

PDF and DOCX exports include the relevant brief and project information prepared in the workspace.

## 4. Round 3 Commitments and Improvements

The following three commitments were selected for Round 3 and implemented.

### Improvement 1 — Hindi and Hinglish Language Support

BriefReady now supports Hindi, Hinglish, and mixed Hindi-English project descriptions alongside English.

Implemented improvements include:

- Automatic language detection.
- Devanagari text processing and punctuation handling.
- Hindi and Hinglish requirement extraction.
- Negation and exclusion recognition.
- Conditional and optional scope handling.
- Language-aware clarification questions.
- Evidence validation and structured brief generation.

### Improvement 2 — Advanced Analysis Accuracy and Reliability

The analysis engine was strengthened to improve requirement extraction and reduce incorrect assumptions.

Implemented improvements include:

- Evidence-offset validation.
- Ambiguity detection.
- Contradiction detection across project phases.
- Compound deliverable recognition.
- Actor-capability extraction.
- Conditional scope classification.
- Completeness checks.
- Python and TypeScript analyzer parity tests.
- Input validation and API request limits.

### Improvement 3 — PDF and DOCX Export

BriefReady now supports downloadable PDF and editable Word documents.

Implemented improvements include:

- PDF generation with Unicode and Devanagari font support.
- DOCX generation using editable Word document structure.
- Frontend export endpoints.
- Backend export endpoints.
- Export testing for generated document content and file validity.

## 5. Technical Architecture

BriefReady uses a modular architecture consisting of the frontend, backend, and requirement-analysis engine.

### Frontend

**Technology:** Next.js 14, React, TypeScript.

Responsibilities:

- User interface and workspace.
- Language presets and language indicator.
- Requirement findings and evidence display.
- Editable project brief and checklist.
- PDF and DOCX download functionality.
- API integration and local TypeScript analyzer fallback.

### Backend

**Technology:** Python, FastAPI, Pydantic.

Responsibilities:

- Requirement-analysis API.
- Request validation.
- API health endpoint.
- Markdown, PDF, and DOCX export endpoints.
- Request-body limits.
- Per-IP rate limiting.
- CORS configuration and security headers.

**API version:** 1.3.0

### AI / Requirement Analysis Engine

**Technology:** Python, deterministic analysis logic, and TypeScript parity implementation.

Responsibilities:

- Multilingual text processing.
- Requirement classification.
- Evidence validation.
- Ambiguity and contradiction detection.
- Missing-information identification.
- Clarification-question generation.
- Structured brief generation.

### Architecture Flow

```text
          User Project Request
                   |
                   v
          Next.js Frontend
                   |
                   v
        Requirement Analysis API
                   |
                   v
       Multilingual AI Engine
                   |
        +----------+----------+
        |          |          |
        v          v          v
    Evidence   Requirement  Missing
    Validation Classification Details
        |          |          |
        +----------+----------+
                   |
                   v
       Structured Project Brief
                   |
          +--------+--------+
          |        |        |
          v        v        v
       PDF      DOCX    Markdown /
      Export    Export   Plain Text
```

## 6. Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | Next.js 14, React, TypeScript |
| Backend | Python, FastAPI |
| Validation | Pydantic |
| AI Engine | Python deterministic analysis engine |
| Frontend Analysis | TypeScript analyzer |
| PDF Export | ReportLab, PDFKit |
| DOCX Export | python-docx, DOCX generation |
| Testing | pytest, unittest, npm test |
| Deployment | Render |
| Version Control | Git and GitHub |
| CI | GitHub Actions |

## 7. API Endpoints

### Backend API

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/health` | Backend health and version |
| POST | `/analyze` | Analyze client requirements |
| POST | `/export/markdown` | Export Markdown |
| POST | `/export/pdf` | Generate PDF |
| POST | `/export/docx` | Generate DOCX |

### Frontend API Routes

| Endpoint | Purpose |
|---|---|
| `/api/analyze` | Frontend analysis route |
| `/api/export/pdf` | Frontend PDF export |
| `/api/export/docx` | Frontend DOCX export |

## 8. Testing and Validation

Round 3 validation was performed locally.

### Verified Test Results

| Test Suite | Tests Passed | Result |
|---|---:|---|
| Python AI Engine | 125 | Passed |
| Backend API and End-to-End | 17 | Passed |
| Frontend, Analyzer, Export, Security and Parity | 27 | Passed |
| **Total verified automated tests** | **169** | **Passed** |

### Additional Quality Checks

- TypeScript type checking through `npm run lint`.
- Next.js production build through `npm run build`.
- Hindi and Hinglish analysis validation.
- Python and TypeScript analyzer parity.
- PDF and DOCX export validation.
- API validation and security checks.
- Backend and frontend integration checks.

**Note:** The four additional QA contract checks are included in the repository test suite. They are not included in the 169 verified-test total above.

### Commands to Run the Tests

```bash
# Python AI engine tests
PYTHONPATH=ai-engine python3 -m unittest discover -s ai-engine/tests -v

# Additional QA contract tests
python3 -m unittest discover -s qa -p "test_contracts_*.py" -v

# Backend and end-to-end tests
python3 -m pytest backend/tests qa/test_end_to_end.py -v

# Frontend tests
npm test

# TypeScript checks
npm run lint

# Production build
npm run build
```

## 9. Local Installation and Setup

### Prerequisites

- Python 3.10 or compatible version.
- Node.js and npm.
- Git.

### Step 1: Clone the Repository

```bash
git clone https://github.com/RamShankar-1228/BriefReady.git
cd BriefReady
```

### Step 2: Install Frontend Dependencies

```bash
npm install
```

### Step 3: Install Backend Dependencies

```bash
pip install -r backend/requirements.txt
```

### Step 4: Run the Backend

```bash
PYTHONPATH=backend:ai-engine python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

### Step 5: Run the Frontend

Open another terminal in the project root:

```bash
BRIEFREADY_BACKEND_URL=http://127.0.0.1:8000 npm run dev
```

Open the application:

`http://localhost:3000`

### Standalone Frontend Mode

The frontend can also run with its built-in TypeScript analyzer and local PDF/DOCX generators:

```bash
npm install
npm run dev
```

No external LLM API key is required for the standard application workflow.

## 10. Environment Configuration

Copy `.env.example` when environment configuration is required.

| Variable | Purpose |
|---|---|
| `BRIEFREADY_BACKEND_URL` | Optional FastAPI backend URL |
| `BRIEFREADY_CORS_ORIGINS` | Allowed frontend origins |
| `BRIEFREADY_MAX_BODY_BYTES` | Maximum analysis request size |
| `BRIEFREADY_RATE_LIMIT_PER_MINUTE` | Per-IP request limit |
| `BRIEFREADY_ENABLE_DOCS` | Enable or disable API documentation |

No external API keys or secrets are required for the standard application workflow.

## 11. Deployment

The application is configured for deployment on Render using `render.yaml`.

The deployment configuration includes:

- FastAPI backend web service.
- Next.js frontend web service.
- Backend and frontend environment configuration.
- Production build and start commands.

**Live Frontend:** https://briefready-frontend-htek.onrender.com

Deployment status should be verified from the live application and Render dashboard before final evaluation.

## 12. Team Contributions

**Team Name: Midnight Rebels**

| Team Member | Responsibility |
|---|---|
| Mukul Sharma | AI pipeline and requirement analysis |
| Pallavi Singh | UI/UX design and Next.js frontend |
| Ram Shankar Singh | FastAPI backend, integration, security, and CI/CD |
| Agamya Jain | QA scenarios, parity fixtures, testing, and documentation |

## 13. Future Development Roadmap

The following are proposed future improvements and are not claimed as completed Round 3 features.

1. **More Indian Languages:** Expand language support to additional Indian languages.
2. **Advanced Document Input:** Explore analysis of uploaded project documents and supporting files.
3. **Collaboration:** Introduce team-based workspaces and shared project reviews.
4. **Version History:** Improve comparison and tracking of project brief changes.
5. **Enhanced Integrations:** Explore integrations with project-management and communication platforms.
6. **Accessibility:** Continue improving mobile usability and accessibility.
7. **Expanded Testing:** Increase automated regression coverage and real-world multilingual test scenarios.

## 14. Round 3 Submission Summary

| Submission Requirement | BriefReady Status |
|---|---|
| Final working project link | Included above; verify live deployment |
| Source code repository | Included above |
| Complete feature list | Documented |
| Technical architecture | Documented |
| Hindi and Hinglish support | Implemented |
| Advanced analysis accuracy and reliability | Implemented |
| PDF and DOCX export | Implemented |
| Testing details | 169 verified automated tests documented |
| Improvements after Round 2 | Three commitments documented |
| Product roadmap | Documented |

## 15. Conclusion

BriefReady provides a structured approach to understanding client requirements before development begins. It combines multilingual requirement analysis, evidence-backed classification, contradiction detection, clarification questions, editable project briefs, and document exports.

The Round 3 work focuses on the three selected commitments: Hindi and Hinglish language support, improved analysis accuracy and reliability, and PDF/DOCX export.

The project aims to reduce ambiguity, improve communication between clients and developers, and create clearer project handoffs.

---

**Project:** BriefReady  
**Team:** Midnight Rebels  
**Team Leader:** Ram Shankar Singh  
**Repository:** https://github.com/RamShankar-1228/BriefReady  
**Live Application:** https://briefready-frontend-htek.onrender.com