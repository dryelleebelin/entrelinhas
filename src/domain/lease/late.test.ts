import { describe, expect, test } from "vitest";
import { clause, referenceRules } from "./fixtures";
import { simulateLate } from "./late";

describe("simulateLate", () => {
  test.each([
    [1, 24_080, 264_080],
    [12, 24_960, 264_960],
    [60, 28_800, 268_800],
  ])("com %i dias de atraso, acrescenta %i centavos", (days, extraCents, totalCents) => {
    expect(simulateLate(referenceRules, days)).toMatchObject({ ok: true, extraCents, totalCents });
  });

  test("sem atraso não há acréscimo", () => {
    expect(simulateLate(referenceRules, 0)).toMatchObject({ extraCents: 0, totalCents: 240_000 });
  });

  test("soma multa e juros antes de arredondar", () => {
    // 1,25 de multa + 0,25 de juros = 1,50 centavo, que vira 2. Arredondar cada parte daria 1.
    const rules = {
      ...referenceRules,
      rentCents: clause(125, "2"),
      late: clause({ finePercent: 1, monthlyInterestPercent: 6 }, "4"),
    };
    expect(simulateLate(rules, 1)).toMatchObject({ extraCents: 2 });
  });

  test.each([
    [1, "10% + 1% ao mês ÷ 30 × 1 dia"],
    [12, "10% + 1% ao mês ÷ 30 × 12 dias"],
  ])("explica a conta de %i dia(s) e as cláusulas usadas", (days, formula) => {
    expect(simulateLate(referenceRules, days)).toMatchObject({
      formula,
      clauses: ["2", "4"],
      usedRules: ["rentCents", "late"],
    });
  });

  test("escreve percentual quebrado com vírgula", () => {
    const rules = { ...referenceRules, late: clause({ finePercent: 2.5, monthlyInterestPercent: 0.5 }, "4") };
    expect(simulateLate(rules, 2)).toMatchObject({ formula: "2,5% + 0,5% ao mês ÷ 30 × 2 dias" });
  });
});
