import { divideHalfUp, formatCents, SCALE, toScaled } from "./money";
import { clauseNumbers, type Simulation } from "./simulation";
import type { LeaseRules, RuleKey } from "./types";

export type ExitResult = {
  /** O que o contrato manda pagar. */
  contractCents: number;
  /** Multa × meses que faltam ÷ prazo. É o método do site para o art. 4º da Lei 8.245/1991. */
  proportionalCents: number;
  remainingMonths: number;
  alreadyProportional: boolean;
};

const count = (value: number, one: string, many: string) =>
  `${value.toLocaleString("pt-BR")} ${value === 1 ? one : many}`;

export function simulateExit(rules: LeaseRules, monthsCompleted: number): Simulation<ExitResult> {
  const term = rules.termMonths.value;
  const penalty = rules.earlyExit.value;
  const rent = rules.rentCents.value;

  if (term === null || penalty === null || (penalty.kind === "rents" && rent === null)) {
    return { ok: false, reason: "missing", fields: [] };
  }

  const remainingMonths = term - monthsCompleted;
  const scaledPenalty =
    penalty.kind === "rents"
      ? BigInt(rent ?? 0) * toScaled(penalty.rents)
      : BigInt(penalty.amountCents) * SCALE;
  const proportionalCents = divideHalfUp(scaledPenalty * BigInt(remainingMonths), SCALE * BigInt(term));
  const fullCents = remainingMonths === 0 ? 0 : divideHalfUp(scaledPenalty, SCALE);

  const usedRules: RuleKey[] =
    penalty.kind === "rents" ? ["termMonths", "rentCents", "earlyExit"] : ["termMonths", "earlyExit"];
  const base =
    penalty.kind === "rents" ? count(penalty.rents, "aluguel", "aluguéis") : formatCents(penalty.amountCents);

  return {
    ok: true,
    contractCents: penalty.proportional ? proportionalCents : fullCents,
    proportionalCents,
    remainingMonths,
    alreadyProportional: penalty.proportional,
    clauses: clauseNumbers(rules, usedRules),
    usedRules,
    formula: `${base} × ${count(remainingMonths, "mês que falta", "meses que faltam")} ÷ ${term}`,
  };
}
