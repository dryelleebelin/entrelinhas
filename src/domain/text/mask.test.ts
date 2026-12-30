import { describe, expect, test } from "vitest";
import { maskPersonalData } from "./mask";

const masked = (text: string) => maskPersonalData(text).text;

describe("maskPersonalData", () => {
  test.each([
    ["CPF nº 123.456.789-09", "CPF nº [CPF]"],
    ["CPF 12345678909", "CPF [CPF]"],
    ["inscrito no CPF sob o nº 123456789-09", "inscrito no CPF sob o nº [CPF]"],
    ["CNPJ 12.345.678/0001-95", "CNPJ [CNPJ]"],
    ["RG nº 12.345.678-9 SSP/SP", "RG nº [RG] SSP/SP"],
    ["RG MG-12.345.678", "RG [RG]"],
    ["identidade nº 1234567 SSP/GO", "identidade nº [RG] SSP/GO"],
    ["telefone (62) 99999-1234", "telefone [telefone]"],
    ["celular +55 11 98888 7777", "celular [telefone]"],
    ["fone 3222-4455", "fone [telefone]"],
    ["e-mail maria.souza@exemplo.com.br, solteira", "e-mail [e-mail], solteira"],
    ["agência 1234-5, conta corrente 98765-4", "agência [dado bancário], conta corrente [dado bancário]"],
    ["Ag. 0001 C/C 123456-7", "Ag. [dado bancário] C/C [dado bancário]"],
    ["chave Pix 62999991234", "chave Pix [dado bancário]"],
    ["chave Pix: 3f2b8c1e-9a4d-4e6f-8b7a-1c2d3e4f5a6b", "chave Pix: [dado bancário]"],
  ])("mascara %j", (text, expected) => {
    expect(masked(text)).toBe(expected);
  });

  test("não toca nos números de que as contas dependem", () => {
    const lease =
      "2. O aluguel é de R$ 12.400,00, com vencimento no dia 5. 3. O prazo é de 30 meses, de 01/03/2026 a 31/08/2028. " +
      "4. Multa de 10% e juros de 1% ao mês. Lei nº 8.245/1991, art. 4º. Rua das Acácias, 118, CEP 74000-000.";
    expect(masked(lease)).toBe(lease);
  });

  test("conta o que foi mascarado, por tipo", () => {
    const { found } = maskPersonalData("CPF 123.456.789-09 e CPF 987.654.321-00, tel. (62) 99999-1234");
    expect(found).toEqual({ CPF: 2, telefone: 1 });
  });

  test("mascarar de novo não muda nada", () => {
    const once = masked("CPF 123.456.789-09, agência 1234, e-mail a@b.com");
    expect(masked(once)).toBe(once);
  });

  test("mantém as quebras de linha do contrato", () => {
    expect(masked("1. CPF 123.456.789-09\n2. RG 12.345.678-9")).toBe("1. CPF [CPF]\n2. RG [RG]");
  });
});
