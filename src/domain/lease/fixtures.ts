import type { Clause, LeaseRules } from "./types";

export function clause<T>(value: T, number: string): Clause<T> {
  return { value, number, excerpt: `Trecho da cláusula ${number}` };
}

export const absent = { value: null, excerpt: null, number: null } as const;

/** O contrato da tabela de valores da especificação. */
export const referenceRules: LeaseRules = {
  termMonths: clause(30, "1"),
  startDate: clause("2026-03-01", "1"),
  rentCents: clause(240_000, "2"),
  dueDay: clause(5, "2"),
  adjustment: clause({ index: "IPCA", everyMonths: 12, capPercent: null }, "3"),
  late: clause({ finePercent: 10, monthlyInterestPercent: 1 }, "4"),
  earlyExit: clause({ kind: "rents", rents: 3, proportional: false }, "5"),
  noticeDays: clause(30, "6"),
};
