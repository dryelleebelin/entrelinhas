import { z } from "zod";
import type { LeaseRules } from "@/domain/lease/types";

const found = <T extends z.ZodType>(value: T) =>
  z.object({ value: value.nullable(), excerpt: z.string().nullable(), number: z.string().nullable() });

/** O que o modelo devolve. O dinheiro vem em reais, e quem converte para centavos é o código. */
export const readingSchema = z.object({
  termMonths: found(z.number()),
  startDate: found(z.string()),
  rent: found(z.number()),
  dueDay: found(z.number()),
  adjustment: found(
    z.object({
      index: z.enum(["IPCA", "IGP-M", "other"]),
      everyMonths: z.number(),
      capPercent: z.number().nullable(),
    }),
  ),
  late: found(z.object({ finePercent: z.number(), monthlyInterestPercent: z.number() })),
  earlyExit: found(
    z.object({ kind: z.enum(["rents", "fixed"]), amount: z.number(), proportional: z.boolean() }),
  ),
  noticeDays: found(z.number()),
});

export type ReadingOutput = z.infer<typeof readingSchema>;

const toCents = (reais: number) => Math.round(reais * 100);

export function toLeaseRules({ rent, earlyExit, ...rules }: ReadingOutput): LeaseRules {
  const penalty = earlyExit.value;
  return {
    ...rules,
    rentCents: { ...rent, value: rent.value === null ? null : toCents(rent.value) },
    earlyExit: {
      ...earlyExit,
      value:
        penalty === null
          ? null
          : penalty.kind === "rents"
            ? { kind: "rents", rents: penalty.amount, proportional: penalty.proportional }
            : { kind: "fixed", amountCents: toCents(penalty.amount), proportional: penalty.proportional },
    },
  };
}
