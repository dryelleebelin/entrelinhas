/** Uma regra lida do contrato. `null` quer dizer que ela não consta. */
export type Clause<T> = { value: T | null; excerpt: string | null; number: string | null };

/** A multa acaba depois de certo tempo. `noticeDays: null` quer dizer que não depende de aviso. */
export type Waiver = { afterMonths: number; noticeDays: number | null };

export type Penalty =
  | { kind: "rents"; rents: number; proportional: boolean; waiver?: Waiver }
  | { kind: "fixed"; amountCents: number; proportional: boolean; waiver?: Waiver };

export type PriceIndex = "IPCA" | "IGP-M" | "other";
export type Adjustment = { index: PriceIndex; everyMonths: number; capPercent: number | null };
export type LateFee = { finePercent: number; monthlyInterestPercent: number };

export type LeaseRules = {
  termMonths: Clause<number>;
  /** Data no formato AAAA-MM-DD. */
  startDate: Clause<string>;
  rentCents: Clause<number>;
  dueDay: Clause<number>;
  adjustment: Clause<Adjustment>;
  late: Clause<LateFee>;
  earlyExit: Clause<Penalty>;
  noticeDays: Clause<number>;
};

export type RuleKey = keyof LeaseRules;

/** Tipo do valor de cada regra, sem o `null` de "não consta". */
export type RuleValues = { [Key in RuleKey]: NonNullable<LeaseRules[Key]["value"]> };

/** Na ordem em que a pessoa confere. */
export const RULE_KEYS: readonly RuleKey[] = [
  "termMonths",
  "startDate",
  "rentCents",
  "dueDay",
  "adjustment",
  "late",
  "earlyExit",
  "noticeDays",
];
