import { describe, expect, test } from "vitest";
import { readContract } from "../reader/read-contract";
import { checkRules } from "./proof";
import { openSharedAnalysis, prepareSharedAnalysis, type SharedAnalysis } from "./shared-analysis";

const TEXT = [
  "Locatária: Maria Souza, CPF 123.456.789-09, telefone (62) 99999-1234.",
  "1. O prazo da locação é de 30 meses, com início em 1º de março de 2026.",
  "2. O aluguel de R$ 2.400,00 vence no dia 5 e será pago na conta corrente 98765-4, por mês.",
].join("\n");

const analysisOf = (text: string, changes: Partial<SharedAnalysis> = {}): SharedAnalysis => {
  const rules = readContract(text);
  return { text, rules, statuses: checkRules(text, rules), confirmed: [], corrected: [], ...changes };
};

describe("prepareSharedAnalysis", () => {
  test("mascara o texto e os trechos, sem perder o valor nem a prova", () => {
    const { analysis, found } = prepareSharedAnalysis(analysisOf(TEXT, { confirmed: ["termMonths"] }));
    expect(found).toEqual({ CPF: 1, telefone: 1, "dado bancário": 1 });
    expect(analysis.text).not.toMatch(/123\.456|99999|98765/);
    expect(JSON.stringify(analysis)).not.toMatch(/123\.456|99999|98765/);
    expect(analysis.rules.rentCents.value).toBe(240_000);
    expect(analysis.text).toContain(analysis.rules.rentCents.excerpt ?? "ausente");
    expect(analysis.confirmed).toEqual(["termMonths"]);
  });

  test("trecho que não existe no texto mascarado não segue junto", () => {
    const rules = readContract(TEXT);
    const { analysis } = prepareSharedAnalysis(
      analysisOf(TEXT, {
        rules: { ...rules, rentCents: { ...rules.rentCents, excerpt: "Trecho que não está no contrato." } },
        corrected: ["rentCents"],
      }),
    );
    expect(analysis.rules.rentCents).toEqual({ value: 240_000, excerpt: null, number: "2" });
  });

  test("preparar de novo não muda nada", () => {
    const { analysis } = prepareSharedAnalysis(analysisOf(TEXT));
    expect(prepareSharedAnalysis(analysis).analysis).toEqual(analysis);
  });
});

describe("openSharedAnalysis", () => {
  test("abre com as mesmas regras e situações", () => {
    const { analysis } = prepareSharedAnalysis(analysisOf(TEXT));
    expect(openSharedAnalysis(analysis)).toEqual({ rules: analysis.rules, statuses: analysis.statuses });
  });

  test("valor sem comprovação e sem decisão da pessoa não entra na conta", () => {
    const rules = readContract(TEXT);
    const forged = { ...rules, rentCents: { ...rules.rentCents, value: 999_00 } };
    const opened = openSharedAnalysis(analysisOf(TEXT, { rules: forged }));
    expect(opened.rules.rentCents.value).toBeNull();
    expect(opened.statuses.rentCents).toBe("unproven");

    const corrected = openSharedAnalysis(analysisOf(TEXT, { rules: forged, corrected: ["rentCents"] }));
    expect(corrected.rules.rentCents.value).toBe(999_00);
    expect(corrected.statuses.rentCents).toBe("proven");
  });

  test("regra retida continua retida, e não vira ausente", () => {
    const { rules, statuses } = analysisOf(TEXT);
    const held = analysisOf(TEXT, {
      rules: { ...rules, late: { value: null, excerpt: null, number: null } },
      statuses: { ...statuses, late: "unproven" },
    });
    expect(openSharedAnalysis(held).statuses.late).toBe("unproven");
  });
});
