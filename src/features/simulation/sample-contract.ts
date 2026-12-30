import type { SimulationContract } from "./contract";

const term =
  "O prazo da locação é de 30 meses, com início em 1º de março de 2026 e término em 31 de agosto de 2028.";
const rent = "O aluguel mensal é de R$ 2.400,00, com vencimento no dia 5 de cada mês.";
const adjustment = "O valor será reajustado a cada 12 meses pela variação do IPCA.";
const late = "O atraso no pagamento gera multa de 10% e juros de 1% ao mês, contados por dia.";
const earlyExit =
  "Na devolução antecipada, o locatário pagará multa de três aluguéis, qualquer que seja o tempo já cumprido.";
const notice = "A intenção de sair deve ser comunicada por escrito, com 30 dias de antecedência.";

export const sampleContract: SimulationContract = {
  label: "Contrato de aluguel, Rua das Acácias 118",
  title: "Contrato de locação residencial",
  text: [term, rent, adjustment, late, earlyExit, notice]
    .map((clause, index) => `${index + 1}. ${clause}`)
    .join("\n"),
  rules: {
    termMonths: { value: 30, excerpt: term, number: "1" },
    startDate: { value: "2026-03-01", excerpt: term, number: "1" },
    rentCents: { value: 240_000, excerpt: rent, number: "2" },
    dueDay: { value: 5, excerpt: rent, number: "2" },
    adjustment: {
      value: { index: "IPCA", everyMonths: 12, capPercent: null },
      excerpt: adjustment,
      number: "3",
    },
    late: { value: { finePercent: 10, monthlyInterestPercent: 1 }, excerpt: late, number: "4" },
    earlyExit: { value: { kind: "rents", rents: 3, proportional: false }, excerpt: earlyExit, number: "5" },
    noticeDays: { value: 30, excerpt: notice, number: "6" },
  },
};
