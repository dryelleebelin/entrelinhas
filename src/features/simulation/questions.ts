import { isUsable } from "@/domain/lease/simulation";
import type { LeaseRules } from "@/domain/lease/types";
import { describeAdjustment, describeExit, describeLate, type QuestionView } from "./describe";

export type QuestionKey = "exit" | "late" | "adjustment";
export type RangeSettings = {
  label: string;
  min: number;
  max: number;
  step: number;
  minLabel: string;
  maxLabel: string;
};

export const QUESTIONS: QuestionKey[] = ["exit", "late", "adjustment"];

export const INITIAL_VALUES: Record<QuestionKey, number> = { exit: 9, late: 12, adjustment: 4.5 };

export function questionTitle(question: QuestionKey, rules: LeaseRules): string {
  if (question === "exit") return "E se eu sair antes?";
  if (question === "late") return "E se eu atrasar?";
  const index = rules.adjustment.value?.index;
  return index === undefined || index === "other" ? "E se o aluguel subir?" : `E se o ${index} subir?`;
}

export function rangeFor(question: QuestionKey, rules: LeaseRules): RangeSettings {
  if (question === "late") {
    return { label: "Dias de atraso", min: 1, max: 60, step: 1, minLabel: "1 dia", maxLabel: "60 dias" };
  }
  if (question === "adjustment") {
    return {
      label: "Variação do índice em 12 meses",
      min: 0,
      max: 12,
      step: 0.1,
      minLabel: "0%",
      maxLabel: "12%",
    };
  }
  const term = isUsable(rules, "termMonths") ? (rules.termMonths.value ?? 1) : 1;
  return {
    label: "Meses cumpridos antes de sair",
    min: 1,
    max: Math.max(1, term - 1),
    step: 1,
    minLabel: "1º mês",
    maxLabel: "Fim do contrato",
  };
}

export function describeQuestion(question: QuestionKey, rules: LeaseRules, value: number): QuestionView {
  if (question === "exit") return describeExit(rules, value);
  if (question === "late") return describeLate(rules, value);
  return describeAdjustment(rules, value);
}
