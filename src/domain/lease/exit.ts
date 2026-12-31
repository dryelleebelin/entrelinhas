import { divideHalfUp, formatCents, SCALE, toScaled } from "./money";
import { clampWhole, clauseNumbers, readRules, type Simulation } from "./simulation";
import { countOf } from "./text";
import type { LeaseRules, Waiver } from "./types";

export type ExitResult = {
  /** O que o contrato manda pagar, sem contar a isenção. */
  contractCents: number;
  /** Multa × meses que faltam ÷ prazo. É o método do site para o art. 4º da Lei 8.245/1991. */
  proportionalCents: number;
  remainingMonths: number;
  alreadyProportional: boolean;
  /** Depois de quanto tempo o contrato deixa de cobrar a multa, se ele prevê isso. */
  waiver: Waiver | null;
  /** A pessoa já cumpriu o tempo da isenção. O aviso, quando exigido, ainda depende dela. */
  isWaived: boolean;
};

export function simulateExit(rules: LeaseRules, monthsCompleted: number): Simulation<ExitResult> {
  // Multa em valor fixo não depende do aluguel, então a falta dele não impede a conta.
  const usedRules =
    rules.earlyExit.value?.kind === "rents"
      ? (["termMonths", "rentCents", "earlyExit"] as const)
      : (["termMonths", "earlyExit"] as const);
  const read = readRules(rules, usedRules);
  if (!read.ok) return read;

  const { termMonths: term, rentCents, earlyExit: penalty } = read.values;
  const [scaledCents, label] =
    penalty.kind === "rents"
      ? [BigInt(rentCents) * toScaled(penalty.rents), countOf(penalty.rents, "aluguel", "aluguéis")]
      : [BigInt(penalty.amountCents) * SCALE, formatCents(penalty.amountCents)];

  const completed = clampWhole(monthsCompleted, 0, term);
  const remainingMonths = term - completed;
  const waiver = penalty.waiver ?? null;
  const proportionalCents = divideHalfUp(scaledCents * BigInt(remainingMonths), SCALE * BigInt(term));
  const fullCents = remainingMonths === 0 ? 0 : divideHalfUp(scaledCents, SCALE);

  return {
    ok: true,
    contractCents: penalty.proportional ? proportionalCents : fullCents,
    proportionalCents,
    remainingMonths,
    alreadyProportional: penalty.proportional,
    waiver,
    isWaived: waiver !== null && completed >= waiver.afterMonths,
    clauses: clauseNumbers(rules, usedRules),
    usedRules: [...usedRules],
    formula: `${label} × ${countOf(remainingMonths, "mês que falta", "meses que faltam")} ÷ ${term}`,
  };
}

export type ExitStep = {
  months: number;
  remainingMonths: number;
  /** Se a pessoa deu o aviso que dispensa a multa. `null` quando isso não muda a conta. */
  notice: "given" | "missing" | null;
  contractCents: number;
  proportionalCents: number;
};

export type ExitSteps = {
  /** Multa sem nenhum mês cumprido. */
  fullCents: number;
  /** Quanto a multa proporcional diminui a cada mês cumprido. */
  monthlyDropCents: number;
  isExactDrop: boolean;
  steps: ExitStep[];
};

const MILESTONES = [3, 6, 9, 12, 18, 24, 36, 48, 60];

/** A multa em alguns momentos do contrato, ou `null` se a conta não sai. */
export function listExitSteps(rules: LeaseRules): ExitSteps | null {
  const start = simulateExit(rules, 0);
  if (!start.ok) return null;
  const { waiver, contractCents: fullCents, remainingMonths: term } = start;
  const needsNotice = waiver !== null && waiver.noticeDays !== null;

  const months = [...new Set([...MILESTONES, ...(waiver ? [waiver.afterMonths] : [])])]
    .filter((month) => month < term)
    .sort((a, b) => a - b);
  const steps = months.flatMap((month): ExitStep[] => {
    const result = simulateExit(rules, month);
    if (!result.ok) return [];
    const { remainingMonths, contractCents, proportionalCents } = result;
    const charged = { months: month, remainingMonths, contractCents, proportionalCents };
    if (!result.isWaived) return [{ ...charged, notice: null }];
    const free = { ...charged, contractCents: 0, proportionalCents: 0 };
    const isFirst = month === waiver?.afterMonths;
    // Depois da isenção o valor com aviso é sempre zero: basta dizer uma vez.
    if (!needsNotice) return isFirst ? [{ ...free, notice: null }] : [];
    const unnoticed: ExitStep = { ...charged, notice: "missing" };
    return isFirst ? [{ ...free, notice: "given" }, unnoticed] : [unnoticed];
  });
  if (steps.length === 0) return null;

  return {
    fullCents,
    monthlyDropCents: divideHalfUp(BigInt(fullCents), BigInt(term)),
    isExactDrop: fullCents % term === 0,
    steps,
  };
}
