import {
  bigint,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import type { SharedAnalysis } from "@/domain/lease/shared-analysis";
import type { LeaseRules, PriceIndex } from "@/domain/lease/types";

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

/** Contratos fictícios da página inicial, com regras já conferidas. */
export const sampleContracts = pgTable("sample_contracts", {
  slug: text("slug").primaryKey(),
  position: integer("position").notNull().unique(),
  label: text("label").notNull(),
  title: text("title").notNull(),
  text: text("text").notNull(),
  rules: jsonb("rules").$type<LeaseRules>().notNull(),
});

/** Análises salvas por quem pediu um link. Só o hash do token fica no banco. */
export const analyses = pgTable(
  "analyses",
  {
    tokenHash: text("token_hash").primaryKey(),
    maskedText: text("masked_text").notNull(),
    rules: jsonb("rules").$type<LeaseRules>().notNull(),
    /** O que a pessoa conferiu ou corrigiu, e a situação de cada regra. */
    review: jsonb("review").$type<Pick<SharedAnalysis, "statuses" | "confirmed" | "corrected">>().notNull(),
    createdAt: createdAt(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [index("analyses_expires_at_idx").on(table.expiresAt)],
);

/** Uso da IA, para o limite diário e o custo. O texto do contrato nunca entra aqui. */
export const aiUsage = pgTable(
  "ai_usage",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    day: date("day").notNull(),
    visitorHash: text("visitor_hash").notNull(),
    outcome: text("outcome").notNull(),
    inputTokens: integer("input_tokens").notNull().default(0),
    outputTokens: integer("output_tokens").notNull().default(0),
    /** Custo em milionésimos de dólar. */
    costMicroUsd: integer("cost_micro_usd").notNull().default(0),
    durationMs: integer("duration_ms").notNull().default(0),
    createdAt: createdAt(),
  },
  (table) => [index("ai_usage_day_visitor_idx").on(table.day, table.visitorHash)],
);

/** Variação mensal dos índices, como o Banco Central publicou. */
export const indexValues = pgTable(
  "index_values",
  {
    index: text("index").$type<Exclude<PriceIndex, "other">>().notNull(),
    /** Primeiro dia do mês de referência. */
    month: date("month").notNull(),
    percent: numeric("percent", { precision: 9, scale: 4, mode: "number" }).notNull(),
    fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.index, table.month] })],
);
