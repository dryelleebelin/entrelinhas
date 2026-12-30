const decimal = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 6 });

export function formatNumber(value: number): string {
  return decimal.format(value);
}

export function formatPercent(value: number): string {
  return `${formatNumber(value)}%`;
}

export function countOf(value: number, one: string, many: string): string {
  return `${formatNumber(value)} ${value === 1 ? one : many}`;
}

const month = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });
const list = new Intl.ListFormat("pt-BR", { type: "conjunction" });
const asDate = (isoDate: string) => new Date(`${isoDate}T00:00:00Z`);

/** "novembro de 2026" */
export function formatMonth(isoDate: string): string {
  return month.format(asDate(isoDate));
}

/** "14 de dezembro de 2026", com "1º" no primeiro dia do mês. */
export function formatDay(isoDate: string): string {
  const day = asDate(isoDate).getUTCDate();
  return `${day === 1 ? "1º" : day} de ${formatMonth(isoDate)}`;
}

/** "das cláusulas 1, 2 e 5" */
export function listClauses(numbers: string[]): string {
  if (numbers.length === 0) return "do contrato";
  return `${numbers.length === 1 ? "da cláusula" : "das cláusulas"} ${list.format(numbers)}`;
}
