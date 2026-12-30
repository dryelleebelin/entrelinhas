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
