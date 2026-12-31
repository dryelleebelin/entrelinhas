import { describe, expect, test } from "vitest";
import { detectLeaseKind } from "./lease-kind";

describe("detectLeaseKind", () => {
  test.each([
    "CONTRATO DE LOCAÇÃO COMERCIAL",
    "CONTRATO DE LOCAÇÃO DE IMÓVEL COMERCIAL",
    "Contrato de locação não residencial",
    "INSTRUMENTO PARTICULAR DE LOCAÇÃO DE SALA COMERCIAL",
    "Contrato de aluguel de loja",
    "1. O imóvel destina-se exclusivamente a fins comerciais.",
    "1. O imóvel se destina ao uso não-residencial do locatário.",
    "1. O imóvel será utilizado para fins não residenciais, sendo vedado o uso como moradia.",
    "1. O imóvel destina-se ao comércio de roupas.",
    "Finalidade: comercial",
    "Contrato de arrendamento comercial",
    "1. O locatário usará o imóvel somente para fim comercial.",
    "1. O imóvel será utilizado exclusivamente para atividade comercial de padaria.",
  ])("reconhece o aluguel comercial: %s", (line) => {
    expect(detectLeaseKind(`${line}\n2. O aluguel mensal é de R$ 5.000,00.`)).toBe("commercial");
  });

  test.each([
    "CONTRATO DE LOCAÇÃO POR TEMPORADA",
    "CONTRATO DE LOCAÇÃO RESIDENCIAL POR TEMPORADA",
    "Contrato de aluguel de imóvel para temporada",
    "ALUGUEL DE TEMPORADA",
    "Contrato de locação de temporada",
    "1. O apartamento é alugado para fins de temporada, pelo prazo de 20 dias.",
  ])("reconhece o aluguel por temporada: %s", (line) => {
    expect(detectLeaseKind(`${line}\n2. O aluguel é de R$ 5.000,00.`)).toBe("seasonal");
  });

  test.each([
    "1. O imóvel destina-se a moradia, vedado o uso comercial.",
    "1. O locatário não poderá usar o imóvel para fins comerciais.",
    "1. É proibida a locação por temporada.",
    "1. A sublocação por temporada depende de autorização por escrito.",
    "1. O uso comercial é proibido.",
    "1. Se o locatário der ao imóvel uso comercial, pagará multa.",
    "1. O descumprimento, como o uso comercial, gera multa.",
    "1. A utilização para fins comerciais é motivo de rescisão.",
    "1. A finalidade é residencial, com escritório para uso comercial do locatário.",
    "1. O locador exerce atividade comercial no térreo.",
    "1. É infração mudar o imóvel para uso comercial.",
    "Locadora: Alfa Ltda., com sede no Setor Comercial Sul, sala comercial 12.",
    "Locador: João, comerciante, telefone comercial 0000-0000.",
    "1. As chaves serão devolvidas em horário comercial.",
    "1. O reajuste segue o Índice de Variação de Aluguéis Residenciais.",
    "1. O locatário pode receber visitas durante a alta temporada.",
    "1. O aluguel mensal é de R$ 1.500,00.",
  ])("não dá alarme falso: %s", (line) => {
    expect(detectLeaseKind(line)).toBeNull();
  });

  test("vale o que o contrato diz primeiro sobre ele mesmo", () => {
    expect(
      detectLeaseKind(
        "CONTRATO DE LOCAÇÃO RESIDENCIAL\n9. O locador também aluga o imóvel comercial ao lado.",
      ),
    ).toBeNull();
    expect(
      detectLeaseKind("CONTRATO DE LOCAÇÃO COMERCIAL\n9. Não se aplicam as regras da locação residencial."),
    ).toBe("commercial");
  });
});
