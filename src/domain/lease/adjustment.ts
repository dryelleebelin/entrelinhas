import { addMonths } from "./dates";
import { divideHalfUp, SCALE, toScaled } from "./money";
import { clauseNumbers, isUsable, readRules, type Simulation } from "./simulation";
import { formatPercent } from "./text";
import type { Adjustment, LeaseRules, RuleKey } from "./types";

export type AdjustmentResult = {
  rule: Adjustment;
  rentCents: number;
  newRentCents: number;
  extraPerYearCents: number;
  /** Percentual usado na conta, já com o teto do contrato. */
  appliedPercent: number;
  capped: boolean;
  /** Data do primeiro reajuste (AAAA-MM-DD) ou `null` quando o contrato não informa o início. */
  firstDate: string | null;
};

export function simulateAdjustment(rules: LeaseRules, percent: number): Simulation<AdjustmentResult> {
  const usedRules: RuleKey[] = ["rentCents", "adjustment"];
  const read = readRules(rules, ["rentCents", "adjustment"]);
  if (!read.ok) return read;
  const { rentCents: rent, adjustment } = read.values;

  const { capPercent, everyMonths } = adjustment;
  const capped = capPercent !== null && percent > capPercent;
  const appliedPercent = capped ? capPercent : percent;
  const start = rules.startDate.value;
  const whole = SCALE * 100n;
  const newRentCents = divideHalfUp(BigInt(rent) * (whole + toScaled(appliedPercent)), whole);

  const formula = `aluguel × (1 + ${formatPercent(appliedPercent)})`;
  return {
    ok: true,
    rule: adjustment,
    rentCents: rent,
    newRentCents,
    // O boleto sai em centavos inteiros, então o ano soma doze valores já arredondados.
    extraPerYearCents: (newRentCents - rent) * 12,
    appliedPercent,
    capped,
    firstDate: start !== null && isUsable(rules, "startDate") ? addMonths(start, everyMonths) : null,
    clauses: clauseNumbers(rules, usedRules),
    usedRules,
    formula: capped ? `${formula}, que é o teto do contrato` : formula,
  };
}
