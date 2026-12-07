import { NextRequest, NextResponse } from "next/server";
import { analyzeRequest } from "@/lib/briefreadyAnalyzer";
import {
  isValidAnalysisPayload,
  parseConfiguredBackendUrl,
} from "@/lib/backendProxy";

export const dynamic = "force-dynamic";

const MAX_SOURCE_TEXT_LENGTH = 50_000;
const MAX_REQUEST_BODY_BYTES = 128 * 1024;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = Math.max(
  0,
  Number.parseInt(process.env.BRIEFREADY_RATE_LIMIT_PER_MINUTE || "60", 10) || 60
);

const rateLimitStore = new Map<string, number[]>();

function getClientKey(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "local";
}

function checkRateLimit(clientKey: string): { allowed: boolean; retryAfterSec: number } {
  if (RATE_LIMIT_MAX_REQUESTS <= 0) {
    return { allowed: true, retryAfterSec: 0 };
  }
  const now = Date.now();
  const cutoff = now - RATE_LIMIT_WINDOW_MS;
  const timestamps = (rateLimitStore.get(clientKey) || []).filter((ts) => ts > cutoff);

  if (timestamps.length >= RATE_LIMIT_MAX_REQUESTS) {
    const retryAfterSec = Math.max(
      1,
      Math.ceil((RATE_LIMIT_WINDOW_MS - (now - timestamps[0])) / 1000)
    );
    rateLimitStore.set(clientKey, timestamps);
    return { allowed: false, retryAfterSec };
  }

  timestamps.push(now);
  rateLimitStore.set(clientKey, timestamps);

  // Opportunistic cleanup so memory stays bounded
  if (rateLimitStore.size > 2000) {
    rateLimitStore.forEach((list, key) => {
      const fresh = list.filter((ts: number) => ts > cutoff);
      if (fresh.length === 0) {
        rateLimitStore.delete(key);
      } else {
        rateLimitStore.set(key, fresh);
      }
    });
  }

  return { allowed: true, retryAfterSec: 0 };
}

function apiJson(body: unknown, status = 200, extraHeaders?: Record<string, string>) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...(extraHeaders || {}),
    },
  });
}

export async function POST(request: NextRequest) {
  try {
    // 1. Sliding-window per-client rate limit
    const rateCheck = checkRateLimit(getClientKey(request));
    if (!rateCheck.allowed) {
      return apiJson(
        { error: "Too many analysis requests. Please wait a moment and try again." },
        429,
        { "Retry-After": String(rateCheck.retryAfterSec) }
      );
    }

    // 2. Enforce raw payload byte limit before JSON parsing (blocks oversized / chunked bodies)
    const contentLengthHeader = request.headers.get("content-length");
    if (contentLengthHeader) {
      const declaredBytes = Number(contentLengthHeader);
      if (!Number.isFinite(declaredBytes) || declaredBytes < 0) {
        return apiJson({ error: "Invalid Content-Length header." }, 400);
      }
      if (declaredBytes > MAX_REQUEST_BODY_BYTES) {
        return apiJson(
          { error: `Request payload exceeds maximum size of ${MAX_REQUEST_BODY_BYTES} bytes.` },
          413
        );
      }
    }

    const rawBody = await request.text();
    const rawByteLength = Buffer.byteLength(rawBody, "utf8");
    if (rawByteLength > MAX_REQUEST_BODY_BYTES) {
      return apiJson(
        { error: `Request payload exceeds maximum size of ${MAX_REQUEST_BODY_BYTES} bytes.` },
        413
      );
    }

    let body: unknown = null;
    try {
      body = JSON.parse(rawBody);
    } catch {
      body = null;
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return apiJson({ error: "Request body must be a valid JSON object." }, 400);
    }

    const sourceText = (body as { source_text?: unknown }).source_text;

    if (typeof sourceText !== "string" || !sourceText.trim()) {
      return apiJson(
        { error: "Please paste a project request before analyzing." },
        400
      );
    }

    if (sourceText.length > MAX_SOURCE_TEXT_LENGTH) {
      return apiJson(
        {
          error: `Project request exceeds the maximum length of ${MAX_SOURCE_TEXT_LENGTH.toLocaleString()} characters.`,
        },
        413
      );
    }

    // 3. Forward to configured FastAPI backend with SSRF metadata guards, redirect blocking, and response validation
    const backendUrl = parseConfiguredBackendUrl();
    let backendWarning: string | undefined;

    if (backendUrl) {
      try {
        const upstream = await fetch(`${backendUrl}/analyze`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ source_text: sourceText }),
          redirect: "error",
          signal: AbortSignal.timeout(4000),
        });
        if (upstream.ok) {
          const data = await upstream.json().catch(() => null);
          if (isValidAnalysisPayload(data)) {
            return apiJson({
              ...data,
              engine_source: data.engine_source || "fastapi-ai-engine",
            });
          }
          backendWarning =
            "Configured FastAPI backend returned an unexpected response schema; analyzed locally with the TypeScript engine.";
        } else if (upstream.status >= 400 && upstream.status < 500) {
          const errPayload = await upstream.json().catch(() => null);
          const safeDetail =
            typeof errPayload?.detail === "string"
              ? errPayload.detail.slice(0, 300)
              : typeof errPayload?.error === "string"
                ? errPayload.error.slice(0, 300)
                : `Backend rejected the request (HTTP ${upstream.status}).`;
          return apiJson({ error: safeDetail }, upstream.status);
        } else {
          backendWarning = `Configured FastAPI backend returned HTTP ${upstream.status}; analyzed locally with the TypeScript engine.`;
        }
      } catch {
        backendWarning =
          "Configured FastAPI backend was unreachable; analyzed locally with the TypeScript engine.";
      }
    }

    const result = analyzeRequest(sourceText);
    return apiJson(
      backendWarning ? { ...result, backend_warning: backendWarning } : result
    );
  } catch {
    return apiJson(
      { error: "Failed to analyze project request due to an internal error." },
      500
    );
  }
}
