import { findExcerpt } from "../text/excerpts";
import { maskPersonalData, type MaskedText } from "../text/mask";
import { applyDecisions, type Decisions } from "./decisions";
import { checkRules, type RuleStatus, type RuleStatuses } from "./proof";
import { RULE_KEYS, type Clause, type LeaseRules, type RuleKey } from "./types";

/** O que vai para o link privado: a conta como a pessoa deixou, com o texto mascarado. */
export type SharedAnalysis = {
  text: string;
  rules: LeaseRules;
  statuses: RuleStatuses;
  confirmed: RuleKey[];
  corrected: RuleKey[];
};

const mapRules = <T>(settle: (key: RuleKey) => T) =>
  Object.fromEntries(RULE_KEYS.map((key) => [key, settle(key)]));

/** Mascara o texto e os trechos das regras. Um trecho que não sobra igual no texto fica de fora. */
export function prepareSharedAnalysis(analysis: SharedAnalysis): {
  analysis: SharedAnalysis;
  found: MaskedText["found"];
} {
  const { text, found } = maskPersonalData(analysis.text);
  const rules = mapRules((key): Clause<unknown> => {
    const rule = analysis.rules[key];
    const excerpt = rule.excerpt === null ? null : maskPersonalData(rule.excerpt).text;
    return { ...rule, excerpt: excerpt !== null && findExcerpt(text, excerpt) ? excerpt : null };
  }) as LeaseRules;
  return { analysis: { ...analysis, text, rules }, found };
}

/** Confere tudo de novo ao abrir: só entra na conta o que o texto comprova ou a pessoa decidiu. */
export function openSharedAnalysis(analysis: SharedAnalysis): {
  rules: LeaseRules;
  statuses: RuleStatuses;
} {
  const { text, rules: saved, confirmed, corrected } = analysis;
  const decisions = Object.fromEntries(
    [...confirmed, ...corrected].map((key) => [key, { kind: "confirmed" }]),
  ) as Decisions;
  const { rules, statuses } = applyDecisions(saved, checkRules(text, saved), decisions);
  // Uma regra que ficou retida não pode voltar como se o contrato fosse omisso.
  const statusOf = (key: RuleKey): RuleStatus =>
    saved[key].value === null && analysis.statuses[key] !== "proven" ? analysis.statuses[key] : statuses[key];
  return { rules, statuses: mapRules(statusOf) as RuleStatuses };
}
