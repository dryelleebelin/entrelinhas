import { z } from "zod";
import type { SharedAnalysis } from "@/domain/lease/shared-analysis";
import { RULE_KEYS, type Clause, type LeaseRules } from "@/domain/lease/types";

const clauseOf = <T>(value: z.ZodType<T>): z.ZodType<Clause<T>> =>
  z.object({ value: value.nullable(), excerpt: z.string().nullable(), number: z.string().nullable() });

const penaltyTerms = {
  proportional: z.boolean(),
  waiver: z.object({ afterMonths: z.number(), noticeDays: z.number().nullable() }).exactOptional(),
};
const penalty = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("rents"), rents: z.number(), ...penaltyTerms }),
  z.object({ kind: z.literal("fixed"), amountCents: z.number(), ...penaltyTerms }),
]);

/** Formato das regras guardadas em JSON. Os limites de cada valor são checados no domínio. */
export const leaseRulesSchema: z.ZodType<LeaseRules> = z.object({
  termMonths: clauseOf(z.number()),
  startDate: clauseOf(z.string()),
  rentCents: clauseOf(z.number()),
  dueDay: clauseOf(z.number()),
  adjustment: clauseOf(
    z.object({
      index: z.enum(["IPCA", "IGP-M", "other"]),
      everyMonths: z.number(),
      capPercent: z.number().nullable(),
    }),
  ),
  late: clauseOf(z.object({ finePercent: z.number(), monthlyInterestPercent: z.number() })),
  earlyExit: clauseOf(penalty),
  noticeDays: clauseOf(z.number()),
});

const ruleKey = z.enum(RULE_KEYS);

/** Formato de uma análise do link privado, na chegada do navegador e na volta do banco. */
export const sharedAnalysisSchema: z.ZodType<SharedAnalysis> = z.object({
  text: z.string(),
  rules: leaseRulesSchema,
  statuses: z.record(ruleKey, z.enum(["proven", "unproven", "not-computable", "absent"])),
  confirmed: z.array(ruleKey).max(RULE_KEYS.length),
  corrected: z.array(ruleKey).max(RULE_KEYS.length),
});
