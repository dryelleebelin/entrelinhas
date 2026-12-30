import { describe, expect, test } from "vitest";
import { highlightSegments, splitParagraphs } from "./paragraphs";

describe("splitParagraphs", () => {
  test("separa o número da cláusula e guarda a posição do texto", () => {
    const text = "Contrato de locação\n\n1. O prazo é de 30 meses.\n10.2 O aluguel é de R$ 900,00.";
    expect(splitParagraphs(text)).toEqual([
      { label: null, text: "Contrato de locação", start: 0 },
      { label: "1.", text: "O prazo é de 30 meses.", start: 24 },
      { label: "10.2", text: "O aluguel é de R$ 900,00.", start: 52 },
    ]);
  });

  test.each([
    ["Cláusula 1ª. O locador entrega a casa.", "Cláusula 1ª."],
    ["CLÁUSULA TERCEIRA – O prazo é de um ano.", "CLÁUSULA TERCEIRA –"],
    ["2) O aluguel é de R$ 900,00.", "2)"],
  ])("reconhece a numeração de %j", (text, label) => {
    expect(splitParagraphs(text)).toMatchObject([{ label }]);
  });

  test("não confunde um valor no começo da linha com número de cláusula", () => {
    expect(splitParagraphs("30 meses de prazo.")).toEqual([
      { label: null, text: "30 meses de prazo.", start: 0 },
    ]);
  });
});

describe("highlightSegments", () => {
  const paragraph = { label: "1.", text: "abcdefghij", start: 100 };

  test("sem trecho, devolve o parágrafo inteiro", () => {
    expect(highlightSegments(paragraph, [])).toEqual([{ text: "abcdefghij", keys: [] }]);
  });

  test("corta o parágrafo nas bordas dos trechos", () => {
    expect(highlightSegments(paragraph, [{ start: 102, end: 105, key: "late" }])).toEqual([
      { text: "ab", keys: [] },
      { text: "cde", keys: ["late"] },
      { text: "fghij", keys: [] },
    ]);
  });

  test("trechos sobrepostos guardam as duas regras", () => {
    const ranges = [
      { start: 90, end: 104, key: "termMonths" },
      { start: 102, end: 200, key: "startDate" },
    ];
    expect(highlightSegments(paragraph, ranges)).toEqual([
      { text: "ab", keys: ["termMonths"] },
      { text: "cd", keys: ["termMonths", "startDate"] },
      { text: "efghij", keys: ["startDate"] },
    ]);
  });
});
