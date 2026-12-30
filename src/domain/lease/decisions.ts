import type { RuleStatuses } from "./proof";
import { RULE_KEYS, type Clause, type LeaseRules, type RuleKey, type RuleValues } from "./types";

/** O que a pessoa decidiu sobre uma regra, depois de comparar com o texto. */
export type Decision<T> = { kind: "confirmed" } | { kind: "corrected"; value: T } | { kind: "absent" };
export type Decisions = { [Key in RuleKey]?: Decision<RuleValues[Key]> };

const ABSENT = { value: null, excerpt: null, number: null };

/** Junta a leitura com as decisões da pessoa. Regra sem comprovação só entra se ela confirmar. */
export function applyDecisions(
  read: LeaseRules,
  statuses: RuleStatuses,
  decisions: Decisions,
): { rules: LeaseRules; statuses: RuleStatuses } {
  const settle = (key: RuleKey): [Clause<unknown>, RuleStatuses[RuleKey]] => {
    const decision = decisions[key];
    if (decision?.kind === "absent") return [ABSENT, "absent"];
    // O número da cláusula continua valendo: a pessoa corrigiu o valor, não o lugar.
    if (decision?.kind === "corrected") return [{ ...read[key], value: decision.value }, "proven"];
    if (decision?.kind === "confirmed")
      return [read[key], read[key].value === null ? statuses[key] : "proven"];
    return [statuses[key] === "unproven" ? ABSENT : read[key], statuses[key]];
  };
  const settled = RULE_KEYS.map((key) => [key, ...settle(key)] as const);
  return {
    rules: Object.fromEntries(settled.map(([key, rule]) => [key, rule])) as LeaseRules,
    statuses: Object.fromEntries(settled.map(([key, , status]) => [key, status])) as RuleStatuses,
  };
}

/** Próxima regra sem decisão, a partir da atual. */
export function nextUndecided(decisions: Decisions, current: RuleKey): RuleKey | null {
  const position = RULE_KEYS.indexOf(current) + 1;
  const inOrder = [...RULE_KEYS.slice(position), ...RULE_KEYS.slice(0, position)];
  return inOrder.find((key) => decisions[key] === undefined) ?? null;
}
