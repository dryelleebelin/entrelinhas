import { describe, expect, test } from "vitest";
import { absent, clause, referenceRules } from "@/domain/lease/fixtures";
import type { Penalty, Waiver } from "@/domain/lease/types";
import { describeAdjustment, describeExit, describeLate } from "./describe";

const plain = (value: unknown) => JSON.parse(JSON.stringify(value).replaceAll("\u00a0", " "));

describe("sair antes", () => {
  test("a manchete diz que a saída é no fim do mês", () => {
    expect(plain(describeExit(referenceRules, 9))).toMatchObject({
      ok: true,
      headline: "Sair no fim de novembro de 2026 custa R$ 5.040,00.",
      position: "9 meses cumpridos",
      amounts: [
        { label: "O que o contrato cobra", value: "R$ 7.200,00" },
        { label: "O que a lei permite", value: "R$ 5.040,00" },
      ],
      source: "Regra lida das cláusulas 1, 2 e 5:",
      formula: "3 aluguéis × 21 meses que faltam ÷ 30",
      formulaNote: "É a conta adotada por este site, porque o art. 4º não traz a fórmula.",
      litRules: ["termMonths", "rentCents", "earlyExit", "noticeDays"],
    });
  });

  test("usa o singular no primeiro mês", () => {
    expect(describeExit(referenceRules, 1)).toMatchObject({ position: "1 mês cumprido" });
  });

  test("contrato que começa no meio do mês mostra o dia da saída", () => {
    const rules = { ...referenceRules, startDate: clause("2026-03-15", "1") };
    expect(plain(describeExit(rules, 9))).toMatchObject({
      headline: "Sair em 14 de dezembro de 2026 custa R$ 5.040,00.",
    });
  });

  test("sem data de início, fala em meses cumpridos", () => {
    const rules = { ...referenceRules, startDate: absent };
    expect(plain(describeExit(rules, 9))).toMatchObject({
      headline: "Sair com 9 meses cumpridos custa R$ 5.040,00.",
    });
  });

  test("sugere trocar as palavras do próprio contrato quando elas existem", () => {
    const earlyExit = {
      ...referenceRules.earlyExit,
      excerpt: "o locatário pagará multa de três aluguéis, qualquer que seja o tempo já cumprido.",
    };
    expect(plain(describeExit({ ...referenceRules, earlyExit }, 9))).toMatchObject({
      suggestion:
        "Antes de assinar, peça para trocar “qualquer que seja o tempo já cumprido” por “proporcional ao tempo restante”. Neste cenário, são R$ 2.160,00 de diferença.",
    });
  });

  test("sem essas palavras, pede a multa proporcional", () => {
    expect(plain(describeExit(referenceRules, 9))).toMatchObject({
      suggestion:
        "Antes de assinar, peça que a multa seja “proporcional ao tempo restante”. Neste cenário, são R$ 2.160,00 de diferença.",
    });
  });

  test("contrato já proporcional não recebe sugestão de negociação", () => {
    const rules = {
      ...referenceRules,
      earlyExit: clause({ kind: "rents" as const, rents: 3, proportional: true }, "5"),
    };
    const view = plain(describeExit(rules, 9));
    expect(view.suggestion).toBe("O contrato já calcula de forma proporcional.");
    expect(view.formulaNote).toBeNull();
  });
});

const waivedRules = (waiver: Waiver, proportional = true) => ({
  ...referenceRules,
  earlyExit: {
    ...clause<Penalty>({ kind: "rents", rents: 3, proportional, waiver }, "5"),
    excerpt: "isento dessa multa, desde que avise por escrito",
  },
});

describe("sair antes, com isenção depois de 12 meses", () => {
  const rules = waivedRules({ afterMonths: 12, noticeDays: 30 });
  const condition =
    "Depois de 12 meses, a multa é zero, desde que você avise por escrito com 30 dias de antecedência.";

  test("antes disso, cobra a multa e avisa que ela vai acabar", () => {
    expect(plain(describeExit(rules, 9))).toMatchObject({
      headline: "Sair no fim de novembro de 2026 custa R$ 5.040,00.",
      suggestion: `O contrato já calcula de forma proporcional. ${condition}`,
    });
  });

  test("depois, mostra o zero com aviso e a multa sem aviso", () => {
    expect(plain(describeExit(rules, 12))).toMatchObject({
      headline: "Sair no fim de fevereiro de 2027, com aviso, não tem multa.",
      amounts: [
        { label: "Sem o aviso", value: "R$ 4.320,00" },
        { label: "Com aviso de 30 dias", value: "R$ 0,00" },
      ],
      suggestion: condition,
      formula: "3 aluguéis × 18 meses que faltam ÷ 30",
      formulaNote: "se você não avisar",
    });
  });

  test("isenção sem aviso não fala em aviso", () => {
    const view = plain(describeExit(waivedRules({ afterMonths: 12, noticeDays: null }), 12));
    expect(view).toMatchObject({
      headline: "Sair no fim de fevereiro de 2027 não tem multa.",
      amounts: [
        { label: "Sem a isenção", value: "R$ 4.320,00" },
        { label: "O que o contrato cobra", value: "R$ 0,00" },
      ],
      suggestion: "Depois de 12 meses, a multa é zero.",
    });
  });

  test("multa cheia sem o aviso ainda mostra a conta proporcional", () => {
    const full = waivedRules({ afterMonths: 12, noticeDays: 30 }, false);
    expect(plain(describeExit(full, 12))).toMatchObject({
      amounts: [{ value: "R$ 7.200,00" }, { value: "R$ 0,00" }],
      suggestion: `${condition} Sem o aviso, a conta proporcional dá R$ 4.320,00.`,
    });
  });
});

describe("atrasar", () => {
  test("mostra o acréscimo e o total", () => {
    expect(plain(describeLate(referenceRules, 12))).toMatchObject({
      headline: "Pagar com 12 dias de atraso acrescenta R$ 249,60.",
      position: "12 dias",
      amounts: [
        { label: "Aluguel do mês", value: "R$ 2.400,00" },
        { label: "Total com atraso", value: "R$ 2.649,60" },
      ],
      suggestion: "O aluguel vence no dia 5. Você pode pedir outro vencimento antes de assinar.",
      source: "Regra lida das cláusulas 2 e 4:",
    });
  });

  test("usa o singular em um dia", () => {
    expect(plain(describeLate(referenceRules, 1))).toMatchObject({
      headline: "Pagar com 1 dia de atraso acrescenta R$ 240,80.",
      position: "1 dia",
    });
  });

  test("sem dia de vencimento, não inventa um", () => {
    expect(describeLate({ ...referenceRules, dueDay: absent }, 12)).toMatchObject({
      suggestion: "Você pode pedir outro vencimento antes de assinar.",
    });
  });
});

describe("reajuste", () => {
  const withRule = (change: object) => ({
    ...referenceRules,
    adjustment: clause({ index: "IPCA" as const, everyMonths: 12, capPercent: null, ...change }, "3"),
  });

  test("mostra o novo aluguel e quando ele começa", () => {
    expect(plain(describeAdjustment(referenceRules, 4.5))).toMatchObject({
      headline: "Com IPCA de 4,5%, o aluguel passa a R$ 2.508,00.",
      position: "4,5%",
      amounts: [
        { label: "Aluguel hoje", value: "R$ 2.400,00" },
        { label: "A mais em um ano", value: "R$ 1.296,00" },
      ],
      suggestion: "A cláusula não limita o reajuste. Você pode pedir um teto, como 6% ao ano.",
      formulaNote: "a partir de março de 2027",
    });
  });

  test("usa o índice do contrato", () => {
    expect(plain(describeAdjustment(withRule({ index: "IGP-M" }), 3))).toMatchObject({
      headline: "Com IGP-M de 3%, o aluguel passa a R$ 2.472,00.",
    });
    expect(plain(describeAdjustment(withRule({ index: "other" }), 3))).toMatchObject({
      headline: "Com índice de 3%, o aluguel passa a R$ 2.472,00.",
    });
  });

  test("mostra a origem e a data do índice", () => {
    const rate = { percent: 4.82, throughMonth: "2026-11-01", fetchedOn: "2026-12-30" };
    expect(plain(describeAdjustment(referenceRules, 4.82, rate))).toMatchObject({
      headline: "Com IPCA de 4,82%, o aluguel passa a R$ 2.515,68.",
      sourceNote:
        "O IPCA acumulado em 12 meses até novembro de 2026 é de 4,82%, segundo o Banco Central. Consulta em 30 de dezembro de 2026.",
    });
  });

  test("sem o índice, avisa que o valor da régua é só um ponto de partida", () => {
    expect(describeAdjustment(referenceRules, 4.5)).toMatchObject({
      sourceNote: "Não conseguimos consultar o IPCA agora. Use a régua para testar um valor.",
    });
    expect(describeAdjustment(withRule({ index: "other" }), 4.5)).toMatchObject({ sourceNote: null });
  });

  test("explica o teto antes e depois de ele valer", () => {
    expect(describeAdjustment(withRule({ capPercent: 6 }), 4)).toMatchObject({
      suggestion: "O contrato limita cada reajuste a 6%.",
    });
    expect(describeAdjustment(withRule({ capPercent: 6 }), 9)).toMatchObject({
      suggestion: "O índice passou do teto, então o reajuste para em 6%.",
    });
  });
});

describe("regra que não consta", () => {
  test("diz o que faltou, sem valor nenhum", () => {
    expect(describeExit({ ...referenceRules, earlyExit: absent }, 9)).toEqual({
      ok: false,
      headline: "O contrato não diz quanto custa sair antes.",
      incompleteHeadline: "Ainda não dá para calcular a saída.",
      explanation: "Falta encontrar no contrato: a multa por sair antes.",
      fields: ["earlyExit"],
    });
    expect(describeLate({ ...referenceRules, late: absent, rentCents: absent }, 9)).toMatchObject({
      headline: "Ainda não dá para calcular o atraso.",
      explanation: "Falta encontrar no contrato: o valor do aluguel e a multa e os juros por atraso.",
    });
    expect(describeAdjustment({ ...referenceRules, adjustment: absent }, 4)).toMatchObject({
      headline: "O contrato não diz como o aluguel é reajustado.",
    });
  });

  test("valor impossível pede correção", () => {
    expect(describeExit({ ...referenceRules, termMonths: clause(0, "1") }, 9)).toMatchObject({
      headline: "Ainda não dá para calcular a saída.",
      explanation: "Confira este valor, que não permite fazer a conta: o prazo do contrato.",
    });
  });
});
