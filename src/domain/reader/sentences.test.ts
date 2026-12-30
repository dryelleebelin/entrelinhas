import { describe, expect, test } from "vitest";
import { clauseNumber, splitSentences } from "./sentences";

test.each([
  ["1.", "1"],
  ["3.1.", "3.1"],
  ["Cláusula 3ª.", "3"],
  ["CLÁUSULA DÉCIMA SEGUNDA -", "12"],
  ["Cláusula IV:", "4"],
  ["CLÁUSULA XIX –", "19"],
  ["Cláusula única.", null],
])("clauseNumber: %s", (label, expected) => {
  expect(clauseNumber(label)).toBe(expected);
});

describe("splitSentences", () => {
  const sentences = (text: string) => splitSentences(text).map(({ start, end }) => text.slice(start, end));

  test("não corta em abreviação, em valor nem antes de minúscula", () => {
    const text = "1. Vale o art. 4º da lei. O Sr. Carlos paga R$ 1.500,00 aprox. todo mês. Fim.";
    expect(sentences(text)).toEqual([
      "Vale o art. 4º da lei.",
      "O Sr. Carlos paga R$ 1.500,00 aprox. todo mês.",
      "Fim.",
    ]);
  });

  test("ponto e vírgula separa, mesmo antes de minúscula", () => {
    expect(sentences("multa de 10%; juros de 1%")).toEqual(["multa de 10%;", "juros de 1%"]);
  });

  test("parágrafo sem número continua na cláusula anterior", () => {
    const numbers = splitSentences("Preâmbulo.\nCláusula Quarta. Texto.\nParágrafo único. Mais texto.").map(
      ({ number }) => number,
    );
    expect(numbers).toEqual([null, "4", "4", "4"]);
  });
});
