import { describe, expect, test } from "vitest";
import { tidyExtractedText } from "./pdf";

describe("tidyExtractedText", () => {
  test("junta as linhas que o PDF quebrou no meio da frase", () => {
    const pdf =
      "CONTRATO DE LOCAÇÃO\n1. O prazo da locação é de\n30 meses, com início em\n1º de março.\n2. O aluguel é de R$ 900,00.";
    expect(tidyExtractedText(pdf)).toBe(
      "CONTRATO DE LOCAÇÃO\n1. O prazo da locação é de 30 meses, com início em 1º de março.\n2. O aluguel é de R$ 900,00.",
    );
  });

  test("começa uma linha nova em cada cláusula e em cada parágrafo", () => {
    const pdf =
      "CLÁUSULA PRIMEIRA\nO prazo é de um ano\nCláusula 2ª. O aluguel\nvence no dia 5\n\nParágrafo único. Há\ntolerância";
    expect(tidyExtractedText(pdf)).toBe(
      "CLÁUSULA PRIMEIRA\nO prazo é de um ano\nCláusula 2ª. O aluguel vence no dia 5\nParágrafo único. Há tolerância",
    );
  });

  test("uma sigla no começo da linha não vira título quando a frase ficou aberta", () => {
    expect(tidyExtractedText("3. Será reajustado pelo\nIGP-M/FGV.")).toBe(
      "3. Será reajustado pelo IGP-M/FGV.",
    );
  });

  test("junta a palavra separada por hífen no fim da linha", () => {
    expect(tidyExtractedText("o loca-\ntário pagará")).toBe("o locatário pagará");
  });
});
