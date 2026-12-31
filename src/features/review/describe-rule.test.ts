import { expect, test } from "vitest";
import { absent, clause, referenceRules } from "@/domain/lease/fixtures";
import { describeRule } from "./describe-rule";

test("mostra cada valor em palavras de contrato", () => {
  const values = (Object.keys(referenceRules) as (keyof typeof referenceRules)[]).map(
    (key) => describeRule(key, referenceRules[key], "proven", undefined).value,
  );
  expect(values).toEqual([
    "30 meses",
    "1º de março de 2026",
    "R$\u00a02.400,00 por mês",
    "Todo dia 5",
    "IPCA, uma vez por ano, sem teto",
    "Multa de 10% e juros de 1% ao mês",
    "3 aluguéis, sem desconto pelo tempo",
    "30 dias antes",
  ]);
});

test("outras formas do mesmo valor", () => {
  const adjustment = clause({ index: "other", everyMonths: 6, capPercent: 5 } as const, "3");
  expect(describeRule("adjustment", adjustment, "proven", undefined).value).toBe(
    "Outro índice, a cada 6 meses, com teto de 5%",
  );
  const late = clause({ finePercent: 10, monthlyInterestPercent: 0 }, "4");
  expect(describeRule("late", late, "proven", undefined).value).toBe("Multa de 10%, sem juros");
  const fixed = clause({ kind: "fixed", amountCents: 600_000, proportional: true } as const, "5");
  expect(describeRule("earlyExit", fixed, "proven", undefined).value).toBe(
    "R$\u00a06.000,00, com desconto pelo tempo",
  );
  const waived = (noticeDays: number | null) =>
    clause(
      { kind: "rents", rents: 3, proportional: true, waiver: { afterMonths: 12, noticeDays } } as const,
      "9.1",
    );
  expect(describeRule("earlyExit", waived(30), "proven", undefined).value).toBe(
    "3 aluguéis, com desconto pelo tempo, sem multa após 12 meses com aviso de 30 dias",
  );
  expect(describeRule("earlyExit", waived(null), "proven", undefined).value).toBe(
    "3 aluguéis, com desconto pelo tempo, sem multa após 12 meses",
  );
});

test("diz o estado da regra sem depender da cor", () => {
  const read = referenceRules.termMonths;
  const state = (
    ...args: [
      Parameters<typeof describeRule<"termMonths">>[2],
      Parameters<typeof describeRule<"termMonths">>[3],
    ]
  ) => describeRule("termMonths", read, ...args);
  expect(state("proven", undefined).state).toBe("A conferir");
  expect(state("proven", { kind: "confirmed" }).state).toBe("Conferida");
  expect(state("proven", { kind: "corrected", value: 24 })).toMatchObject({
    value: "24 meses",
    state: "Corrigida",
  });
  expect(state("proven", { kind: "absent" })).toMatchObject({ value: "Não consta", state: "Conferida" });
});

test("regra ausente ou sem valor seguro não mostra número", () => {
  expect(describeRule("termMonths", absent, "absent", undefined)).toMatchObject({
    value: "Não encontramos",
    state: "A preencher",
  });
  const flagged = { value: null, excerpt: "Trecho", number: "1" };
  expect(describeRule("termMonths", flagged, "not-computable", undefined)).toMatchObject({
    value: "Sem valor seguro",
    state: "A preencher",
  });
  expect(describeRule("termMonths", absent, "absent", { kind: "corrected", value: 30 })).toMatchObject({
    value: "30 meses",
    state: "Preenchida",
  });
});
