import { divideHalfUp, formatCents, SCALE, toScaled } from "./money";
import { clampWhole, clauseNumbers, readRules, type Simulation } from "./simulation";
import { countOf } from "./text";
import type { LeaseRules } from "./types";

export type ExitResult = {
  /** O que o contrato manda pagar. */
  contractCents: number;
  /** Multa × meses que faltam ÷ prazo. É o método do site para o art. 4º da Lei 8.245/1991. */
  proportionalCents: number;
  remainingMonths: number;
  alreadyProportional: boolean;
};

export function simulateExit(rules: LeaseRules, monthsCompleted: number): Simulation<ExitResult> {
  // Multa em valor fixo não depende do aluguel, então a falta dele não impede a conta.
  const usedRules =
    rules.earlyExit.value?.kind === "rents"
      ? (["termMonths", "rentCents", "earlyExit"] as const)
      : (["termMonths", "earlyExit"] as const);
  const read = readRules(rules, usedRules);
  if (!read.ok) return read;

  const { termMonths: term, rentCents, earlyExit: penalty } = read.values;
  const [scaledCents, label] =
    penalty.kind === "rents"
      ? [BigInt(rentCents) * toScaled(penalty.rents), countOf(penalty.rents, "aluguel", "aluguéis")]
      : [BigInt(penalty.amountCents) * SCALE, formatCents(penalty.amountCents)];

  const remainingMonths = term - clampWhole(monthsCompleted, 0, term);
  const proportionalCents = divideHalfUp(scaledCents * BigInt(remainingMonths), SCALE * BigInt(term));
  const fullCents = remainingMonths === 0 ? 0 : divideHalfUp(scaledCents, SCALE);

  return {
    ok: true,
    contractCents: penalty.proportional ? proportionalCents : fullCents,
    proportionalCents,
    remainingMonths,
    alreadyProportional: penalty.proportional,
    clauses: clauseNumbers(rules, usedRules),
    usedRules: [...usedRules],
    formula: `${label} × ${countOf(remainingMonths, "mês que falta", "meses que faltam")} ÷ ${term}`,
  };
}
