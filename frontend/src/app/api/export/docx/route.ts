import { NextRequest, NextResponse } from "next/server";
import { parseConfiguredBackendUrl } from "@/lib/backendProxy";
import {
  generateBriefDocxBuffer,
  sanitizeExportFilename,
  validateExportPayload,
} from "@/lib/documentExport";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_EXPORT_BODY_BYTES = 512 * 1024;
const DOCX_MIME =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

function errorJson(message: string, status: number) {
  return NextResponse.json(
    { error: message },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    }
  );
}

export async function POST(request: NextRequest) {
  try {
    const contentLengthHeader = request.headers.get("content-length");
    if (contentLengthHeader) {
      const declaredBytes = Number(contentLengthHeader);
      if (!Number.isFinite(declaredBytes) || declaredBytes < 0) {
        return errorJson("Invalid Content-Length header.", 400);
      }
      if (declaredBytes > MAX_EXPORT_BODY_BYTES) {
        return errorJson("Export payload exceeds maximum size limit.", 413);
      }
    }

    const rawBody = await request.text();
    if (Buffer.byteLength(rawBody, "utf8") > MAX_EXPORT_BODY_BYTES) {
      return errorJson("Export payload exceeds maximum size limit.", 413);
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawBody);
    } catch {
      return errorJson("Request body must be valid JSON.", 400);
    }

    let payload;
    try {
      payload = validateExportPayload(parsed);
    } catch (err: unknown) {
      return errorJson(err instanceof Error ? err.message : "Invalid export payload.", 400);
    }

    const filename = sanitizeExportFilename(payload.title, "docx");

    // Forward to configured FastAPI backend if reachable; seamlessly fall back to local docx generator.
    const backendUrl = parseConfiguredBackendUrl();
    if (backendUrl) {
      try {
        const upstream = await fetch(`${backendUrl}/export/docx`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          redirect: "error",
          signal: AbortSignal.timeout(8000),
        });
        if (upstream.ok) {
          const upstreamBytes = Buffer.from(await upstream.arrayBuffer());
          // Verify ZIP/OOXML magic header PK\x03\x04
          if (upstreamBytes.length >= 4 && upstreamBytes[0] === 0x50 && upstreamBytes[1] === 0x4b) {
            return new NextResponse(new Uint8Array(upstreamBytes), {
              status: 200,
              headers: {
                "Content-Type": DOCX_MIME,
                "Content-Disposition": `attachment; filename="${filename}"`,
                "Cache-Control": "no-store",
                "X-Content-Type-Options": "nosniff",
                "X-Export-Engine": "fastapi-python-docx",
              },
            });
          }
        }
      } catch {
        // Fall through to local Node docx export so downloads never break.
      }
    }

    const docxBuffer = await generateBriefDocxBuffer(payload);
    return new NextResponse(new Uint8Array(docxBuffer), {
      status: 200,
      headers: {
        "Content-Type": DOCX_MIME,
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "X-Export-Engine": "local-docx",
      },
    });
  } catch {
    return errorJson("Failed to generate DOCX brief.", 500);
  }
}
