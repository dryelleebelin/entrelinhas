import { isIsoDate } from "./dates";
import type { LeaseRules, RuleKey, RuleValues } from "./types";

export type Blocked = {
  ok: false;
  /** `missing`: a regra não consta. `invalid`: consta, mas o valor não permite calcular. */
  reason: "missing" | "invalid";
  fields: RuleKey[];
};

export type Explained = {
  ok: true;
  /** Números das cláusulas que entraram na conta, sem repetir e em ordem. */
  clauses: string[];
  usedRules: RuleKey[];
  formula: string;
};

export type Simulation<T> = (Explained & T) | Blocked;

const isWholeAbove = (value: number, minimum: number) => Number.isSafeInteger(value) && value >= minimum;
const isAmount = (value: number) => Number.isFinite(value) && value >= 0;

const isValid: { [Key in RuleKey]: (value: RuleValues[Key]) => boolean } = {
  termMonths: (months) => isWholeAbove(months, 1),
  startDate: isIsoDate,
  rentCents: (cents) => isWholeAbove(cents, 1),
  dueDay: (day) => isWholeAbove(day, 1) && day <= 31,
  adjustment: ({ everyMonths, capPercent }) =>
    isWholeAbove(everyMonths, 1) && (capPercent === null || isAmount(capPercent)),
  late: ({ finePercent, monthlyInterestPercent }) =>
    isAmount(finePercent) && isAmount(monthlyInterestPercent),
  earlyExit: (penalty) => {
    const { waiver } = penalty;
    const isWaiverValid =
      waiver === undefined ||
      (isWholeAbove(waiver.afterMonths, 1) &&
        (waiver.noticeDays === null || isWholeAbove(waiver.noticeDays, 0)));
    const isPenaltyValid =
      penalty.kind === "rents" ? isAmount(penalty.rents) : isWholeAbove(penalty.amountCents, 0);
    return isPenaltyValid && isWaiverValid;
  },
  noticeDays: (days) => isWholeAbove(days, 0),
};

/** `true` quando a regra consta e o valor permite calcular. */
export function isUsable<Key extends RuleKey>(rules: LeaseRules, key: Key): boolean {
  const value = rules[key].value as RuleValues[Key] | null;
  return value !== null && isValid[key](value);
}

/** Entrega os valores das regras pedidas, ou diz exatamente quais impedem a conta. */
export function readRules<Key extends RuleKey>(
  rules: LeaseRules,
  keys: readonly Key[],
): { ok: true; values: Pick<RuleValues, Key> } | Blocked {
  const missing = keys.filter((key) => rules[key].value === null);
  if (missing.length > 0) return { ok: false, reason: "missing", fields: missing };

  const invalid = keys.filter((key) => !isUsable(rules, key));
  if (invalid.length > 0) return { ok: false, reason: "invalid", fields: invalid };

  const values = Object.fromEntries(keys.map((key) => [key, rules[key].value]));
  return { ok: true, values: values as Pick<RuleValues, Key> };
}

export function clauseNumbers(rules: LeaseRules, keys: readonly RuleKey[]): string[] {
  const numbers = keys.map((key) => rules[key].number).filter((number) => number !== null);
  return [...new Set(numbers)].sort((a, b) => a.localeCompare(b, "pt-BR", { numeric: true }));
}

/** Mantém o valor inteiro e dentro do intervalo da simulação. */
export function clampWhole(value: number, minimum: number, maximum = Number.MAX_SAFE_INTEGER): number {
  return Math.min(maximum, Math.max(minimum, Math.trunc(value)));
}
