import { describe, expect, test } from "vitest";
import { findExcerpt } from "./excerpts";

const text = "1. O prazo é de 30 meses.\n2. O aluguel mensal é de\n   R$ 2.400,00, com vencimento no dia 5.";

describe("findExcerpt", () => {
  test("acha o trecho literal e devolve a posição no texto original", () => {
    const range = findExcerpt(text, "O prazo é de 30 meses.");
    expect(range).toEqual({ start: 3, end: 25 });
  });

  test("ignora espaços e quebras de linha diferentes", () => {
    const range = findExcerpt(text, "O aluguel mensal  é de R$\u00a02.400,00");
    expect(range && text.slice(range.start, range.end)).toBe("O aluguel mensal é de\n   R$ 2.400,00");
  });

  test("não aceita trecho com palavra ou número trocado", () => {
    expect(findExcerpt(text, "O aluguel mensal é de R$ 2.500,00")).toBeNull();
    expect(findExcerpt(text, "O prazo da locação é de 30 meses.")).toBeNull();
  });

  test("trecho vazio não prova nada", () => {
    expect(findExcerpt(text, " \n ")).toBeNull();
  });
});
