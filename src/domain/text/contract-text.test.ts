import { describe, expect, test } from "vitest";
import { checkContractText, MAX_CONTRACT_CHARACTERS } from "./contract-text";

const lease =
  "Contrato de locação residencial. O locador aluga ao locatário a casa da Rua Um, 10, pelo prazo de 30 meses. " +
  "O aluguel mensal é de R$ 1.500,00, com vencimento no dia 5. A devolução antecipada gera multa de três aluguéis.";

describe("checkContractText", () => {
  test("aceita um contrato de aluguel", () => {
    expect(checkContractText(lease)).toEqual({ ok: true });
  });

  test.each([
    ["", "empty"],
    ["  \n ", "empty"],
    ["O aluguel é de R$ 1.500,00.", "too-short"],
    ["a".repeat(MAX_CONTRACT_CHARACTERS + 1), "too-long"],
    ["Receita de bolo: misture farinha, ovos e leite. ".repeat(10), "not-a-lease"],
  ])("recusa o que não dá para ler como contrato (%#)", (text, reason) => {
    expect(checkContractText(text)).toEqual({ ok: false, reason });
  });
});
