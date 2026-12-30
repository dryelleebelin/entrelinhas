import type { SharedAnalysis } from "@/domain/lease/shared-analysis";

export type LinkProblem = "limit" | "unavailable";
export type CreatedLink = { ok: true; token: string; expiresAt: string } | { ok: false; reason: LinkProblem };

const TIMEOUT_MS = 15_000;

export async function createLink(analysis: SharedAnalysis): Promise<CreatedLink> {
  try {
    const response = await fetch("/api/analyses", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(analysis),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) return { ok: false, reason: response.status === 429 ? "limit" : "unavailable" };
    const { token, expiresAt } = (await response.json()) as { token: string; expiresAt: string };
    return { ok: true, token, expiresAt };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

export async function deleteLink(token: string): Promise<boolean> {
  try {
    const response = await fetch(`/api/analyses/${token}`, {
      method: "DELETE",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return response.ok;
  } catch {
    return false;
  }
}

/** Dia em que o link deixa de abrir, no horário de Brasília. */
export const formatExpiry = (date: string) =>
  new Date(date).toLocaleDateString("pt-BR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "America/Sao_Paulo",
  });
