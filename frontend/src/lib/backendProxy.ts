import type { AnalysisResult } from "../types/briefready";

const BLOCKED_METADATA_HOSTS = new Set([
  "169.254.169.254",
  "metadata.google.internal",
  "metadata",
  "0.0.0.0",
  "[::]",
  "::",
]);

export function isBlockedBackendHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (BLOCKED_METADATA_HOSTS.has(lower)) return true;
  if (lower.startsWith("169.254.")) return true;
  if (lower.startsWith("[fe80:") || lower.startsWith("fe80:")) return true;
  return false;
}

export function parseConfiguredBackendUrl(rawOverride?: string): string | null {
  const raw = (rawOverride ?? process.env.BRIEFREADY_BACKEND_URL ?? "").trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    if (parsed.username || parsed.password) {
      return null;
    }
    if (isBlockedBackendHost(parsed.hostname)) {
      return null;
    }
    return parsed.toString().replace(/\/$/, "");
  } catch {
    return null;
  }
}

export function isValidAnalysisPayload(data: unknown): data is AnalysisResult {
  if (!data || typeof data !== "object" || Array.isArray(data)) return false;
  const candidate = data as Record<string, unknown>;
  if (
    typeof candidate.source_request !== "string" ||
    !Array.isArray(candidate.requirements) ||
    !Array.isArray(candidate.extracted_candidates) ||
    !Array.isArray(candidate.missing_information) ||
    !Array.isArray(candidate.ambiguities) ||
    !Array.isArray(candidate.contradictions) ||
    !Array.isArray(candidate.client_questions) ||
    !Array.isArray(candidate.checklist) ||
    typeof candidate.brief !== "object" ||
    candidate.brief === null ||
    Array.isArray(candidate.brief) ||
    typeof candidate.summary !== "object" ||
    candidate.summary === null ||
    Array.isArray(candidate.summary)
  ) {
    return false;
  }

  const brief = candidate.brief as Record<string, unknown>;
  return (
    typeof brief.project_overview === "string" &&
    Array.isArray(brief.confirmed_requirements) &&
    Array.isArray(brief.unclear_requirements) &&
    Array.isArray(brief.disputed_requirements) &&
    Array.isArray(brief.missing_information) &&
    Array.isArray(brief.checklist)
  );
}
