import type { IndexRate } from "@/domain/indexes/accumulated";
import type { RuleStatuses } from "@/domain/lease/proof";
import { isUsable } from "@/domain/lease/simulation";
import { formatPercent } from "@/domain/lease/text";
import type { LeaseRules, RuleKey } from "@/domain/lease/types";
import {
  creditPerson,
  describeAdjustment,
  describeExit,
  describeLate,
  explainHeldRules,
  type Author,
  type QuestionView,
} from "./describe";

export type QuestionKey = "exit" | "late" | "adjustment";
export type RangeSettings = {
  label: string;
  min: number;
  max: number;
  step: number;
  /** Quanto cada seta do teclado anda. */
  keyStep: number;
  minLabel: string;
  maxLabel: string;
};

export const QUESTIONS: QuestionKey[] = ["exit", "late", "adjustment"];

export function questionTitle(question: QuestionKey, rules: LeaseRules): string {
  if (question === "exit") return "E se eu sair antes?";
  if (question === "late") return "E se eu atrasar?";
  const index = rules.adjustment.value?.index;
  return index === undefined || index === "other" ? "E se o aluguel subir?" : `E se o ${index} subir?`;
}

export function rangeFor(question: QuestionKey, rules: LeaseRules, rate: IndexRate | null): RangeSettings {
  if (question === "late") {
    return {
      label: "Dias de atraso",
      min: 1,
      max: 60,
      step: 1,
      keyStep: 1,
      minLabel: "1 dia",
      maxLabel: "60 dias",
    };
  }
  if (question === "adjustment") {
    const min = Math.min(0, Math.floor(rate?.percent ?? 0));
    const max = Math.max(12, Math.ceil(rate?.percent ?? 0));
    return {
      label: "Variação do índice em 12 meses",
      min,
      max,
      step: 0.01,
      keyStep: 0.1,
      minLabel: formatPercent(min),
      maxLabel: formatPercent(max),
    };
  }
  const term = isUsable(rules, "termMonths") ? (rules.termMonths.value ?? 1) : 1;
  return {
    label: "Meses cumpridos antes de sair",
    min: 1,
    max: Math.max(1, term - 1),
    step: 1,
    keyStep: 1,
    minLabel: "1º mês",
    maxLabel: "Fim do contrato",
  };
}

export function initialValues(rules: LeaseRules, rate: IndexRate | null): Record<QuestionKey, number> {
  return {
    exit: Math.min(9, rangeFor("exit", rules, rate).max),
    late: 12,
    adjustment: rate?.percent ?? 4.5,
  };
}

/** Próximo múltiplo do passo: a partir de 4,82, a seta vai para 4,9 ou 4,8. */
export function nextKeyboardValue(value: number, direction: 1 | -1, keyStep: number): number {
  const position = Number((value / keyStep).toFixed(6));
  const next = direction === 1 ? Math.floor(position) + 1 : Math.ceil(position) - 1;
  return Number((next * keyStep).toFixed(6));
}

export function describeQuestion(
  question: QuestionKey,
  rules: LeaseRules,
  value: number,
  rate: IndexRate | null,
  statuses: Partial<RuleStatuses> = {},
  corrected: readonly RuleKey[] = [],
  author: Author = "você",
): QuestionView {
  const view =
    question === "exit"
      ? describeExit(rules, value)
      : question === "late"
        ? describeLate(rules, value)
        : describeAdjustment(rules, value, rate);
  return view.ok ? creditPerson(view, corrected, author) : explainHeldRules(view, statuses);
}
