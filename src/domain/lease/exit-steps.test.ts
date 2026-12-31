import { describe, expect, test } from "vitest";
import { listExitSteps, simulateExit } from "./exit";
import { absent, clause, referenceRules } from "./fixtures";
import type { LeaseRules, Penalty, Waiver } from "./types";

const withPenalty = (penalty: Penalty) => ({ ...referenceRules, earlyExit: clause(penalty, "9.1") });
const withWaiver = (waiver: Waiver, proportional = true) =>
  withPenalty({ kind: "rents", rents: 3, proportional, waiver });

describe("isenção da multa depois de certo tempo", () => {
  const rules = withWaiver({ afterMonths: 12, noticeDays: 30 });

  test.each([
    [11, 456_000, false],
    [12, 432_000, true],
    [29, 24_000, true],
  ])("com %i meses, a multa sem a isenção é de %i centavos", (months, contractCents, isWaived) => {
    expect(simulateExit(rules, months)).toMatchObject({ ok: true, contractCents, isWaived });
  });

  test("contrato sem isenção nunca dispensa a multa", () => {
    expect(simulateExit(referenceRules, 29)).toMatchObject({ waiver: null, isWaived: false });
  });

  test.each([
    { afterMonths: 0, noticeDays: null },
    { afterMonths: 1.5, noticeDays: null },
    { afterMonths: 12, noticeDays: -1 },
  ])("isenção impossível não entra na conta: %o", (waiver) => {
    expect(simulateExit(withWaiver(waiver), 9)).toEqual({
      ok: false,
      reason: "invalid",
      fields: ["earlyExit"],
    });
  });
});

describe("a multa ao longo do contrato", () => {
  const rowsOf = (rules: LeaseRules) =>
    listExitSteps(rules)?.steps.map((step) => [
      step.months,
      step.remainingMonths,
      step.notice,
      step.contractCents,
    ]);

  test("com e sem o aviso que dispensa a multa", () => {
    expect(rowsOf(withWaiver({ afterMonths: 12, noticeDays: 30 }))).toEqual([
      [3, 27, null, 648_000],
      [6, 24, null, 576_000],
      [9, 21, null, 504_000],
      [12, 18, "given", 0],
      [12, 18, "missing", 432_000],
      [18, 12, "missing", 288_000],
      [24, 6, "missing", 144_000],
    ]);
  });

  test("isenção que não depende de aviso encerra a lista em zero", () => {
    expect(rowsOf(withWaiver({ afterMonths: 10, noticeDays: null }))).toEqual([
      [3, 27, null, 648_000],
      [6, 24, null, 576_000],
      [9, 21, null, 504_000],
      [10, 20, null, 0],
    ]);
  });

  test("a multa cheia não cai, e a conta proporcional vai ao lado", () => {
    expect(listExitSteps(referenceRules)?.steps.at(-1)).toEqual({
      months: 24,
      remainingMonths: 6,
      notice: null,
      contractCents: 720_000,
      proportionalCents: 144_000,
    });
  });

  test("diz de quanto a multa parte e quanto cai por mês", () => {
    expect(listExitSteps(referenceRules)).toMatchObject({
      fullCents: 720_000,
      monthlyDropCents: 24_000,
      isExactDrop: true,
    });
    const fixed = withPenalty({ kind: "fixed", amountCents: 500_000, proportional: true });
    expect(listExitSteps(fixed)).toMatchObject({
      fullCents: 500_000,
      monthlyDropCents: 16_667,
      isExactDrop: false,
    });
  });

  test("sem a regra, ou com prazo curto demais, não há lista", () => {
    expect(listExitSteps({ ...referenceRules, earlyExit: absent })).toBeNull();
    expect(listExitSteps({ ...referenceRules, termMonths: clause(3, "1") })).toBeNull();
  });
});
