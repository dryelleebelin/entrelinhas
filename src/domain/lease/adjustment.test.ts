import { describe, expect, test } from "vitest";
import { simulateAdjustment } from "./adjustment";
import { clause, referenceRules } from "./fixtures";

const withCap = (capPercent: number) => ({
  ...referenceRules,
  adjustment: clause({ index: "IPCA" as const, everyMonths: 12, capPercent }, "3"),
});

describe("simulateAdjustment", () => {
  test.each([
    [0, 240_000, 0],
    [4.5, 250_800, 129_600],
    [12, 268_800, 345_600],
  ])("com índice de %d%%, o aluguel passa a %i centavos", (percent, newRentCents, extraPerYearCents) => {
    expect(simulateAdjustment(referenceRules, percent)).toMatchObject({
      ok: true,
      newRentCents,
      extraPerYearCents,
      capped: false,
    });
  });

  test("respeita o teto do contrato", () => {
    expect(simulateAdjustment(withCap(6), 12)).toMatchObject({
      newRentCents: 254_400,
      appliedPercent: 6,
      capped: true,
      formula: "aluguel × (1 + 6%), que é o teto do contrato",
    });
  });

  test("índice igual ao teto não conta como limitado", () => {
    expect(simulateAdjustment(withCap(6), 6)).toMatchObject({ appliedPercent: 6, capped: false });
  });

  test("a diferença anual é a soma de doze boletos, já em centavos inteiros", () => {
    const rules = { ...referenceRules, rentCents: clause(123_456, "2") };
    expect(simulateAdjustment(rules, 4.82)).toMatchObject({
      newRentCents: 129_407,
      extraPerYearCents: 71_412,
    });
  });

  test("aceita índice negativo", () => {
    expect(simulateAdjustment(referenceRules, -1)).toMatchObject({
      newRentCents: 237_600,
      extraPerYearCents: -28_800,
    });
  });

  test("explica a conta, as cláusulas e quando o reajuste começa", () => {
    expect(simulateAdjustment(referenceRules, 4.5)).toMatchObject({
      formula: "aluguel × (1 + 4,5%)",
      clauses: ["2", "3"],
      usedRules: ["rentCents", "adjustment"],
      firstDate: "2027-03-01",
    });
  });

  test("sem data de início, calcula o valor e deixa a data em aberto", () => {
    const rules = { ...referenceRules, startDate: { value: null, excerpt: null, number: null } };
    expect(simulateAdjustment(rules, 4.5)).toMatchObject({ ok: true, firstDate: null });
  });
});
