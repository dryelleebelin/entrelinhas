import { describe, expect, test } from "vitest";
import { checkRules } from "../lease/proof";
import { readContract } from "./read-contract";

const PENALTY = "5. Na devolução antecipada, o locatário pagará multa de três aluguéis.";
const readWith = (line: string) => readContract(`${PENALTY}\nParágrafo único. ${line}`).earlyExit;

test("lê a multa e a isenção em itens separados, com os dois como prova", () => {
  const text = [
    "CLÁUSULA 9ª - DA RESCISÃO",
    "9.1. Se o locatário devolver o imóvel antes do término do prazo, pagará multa de 3 (três) aluguéis, no total de R$ 7.200,00, reduzida proporcionalmente ao período já cumprido.",
    "9.2. Após 12 (doze) meses de locação, o locatário fica isento dessa multa, desde que avise a locadora por escrito com 30 (trinta) dias de antecedência.",
  ].join("\n");
  const rules = readContract(text);
  expect(rules.earlyExit).toEqual({
    value: { kind: "rents", rents: 3, proportional: true, waiver: { afterMonths: 12, noticeDays: 30 } },
    excerpt: text.slice(text.indexOf("Se o locatário")),
    number: "9.1",
  });
  expect(checkRules(text, rules).earlyExit).toBe("proven");
});

test("multa que só vale nos primeiros meses, sem a palavra multa", () => {
  const text =
    "5. Se devolver a casa nos primeiros 24 meses, pagará o equivalente a 3 aluguéis; a partir do vigésimo quinto mês, a devolução será livre de qualquer multa.";
  expect(readContract(text).earlyExit.value).toEqual({
    kind: "rents",
    rents: 3,
    proportional: false,
    waiver: { afterMonths: 24, noticeDays: null },
  });
});

describe("isenção que o site calcula", () => {
  test.each([
    ["Após 12 meses, o locatário fica isento da multa.", 12, null],
    ["Após um ano de locação, não haverá multa.", 12, null],
    ["Cumpridos 18 meses, o locatário fica dispensado da multa, mediante aviso de 60 dias.", 18, 60],
    [
      "Após 12 meses, poderá devolver o imóvel sem multa, mediante aviso prévio e escrito de 30 dias.",
      12,
      30,
    ],
    ["A multa não será devida após o 12º mês de vigência.", 12, null],
    ["Depois do 12º mês, a devolução é livre de multa.", 12, null],
    ["A partir do 13º mês, a devolução é livre de multa.", 12, null],
    ["A partir do vigésimo quinto mês, a devolução será livre de qualquer multa.", 24, null],
  ])("%s", (line, afterMonths, noticeDays) => {
    expect(readWith(line)).toMatchObject({
      value: { kind: "rents", rents: 3, proportional: false, waiver: { afterMonths, noticeDays } },
      number: "5",
    });
  });
});

describe("condição que o site não calcula deixa a multa sem valor, mas aponta a cláusula", () => {
  test.each([
    "Após 12 meses, o locatário fica isento da multa, desde que esteja em dia com os aluguéis.",
    "Após 12 meses, o locatário fica isento da multa, desde que avise com 30 dias e quite os débitos.",
    "Após 12 meses, o locatário fica isento da multa se for transferido pelo empregador.",
    "Após 12 meses, o locatário fica isento de 50% da multa.",
    "Após 12 meses, o locatário não fica isento da multa.",
    "Após 12 meses, o locador fica isento da multa.",
    "Após 12 meses, o locatário fica isento da multa, desde que avise por escrito.",
    "Após 12 meses, o fiador fica dispensado da multa.",
    "Durante os primeiros 12 meses a multa é integral; após esse período, o locatário fica isento da multa.",
    "Fica isento da multa quem cumprir pelo menos 12 meses.",
    "Após 12 (dez) meses, o locatário fica isento da multa.",
  ])("%s", (line) => {
    expect(readWith(line)).toMatchObject({ value: null, number: "5" });
  });

  test("falar da multa depois de certo tempo não é dispensar a multa", () => {
    const { value } = readWith("Após 12 meses não haverá redução da multa.");
    expect(value).toEqual({ kind: "rents", rents: 3, proportional: false });
  });

  test("exigência escrita na frase seguinte", () => {
    const line = "Após 12 meses, o locatário fica isento da multa. Para isso, deverá avisar com 30 dias.";
    expect(readWith(line)).toMatchObject({ value: null, number: "5" });
  });

  test("isenção em outra cláusula, longe da multa", () => {
    const text = `${PENALTY}\n6. É proibido sublocar o imóvel.\n7. Quem sair depois de 12 meses fica isento da multa.`;
    expect(readContract(text).earlyExit).toMatchObject({ value: null, number: "5" });
  });
});
