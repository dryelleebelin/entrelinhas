import { describe, expect, test } from "vitest";
import { referenceRules } from "./fixtures";
import { parseRule, toFields } from "./rule-form";
import type { RuleKey } from "./types";

test.each(Object.keys(referenceRules) as RuleKey[])("o valor lido volta igual do formulário: %s", (key) => {
  const { value } = referenceRules[key];
  expect(parseRule(key, toFields(key, value))).toEqual({ ok: true, value });
});

test.each([
  ["2.400,00", 240_000],
  ["2400", 240_000],
  ["R$ 1.500,5", 150_050],
  [" 900 ", 90_000],
])("aluguel escrito como %s", (amount, cents) => {
  expect(parseRule("rentCents", { amount })).toEqual({ ok: true, value: cents });
});

test("multa em valor fixo e proporcional", () => {
  expect(parseRule("earlyExit", { kind: "fixed", amount: "6.000,00", proportional: "yes" })).toEqual({
    ok: true,
    value: { kind: "fixed", amountCents: 600_000, proportional: true },
  });
});

test("reajuste com teto quebrado, e sem teto", () => {
  const fields = { index: "IGP-M", everyMonths: "12", cap: "6,5" };
  expect(parseRule("adjustment", fields)).toMatchObject({ value: { capPercent: 6.5 } });
  expect(parseRule("adjustment", { ...fields, cap: "" })).toMatchObject({ value: { capPercent: null } });
});

describe("não aceita valor que estragaria a conta, e diz em qual campo", () => {
  test.each<[RuleKey, Record<string, string>, string]>([
    ["termMonths", { months: "" }, "months"],
    ["termMonths", { months: "0" }, "months"],
    ["termMonths", { months: "2,5" }, "months"],
    ["startDate", { date: "2026-02-31" }, "date"],
    ["rentCents", { amount: "0" }, "amount"],
    ["rentCents", { amount: "mil" }, "amount"],
    ["dueDay", { day: "32" }, "day"],
    ["adjustment", { index: "", everyMonths: "12", cap: "" }, "index"],
    ["adjustment", { index: "IPCA", everyMonths: "0", cap: "" }, "everyMonths"],
    ["adjustment", { index: "IPCA", everyMonths: "12", cap: "abc" }, "cap"],
    ["late", { fine: "", interest: "1" }, "fine"],
    ["late", { fine: "10", interest: "-1" }, "interest"],
    ["late", { fine: "150", interest: "1" }, "fine"],
    ["earlyExit", { kind: "rents", rents: "0" }, "rents"],
    ["earlyExit", { kind: "fixed", amount: "" }, "amount"],
    ["earlyExit", { kind: "rents", rents: "3", waivedAfter: "0" }, "waivedAfter"],
    ["earlyExit", { kind: "rents", rents: "3", waivedAfter: "12", waiverNotice: "trinta" }, "waiverNotice"],
    ["noticeDays", { days: "trinta" }, "days"],
  ])("%s %o", (key, fields, field) => {
    const result = parseRule(key, fields);
    expect(result).toMatchObject({ ok: false, field });
    expect(!result.ok && result.message.length).toBeGreaterThan(10);
  });
});

test("o formulário vazio não sugere valor nenhum", () => {
  expect(toFields("adjustment", null)).toEqual({ index: "", everyMonths: "", cap: "" });
  expect(toFields("late", null)).toEqual({ fine: "", interest: "" });
});

test("toda regra ausente abre com os campos em branco, e não salva assim", () => {
  for (const key of Object.keys(referenceRules) as RuleKey[]) {
    const { kind, ...fields } = toFields(key, null);
    expect(Object.values(fields).every((field) => field === "")).toBe(true);
    expect(parseRule(key, kind === undefined ? fields : { ...fields, kind }).ok).toBe(false);
    expect(parseRule(key, {}).ok).toBe(false);
  }
});

test("multa em valor fixo e teto voltam iguais do formulário", () => {
  const penalty = { kind: "fixed", amountCents: 600_050, proportional: true } as const;
  expect(parseRule("earlyExit", toFields("earlyExit", penalty))).toEqual({ ok: true, value: penalty });
  const adjustment = { index: "other", everyMonths: 6, capPercent: 6.5 } as const;
  expect(parseRule("adjustment", toFields("adjustment", adjustment))).toEqual({
    ok: true,
    value: adjustment,
  });
});

test.each([30, null])("isenção da multa volta igual do formulário, com aviso de %s dias", (noticeDays) => {
  const penalty = {
    kind: "rents",
    rents: 3,
    proportional: true,
    waiver: { afterMonths: 12, noticeDays },
  } as const;
  expect(parseRule("earlyExit", toFields("earlyExit", penalty))).toEqual({ ok: true, value: penalty });
});

test("sem o tempo da isenção, o aviso dela não conta", () => {
  const fields = { kind: "rents", rents: "3", waivedAfter: "", waiverNotice: "30" };
  expect(parseRule("earlyExit", fields)).toEqual({
    ok: true,
    value: { kind: "rents", rents: 3, proportional: false },
  });
});
