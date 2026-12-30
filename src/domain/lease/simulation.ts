import type { LeaseRules, RuleKey } from "./types";

export type Blocked = {
  ok: false;
  /** `missing`: a regra não consta. `invalid`: consta, mas o valor não permite calcular. */
  reason: "missing" | "invalid";
  fields: RuleKey[];
};

export type Explained = {
  ok: true;
  /** Números das cláusulas que entraram na conta, sem repetir. */
  clauses: string[];
  usedRules: RuleKey[];
  formula: string;
};

export type Simulation<T> = (Explained & T) | Blocked;

export function clauseNumbers(rules: LeaseRules, keys: RuleKey[]): string[] {
  const numbers = keys.map((key) => rules[key].number).filter((number) => number !== null);
  return [...new Set(numbers)];
}
