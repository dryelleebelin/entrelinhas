import "server-only";
import { asc, sql } from "drizzle-orm";
import { leaseRulesSchema } from "@/server/lease-schema";
import { logError } from "@/server/log";
import type { Database } from "./client";
import { SAMPLE_CONTRACTS, type SampleContract } from "./sample-contracts.data";
import { sampleContracts } from "./schema";

export async function seedSampleContracts(db: Database): Promise<void> {
  await db
    .insert(sampleContracts)
    .values(SAMPLE_CONTRACTS.map((contract, position) => ({ ...contract, position })))
    .onConflictDoUpdate({
      target: sampleContracts.slug,
      set: {
        position: sql`excluded.position`,
        label: sql`excluded.label`,
        title: sql`excluded.title`,
        text: sql`excluded.text`,
        rules: sql`excluded.rules`,
      },
    });
}

/** A demonstração não pode depender do banco: se ele falhar, vale a cópia que está no projeto. */
export async function loadSampleContracts(db: Database | null): Promise<SampleContract[]> {
  if (db === null) return SAMPLE_CONTRACTS;
  try {
    const rows = await db.select().from(sampleContracts).orderBy(asc(sampleContracts.position));
    if (rows.length === 0) return SAMPLE_CONTRACTS;
    return rows.map(({ slug, label, title, text, rules }) => ({
      slug,
      label,
      title,
      text,
      rules: leaseRulesSchema.parse(rules),
    }));
  } catch (error) {
    logError("exemplos-leitura-do-banco", error);
    return SAMPLE_CONTRACTS;
  }
}
