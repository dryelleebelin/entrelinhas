import { z } from "zod";
import type { Clause, LeaseRules } from "@/domain/lease/types";

const clauseOf = <T>(value: z.ZodType<T>): z.ZodType<Clause<T>> =>
  z.object({ value: value.nullable(), excerpt: z.string().nullable(), number: z.string().nullable() });

const penalty = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("rents"), rents: z.number(), proportional: z.boolean() }),
  z.object({ kind: z.literal("fixed"), amountCents: z.number(), proportional: z.boolean() }),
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
