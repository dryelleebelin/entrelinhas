const pad = (value: number, length: number) => String(value).padStart(length, "0");

function toIso(date: Date): string {
  return `${pad(date.getUTCFullYear(), 4)}-${pad(date.getUTCMonth() + 1, 2)}-${pad(date.getUTCDate(), 2)}`;
}

/** `true` só para datas que existem: 2026-02-31 seria aceita pelo `Date` como 3 de março. */
export function isIsoDate(value: string): boolean {
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && toIso(date) === value;
}

/** Soma meses a uma data AAAA-MM-DD. Se o mês de destino for mais curto, usa o último dia dele. */
export function addMonths(isoDate: string, months: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(day, lastDay));
  return toIso(date);
}

/** Último dia do contrato quando a pessoa sai depois de cumprir `monthsCompleted` meses. */
export function exitDate(startDate: string, monthsCompleted: number): string {
  const date = new Date(`${addMonths(startDate, monthsCompleted)}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - 1);
  return toIso(date);
}

/**
 * Meses inteiros entre as datas de início e fim escritas no contrato, ou `null` se sobram dias.
 * O fim pode ser o último dia do prazo ou o dia em que ele se completa.
 */
export function monthsBetween(startDate: string, endDate: string): number | null {
  const [start, end] = [new Date(`${startDate}T00:00:00Z`), new Date(`${endDate}T00:00:00Z`)];
  const estimate =
    (end.getUTCFullYear() - start.getUTCFullYear()) * 12 + end.getUTCMonth() - start.getUTCMonth();
  const months = [estimate, estimate + 1].find(
    (count) => count > 0 && [exitDate(startDate, count), addMonths(startDate, count)].includes(endDate),
  );
  return months ?? null;
}
