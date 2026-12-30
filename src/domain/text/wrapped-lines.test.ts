import { expect, test } from "vitest";
import { joinWrappedLines } from "./wrapped-lines";

test("junta a frase que o PDF quebrou na margem", () => {
  const pasted =
    "1. O prazo da locação é de 30 meses, com início em 1º de\nmarço de 2026.\n2. O aluguel mensal é de\nR$ 1.500,00, com vencimento no dia\n5 de cada mês.";
  expect(joinWrappedLines(pasted)).toBe(
    "1. O prazo da locação é de 30 meses, com início em 1º de março de 2026.\n2. O aluguel mensal é de R$ 1.500,00, com vencimento no dia 5 de cada mês.",
  );
});

test("uma linha longa sem ponto continua na seguinte, mesmo com maiúscula", () => {
  const first = "A locação é feita pelo prazo combinado entre as partes, e o senhor";
  expect(joinWrappedLines(`${first}\nCarlos assume as despesas.`)).toBe(
    `${first} Carlos assume as despesas.`,
  );
});

test("mantém títulos, cláusulas, itens e parágrafos separados", () => {
  const text = [
    "Contrato de locação residencial",
    "O locador entrega a casa pintada.",
    "CLÁUSULA PRIMEIRA - DO PRAZO",
    "O prazo é de 30 meses.",
    "a) sem animais",
    "b) sem obras",
    "Parágrafo único. Vale para todos.",
  ].join("\n");
  expect(joinWrappedLines(text)).toBe(text);
});

test("linha em branco separa, e quebra de linha do Windows não atrapalha", () => {
  expect(joinWrappedLines("O prazo é\r\n\r\nde 30 meses")).toBe("O prazo é\nde 30 meses");
});

test("uma sigla no começo da linha não vira título quando a frase ficou aberta", () => {
  expect(joinWrappedLines("3. Será reajustado pelo\nIGP-M/FGV.")).toBe("3. Será reajustado pelo IGP-M/FGV.");
});

test("citação de cláusula no começo da linha continua a frase", () => {
  expect(joinWrappedLines("7. Quem sair antes do prazo da\nCláusula Terceira pagará multa.")).toBe(
    "7. Quem sair antes do prazo da Cláusula Terceira pagará multa.",
  );
});
