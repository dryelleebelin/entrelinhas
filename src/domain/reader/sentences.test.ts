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

describe("título da cláusula", () => {
  const headings = (text: string) =>
    splitSentences(text).map(({ start, end, heading }) => [heading, text.slice(start, end)]);

  test("título em linha própria vale para os itens da seção", () => {
    expect(headings("2. PRAZO\n2.1. 24 meses.\n2.2. Prorroga-se.\n3. PREÇO\n3.1. R$ 900,00.")).toEqual([
      ["prazo", "24 meses."],
      ["prazo", "Prorroga-se."],
      ["preco", "R$ 900,00."],
    ]);
    expect(headings("CLÁUSULA OITAVA – DA RESCISÃO\nQuem sair paga multa.")).toEqual([
      ["da rescisao", "Quem sair paga multa."],
    ]);
  });

  test("título na mesma linha do texto", () => {
    expect(headings("Cláusula 2 – Da duração. O contrato dura 3 anos.")).toEqual([
      ["da duracao", "O contrato dura 3 anos."],
    ]);
    expect(headings("3ª) DO ALUGUEL: O valor é de R$ 900,00.")[0]?.[0]).toBe("do aluguel");
    expect(headings("4. Atraso - multa de 2%.")).toEqual([["atraso", "multa de 2%."]]);
  });

  test("a cláusula sem título não herda o da anterior", () => {
    expect(
      headings("Cláusula 2 – Da duração. Dura 3 anos.\nCláusula 3 – O locatário paga a água.")[1],
    ).toEqual(["", "O locatário paga a água."]);
  });

  test("texto comum não vira título", () => {
    expect(headings("1. O prazo é de 30 meses.")).toEqual([["", "O prazo é de 30 meses."]]);
    expect(headings("Multa: três aluguéis.")[0]?.[1]).toContain("três aluguéis.");
  });
});

test("zero à esquerda não muda o número da cláusula", () => {
  expect(clauseNumber("Cláusula 02.")).toBe("2");
  expect(clauseNumber("10.02")).toBe("10.2");
});
