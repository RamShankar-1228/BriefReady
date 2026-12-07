"""FastAPI application entry point for BriefReady."""

from collections import defaultdict, deque
import logging
import os
import time
from typing import Deque, Dict
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.schemas import (
    AnalyzeRequest,
    AnalyzeResponse,
    HealthResponse,
    MAX_SOURCE_TEXT_LENGTH,
    MarkdownExportRequest,
    MarkdownExportResponse,
)
from app.services.analysis_service import build_markdown_brief, run_analysis

logger = logging.getLogger("briefready.api")

MAX_REQUEST_BODY_BYTES = int(os.getenv("BRIEFREADY_MAX_BODY_BYTES", str(128 * 1024)))
RATE_LIMIT_PER_MINUTE = int(os.getenv("BRIEFREADY_RATE_LIMIT_PER_MINUTE", "60"))
ENABLE_API_DOCS = os.getenv("BRIEFREADY_ENABLE_DOCS", "true").strip().lower() not in {
    "0",
    "false",
    "no",
}

_RATE_LIMIT_WINDOW_SECONDS = 60.0
_rate_limit_buckets: Dict[str, Deque[float]] = defaultdict(deque)


def reset_rate_limit_state() -> None:
    """Clear in-memory rate limit buckets (intended for automated tests)."""
    _rate_limit_buckets.clear()


def _client_identifier(request: Request) -> str:
    """Resolve client IP conservatively (prefer direct socket host unless proxied)."""
    forwarded_for = request.headers.get("x-forwarded-for")
    if forwarded_for:
        first_hop = forwarded_for.split(",")[0].strip()
        if first_hop:
            return first_hop
    return request.client.host if request.client else "unknown"


app = FastAPI(
    title="BriefReady API",
    version="1.2.0",
    description="Evidence-first requirement review, ambiguity detection, and brief generation API.",
    docs_url="/docs" if ENABLE_API_DOCS else None,
    redoc_url="/redoc" if ENABLE_API_DOCS else None,
    openapi_url="/openapi.json" if ENABLE_API_DOCS else None,
)

raw_origins = os.getenv(
    "BRIEFREADY_CORS_ORIGINS",
    "http://localhost:3000,http://127.0.0.1:3000",
).split(",")
allowed_origins = [origin.strip() for origin in raw_origins if origin.strip()]
has_wildcard_origin = "*" in allowed_origins

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=not has_wildcard_origin,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization", "X-Requested-With"],
)


def _apply_security_headers(response):
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Robots-Tag"] = "noindex"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    return response


@app.middleware("http")
async def security_guard_middleware(request: Request, call_next):
    # 1. Enforce Content-Length header if present
    content_length = request.headers.get("content-length")
    if content_length:
        try:
            if int(content_length) > MAX_REQUEST_BODY_BYTES:
                return _apply_security_headers(
                    JSONResponse(
                        status_code=413,
                        content={
                            "detail": (
                                f"Request payload exceeds the maximum limit of "
                                f"{MAX_REQUEST_BODY_BYTES} bytes."
                            )
                        },
                    )
                )
        except ValueError:
            return _apply_security_headers(
                JSONResponse(
                    status_code=400,
                    content={"detail": "Invalid Content-Length header."},
                )
            )

    # 2. Guard against Transfer-Encoding: chunked bodies bypassing Content-Length
    if request.method in {"POST", "PUT", "PATCH"}:
        body_bytes = await request.body()
        if len(body_bytes) > MAX_REQUEST_BODY_BYTES:
            return _apply_security_headers(
                JSONResponse(
                    status_code=413,
                    content={
                        "detail": (
                            f"Request payload exceeds the maximum limit of "
                            f"{MAX_REQUEST_BODY_BYTES} bytes."
                        )
                    },
                )
            )

    # 3. Sliding-window rate limiting on compute endpoints (/analyze, /export/markdown)
    if RATE_LIMIT_PER_MINUTE > 0 and request.method == "POST":
        client_id = _client_identifier(request)
        now = time.monotonic()
        bucket = _rate_limit_buckets[client_id]
        cutoff = now - _RATE_LIMIT_WINDOW_SECONDS
        while bucket and bucket[0] < cutoff:
            bucket.popleft()
        if len(bucket) >= RATE_LIMIT_PER_MINUTE:
            retry_after = max(1, int(_RATE_LIMIT_WINDOW_SECONDS - (now - bucket[0])))
            response = JSONResponse(
                status_code=429,
                content={
                    "detail": "Rate limit exceeded. Please wait before submitting another request."
                },
            )
            response.headers["Retry-After"] = str(retry_after)
            return _apply_security_headers(response)
        bucket.append(now)

    response = await call_next(request)
    return _apply_security_headers(response)


@app.exception_handler(Exception)
async def unhandled_exception_handler(_request: Request, exc: Exception):
    logger.exception("Unhandled error in BriefReady API: %s", type(exc).__name__)
    return _apply_security_headers(
        JSONResponse(
            status_code=500,
            content={"detail": "An internal analysis error occurred."},
        )
    )


@app.get("/health", response_model=HealthResponse)
def health_check() -> HealthResponse:
    return HealthResponse(status="ok", engine="briefready_ai", version="1.1.0")


@app.post("/analyze", response_model=AnalyzeResponse)
def analyze_project_request(payload: AnalyzeRequest):
    if not payload.source_text or not payload.source_text.strip():
        raise HTTPException(
            status_code=400,
            detail="source_text cannot be empty.",
        )
    if len(payload.source_text) > MAX_SOURCE_TEXT_LENGTH:
        raise HTTPException(
            status_code=413,
            detail=f"source_text exceeds maximum length of {MAX_SOURCE_TEXT_LENGTH} characters.",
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
    if len(payload.source_text) > MAX_SOURCE_TEXT_LENGTH:
        raise HTTPException(
            status_code=413,
            detail=f"source_text exceeds maximum length of {MAX_SOURCE_TEXT_LENGTH} characters.",
        )

    try:
        return build_markdown_brief(payload.source_text, payload.title)
    except (TypeError, ValueError) as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
