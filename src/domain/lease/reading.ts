import type { LeaseRules } from "./types";

export type ReadingProblem =
  "invalid-text" | "visitor-limit" | "day-limit" | "refused" | "incomplete" | "unavailable";

/** Resposta do servidor a um pedido de leitura. */
export type ReadingResponse = { ok: true; rules: LeaseRules } | { ok: false; reason: ReadingProblem };
