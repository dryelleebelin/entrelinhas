import type { LeaseContract } from "@/domain/lease/contract";

export type SampleContract = LeaseContract & { slug: string };

const acacias = {
  term: "O prazo da locação é de 30 meses, com início em 1º de março de 2026 e término em 31 de agosto de 2028.",
  rent: "O aluguel mensal é de R$ 2.400,00, com vencimento no dia 5 de cada mês.",
  adjustment: "O valor será reajustado a cada 12 meses pela variação do IPCA.",
  late: "O atraso no pagamento gera multa de 10% e juros de 1% ao mês, contados por dia.",
  earlyExit:
    "Na devolução antecipada, o locatário pagará multa de três aluguéis, qualquer que seja o tempo já cumprido.",
  notice: "A intenção de sair deve ser comunicada por escrito, com 30 dias de antecedência.",
};

const monteAzul = {
  property: "O locador entrega ao locatário a casa da Rua Monte Azul, 45, com pintura nova.",
  earlyExit:
    "Se o locatário devolver a casa antes do fim do prazo, pagará multa de R$ 6.000,00, independentemente do período já cumprido.",
  term: "A locação dura trinta e seis meses, de 15 de agosto de 2026 a 14 de agosto de 2029.",
  rent: "O aluguel é de R$ 3.150,00 por mês, a pagar até o dia dez.",
  late: "O pagamento em atraso terá multa de 2% e juros de 1% ao mês, calculados por dia.",
  adjustment: "A cada doze meses, o aluguel será corrigido pelo IGP-M acumulado no período.",
  sublet: "É proibido sublocar a casa sem autorização escrita do locador.",
  notice: "O locatário avisará a saída por escrito, com sessenta dias de antecedência.",
};

const porto = {
  rent: "O aluguel da kitnet é de R$ 1.280,00 e vence no dia 1º de cada mês.",
  term: "O contrato vale por 24 meses, de 1º de fevereiro de 2027 a 31 de janeiro de 2029.",
  guarantee: "A garantia é um seguro-fiança, pago pelo locatário.",
  earlyExit:
    "Quem sair antes paga multa de dois aluguéis, proporcional ao tempo que falta para o fim do prazo.",
  adjustment: "O aluguel sobe uma vez por ano pelo IPCA, com limite de 5%.",
  late: "Quem atrasa paga multa de 5% e juros de 1% ao mês, contados por dia.",
  notice: "O aviso de saída é de 30 dias, por escrito.",
};

const numbered = (clauses: Record<string, string>, label: (position: number) => string) =>
  Object.values(clauses)
    .map((clause, index) => `${label(index + 1)} ${clause}`)
    .join("\n");

/** Contratos fictícios. Os endereços e as cláusulas foram escritos para a demonstração. */
export const SAMPLE_CONTRACTS: SampleContract[] = [
  {
    slug: "rua-das-acacias",
    label: "Contrato de aluguel, Rua das Acácias 118",
    title: "Contrato de locação residencial",
    text: numbered(acacias, (position) => `${position}.`),
    rules: {
      termMonths: { value: 30, excerpt: acacias.term, number: "1" },
      startDate: { value: "2026-03-01", excerpt: acacias.term, number: "1" },
      rentCents: { value: 240_000, excerpt: acacias.rent, number: "2" },
      dueDay: { value: 5, excerpt: acacias.rent, number: "2" },
      adjustment: {
        value: { index: "IPCA", everyMonths: 12, capPercent: null },
        excerpt: acacias.adjustment,
        number: "3",
      },
      late: { value: { finePercent: 10, monthlyInterestPercent: 1 }, excerpt: acacias.late, number: "4" },
      earlyExit: {
        value: { kind: "rents", rents: 3, proportional: false },
        excerpt: acacias.earlyExit,
        number: "5",
      },
      noticeDays: { value: 30, excerpt: acacias.notice, number: "6" },
    },
  },
  {
    slug: "rua-monte-azul",
    label: "Contrato de casa, Rua Monte Azul 45",
    title: "Instrumento particular de locação",
    text: numbered(monteAzul, (position) => `Cláusula ${position}ª.`),
    rules: {
      termMonths: { value: 36, excerpt: monteAzul.term, number: "3" },
      startDate: { value: "2026-08-15", excerpt: monteAzul.term, number: "3" },
      rentCents: { value: 315_000, excerpt: monteAzul.rent, number: "4" },
      dueDay: { value: 10, excerpt: monteAzul.rent, number: "4" },
      adjustment: {
        value: { index: "IGP-M", everyMonths: 12, capPercent: null },
        excerpt: monteAzul.adjustment,
        number: "6",
      },
      late: { value: { finePercent: 2, monthlyInterestPercent: 1 }, excerpt: monteAzul.late, number: "5" },
      earlyExit: {
        value: { kind: "fixed", amountCents: 600_000, proportional: false },
        excerpt: monteAzul.earlyExit,
        number: "2",
      },
      noticeDays: { value: 60, excerpt: monteAzul.notice, number: "8" },
    },
  },
  {
    slug: "avenida-do-porto",
    label: "Contrato de kitnet, Avenida do Porto 902",
    title: "Contrato de locação de kitnet",
    text: numbered(porto, (position) => `${position})`),
    rules: {
      termMonths: { value: 24, excerpt: porto.term, number: "2" },
      startDate: { value: "2027-02-01", excerpt: porto.term, number: "2" },
      rentCents: { value: 128_000, excerpt: porto.rent, number: "1" },
      dueDay: { value: 1, excerpt: porto.rent, number: "1" },
      adjustment: {
        value: { index: "IPCA", everyMonths: 12, capPercent: 5 },
        excerpt: porto.adjustment,
        number: "5",
      },
      late: { value: { finePercent: 5, monthlyInterestPercent: 1 }, excerpt: porto.late, number: "6" },
      earlyExit: {
        value: { kind: "rents", rents: 2, proportional: true },
        excerpt: porto.earlyExit,
        number: "4",
      },
      noticeDays: { value: 30, excerpt: porto.notice, number: "7" },
    },
  },
];
