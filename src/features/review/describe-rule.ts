import type { Decision } from "@/domain/lease/decisions";
import { formatCents } from "@/domain/lease/money";
import type { RuleStatus } from "@/domain/lease/proof";
import { countOf, formatDay, formatPercent } from "@/domain/lease/text";
import type { Clause, RuleKey, RuleValues } from "@/domain/lease/types";

export const RULE_TITLES: Record<RuleKey, string> = {
  termMonths: "Prazo",
  startDate: "Início",
  rentCents: "Aluguel",
  dueDay: "Vencimento",
  adjustment: "Reajuste",
  late: "Atraso",
  earlyExit: "Saída antecipada",
  noticeDays: "Aviso de saída",
};

const inWords: { [Key in RuleKey]: (value: RuleValues[Key]) => string } = {
  termMonths: (months) => countOf(months, "mês", "meses"),
  startDate: formatDay,
  rentCents: (cents) => `${formatCents(cents)} por mês`,
  dueDay: (day) => `Todo dia ${day}`,
  adjustment: ({ index, everyMonths, capPercent }) => {
    const interval =
      everyMonths === 12 ? "uma vez por ano" : `a cada ${countOf(everyMonths, "mês", "meses")}`;
    const cap = capPercent === null ? "sem teto" : `com teto de ${formatPercent(capPercent)}`;
    return `${index === "other" ? "Outro índice" : index}, ${interval}, ${cap}`;
  },
  late: ({ finePercent, monthlyInterestPercent }) => {
    const fine = `Multa de ${formatPercent(finePercent)}`;
    if (monthlyInterestPercent === 0) return `${fine}, sem juros`;
    return `${fine} e juros de ${formatPercent(monthlyInterestPercent)} ao mês`;
  },
  earlyExit: (penalty) => {
    const amount =
      penalty.kind === "rents"
        ? countOf(penalty.rents, "aluguel", "aluguéis")
        : formatCents(penalty.amountCents);
    const terms = `${amount}, ${penalty.proportional ? "com" : "sem"} desconto pelo tempo`;
    if (!penalty.waiver) return terms;
    const { afterMonths, noticeDays } = penalty.waiver;
    const notice = noticeDays === null ? "" : ` com aviso de ${countOf(noticeDays, "dia", "dias")}`;
    return `${terms}, sem multa após ${countOf(afterMonths, "mês", "meses")}${notice}`;
  },
  noticeDays: (days) => `${countOf(days, "dia", "dias")} antes`,
};

export type RuleView = { value: string; state: string; isDecided: boolean };

export function describeRule<Key extends RuleKey>(
  key: Key,
  read: Clause<RuleValues[Key]>,
  status: RuleStatus,
  decision: Decision<RuleValues[Key]> | undefined,
): RuleView {
  const isDecided = decision !== undefined;
  if (decision?.kind === "absent") return { value: "Não consta", state: "Conferida", isDecided };
  if (decision?.kind === "corrected") {
    const state = read.value === null ? "Preenchida" : "Corrigida";
    return { value: inWords[key](decision.value), state, isDecided };
  }
  if (read.value === null) {
    const value = status === "not-computable" ? "Sem valor seguro" : "Não encontramos";
    return { value, state: "A preencher", isDecided };
  }
  return { value: inWords[key](read.value), state: isDecided ? "Conferida" : "A conferir", isDecided };
}
