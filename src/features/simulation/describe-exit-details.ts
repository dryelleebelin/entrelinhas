import { listExitSteps, type ExitStep } from "@/domain/lease/exit";
import { formatCents } from "@/domain/lease/money";
import { countOf } from "@/domain/lease/text";
import type { LeaseRules } from "@/domain/lease/types";

export type ExitDetailsView = {
  intro: string;
  amountLabels: string[];
  rows: { when: string; remaining: string; amounts: string[] }[];
};

const NOTICES = { given: ", com aviso", missing: ", sem aviso" };
const inMonths = (months: number) => countOf(months, "mês", "meses");

/** A multa em alguns momentos do contrato, ou `null` se a conta não sai. */
export function describeExitDetails(rules: LeaseRules): ExitDetailsView | null {
  const summary = listExitSteps(rules);
  const penalty = rules.earlyExit.value;
  if (summary === null || penalty === null) return null;

  const rents = penalty.kind === "rents" ? ` (${countOf(penalty.rents, "aluguel", "aluguéis")})` : "";
  const full = `${formatCents(summary.fullCents)}${rents}`;
  const drop = `diminui ${summary.isExactDrop ? "" : "cerca de "}${formatCents(summary.monthlyDropCents)} a cada mês cumprido`;
  const amountsOf = ({ contractCents, proportionalCents }: ExitStep) =>
    (penalty.proportional ? [contractCents] : [contractCents, proportionalCents]).map(formatCents);

  return {
    intro: penalty.proportional
      ? `Você pode pagar até ${full}, e esse valor ${drop}.`
      : `O contrato cobra ${full} em qualquer mês. Na conta proporcional, esse valor ${drop}.`,
    amountLabels: penalty.proportional ? ["Multa"] : ["No contrato", "Proporcional"],
    rows: summary.steps.map((step) => ({
      when: `${inMonths(step.months)}${step.notice === null ? "" : NOTICES[step.notice]}`,
      remaining: inMonths(step.remainingMonths),
      amounts: amountsOf(step),
    })),
  };
}
