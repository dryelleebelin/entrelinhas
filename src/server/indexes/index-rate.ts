import "server-only";
import { eq, sql } from "drizzle-orm";
import {
  accumulatedOver12Months,
  type IndexRate,
  type MonthlyRate,
  type PublishedRates,
} from "@/domain/indexes/accumulated";
import { brasiliaDay } from "@/server/clock";
import type { Database } from "@/server/db/client";
import { indexValues } from "@/server/db/schema";
import { logError } from "@/server/log";
import { fetchMonthlyRates, type PublishedIndex } from "./bcb";

type Options = {
  db: Database | null;
  now?: Date;
  load?: (index: PublishedIndex, today: Date) => Promise<MonthlyRate[]>;
};

function withDate(rates: MonthlyRate[], fetchedAt: Date): IndexRate | null {
  const accumulated = accumulatedOver12Months(rates);
  return accumulated && { ...accumulated, fetchedOn: brasiliaDay(fetchedAt) };
}

async function readStored(db: Database | null, index: PublishedIndex): Promise<IndexRate | null> {
  if (db === null) return null;
  try {
    const rows = await db.select().from(indexValues).where(eq(indexValues.index, index));
    const latest = rows.reduce((time, { fetchedAt }) => Math.max(time, fetchedAt.getTime()), 0);
    return withDate(rows, new Date(latest));
  } catch (error) {
    logError("indice-leitura-do-banco", error);
    return null;
  }
}

async function store(db: Database | null, index: PublishedIndex, rates: MonthlyRate[], fetchedAt: Date) {
  if (db === null) return;
  try {
    await db
      .insert(indexValues)
      .values(rates.map((rate) => ({ ...rate, index, fetchedAt })))
      .onConflictDoUpdate({
        target: [indexValues.index, indexValues.month],
        set: { percent: sql`excluded.percent`, fetchedAt: sql`excluded.fetched_at` },
      });
  } catch (error) {
    logError("indice-gravacao-no-banco", error);
  }
}

/** Consulta o Banco Central no máximo uma vez por dia. Se ele falhar, usa o último valor guardado. */
export async function getIndexRate(
  index: PublishedIndex,
  { db, now = new Date(), load = fetchMonthlyRates }: Options,
): Promise<IndexRate | null> {
  const stored = await readStored(db, index);
  if (stored?.fetchedOn === brasiliaDay(now)) return stored;

  try {
    const rates = await load(index, now);
    const fresh = withDate(rates, now);
    if (fresh === null) return stored;
    await store(db, index, rates, now);
    return fresh;
  } catch (error) {
    logError("banco-central", error);
    return stored;
  }
}

export async function getPublishedRates(db: Database | null): Promise<PublishedRates> {
  const [ipca, igpm] = await Promise.all([getIndexRate("IPCA", { db }), getIndexRate("IGP-M", { db })]);
  return { IPCA: ipca, "IGP-M": igpm };
}
