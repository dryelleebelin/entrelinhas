import type { IndexRate } from "@/domain/indexes/accumulated";
import { simulateAdjustment } from "@/domain/lease/adjustment";
import { exitDate } from "@/domain/lease/dates";
import { simulateExit, type ExitResult } from "@/domain/lease/exit";
import { simulateLate } from "@/domain/lease/late";
import { formatCents } from "@/domain/lease/money";
import { isUsable, type Blocked } from "@/domain/lease/simulation";
import { countOf, formatDay, formatMonth, formatPercent, listClauses } from "@/domain/lease/text";
import type { RuleStatuses } from "@/domain/lease/proof";
import type { LeaseRules, PriceIndex, RuleKey, Waiver } from "@/domain/lease/types";

export type Amount = { label: string; value: string };

export type AnswerView = {
  ok: true;
  headline: string;
  /** Onde a régua está, em palavras. */
  position: string;
  amounts: [Amount, Amount];
  suggestion: string;
  source: string;
  formula: string;
  formulaNote: string | null;
  /** De onde vem um dado que não está no contrato. */
  sourceNote: string | null;
  /** Regras que entram na conta: são elas que a pessoa confere. */
  usedRules: RuleKey[];
  /** Regras acesas no contrato, incluindo as que só dão contexto. */
  litRules: RuleKey[];
};

export type BlockedView = {
  ok: false;
  headline: string;
  /** Manchete para quando o contrato fala do assunto, mas a conta não sai. */
  incompleteHeadline: string;
  explanation: string;
  fields: RuleKey[];
};
export type QuestionView = AnswerView | BlockedView;

const RULE_NAMES: Record<RuleKey, string> = {
  termMonths: "o prazo do contrato",
  startDate: "a data de início",
  rentCents: "o valor do aluguel",
  dueDay: "o dia do vencimento",
  adjustment: "a regra de reajuste",
  late: "a multa e os juros por atraso",
  earlyExit: "a multa por sair antes",
  noticeDays: "o prazo de aviso",
};

const list = new Intl.ListFormat("pt-BR", { type: "conjunction" });

type BlockedTexts = { mainRule: RuleKey; absent: string; incomplete: string };

function describeBlocked({ reason, fields }: Blocked, texts: BlockedTexts): BlockedView {
  const onlyMainIsMissing = reason === "missing" && fields.length === 1 && fields[0] === texts.mainRule;
  const names = list.format(fields.map((field) => RULE_NAMES[field]));
  const problem = fields.length === 1 ? "este valor, que não permite" : "estes valores, que não permitem";
  return {
    ok: false,
    headline: onlyMainIsMissing ? texts.absent : texts.incomplete,
    incompleteHeadline: texts.incomplete,
    explanation:
      reason === "missing"
        ? `Falta encontrar no contrato: ${names}.`
        : `Confira ${problem} fazer a conta: ${names}.`,
    fields,
  };
}

const HELD_REASONS = [
  ["unproven", "A leitura não bate com o texto do contrato e ficou fora da conta"],
  ["not-computable", "O contrato trata disso, mas a leitura não chegou a um valor seguro"],
  ["absent", "Falta encontrar no contrato"],
] as const;

/** Uma regra retida não é uma regra ausente: a tela não pode dizer que o contrato é omisso. */
export function explainHeldRules(view: BlockedView, statuses: Partial<RuleStatuses>): BlockedView {
  const isHeld = view.fields.some((field) => ["unproven", "not-computable"].includes(statuses[field] ?? ""));
  if (!isHeld) return view;
  const sentences = HELD_REASONS.flatMap(([status, sentence]) => {
    const names = view.fields.filter((field) => statuses[field] === status).map((field) => RULE_NAMES[field]);
    return names.length === 0 ? [] : [`${sentence}: ${list.format(names)}.`];
  });
  return { ...view, headline: view.incompleteHeadline, explanation: sentences.join(" ") };
}

function whenLeaving(rules: LeaseRules, months: number): string {
  const start = rules.startDate.value;
  if (start === null || !isUsable(rules, "startDate")) {
    return `com ${countOf(months, "mês cumprido", "meses cumpridos")}`;
  }
  const date = exitDate(start, months);
  return start.endsWith("-01") ? `no fim de ${formatMonth(date)}` : `em ${formatDay(date)}`;
}

/** Palavras do contrato que tornam a multa cheia, para a pessoa pedir a troca exata. */
function fullPenaltyWording(rules: LeaseRules): string | null {
  const wording = /(?:qualquer que seja|independentemente d[eoa])[^.,;]*/i.exec(
    rules.earlyExit.excerpt ?? "",
  );
  return wording?.[0].trim() ?? null;
}

/** "aviso de 30 dias" */
const noticeOf = (days: number) => `aviso de ${countOf(days, "dia", "dias")}`;

function describeWaiver({ afterMonths, noticeDays }: Waiver, rules: LeaseRules): string {
  const promise = `Depois de ${countOf(afterMonths, "mês", "meses")}, a multa é zero`;
  if (noticeDays === null) return `${promise}.`;
  const inWriting = /por escrito/i.test(rules.earlyExit.excerpt ?? "") ? " por escrito" : "";
  return `${promise}, desde que você avise${inWriting} com ${countOf(noticeDays, "dia", "dias")} de antecedência.`;
}

/** O tempo da isenção já passou: a multa é zero, ou só depende do aviso. */
function describeWaived(result: ExitResult, waiver: Waiver, rules: LeaseRules, when: string) {
  const { noticeDays } = waiver;
  const charged = formatCents(result.contractCents);
  const hasNotice = noticeDays !== null;
  const proportional = `${hasNotice ? "Sem o aviso" : "Sem a isenção"}, a conta proporcional dá ${formatCents(result.proportionalCents)}.`;
  const amounts: [Amount, Amount] = [
    { label: hasNotice ? "Sem o aviso" : "Sem a isenção", value: charged },
    {
      label: hasNotice ? `Com ${noticeOf(noticeDays)}` : "O que o contrato cobra",
      value: formatCents(0),
    },
  ];
  return {
    headline: `Sair ${when}${hasNotice ? ", com aviso," : ""} não tem multa.`,
    amounts,
    suggestion: [describeWaiver(waiver, rules), ...(result.alreadyProportional ? [] : [proportional])].join(
      " ",
    ),
    formulaNote: hasNotice ? "se você não avisar" : "sem a isenção",
  };
}

export function describeExit(rules: LeaseRules, months: number): QuestionView {
  const result = simulateExit(rules, months);
  if (!result.ok) {
    return describeBlocked(result, {
      mainRule: "earlyExit",
      absent: "O contrato não diz quanto custa sair antes.",
      incomplete: "Ainda não dá para calcular a saída.",
    });
  }

  const wording = fullPenaltyWording(rules);
  const request = wording
    ? `peça para trocar “${wording}” por “proporcional ao tempo restante”`
    : "peça que a multa seja “proporcional ao tempo restante”";
  const difference = formatCents(result.contractCents - result.proportionalCents);
  const { waiver } = result;
  const advice = result.alreadyProportional
    ? "O contrato já calcula de forma proporcional."
    : `Antes de assinar, ${request}. Neste cenário, são ${difference} de diferença.`;
  const when = whenLeaving(rules, months);

  return {
    ok: true,
    headline: `Sair ${when} custa ${formatCents(result.proportionalCents)}.`,
    position: countOf(months, "mês cumprido", "meses cumpridos"),
    amounts: [
      { label: "O que o contrato cobra", value: formatCents(result.contractCents) },
      { label: "O que a lei permite", value: formatCents(result.proportionalCents) },
    ],
    suggestion: waiver ? `${advice} ${describeWaiver(waiver, rules)}` : advice,
    source: `Regra lida ${listClauses(result.clauses)}:`,
    formula: result.formula,
    formulaNote: result.alreadyProportional
      ? null
      : "É a conta adotada por este site, porque o art. 4º não traz a fórmula.",
    sourceNote: null,
    usedRules: result.usedRules,
    litRules: [...result.usedRules, "noticeDays"],
    ...(waiver && result.isWaived && describeWaived(result, waiver, rules, when)),
  };
}

export function describeLate(rules: LeaseRules, days: number): QuestionView {
  const result = simulateLate(rules, days);
  if (!result.ok) {
    return describeBlocked(result, {
      mainRule: "late",
      absent: "O contrato não diz quanto custa atrasar.",
      incomplete: "Ainda não dá para calcular o atraso.",
    });
  }

  const request = "Você pode pedir outro vencimento antes de assinar.";
  const position = countOf(days, "dia", "dias");
  return {
    ok: true,
    headline: `Pagar com ${position} de atraso acrescenta ${formatCents(result.extraCents)}.`,
    position,
    amounts: [
      { label: "Aluguel do mês", value: formatCents(result.rentCents) },
      { label: "Total com atraso", value: formatCents(result.totalCents) },
    ],
    suggestion: isUsable(rules, "dueDay")
      ? `O aluguel vence no dia ${rules.dueDay.value}. ${request}`
      : request,
    source: `Regra lida ${listClauses(result.clauses)}:`,
    formula: result.formula,
    formulaNote: null,
    sourceNote: null,
    usedRules: result.usedRules,
    litRules: result.usedRules,
  };
}

function describeRate(index: PriceIndex, rate: IndexRate | null): string | null {
  if (index === "other") return null;
  if (rate === null) return `Não conseguimos consultar o ${index} agora. Use a régua para testar um valor.`;
  return `O ${index} acumulado em 12 meses até ${formatMonth(rate.throughMonth)} é de ${formatPercent(rate.percent)}, segundo o Banco Central. Consulta em ${formatDay(rate.fetchedOn)}.`;
}

export function describeAdjustment(
  rules: LeaseRules,
  percent: number,
  rate: IndexRate | null = null,
): QuestionView {
  const result = simulateAdjustment(rules, percent);
  if (!result.ok) {
    return describeBlocked(result, {
      mainRule: "adjustment",
      absent: "O contrato não diz como o aluguel é reajustado.",
      incomplete: "Ainda não dá para calcular o reajuste.",
    });
  }

  const { rule } = result;
  const index = rule.index === "other" ? "índice" : rule.index;
  const cap = rule.capPercent === null ? null : formatPercent(rule.capPercent);
  const withCap = result.capped
    ? `O índice passou do teto, então o reajuste para em ${cap}.`
    : `O contrato limita cada reajuste a ${cap}.`;

  return {
    ok: true,
    headline: `Com ${index} de ${formatPercent(percent)}, o aluguel passa a ${formatCents(result.newRentCents)}.`,
    position: formatPercent(percent),
    amounts: [
      { label: "Aluguel hoje", value: formatCents(result.rentCents) },
      { label: "A mais em um ano", value: formatCents(result.extraPerYearCents) },
    ],
    suggestion:
      cap === null ? "A cláusula não limita o reajuste. Você pode pedir um teto, como 6% ao ano." : withCap,
    source: `Regra lida ${listClauses(result.clauses)}:`,
    formula: result.formula,
    formulaNote: result.firstDate === null ? null : `a partir de ${formatMonth(result.firstDate)}`,
    sourceNote: describeRate(rule.index, rate),
    usedRules: result.usedRules,
    litRules: result.usedRules,
  };
}

/** Quem conferiu o contrato: a pessoa na tela ou quem criou o link que ela abriu. */
export type Author = "você" | "quem salvou";

/** Diz na origem da conta quando um valor veio da pessoa, e não da leitura. */
export function creditPerson(
  view: QuestionView,
  corrected: readonly RuleKey[],
  author: Author,
): QuestionView {
  if (!view.ok || !view.usedRules.some((rule) => corrected.includes(rule))) return view;
  return { ...view, source: `${view.source.replace(/:$/, "")}, com valor informado por ${author}:` };
}
