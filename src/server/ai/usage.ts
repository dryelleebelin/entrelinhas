import "server-only";
import { createHmac } from "node:crypto";
import { and, count, eq, ne, sql } from "drizzle-orm";
import type { Database } from "@/server/db/client";
import { aiUsage } from "@/server/db/schema";
import { brasiliaDay } from "@/server/clock";
import type { Reading, ReadingUsage } from "./read-lease";

export type Limits = { perVisitor: number; perDay: number };
export type Reservation = { ok: true; id: number } | { ok: false; reason: "visitor-limit" | "day-limit" };

/** O dia entra no hash: o mesmo visitante não pode ser seguido de um dia para o outro. */
export function hashVisitor(address: string, salt: string, now: Date): string {
  return createHmac("sha256", salt)
    .update(`${brasiliaDay(now)}:${address}`)
    .digest("hex");
}

/** Reserva uma leitura antes de chamar a IA, para pedidos simultâneos não furarem o limite. */
export function reserveReading(
  db: Database,
  { visitorHash, limits, now }: { visitorHash: string; limits: Limits; now: Date },
): Promise<Reservation> {
  const day = brasiliaDay(now);
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`ai_usage:${day}`}))`);
    const [used] = await tx
      .select({
        total: count(),
        visitor: sql<number>`count(*) filter (where ${eq(aiUsage.visitorHash, visitorHash)})`.mapWith(Number),
      })
      .from(aiUsage)
      .where(and(eq(aiUsage.day, day), ne(aiUsage.outcome, "unavailable")));

    if ((used?.visitor ?? 0) >= limits.perVisitor) return { ok: false, reason: "visitor-limit" };
    if ((used?.total ?? 0) >= limits.perDay) return { ok: false, reason: "day-limit" };

    const [row] = await tx
      .insert(aiUsage)
      .values({ day, visitorHash, outcome: "started" })
      .returning({ id: aiUsage.id });
    if (!row) throw new Error("A reserva não foi gravada");
    return { ok: true, id: row.id };
  });
}

export async function finishReading(
  db: Database,
  id: number,
  { outcome, usage, durationMs }: { outcome: Reading["outcome"]; usage: ReadingUsage; durationMs: number },
): Promise<void> {
  await db
    .update(aiUsage)
    .set({ outcome, ...usage, durationMs })
    .where(eq(aiUsage.id, id));
}
