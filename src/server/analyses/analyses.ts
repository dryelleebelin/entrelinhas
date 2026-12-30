import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { and, count, eq, gt, lte, sql } from "drizzle-orm";
import type { SharedAnalysis } from "@/domain/lease/shared-analysis";
import type { Database } from "@/server/db/client";
import { analyses } from "@/server/db/schema";
import { sharedAnalysisSchema } from "@/server/lease-schema";

const DAY_MS = 86_400_000;
const VALID_DAYS = 30;
const TOKEN = /^[\w-]{43}$/;

/** Com o texto no tamanho máximo, 30 dias cheios ainda cabem no banco gratuito. */
export const MAX_ANALYSES_PER_DAY = 100;

export type SavedAnalysis = { analysis: SharedAnalysis; expiresAt: Date };

/** Quem ler o banco não consegue montar o endereço de nenhuma análise. */
const hashOf = (token: string) => createHash("sha256").update(token).digest("hex");

/** Guarda uma análise já mascarada e, na mesma transação, apaga as vencidas. */
export function saveAnalysis(
  db: Database,
  { text, rules, ...review }: SharedAnalysis,
  { now, perDay }: { now: Date; perDay: number },
): Promise<{ ok: true; token: string; expiresAt: Date } | { ok: false }> {
  return db.transaction(async (tx) => {
    // Pedidos simultâneos esperam a vez, para não furarem o limite.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('analyses'))`);
    await tx.delete(analyses).where(lte(analyses.expiresAt, now));

    const [recent] = await tx
      .select({ total: count() })
      .from(analyses)
      .where(gt(analyses.createdAt, new Date(now.getTime() - DAY_MS)));
    if ((recent?.total ?? 0) >= perDay) return { ok: false };

    const token = randomBytes(32).toString("base64url");
    const expiresAt = new Date(now.getTime() + VALID_DAYS * DAY_MS);
    await tx
      .insert(analyses)
      .values({ tokenHash: hashOf(token), maskedText: text, rules, review, createdAt: now, expiresAt });
    return { ok: true, token, expiresAt };
  });
}

export async function findAnalysis(db: Database, token: string, now: Date): Promise<SavedAnalysis | null> {
  if (!TOKEN.test(token)) return null;
  const [row] = await db
    .select()
    .from(analyses)
    .where(and(eq(analyses.tokenHash, hashOf(token)), gt(analyses.expiresAt, now)));
  if (!row) return null;
  const saved = sharedAnalysisSchema.safeParse({ text: row.maskedText, rules: row.rules, ...row.review });
  return saved.success ? { analysis: saved.data, expiresAt: row.expiresAt } : null;
}

export async function deleteAnalysis(db: Database, token: string): Promise<boolean> {
  if (!TOKEN.test(token)) return false;
  const deleted = await db
    .delete(analyses)
    .where(eq(analyses.tokenHash, hashOf(token)))
    .returning({ tokenHash: analyses.tokenHash });
  return deleted.length > 0;
}
