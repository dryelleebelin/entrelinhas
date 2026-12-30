import { divideHalfUp, SCALE, toScaled } from "./money";
import { clampWhole, clauseNumbers, readRules, type Simulation } from "./simulation";
import { countOf, formatPercent } from "./text";
import type { LeaseRules, RuleKey } from "./types";

export type LateResult = { rentCents: number; extraCents: number; totalCents: number };

export function simulateLate(rules: LeaseRules, daysLate: number): Simulation<LateResult> {
  const usedRules: RuleKey[] = ["rentCents", "late"];
  const read = readRules(rules, ["rentCents", "late"]);
  if (!read.ok) return read;
  const { rentCents: rent, late } = read.values;
  const days = clampWhole(daysLate, 0);

  // aluguel × multa% + aluguel × juros% ÷ 30 × dias, tudo sobre o mesmo divisor (100 × 30)
  const scaledPercent =
    toScaled(late.finePercent) * 30n + toScaled(late.monthlyInterestPercent) * BigInt(days);
  const extraCents = days === 0 ? 0 : divideHalfUp(BigInt(rent) * scaledPercent, SCALE * 100n * 30n);

  return {
    ok: true,
    rentCents: rent,
    extraCents,
    totalCents: rent + extraCents,
    clauses: clauseNumbers(rules, usedRules),
    usedRules,
    formula: `${formatPercent(late.finePercent)} + ${formatPercent(late.monthlyInterestPercent)} ao mês ÷ 30 × ${countOf(days, "dia", "dias")}`,
  };
}
