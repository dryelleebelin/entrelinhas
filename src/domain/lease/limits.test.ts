import { describe, expect, test } from "vitest";
import { simulateAdjustment } from "./adjustment";
import { simulateExit } from "./exit";
import { absent, clause, referenceRules } from "./fixtures";
import { simulateLate } from "./late";
import { isUsable } from "./simulation";
import type { LeaseRules } from "./types";

const fixedPenalty = clause({ kind: "fixed" as const, amountCents: 500_000, proportional: false }, "5");
const exit = (change: Partial<LeaseRules>, months = 9) =>
  simulateExit({ ...referenceRules, ...change }, months);
const late = (change: Partial<LeaseRules>, days = 12) => simulateLate({ ...referenceRules, ...change }, days);
const adjustment = (change: Partial<LeaseRules>) => simulateAdjustment({ ...referenceRules, ...change }, 4.5);
const missing = (...fields: string[]) => ({ ok: false, reason: "missing", fields });
const invalid = (...fields: string[]) => ({ ok: false, reason: "invalid", fields });

describe("regra que não consta", () => {
  test("a saída diz exatamente o que faltou", () => {
    expect(exit({ earlyExit: absent })).toEqual(missing("earlyExit"));
    expect(exit({ termMonths: absent })).toEqual(missing("termMonths"));
    expect(exit({ rentCents: absent })).toEqual(missing("rentCents"));
    expect(exit({ termMonths: absent, earlyExit: absent })).toEqual(missing("termMonths", "earlyExit"));
  });

  test("o aluguel só faz falta na saída quando a multa é em aluguéis", () => {
    expect(exit({ rentCents: absent, earlyExit: fixedPenalty })).toMatchObject({ ok: true });
  });

  test("o atraso diz exatamente o que faltou", () => {
    expect(late({ late: absent })).toEqual(missing("late"));
    expect(late({ late: absent, rentCents: absent })).toEqual(missing("rentCents", "late"));
  });

  test("o reajuste diz exatamente o que faltou", () => {
    expect(adjustment({ adjustment: absent })).toEqual(missing("adjustment"));
    expect(adjustment({ adjustment: absent, rentCents: absent })).toEqual(missing("rentCents", "adjustment"));
  });
});

describe("valor que não permite calcular", () => {
  test.each([0, -1, 30.5, Number.NaN])("prazo de %d meses", (months) => {
    expect(exit({ termMonths: clause(months, "1") })).toEqual(invalid("termMonths"));
  });

  test.each([0, -100, 10.5])("aluguel de %d centavos", (cents) => {
    const rentCents = clause(cents, "2");
    expect(exit({ rentCents })).toEqual(invalid("rentCents"));
    expect(late({ rentCents })).toEqual(invalid("rentCents"));
    expect(adjustment({ rentCents })).toEqual(invalid("rentCents"));
  });

  test("multa, juros, teto ou intervalo negativos", () => {
    expect(exit({ earlyExit: clause({ kind: "rents", rents: -1, proportional: false }, "5") })).toEqual(
      invalid("earlyExit"),
    );
    expect(exit({ earlyExit: clause({ kind: "fixed", amountCents: -1, proportional: false }, "5") })).toEqual(
      invalid("earlyExit"),
    );
    expect(late({ late: clause({ finePercent: -1, monthlyInterestPercent: 1 }, "4") })).toEqual(
      invalid("late"),
    );
    expect(late({ late: clause({ finePercent: 1, monthlyInterestPercent: -1 }, "4") })).toEqual(
      invalid("late"),
    );
    expect(
      adjustment({ adjustment: clause({ index: "IPCA", everyMonths: 0, capPercent: null }, "3") }),
    ).toEqual(invalid("adjustment"));
    expect(
      adjustment({ adjustment: clause({ index: "IPCA", everyMonths: 12, capPercent: -1 }, "3") }),
    ).toEqual(invalid("adjustment"));
  });
});

describe("entrada fora do intervalo", () => {
  test("mês maior que o prazo equivale ao fim do contrato", () => {
    expect(exit({}, 45)).toMatchObject({ contractCents: 0, proportionalCents: 0, remainingMonths: 0 });
  });

  test("mês negativo equivale a não ter cumprido nenhum", () => {
    expect(exit({}, -3)).toMatchObject({ proportionalCents: 720_000, remainingMonths: 30 });
  });

  test("dias negativos equivalem a pagar em dia", () => {
    expect(late({}, -5)).toMatchObject({ extraCents: 0, totalCents: 240_000 });
  });
});

test("cláusula sem número entra na conta, mas não na lista de números", () => {
  const rentCents = { value: 240_000, excerpt: "O aluguel é de R$ 2.400,00", number: null };
  expect(late({ rentCents })).toMatchObject({ ok: true, clauses: ["4"], usedRules: ["rentCents", "late"] });
});

test.each(["2026-02-31", "31/08/2026", ""])(
  "data de início inválida (%s) não gera data de reajuste",
  (date) => {
    expect(adjustment({ startDate: clause(date, "1") })).toMatchObject({ ok: true, firstDate: null });
  },
);

test("dia de vencimento e aviso são validados como as outras regras", () => {
  const rules = { ...referenceRules, dueDay: clause(32, "2"), noticeDays: clause(-1, "6") };
  expect(isUsable(referenceRules, "dueDay")).toBe(true);
  expect(isUsable(referenceRules, "noticeDays")).toBe(true);
  expect(isUsable(rules, "dueDay")).toBe(false);
  expect(isUsable(rules, "noticeDays")).toBe(false);
});

test("as cláusulas são citadas na ordem do contrato, não na ordem da conta", () => {
  const rules = { termMonths: clause(36, "10"), rentCents: clause(100_000, "4"), earlyExit: fixedPenalty };
  expect(exit(rules)).toMatchObject({ clauses: ["5", "10"] });
});
