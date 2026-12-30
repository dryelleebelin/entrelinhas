import { isDeepStrictEqual } from "node:util";
import type { Clause, RuleKey } from "../src/domain/lease/types";

export type Expected = { value: unknown; clause: string | null; why?: string };
// `why` diz por que não há valor: "absent" se a regra não existe, ou o motivo de não caber na conta.
/** `left`: o leitor não deu valor e a pessoa preenche. `wrong`: deu um valor errado, sem avisar. */
export type Outcome = "right" | "left" | "wrong";
export type Comparison = { outcome: Outcome; isMoney: boolean; sameClause: boolean | null };

/** Juros por dia viram juros por mês em ponto flutuante, então a comparação tolera o resto. */
const rounded = (value: unknown): unknown =>
  JSON.parse(JSON.stringify(value), (_key, item: unknown) =>
    typeof item === "number" ? Number(item.toFixed(4)) : item,
  );

const topClause = (number: string | null) => number?.split(".")[0] ?? null;

export function compareRule(rule: RuleKey, read: Clause<unknown>, expected: Expected): Comparison {
  const penalty = read.value as { kind?: string } | null;
  const isMoney = rule === "rentCents" || (rule === "earlyExit" && penalty?.kind === "fixed");
  if (read.value !== null) {
    const isRight = isDeepStrictEqual(rounded(read.value), rounded(expected.value));
    const sameClause = isRight ? topClause(read.number) === topClause(expected.clause) : null;
    return { outcome: isRight ? "right" : "wrong", isMoney, sameClause };
  }
  // Sem valor dos dois lados, ainda importa se a cláusula existe: "não consta" seria mentira.
  const sameAbsence = (read.excerpt === null) === (expected.why === undefined || expected.why === "absent");
  return {
    outcome: expected.value === null && sameAbsence ? "right" : "left",
    isMoney,
    sameClause: null,
  };
}

export function summarize(results: Comparison[]) {
  const count = (matches: (result: Comparison) => boolean) => results.filter(matches).length;
  return {
    right: count(({ outcome }) => outcome === "right"),
    left: count(({ outcome }) => outcome === "left"),
    wrong: count(({ outcome }) => outcome === "wrong"),
    wrongMoney: count(({ outcome, isMoney }) => outcome === "wrong" && isMoney),
    located: count(({ sameClause }) => sameClause !== null),
    rightClause: count(({ sameClause }) => sameClause === true),
  };
}
