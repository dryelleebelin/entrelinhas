export type MonthlyRate = {
  /** Primeiro dia do mês, AAAA-MM-DD. */
  month: string;
  percent: number;
};

export type AccumulatedRate = { percent: number; throughMonth: string };

/** Acumulado e o dia em que o Banco Central foi consultado (AAAA-MM-DD). */
export type IndexRate = AccumulatedRate & { fetchedOn: string };

const monthNumber = (month: string) => Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7));

/** Acumulado dos 12 meses mais recentes, com duas casas, ou `null` se faltar algum mês. */
export function accumulatedOver12Months(rates: MonthlyRate[]): AccumulatedRate | null {
  const recent = [...rates].sort((a, b) => a.month.localeCompare(b.month)).slice(-12);
  const first = recent[0];
  const last = recent.at(-1);
  if (recent.length < 12 || !first || !last || monthNumber(last.month) - monthNumber(first.month) !== 11) {
    return null;
  }
  const factor = recent.reduce((total, { percent }) => total * (1 + percent / 100), 1);
  return { percent: Math.round((factor - 1) * 10_000) / 100, throughMonth: last.month };
}

/** Último acumulado dos índices que o site consulta. `null` quando não foi possível consultar. */
export type PublishedRates = { IPCA: IndexRate | null; "IGP-M": IndexRate | null };

export function rateFor(
  rates: PublishedRates,
  index: "IPCA" | "IGP-M" | "other" | undefined,
): IndexRate | null {
  return index === undefined || index === "other" ? null : rates[index];
}
