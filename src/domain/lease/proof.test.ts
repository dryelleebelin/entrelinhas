import { describe, expect, test } from "vitest";
import { absent, referenceRules } from "./fixtures";
import { applyDecisions } from "./decisions";
import { checkRules } from "./proof";
import { simulateExit } from "./exit";

const text =
  "1. O prazo da locação é de 30 meses.\n2. O aluguel mensal é de\nR$ 2.400,00, com vencimento no dia 5.\n5. Na devolução antecipada, multa de R$ 6.000,00.";
const quoted = <T>(value: T, excerpt: string | null) => ({ value, excerpt, number: "1" });
const statusOf = (rules: Partial<typeof referenceRules>) => checkRules(text, { ...referenceRules, ...rules });

describe("checkRules", () => {
  test("aceita o trecho que existe no contrato, mesmo com outra quebra de linha", () => {
    expect(statusOf({ rentCents: quoted(240_000, "O aluguel mensal é de R$ 2.400,00") }).rentCents).toBe(
      "proven",
    );
  });

  test.each([
    ["trecho inventado", "O aluguel mensal é de R$ 2.400,00, sem reajuste"],
    ["trecho reescrito", "O aluguel mensal será de R$ 2.400,00"],
    ["trecho emendado", "O prazo da locação é de 30 meses. [...] O aluguel mensal é de R$ 2.400,00"],
    ["trecho curto demais para provar algo", "2.400,00"],
    ["sem trecho", null],
  ])("%s não comprova a regra", (_name, excerpt) => {
    expect(statusOf({ rentCents: quoted(240_000, excerpt) }).rentCents).toBe("unproven");
  });

  test("valor em dinheiro precisa aparecer no próprio trecho", () => {
    const rent = "O aluguel mensal é de R$ 2.400,00";
    expect(statusOf({ rentCents: quoted(340_000, rent) }).rentCents).toBe("unproven");
    const penalty = "multa de R$ 6.000,00.";
    const fixed = (amountCents: number) => ({ kind: "fixed" as const, amountCents, proportional: false });
    expect(statusOf({ earlyExit: quoted(fixed(600_000), penalty) }).earlyExit).toBe("proven");
    expect(statusOf({ earlyExit: quoted(fixed(60_000), penalty) }).earlyExit).toBe("unproven");
  });

  test("separa o que não consta do que consta sem um valor que dê para calcular", () => {
    expect(statusOf({ late: absent }).late).toBe("absent");
    const found = { value: null, excerpt: "Na devolução antecipada, multa de R$ 6.000,00.", number: "5" };
    expect(statusOf({ earlyExit: found }).earlyExit).toBe("not-computable");
    expect(statusOf({ earlyExit: { ...found, excerpt: "trecho que não existe no texto" } }).earlyExit).toBe(
      "absent",
    );
  });
});

describe("do trecho até a conta", () => {
  const rules = {
    ...referenceRules,
    termMonths: quoted(30, "O prazo da locação é de 30 meses"),
    rentCents: quoted(240_000, "O aluguel mensal é de R$ 2.400,00"),
    earlyExit: quoted(
      { kind: "rents" as const, rents: 3, proportional: false },
      "multa de três aluguéis inventada",
    ),
  };

  test("regra sem comprovação não entra na conta e não vira zero", () => {
    const { rules: usable } = applyDecisions(rules, checkRules(text, rules), {});
    expect(simulateExit(usable, 9)).toEqual({ ok: false, reason: "missing", fields: ["earlyExit"] });
  });

  test("depois que a pessoa confirma, a regra entra", () => {
    const decisions = { earlyExit: { kind: "confirmed" } } as const;
    const { rules: usable } = applyDecisions(rules, checkRules(text, rules), decisions);
    expect(simulateExit(usable, 9)).toMatchObject({ ok: true, proportionalCents: 504_000 });
  });
});
