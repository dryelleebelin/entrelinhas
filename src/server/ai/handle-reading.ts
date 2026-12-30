import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import type { ReadingProblem, ReadingResponse } from "@/domain/lease/reading";
import { checkContractText } from "@/domain/text/contract-text";
import { maskPersonalData } from "@/domain/text/mask";
import type { Database } from "@/server/db/client";
import { logError } from "@/server/log";
import { readLease, type FailedOutcome } from "./read-lease";
import { finishReading, hashVisitor, reserveReading, type Limits } from "./usage";

export type ReadingConfig = { db: Database; client: Anthropic; model: string; salt: string; limits: Limits };

const bodySchema = z.object({ text: z.string() });

const FAILURES: Record<FailedOutcome, { reason: ReadingProblem; status: number }> = {
  refused: { reason: "refused", status: 422 },
  truncated: { reason: "incomplete", status: 502 },
  malformed: { reason: "incomplete", status: 502 },
  unavailable: { reason: "unavailable", status: 503 },
};

const respond = (body: ReadingResponse, status: number) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });
const fail = (reason: ReadingProblem, status: number) => respond({ ok: false, reason }, status);

/** Na Vercel, quem escreve este cabeçalho é a plataforma, então o visitante não consegue forjá-lo. */
const addressOf = (request: Request) =>
  request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "desconhecido";

export async function handleReading(request: Request, config: ReadingConfig | null): Promise<Response> {
  if (!request.headers.get("content-type")?.startsWith("application/json")) return fail("invalid-text", 415);
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return fail("invalid-text", 400);

  // O navegador já mascarou. Repetir aqui garante a regra mesmo para quem chamar a rota direto.
  const { text } = maskPersonalData(body.data.text);
  if (!checkContractText(text).ok) return fail("invalid-text", 422);
  if (config === null) return fail("unavailable", 503);

  const { db, client, model, salt, limits } = config;
  try {
    const now = new Date();
    const visitorHash = hashVisitor(addressOf(request), salt, now);
    const reservation = await reserveReading(db, { visitorHash, limits, now });
    if (!reservation.ok) return fail(reservation.reason, 429);

    const startedAt = performance.now();
    const reading = await readLease(text, { client, model });
    const durationMs = Math.round(performance.now() - startedAt);
    // Se só o registro falhar, a leitura que a pessoa esperou ainda vale.
    await finishReading(db, reservation.id, { ...reading, durationMs }).catch((error: unknown) =>
      logError("uso-nao-registrado", error),
    );

    if (reading.outcome === "ok") return respond({ ok: true, rules: reading.rules }, 200);
    const { reason, status } = FAILURES[reading.outcome];
    return fail(reason, status);
  } catch (error) {
    logError("leitura-falhou", error);
    return fail("unavailable", 503);
  }
}
