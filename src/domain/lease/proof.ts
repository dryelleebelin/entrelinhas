import { findExcerpt } from "../text/excerpts";
import { moneyIn } from "../text/numbers";
import type { Clause, LeaseRules, RuleKey } from "./types";

/**
 * `proven`: o trecho existe no contrato. `unproven`: há um valor, mas o trecho não o comprova.
 * `not-computable`: a cláusula existe, mas não traz um valor que o site saiba calcular.
 */
export type RuleStatus = "proven" | "unproven" | "not-computable" | "absent";
export type RuleStatuses = Record<RuleKey, RuleStatus>;

/** Um trecho menor que isso, como "5" ou "30 meses", apareceria em quase qualquer contrato. */
const MIN_EXCERPT_CHARACTERS = 10;

function isInContract(text: string, excerpt: string | null): excerpt is string {
  if (excerpt === null || excerpt.replace(/\s/g, "").length < MIN_EXCERPT_CHARACTERS) return false;
  return findExcerpt(text, excerpt) !== null;
}

function moneyOf(rules: LeaseRules, key: RuleKey): number | null {
  if (key === "rentCents") return rules.rentCents.value;
  const penalty = rules.earlyExit.value;
  return key === "earlyExit" && penalty?.kind === "fixed" ? penalty.amountCents : null;
}

/** Confere cada regra lida com o contrato. Quem decide é o texto, não a leitura. */
export function checkRules(text: string, rules: LeaseRules): RuleStatuses {
  const statusOf = (key: RuleKey): RuleStatus => {
    const { value, excerpt }: Clause<unknown> = rules[key];
    const isQuoted = isInContract(text, excerpt);
    if (value === null) return isQuoted ? "not-computable" : "absent";
    if (!isQuoted) return "unproven";
    const money = moneyOf(rules, key);
    return money === null || moneyIn(excerpt ?? "").includes(money) ? "proven" : "unproven";
  };
  const keys = Object.keys(rules) as RuleKey[];
  return Object.fromEntries(keys.map((key) => [key, statusOf(key)])) as RuleStatuses;
}

/** Tira das contas toda regra sem comprovação que a pessoa ainda não confirmou. */
export function withholdUnproven(
  rules: LeaseRules,
  statuses: RuleStatuses,
  confirmed: ReadonlySet<RuleKey>,
): LeaseRules {
  const entries = (Object.keys(rules) as RuleKey[]).map((key) => {
    const isHeld = statuses[key] === "unproven" && !confirmed.has(key);
    return [key, isHeld ? { value: null, excerpt: null, number: null } : rules[key]];
  });
  return Object.fromEntries(entries) as LeaseRules;
}
