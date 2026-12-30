import { describe, expect, test } from "vitest";
import { applyDecisions, nextUndecided, type Decisions } from "./decisions";
import { simulateExit } from "./exit";
import { absent, referenceRules } from "./fixtures";
import type { RuleStatuses } from "./proof";

const proven = Object.fromEntries(Object.keys(referenceRules).map((key) => [key, "proven"])) as RuleStatuses;
const unprovenExit: RuleStatuses = { ...proven, earlyExit: "unproven" };

describe("regra sem comprovação", () => {
  test("fica fora da conta enquanto a pessoa não decide", () => {
    const { rules, statuses } = applyDecisions(referenceRules, unprovenExit, {});
    expect(rules.earlyExit).toEqual(absent);
    expect(statuses.earlyExit).toBe("unproven");
    expect(simulateExit(rules, 9)).toMatchObject({ ok: false, fields: ["earlyExit"] });
  });

  test("entra quando a pessoa confirma", () => {
    const { rules, statuses } = applyDecisions(referenceRules, unprovenExit, {
      earlyExit: { kind: "confirmed" },
    });
    expect(statuses.earlyExit).toBe("proven");
    expect(simulateExit(rules, 9)).toMatchObject({ ok: true, proportionalCents: 504_000 });
  });
});

test("o valor corrigido entra na conta e mantém a cláusula de origem", () => {
  const decisions: Decisions = {
    earlyExit: { kind: "corrected", value: { kind: "rents", rents: 2, proportional: false } },
  };
  const { rules } = applyDecisions(referenceRules, proven, decisions);
  expect(rules.earlyExit).toMatchObject({ number: "5", excerpt: referenceRules.earlyExit.excerpt });
  expect(simulateExit(rules, 9)).toMatchObject({ ok: true, contractCents: 480_000 });
});

test("a regra preenchida à mão funciona mesmo sem cláusula no contrato", () => {
  const read = { ...referenceRules, termMonths: absent };
  const { rules, statuses } = applyDecisions(
    read,
    { ...proven, termMonths: "absent" },
    { termMonths: { kind: "corrected", value: 30 } },
  );
  expect(rules.termMonths).toEqual({ value: 30, excerpt: null, number: null });
  expect(statuses.termMonths).toBe("proven");
});

test("“não consta” tira a regra da conta, mesmo comprovada, e não vira zero", () => {
  const { rules, statuses } = applyDecisions(referenceRules, proven, { earlyExit: { kind: "absent" } });
  expect(rules.earlyExit).toEqual(absent);
  expect(statuses.earlyExit).toBe("absent");
  expect(simulateExit(rules, 9).ok).toBe(false);
});

test("a próxima regra a conferir vem depois da atual, e volta ao começo no fim", () => {
  expect(nextUndecided({}, "termMonths")).toBe("startDate");
  expect(nextUndecided({ startDate: { kind: "confirmed" } }, "termMonths")).toBe("rentCents");
  expect(nextUndecided({}, "noticeDays")).toBe("termMonths");
  const all = Object.fromEntries(Object.keys(referenceRules).map((key) => [key, { kind: "confirmed" }]));
  expect(nextUndecided(all, "noticeDays")).toBeNull();
});
