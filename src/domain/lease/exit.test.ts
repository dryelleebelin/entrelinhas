import { describe, expect, test } from "vitest";
import { simulateExit } from "./exit";
import { clause, referenceRules } from "./fixtures";

describe("simulateExit", () => {
  test.each([
    [1, 696_000],
    [9, 504_000],
    [29, 24_000],
    [30, 0],
  ])("com %i meses cumpridos, a multa proporcional é %i centavos", (months, proportionalCents) => {
    expect(simulateExit(referenceRules, months)).toMatchObject({ ok: true, proportionalCents });
  });

  test("o contrato cobra a multa cheia enquanto houver prazo", () => {
    expect(simulateExit(referenceRules, 1)).toMatchObject({ contractCents: 720_000 });
    expect(simulateExit(referenceRules, 29)).toMatchObject({ contractCents: 720_000 });
  });

  test("no fim do prazo não há saída antecipada, então o contrato não cobra multa", () => {
    expect(simulateExit(referenceRules, 30)).toMatchObject({ contractCents: 0, remainingMonths: 0 });
  });

  test("contrato que já prevê multa proporcional cobra o mesmo valor", () => {
    const rules = {
      ...referenceRules,
      earlyExit: clause({ kind: "rents" as const, rents: 3, proportional: true }, "5"),
    };
    expect(simulateExit(rules, 9)).toMatchObject({ contractCents: 504_000, proportionalCents: 504_000 });
  });

  test("multa em valor fixo não usa o aluguel", () => {
    const rules = {
      ...referenceRules,
      rentCents: { value: null, excerpt: null, number: null },
      earlyExit: clause({ kind: "fixed" as const, amountCents: 500_000, proportional: false }, "9"),
    };
    expect(simulateExit(rules, 10)).toMatchObject({
      ok: true,
      contractCents: 500_000,
      proportionalCents: 333_333,
      clauses: ["1", "9"],
    });
  });

  test("arredonda uma única vez, com meio centavo para cima", () => {
    const rules = {
      ...referenceRules,
      termMonths: clause(2, "1"),
      earlyExit: clause({ kind: "fixed" as const, amountCents: 101, proportional: false }, "5"),
    };
    expect(simulateExit(rules, 1)).toMatchObject({ proportionalCents: 51 });
  });

  test("aceita multa com fração de aluguel sem erro de ponto flutuante", () => {
    const rules = {
      ...referenceRules,
      rentCents: clause(123_457, "2"),
      earlyExit: clause({ kind: "rents" as const, rents: 1.1, proportional: false }, "5"),
    };
    expect(simulateExit(rules, 9)).toMatchObject({ contractCents: 135_803, proportionalCents: 95_062 });
  });

  test("informa as cláusulas que entraram na conta, sem repetir", () => {
    expect(simulateExit(referenceRules, 9)).toMatchObject({
      clauses: ["1", "2", "5"],
      usedRules: ["termMonths", "rentCents", "earlyExit"],
    });
  });

  test.each([
    [9, "3 aluguéis × 21 meses que faltam ÷ 30"],
    [29, "3 aluguéis × 1 mês que falta ÷ 30"],
  ])("escreve a fórmula com singular e plural corretos no mês %i", (months, formula) => {
    expect(simulateExit(referenceRules, months)).toMatchObject({ formula });
  });

  test("escreve a fórmula da multa fixa em reais", () => {
    const rules = {
      ...referenceRules,
      earlyExit: clause({ kind: "fixed" as const, amountCents: 500_000, proportional: false }, "5"),
    };
    expect(simulateExit(rules, 10)).toMatchObject({ formula: "R$\u00a05.000,00 × 20 meses que faltam ÷ 30" });
  });
});
