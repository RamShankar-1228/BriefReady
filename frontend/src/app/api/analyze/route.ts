import { NextRequest, NextResponse } from "next/server";
import { analyzeRequest } from "@/lib/briefreadyAnalyzer";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const sourceText = body?.source_text;

    if (typeof sourceText !== "string" || !sourceText.trim()) {
      return NextResponse.json(
        { error: "Please paste a project request before analyzing." },
        { status: 400 }
      );
    }

    // Forward to the FastAPI backend when available; fall back to the local TypeScript engine offline.
    const backendUrl = (
      process.env.BRIEFREADY_BACKEND_URL || "http://127.0.0.1:8000"
    ).trim();
    if (backendUrl) {
      try {
        const upstream = await fetch(`${backendUrl.replace(/\/$/, "")}/analyze`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ source_text: sourceText }),
          signal: AbortSignal.timeout(3000),
        });
        if (upstream.ok) {
          const data = await upstream.json();
          return NextResponse.json({
            ...data,
            engine_source: data?.engine_source || "fastapi-backend",
          });
        }
      } catch {
        // Backend offline; use local deterministic analyzer below.
      }
    }

    const result = analyzeRequest(sourceText);
    return NextResponse.json(result);
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Failed to analyze project request." },
      { status: 400 }
    );
  }
}
