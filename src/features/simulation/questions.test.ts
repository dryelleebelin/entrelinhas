import { describe, expect, test } from "vitest";
import { clause, referenceRules } from "@/domain/lease/fixtures";
import { describeQuestion, initialValues, nextKeyboardValue, rangeFor } from "./questions";

const rate = { percent: 4.82, throughMonth: "2026-11-01", fetchedOn: "2026-12-30" };

describe("régua do reajuste", () => {
  test("começa no índice real, quando ele é conhecido", () => {
    expect(initialValues(referenceRules, rate).adjustment).toBe(4.82);
    expect(initialValues(referenceRules, null).adjustment).toBe(4.5);
  });

  test("a escala cresce para caber um índice alto ou negativo", () => {
    expect(rangeFor("adjustment", referenceRules, rate)).toMatchObject({ min: 0, max: 12, maxLabel: "12%" });
    expect(rangeFor("adjustment", referenceRules, { ...rate, percent: 37.04 })).toMatchObject({
      max: 38,
      maxLabel: "38%",
    });
    expect(rangeFor("adjustment", referenceRules, { ...rate, percent: -7.2 })).toMatchObject({
      min: -8,
      minLabel: "-8%",
    });
  });

  test("as setas andam de 0,1 em 0,1 a partir de um valor quebrado", () => {
    const { keyStep } = rangeFor("adjustment", referenceRules, rate);
    expect(nextKeyboardValue(4.82, 1, keyStep)).toBe(4.9);
    expect(nextKeyboardValue(4.82, -1, keyStep)).toBe(4.8);
    expect(nextKeyboardValue(4.9, 1, keyStep)).toBe(5);
    expect(nextKeyboardValue(0.3, -1, keyStep)).toBe(0.2);
  });
});

test("a régua de saída vai até o mês anterior ao fim do contrato", () => {
  expect(rangeFor("exit", referenceRules, null)).toMatchObject({ min: 1, max: 29 });
  expect(initialValues({ ...referenceRules, termMonths: clause(6, "1") }, null).exit).toBe(5);
});

describe("regra que ficou fora da conta", () => {
  const withoutPenalty = { ...referenceRules, earlyExit: { value: null, excerpt: null, number: null } };
  const describeWith = (status: "absent" | "unproven" | "not-computable") =>
    describeQuestion("exit", withoutPenalty, 9, null, { earlyExit: status });

  test("quando não consta, diz que o contrato não fala disso", () => {
    expect(describeWith("absent")).toMatchObject({
      headline: "O contrato não diz quanto custa sair antes.",
    });
  });

  test("quando o trecho não bate, não afirma que o contrato é omisso", () => {
    expect(describeWith("unproven")).toMatchObject({
      headline: "Ainda não dá para calcular a saída.",
      explanation:
        "A leitura não bate com o texto do contrato e ficou fora da conta: a multa por sair antes.",
    });
  });

  test("quando a cláusula existe mas o site não sabe calcular, diz isso", () => {
    expect(describeWith("not-computable")).toMatchObject({
      headline: "Ainda não dá para calcular a saída.",
      explanation:
        "O contrato trata disso, mas a leitura não chegou a um valor seguro: a multa por sair antes.",
    });
  });
});

test("valor informado pela pessoa aparece na origem da conta", () => {
  const source = (corrected: ("earlyExit" | "late")[]) => {
    const view = describeQuestion("exit", referenceRules, 9, null, {}, corrected);
    return view.ok && view.source;
  };
  const saved = describeQuestion("exit", referenceRules, 9, null, {}, ["earlyExit"], "quem salvou");
  expect(saved.ok && saved.source).toMatch(/com valor informado por quem salvou:$/);
  expect(source(["earlyExit"])).toBe("Regra lida das cláusulas 1, 2 e 5, com valor informado por você:");
  expect(source(["late"])).toBe("Regra lida das cláusulas 1, 2 e 5:");
});
