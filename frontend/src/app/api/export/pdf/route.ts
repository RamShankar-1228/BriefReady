import { NextRequest, NextResponse } from "next/server";
import { parseConfiguredBackendUrl } from "@/lib/backendProxy";
import {
  generateBriefPdfBuffer,
  sanitizeExportFilename,
  validateExportPayload,
} from "@/lib/documentExport";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_EXPORT_BODY_BYTES = 512 * 1024;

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

    const filename = sanitizeExportFilename(payload.title, "pdf");

    // Forward to configured FastAPI backend if reachable; seamlessly fall back to local PDFKit engine.
    const backendUrl = parseConfiguredBackendUrl();
    if (backendUrl) {
      try {
        const upstream = await fetch(`${backendUrl}/export/pdf`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          redirect: "error",
          signal: AbortSignal.timeout(8000),
        });
        if (upstream.ok) {
          const upstreamBytes = Buffer.from(await upstream.arrayBuffer());
          if (upstreamBytes.subarray(0, 5).toString("ascii") === "%PDF-") {
            return new NextResponse(new Uint8Array(upstreamBytes), {
              status: 200,
              headers: {
                "Content-Type": "application/pdf",
                "Content-Disposition": `attachment; filename="${filename}"`,
                "Cache-Control": "no-store",
                "X-Content-Type-Options": "nosniff",
                "X-Export-Engine": "fastapi-reportlab",
              },
            });
          }
        }
      } catch {
        // Fall through to local Node PDFKit export so downloads never break.
      }
    }

    const pdfBuffer = await generateBriefPdfBuffer(payload);
    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "X-Export-Engine": "local-pdfkit",
      },
    });
  } catch {
    return errorJson("Failed to generate PDF brief.", 500);
  }
}
