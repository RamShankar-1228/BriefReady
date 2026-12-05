"""FastAPI application entry point for BriefReady."""

import os
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from app.schemas import (
    AnalyzeRequest,
    AnalyzeResponse,
    HealthResponse,
    MarkdownExportRequest,
    MarkdownExportResponse,
)
from app.services.analysis_service import build_markdown_brief, run_analysis

app = FastAPI(
    title="BriefReady API",
    version="1.0.0",
    description="Evidence-first requirement review, ambiguity detection, and brief generation API.",
)

allowed_origins = os.getenv(
    "BRIEFREADY_CORS_ORIGINS",
    "http://localhost:3000,http://127.0.0.1:3000",
).split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in allowed_origins if origin.strip()],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health", response_model=HealthResponse)
def health_check() -> HealthResponse:
    return HealthResponse(status="ok", engine="briefready_ai", version="1.0.0")


@app.post("/analyze", response_model=AnalyzeResponse)
def analyze_project_request(payload: AnalyzeRequest):
    if not payload.source_text or not payload.source_text.strip():
        raise HTTPException(
            status_code=400,
            detail="source_text cannot be empty.",
        )

    try:
        return run_analysis(payload.source_text)
    except (TypeError, ValueError) as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/export/markdown", response_model=MarkdownExportResponse)
def export_markdown_brief(payload: MarkdownExportRequest):
    if not payload.source_text or not payload.source_text.strip():
        raise HTTPException(
            status_code=400,
            detail="source_text cannot be empty.",
        )

    try:
        return build_markdown_brief(payload.source_text, payload.title)
    except (TypeError, ValueError) as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
