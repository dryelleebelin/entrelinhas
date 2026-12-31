import { describe, expect, test } from "vitest";
import { checkRules } from "../lease/proof";
import { readContract } from "./read-contract";

const read = (...lines: string[]) => readContract(lines.join("\n"));
const absent = { value: null, excerpt: null, number: null };

describe("prazo", () => {
  test.each([
    ["1. O prazo da locação é de 30 meses.", 30],
    ["1. O prazo de locação será de 30 (trinta) meses, prorrogável por mais 12 meses.", 30],
    ["1. A locação dura trinta e seis meses.", 36],
    ["1. O presente contrato vigorará pelo período de 2 (dois) anos.", 24],
    ["1. O contrato vale por um ano.", 12],
    ["1. O prazo da locação é de 1 ano e 6 meses.", 18],
  ])("%s", (line, months) => {
    expect(read(line).termMonths).toEqual({ value: months, excerpt: line.slice(3), number: "1" });
  });

  test("não confunde com aviso, reajuste nem prorrogação", () => {
    const rules = read(
      "1. O reajuste ocorre a cada 12 meses pelo IPCA.",
      "2. Findo o contrato, ele pode ser prorrogado por mais 12 meses.",
      "3. O prazo para comunicar a saída é de 2 meses.",
    );
    expect(rules.termMonths).toEqual(absent);
  });

  test("número e extenso contraditórios: aponta a cláusula sem escolher", () => {
    const line = "O prazo da locação é de 30 (trinta e seis) meses.";
    expect(read(`1. ${line}`).termMonths).toEqual({ value: null, excerpt: line, number: "1" });
  });

  test("duas cláusulas com prazos diferentes: não escolhe", () => {
    const rules = read("1. O prazo da locação é de 30 meses.", "9. O prazo da locação é de 24 meses.");
    expect(rules.termMonths).toMatchObject({ value: null, number: "1" });
  });
});

describe("início", () => {
  test.each([
    ["1. O prazo da locação é de 30 meses, com início em 1º de março de 2026.", "2026-03-01"],
    ["1. A locação vai de 15/08/2026 a 14/08/2029.", "2026-08-15"],
    ["1. O contrato vigora a partir de 10 de janeiro de 2027.", "2027-01-10"],
  ])("%s", (line, date) => {
    expect(read(line).startDate.value).toBe(date);
  });

  test("a data da assinatura não é o início", () => {
    expect(read("Goiânia, 20 de fevereiro de 2026.").startDate).toEqual(absent);
  });
});

describe("aluguel e vencimento", () => {
  test.each([
    ["2. O aluguel mensal é de R$ 2.400,00, com vencimento no dia 5 de cada mês.", 240_000, 5],
    ["2. O aluguel é de R$ 3.150,50 por mês, a pagar até o dia dez.", 315_050, 10],
    [
      "2. O locatário pagará o aluguel mensal de R$ 900,00 (novecentos reais) até o dia 05 (cinco) de cada mês.",
      90_000,
      5,
    ],
    ["2. Pelo aluguel, o locatário pagará mil e duzentos reais mensais, todo dia 1º.", 120_000, 1],
  ])("%s", (line, cents, day) => {
    const { rentCents, dueDay } = read(line);
    expect(rentCents.value).toBe(cents);
    expect(dueDay.value).toBe(day);
  });

  test("não pega caução, condomínio, desconto nem multa no lugar do aluguel", () => {
    const rules = read(
      "1. Será pago condomínio mensal de R$ 450,00.",
      "2. O locatário entrega caução de R$ 4.500,00, equivalente a três aluguéis.",
      "3. O aluguel mensal é de R$ 1.500,00. Se pago até o vencimento, há desconto de R$ 100,00.",
      "4. A devolução antes do prazo gera multa de R$ 3.000,00.",
    );
    expect(rules.rentCents).toMatchObject({ value: 150_000, number: "3" });
  });

  test("dia útil não é um dia fixo do mês: aponta sem valor", () => {
    const line = "O aluguel mensal será pago até o quinto dia útil de cada mês.";
    expect(read(`2. ${line}`).dueDay).toEqual({ value: null, excerpt: line, number: "2" });
  });
});

describe("reajuste", () => {
  const value = (index: string, everyMonths = 12, capPercent: number | null = null) => ({
    index,
    everyMonths,
    capPercent,
  });
  test.each([
    ["3. O valor será reajustado a cada 12 meses pela variação do IPCA.", value("IPCA")],
    ["3. A cada doze meses, o aluguel será corrigido pelo IGP-M acumulado no período.", value("IGP-M")],
    ["3. O aluguel sobe uma vez por ano pelo IPCA, com limite de 5%.", value("IPCA", 12, 5)],
    ["3. O aluguel será reajustado anualmente pelo IGPM/FGV ou, na sua falta, pelo IPCA.", value("IGP-M")],
    ["3. O reajuste será anual, pelo INPC.", value("other")],
    [
      "3. O aluguel será reajustado anualmente pelo IPCA. O reajuste não poderá ultrapassar 6% (seis por cento).",
      value("IPCA", 12, 6),
    ],
    ["3. O aluguel será atualizado anualmente pelo Índice Geral de Preços do Mercado.", value("IGP-M")],
  ])("%s", (line, expected) => {
    expect(read(line).adjustment.value).toEqual(expected);
  });

  test("sem índice ou sem intervalo, aponta sem valor", () => {
    expect(read("3. O aluguel será reajustado anualmente por índice oficial.").adjustment).toMatchObject({
      value: null,
      number: "3",
    });
    expect(read("3. O aluguel será reajustado pelo IPCA.").adjustment).toMatchObject({
      value: null,
      number: "3",
    });
  });

  test("piso de reajuste muda a conta, então não vira valor", () => {
    const rules = read("3. O aluguel será reajustado anualmente pelo IPCA ou por 5%, o que for maior.");
    expect(rules.adjustment).toMatchObject({ value: null, number: "3" });
  });
});

describe("atraso", () => {
  const fee = (finePercent: number, monthlyInterestPercent: number) => ({
    finePercent,
    monthlyInterestPercent,
  });
  test.each([
    ["4. O atraso no pagamento gera multa de 10% e juros de 1% ao mês, contados por dia.", fee(10, 1)],
    [
      "4. Em caso de mora, incidirá multa moratória de 2% (dois por cento), além de juros de 1% (um por cento) ao mês.",
      fee(2, 1),
    ],
    ["4. O pagamento em atraso terá multa de dez por cento e juros de um por cento ao mês.", fee(10, 1)],
    ["4. O atraso gera multa de 10%.", fee(10, 0)],
    ["4. O atraso gera multa de 2% e juros de 0,1% ao dia.", fee(2, 3)],
    ["4. O atraso gera multa de 10%. Incidem ainda juros de 1% ao mês.", fee(10, 1)],
  ])("%s", (line, expected) => {
    expect(read(line).late.value).toEqual(expected);
  });

  test("juntando duas frases, o trecho é contínuo e existe no contrato", () => {
    const text = "4. O atraso gera multa de 10%. Incidem ainda juros de 1% ao mês. O recibo vale como prova.";
    expect(readContract(text).late.excerpt).toBe(
      "O atraso gera multa de 10%. Incidem ainda juros de 1% ao mês.",
    );
  });

  test("juros sem taxa ou sem período: aponta sem valor, e não usa zero", () => {
    expect(read("4. O atraso gera multa de 10% e juros legais.").late).toMatchObject({
      value: null,
      number: "4",
    });
    expect(read("4. O atraso gera multa de 10% e juros de 1%.").late).toMatchObject({
      value: null,
      number: "4",
    });
  });
});

describe("saída antecipada", () => {
  const rents = (amount: number, proportional = false) => ({ kind: "rents", rents: amount, proportional });
  const fixed = (amountCents: number, proportional = false) => ({ kind: "fixed", amountCents, proportional });
  test.each([
    [
      "5. Na devolução antecipada, o locatário pagará multa de três aluguéis, qualquer que seja o tempo já cumprido.",
      rents(3),
    ],
    ["5. Se o locatário devolver a casa antes do fim do prazo, pagará multa de R$ 6.000,00.", fixed(600_000)],
    [
      "5. Quem sair antes paga multa de dois aluguéis, proporcional ao tempo que falta para o fim do prazo.",
      rents(2, true),
    ],
    [
      "5. A rescisão antecipada sujeita o locatário a multa equivalente a 3 (três) meses de aluguel.",
      rents(3),
    ],
    [
      "5. Em caso de desocupação antes do término, a multa será de 3 vezes o valor do aluguel. Ela será reduzida proporcionalmente ao período cumprido.",
      rents(3, true),
    ],
    [
      "5. Se rescindir antes do prazo, o locatário pagará multa de um aluguel, sem redução proporcional.",
      rents(1),
    ],
  ])("%s", (line, expected) => {
    expect(read(line).earlyExit.value).toEqual(expected);
  });

  test("multa por porcentagem do que falta: aponta sem valor", () => {
    const rules = read("5. Na rescisão antecipada, o locatário pagará multa de 20% dos aluguéis restantes.");
    expect(rules.earlyExit).toMatchObject({ value: null, number: "5" });
  });

  test("multa por infração ou atraso não é multa de saída", () => {
    const rules = read(
      "4. O atraso gera multa de 10% e juros de 1% ao mês.",
      "7. A infração de qualquer cláusula gera multa de três aluguéis.",
    );
    expect(rules.earlyExit).toEqual(absent);
  });
});

describe("aviso", () => {
  test.each([
    ["6. A intenção de sair deve ser comunicada por escrito, com 30 dias de antecedência.", 30],
    ["6. O locatário avisará a saída por escrito, com sessenta dias de antecedência.", 60],
    ["6. O aviso de saída é de 30 (trinta) dias, por escrito.", 30],
  ])("%s", (line, days) => {
    expect(read(line).noticeDays.value).toBe(days);
  });

  test("aviso de visita ou de obra não conta", () => {
    expect(
      read("6. O locador avisará com 2 dias de antecedência sobre visitas ao imóvel.").noticeDays,
    ).toEqual(absent);
  });
});

describe("número da cláusula", () => {
  const line = "O prazo da locação é de 30 meses.";
  test.each([
    [`Cláusula 3ª. ${line}`, "3"],
    [`CLÁUSULA TERCEIRA – ${line}`, "3"],
    [`CLÁUSULA DÉCIMA SEGUNDA - DO PRAZO\n${line}`, "12"],
    [`3.1. ${line}`, "3.1"],
    [`4) ${line}`, "4"],
    [line, null],
  ])("%s", (text, number) => {
    expect(readContract(text).termMonths).toEqual({ value: 30, excerpt: line, number });
  });
});

test("texto sem regra nenhuma devolve tudo ausente", () => {
  expect(
    Object.values(read("Receita de bolo.", "Misture 3 ovos.")).every((rule) => rule.excerpt === null),
  ).toBe(true);
});

test("todo valor lido passa na conferência do trecho", () => {
  const text =
    "1. O prazo da locação é de trinta meses, com início em 1º de março de 2026.\n" +
    "2. O aluguel mensal é de dois mil e quatrocentos reais, com vencimento no dia 5 de cada mês.";
  const statuses = checkRules(text, readContract(text));
  expect(statuses).toMatchObject({
    termMonths: "proven",
    startDate: "proven",
    rentCents: "proven",
    dueDay: "proven",
  });
});

describe("na dúvida, aponta a cláusula e não escolhe um valor", () => {
  test.each([
    ["rentCents", "O aluguel mensal é de R$ 1.500,00 (dois mil reais)."],
    ["dueDay", "O aluguel mensal vence no dia 45 de cada mês."],
    ["late", "O atraso gera multa contratual e juros de 1% ao mês."],
    ["earlyExit", "Na devolução antecipada, o locatário pagará multa de 3 (dois) aluguéis."],
    ["earlyExit", "Na devolução antecipada, o locatário pagará multa de R$ 5.000,00 (seis mil reais)."],
    ["noticeDays", "O locatário comunicará a saída com 2 meses de antecedência."],
  ] as const)("%s: %s", (rule, line) => {
    expect(read(`7. ${line}`)[rule]).toEqual({ value: null, excerpt: line, number: "7" });
  });
});

describe("outras formas de dizer o mesmo", () => {
  test("juros sem multa, e juros mensais", () => {
    expect(read("4. O pagamento em atraso terá juros mensais de 1%.").late.value).toEqual({
      finePercent: 0,
      monthlyInterestPercent: 1,
    });
  });

  test("vencimento no dia primeiro", () => {
    expect(read("2. O aluguel vence no dia primeiro de cada mês.").dueDay.value).toBe(1);
  });

  test("multa por sair em reais por extenso", () => {
    const rules = read("5. Na devolução antecipada, o locatário pagará multa de cinco mil reais.");
    expect(rules.earlyExit.value).toEqual({ kind: "fixed", amountCents: 500_000, proportional: false });
  });
});

test("prazo de outra coisa não é prazo do contrato", () => {
  expect(read("1. A pintura tem prazo de 6 meses para terminar.").termMonths).toEqual(absent);
});

test("correção de débito em atraso não é reajuste do aluguel", () => {
  const rules = read("4. O débito será corrigido pelo IGP-M a cada 12 meses.");
  expect(rules.adjustment).toEqual(absent);
});

describe("redações que o título da cláusula explica", () => {
  test("contrato em tópicos, só com os dados", () => {
    const rules = read(
      "2. PRAZO",
      "2.1. 24 meses, de 15/04/2026 a 14/04/2028.",
      "3. ALUGUEL",
      "3.1. R$ 1.275,50 mensais.",
      "3.2. Vencimento: todo dia 15, por boleto.",
      "3.3. Pagamento até o dia 10 tem desconto de 4%.",
      "5. ATRASO",
      "5.1. Multa de 2% sobre o valor vencido.",
      "5.2. Juros de 1% ao mês, calculados por dia.",
      "8. SAÍDA",
      "8.1. Antes do prazo, multa de 2 aluguéis.",
      "8.2. Aviso com 60 dias de antecedência.",
    );
    expect(
      Object.fromEntries(Object.entries(rules).map(([key, { value, number }]) => [key, [value, number]])),
    ).toEqual({
      termMonths: [24, "2.1"],
      startDate: ["2026-04-15", "2.1"],
      rentCents: [127_550, "3.1"],
      dueDay: [15, "3.2"],
      adjustment: [null, null],
      late: [{ finePercent: 2, monthlyInterestPercent: 1 }, "5.1"],
      earlyExit: [{ kind: "rents", rents: 2, proportional: false }, "8.1"],
      noticeDays: [60, "8.2"],
    });
  });

  test("o título não entra no trecho aceso", () => {
    const text =
      "CLÁUSULA OITAVA – DA RESCISÃO ANTECIPADA\nQuem restituir o imóvel antes do prazo pagará multa de 03 (três) aluguéis.";
    expect(readContract(text).earlyExit).toEqual({
      value: { kind: "rents", rents: 3, proportional: false },
      excerpt: "Quem restituir o imóvel antes do prazo pagará multa de 03 (três) aluguéis.",
      number: "8",
    });
  });
});

describe("mais formas de dizer cada regra", () => {
  test.each([
    ["A locação é feita por 36 (trinta e seis) meses, com início em 01/06/2026.", 36],
    ["O imóvel é alugado pelo período de dois anos e seis meses.", 30],
    ["A locação durará 36 meses, tendo início em 01/10/2026.", 36],
    ["O prazo do aluguel é de 12 (doze) meses.", 12],
    ["Fica ajustada a locação pelo prazo certo e improrrogável de 30 meses.", 30],
  ])("prazo: %s", (line, months) => {
    expect(read(`1. ${line}`).termMonths.value).toBe(months);
  });

  test.each([
    ["O contrato terá duração de 3 anos, a contar de 1º de julho de 2026.", "2026-07-01"],
    ["O prazo da locação é de 30 meses, contados de 5 de maio de 2026.", "2026-05-05"],
    ["A locação começa no dia 10/02/27 e dura um ano.", "2027-02-10"],
  ])("início: %s", (line, date) => {
    expect(read(`1. ${line}`).startDate.value).toBe(date);
  });

  test.each([
    ["Pela locação, a LOCATÁRIA pagará R$ 3.100,00 por mês, com vencimento no dia 8.", 310_000, 8],
    [
      "O LOCATÁRIO pagará à LOCADORA a quantia mensal de R$ 2.780,00, até o dia 5 do mês seguinte.",
      278_000,
      5,
    ],
    ["O aluguel mensal é de R$ 800,00 e deve ser pago até o quinto dia de cada mês.", 80_000, 5],
  ])("aluguel e vencimento: %s", (line, cents, day) => {
    const rules = read(`3. ${line} Quitando até o dia 3, abate R$ 100,00.`);
    expect([rules.rentCents.value, rules.dueDay.value]).toEqual([cents, day]);
  });

  test.each([
    ["Incidirá multa de 2% e juros de 12% ao ano sobre o aluguel em atraso.", 2, 1],
    ["Em caso de atraso, o locatário pagará 10% de multa e 1% de juros ao mês.", 10, 1],
  ])("atraso: %s", (line, finePercent, monthlyInterestPercent) => {
    expect(read(`4. ${line}`).late.value).toEqual({ finePercent, monthlyInterestPercent });
  });

  test.each([
    [
      "Se o locatário entregar as chaves antes do fim do prazo, pagará o equivalente a três meses de aluguel como multa.",
      3,
      false,
    ],
    [
      "Se devolverem o imóvel durante o prazo, pagarão multa de 3 aluguéis, calculada de forma proporcional aos meses que faltarem.",
      3,
      true,
    ],
    ["Na devolução antecipada, multa de 3 aluguéis, reduzida conforme o tempo já cumprido.", 3, true],
    [
      "Rescindindo antes do prazo, o inquilino pagará multa de três aluguéis, independentemente de notificação, proporcional ao tempo restante.",
      3,
      true,
    ],
    ["Na devolução antecipada, a multa será de 3 aluguéis, devida por inteiro.", 3, false],
  ])("saída: %s", (line, rents, proportional) => {
    expect(read(`5. ${line}`).earlyExit.value).toEqual({ kind: "rents", rents, proportional });
  });

  test.each([
    [
      "Para deixar o imóvel, a LOCATÁRIA avisará o LOCADOR com pelo menos 30 (trinta) dias de antecedência.",
      30,
    ],
    [
      "Para exercer o direito da cláusula anterior, a LOCATÁRIA notificará o LOCADOR com antecedência mínima de 45 dias.",
      45,
    ],
    ["A LOCATÁRIA deverá dar aviso prévio escrito de 30 (trinta) dias.", 30],
  ])("aviso: %s", (line, days) => {
    expect(read(`6. ${line}`).noticeDays.value).toBe(days);
  });

  test("aviso do locador, de defeito ou de renovação não é aviso de saída", () => {
    const rules = read(
      "1. Se não quiser renovar, o LOCADOR avisará o LOCATÁRIO 60 dias antes do fim do prazo.",
      "2. O LOCATÁRIO comunicará defeitos ao LOCADOR em até 5 dias.",
      "3. O boleto será enviado ao locatário com 5 dias de antecedência.",
    );
    expect(rules.noticeDays).toEqual(absent);
  });

  test("dispensa de multa em outra cláusula não derruba a multa de saída", () => {
    const rules = read(
      "5. Na devolução antecipada, o locatário pagará multa de três aluguéis.",
      "9. Decorridos 6 meses, a troca do fiador não gera multa e fica dispensada de aditivo.",
    );
    expect(rules.earlyExit.value).toMatchObject({ rents: 3 });
  });
});

describe("frases que confundiam o leitor", () => {
  test("o intervalo do reajuste não é o prazo do contrato", () => {
    const rules = read(
      "7. A locação é feita por 36 meses.",
      "10. A cada período de 12 (doze) meses de vigência, o aluguel será corrigido pelo IPCA.",
    );
    expect(rules.termMonths).toMatchObject({ value: 36, number: "7" });
  });

  test("o dia do abono por pontualidade não é o vencimento", () => {
    const rules = read(
      "2. O aluguel mensal é de R$ 900,00, a pagar até o dia 07 (sete) de cada mês.",
      "Parágrafo Primeiro – Será concedido abono de 5% sobre o aluguel quitado até o dia 02 (dois) de cada mês.",
    );
    expect(rules.dueDay.value).toBe(7);
  });

  test("reajuste explicado só pelo título", () => {
    const rules = read("4. REAJUSTE", "4.1. A cada 12 meses, pela variação do IPCA/IBGE no período.");
    expect(rules.adjustment).toMatchObject({
      value: { index: "IPCA", everyMonths: 12, capPercent: null },
      number: "4.1",
    });
  });
});

const summary = (rules: ReturnType<typeof read>) =>
  Object.fromEntries(
    Object.entries(rules)
      .filter(([, { value }]) => value !== null)
      .map(([key, { value }]) => [key, value]),
  );

describe("vocabulário de outros modelos de contrato", () => {
  test.each([
    [
      "O prazo da presente locação é de 30 meses, a iniciar-se em 01/02/2027 e a terminar em 31/07/2029.",
      30,
      "2027-02-01",
    ],
    [
      "Vigorará o ajuste de 1º de maio de 2027 a 31 de outubro de 2029, perfazendo 30 meses.",
      30,
      "2027-05-01",
    ],
    [
      "A locação perdurará por 24 meses e terá por marco inicial o dia 22 de março de 2027.",
      24,
      "2027-03-22",
    ],
    [
      "O contrato começa no dia primeiro de agosto de dois mil e vinte e sete e dura trinta e seis meses.",
      36,
      "2027-08-01",
    ],
    ["A locação vigorará do dia 10 de março de 2027 até o dia 9 de março de 2028.", 12, "2027-03-10"],
    [
      "O inquilino usará a casa por um ano e meio, contado da entrega das chaves, em 1º/03/2027.",
      18,
      "2027-03-01",
    ],
    ["O aluguel vale por 1 (um) ano, entre 10/02/2027 e 09/02/2028.", 12, "2027-02-10"],
  ])("prazo e início: %s", (line, months, date) => {
    const rules = read(`1. ${line}`);
    expect([rules.termMonths.value, rules.startDate.value]).toEqual([months, date]);
  });

  test("datas que não fecham meses inteiros não viram prazo", () => {
    expect(read("1. A locação vigorará de 10/03/2027 a 25/08/2028.").termMonths.value).toBeNull();
  });

  test.each([
    [
      "A contraprestação mensal é de R$ 7.800,00 (sete mil e oitocentos reais), exigível no dia 18 de cada mês.",
      780_000,
      18,
    ],
    ["O LOCATÁRIO pagará mensalmente ao LOCADOR a importância de R$ 950,00, até o dia 10.", 95_000, 10],
    [
      "Todo mês os moradores pagam, juntos, R$ 1.340,00 à dona do imóvel. O pagamento cai no dia 12.",
      134_000,
      12,
    ],
    ["Ela vai pagar 890 reais de aluguel todo mês, no dia 8.", 89_000, 8],
    ["O locatário pagará R$ 2.640,00 mensais até o 5º dia de cada mês.", 264_000, 5],
    ["A remuneração mensal da locação é de R$ 2.990,00, com pagamento até o dia 25.", 299_000, 25],
    ["Valor do aluguel: R$ 1.200,00, vencível todo dia 7.", 120_000, 7],
  ])("aluguel: %s", (line, cents, day) => {
    const rules = read(
      `2. ${line}`,
      "3. Há bônus de R$ 110,00 por mês para o pagamento recebido até o dia 4.",
    );
    expect([rules.rentCents.value, rules.dueDay.value]).toEqual([cents, day]);
  });

  test("numa tabela de valores, o total do mês não é o aluguel", () => {
    const table = [
      "CLÁUSULA 3ª - DOS VALORES E DO PAGAMENTO",
      "3.1. O locatário pagará mensalmente os seguintes valores:",
      "Aluguel proporcional do primeiro mês R$ 1.200,00",
      "Aluguel R$ 2.400,00",
      "Condomínio R$ 480,00",
      "IPTU (parcela mensal) R$ 120,00",
      "Total mensal R$ 3.000,00",
    ];
    expect(read(...table).rentCents).toMatchObject({ value: 240_000, excerpt: "Aluguel R$ 2.400,00" });
  });

  test.each([
    "Total mensal: R$ 3.000,00.",
    "O valor mensal total é de R$ 3.000,00.",
    "O aluguel e os encargos somam o total mensal de R$ 3.000,00.",
  ])("soma de cobranças sozinha não vira aluguel: %s", (line) => {
    expect(read(`3. ${line}`).rentCents.value).toBeNull();
  });

  test("o total do próprio aluguel continua sendo o aluguel", () => {
    expect(read("3. O valor total do aluguel mensal é de R$ 2.400,00.").rentCents.value).toBe(240_000);
  });

  test("condomínio e IPTU mensais não são o aluguel", () => {
    expect(
      read("4. O locatário pagará o condomínio, de R$ 300,00 mensais, e o IPTU, de R$ 90,00 por mês.")
        .rentCents,
    ).toEqual(absent);
  });

  test.each([
    [
      "O valor será revisto a cada período de doze meses pelo IGP-M, ficando convencionado o teto de 7% ao ano.",
      "IGP-M",
      7,
    ],
    [
      "De doze em doze meses, corrigir-se-á o aluguel pelo IVAR, não podendo o acréscimo ultrapassar 8% por correção.",
      "other",
      8,
    ],
    [
      "A cada ano completo, essa quantia será recomposta segundo o Índice Geral de Preços – Mercado.",
      "IGP-M",
      null,
    ],
    [
      "A cada doze meses, o aluguel acompanhará a variação do Índice Nacional de Preços ao Consumidor Amplo.",
      "IPCA",
      null,
    ],
  ])("reajuste: %s", (line, index, capPercent) => {
    expect(read(`4. ${line}`).adjustment.value).toEqual({ index, everyMonths: 12, capPercent });
  });

  test.each([
    ["Pagamento depois do dia 10 leva multa de 2% e mais 1% de juros por mês de atraso.", 2, 1],
    [
      "Em caso de mora, a dívida será majorada em 10%, a título de multa, contando-se juros de 1% por mês.",
      10,
      1,
    ],
    [
      "Pela demora no pagamento, o ocupante deverá multa de dez por cento e juros de um por cento ao mês.",
      10,
      1,
    ],
    ["Se passar do dia, a inquilina paga 5% a mais de multa. O dono não vai cobrar juros.", 5, 0],
    ["Passado o vencimento, somam-se à dívida multa de 8% e juros moratórios de 1% a.m.", 8, 1],
  ])("atraso: %s", (line, finePercent, monthlyInterestPercent) => {
    expect(read(`5. ${line}`).late.value).toEqual({ finePercent, monthlyInterestPercent });
  });

  test.each([
    [
      "Querendo mudar-se antes de completados os 24 meses, arcará com multa de dois aluguéis. Parágrafo primeiro. A multa será cobrada apenas na parte correspondente ao tempo que restar.",
      2,
      true,
    ],
    [
      "Saindo o ocupante antes de vencidos os 36 meses, deverá à proprietária o valor de três aluguéis. Esse valor diminuirá na mesma medida em que o contrato tiver sido cumprido.",
      3,
      true,
    ],
    [
      "A entrega das chaves pela inquilina antes de 31 de outubro de 2029 implicará quantia igual a dois meses de aluguel, a título de cláusula penal.",
      2,
      false,
    ],
    [
      "O inquilino pode encerrar a locação antes de completados os dois anos, com penalidade de quatro aluguéis, abatida na proporção do período cumprido.",
      4,
      true,
    ],
    [
      "A parte que infringir qualquer cláusula ou devolver o imóvel antes do prazo incorrerá em multa de 3 aluguéis.",
      3,
      false,
    ],
    ["Desocupando o imóvel antes do prazo, o locatário pagará multa de um aluguel e meio.", 1.5, false],
  ])("saída: %s", (line, rents, proportional) => {
    expect(read(`7. ${line}`).earlyExit.value).toEqual({ kind: "rents", rents, proportional });
  });

  test("porcentagem de um aluguel não vira um aluguel", () => {
    expect(read("7. Quem sair antes do prazo pagará multa de 50% de um aluguel.").earlyExit).toMatchObject({
      value: null,
      number: "7",
    });
  });

  test.each([
    ["O locatário fará o pedido de desocupação em formulário próprio, 35 dias antes da mudança.", 35],
    ["A desistência será informada à Locadora 30 dias antes da entrega das chaves.", 30],
    [
      "O ocupante dará notícia de sua saída à proprietária, por carta, com sessenta dias de antecedência.",
      60,
    ],
    ["A inquilina pré-avisará o senhorio de sua saída com prazo não inferior a 30 (trinta) dias.", 30],
    [
      "A LOCATÁRIA enviará à LOCADORA comunicação escrita de sua retirada, observada a antecedência mínima de 90 dias.",
      90,
    ],
  ])("aviso: %s", (line, days) => {
    expect(read(`8. ${line}`).noticeDays.value).toBe(days);
  });

  test("aviso de quem é dono não é aviso de saída", () => {
    const rules = read(
      "1. Para retomar o imóvel ao final do contrato, o senhorio notificará o inquilino com 30 dias de antecedência.",
      "2. A dona do imóvel dirá aos moradores, até 90 dias antes do fim, se aceita novo contrato.",
      "3. A proprietária poderá entrar para inspeção, combinando a visita com três dias de antecedência.",
    );
    expect(rules.noticeDays).toEqual(absent);
  });
});

describe("numeração de outros modelos", () => {
  test.each([
    ["Art. 2º - O prazo da locação é de 12 meses.", "2"],
    ["Item 2. O prazo da locação é de 12 meses.", "2"],
    ["Segunda. O prazo da locação é de 12 meses.", "2"],
    ["Décima segunda. O prazo da locação é de 12 meses.", "12"],
    ["CLÁUSULA II - O prazo da locação é de 12 meses.", "2"],
    ["2 - O prazo da locação é de 12 meses.", "2"],
    ["Cláusula Segunda (Tempo). A locação dura 12 meses.", "2"],
  ])("%s", (line, number) => {
    expect(read(line).termMonths).toMatchObject({ value: 12, number });
  });

  test("sem numeração, a multa de uma linha não passa para a outra", () => {
    const rules = read(
      "Se a inquilina for embora antes de fechar os 18 meses, ela paga 1.000 reais ao dono.",
      "Mas ela precisa falar com ele pelo menos 20 dias antes de sair.",
      "Som alto depois das 22h dá multa de 200 reais cada vez.",
    );
    expect(summary(rules)).toEqual({
      earlyExit: { kind: "fixed", amountCents: 100_000, proportional: false },
      noticeDays: 20,
    });
  });

  test("o nome do contrato não é título de cláusula", () => {
    const rules = read("CONTRATO DE ALUGUEL", "A água custa R$ 80,00 por mês e é paga no dia 3.");
    expect(summary(rules)).toEqual({});
  });
});

test("um texto enorme só com números por extenso não trava a página", () => {
  const start = performance.now();
  readContract("vinte e trinta e ".repeat(5000));
  expect(performance.now() - start).toBeLessThan(1500);
});

describe("regras que pedem cuidado", () => {
  test("multa em degraus não vira uma multa única", () => {
    const rules = read(
      "7. Se o locatário sair antes do prazo, pagará multa de: 3 (três) aluguéis, nos primeiros 12 meses; 2 (dois) aluguéis, do 13º ao 24º mês; e 1 (um) aluguel depois disso.",
    );
    expect(rules.earlyExit).toMatchObject({ value: null, number: "7" });
  });

  test.each([
    "valor que não será reduzido em função dos meses já cumpridos",
    "sem abatimento pelo tempo cumprido",
    "não se descontando os meses já cumpridos",
  ])("multa cheia: %s", (ending) => {
    expect(
      read(`7. Quem sair antes do prazo pagará multa de dois aluguéis, ${ending}.`).earlyExit.value,
    ).toEqual({
      kind: "rents",
      rents: 2,
      proportional: false,
    });
  });

  test("contrato que cobra só juros", () => {
    const rules = read(
      "6. O aluguel pago depois do dia combinado terá juros de 1% ao mês. Não será cobrada multa por atraso.",
    );
    expect(rules.late.value).toEqual({ finePercent: 0, monthlyInterestPercent: 1 });
  });

  test("o primeiro pagamento, de poucos dias, não é o aluguel", () => {
    const rules = read(
      "3. Aluguel. O aluguel é de R$ 4.100,00 mensais, pago até o dia 1º de cada mês. O primeiro pagamento, proporcional aos dias de outubro, será de R$ 2.910,00.",
    );
    expect(rules.rentCents.value).toBe(410_000);
  });

  test("aviso na frase seguinte à da saída", () => {
    const rules = read(
      "Se ele for embora antes de completar o ano, paga multa de R$ 1.500,00. E tem que me avisar 30 dias antes.",
    );
    expect(rules.noticeDays.value).toBe(30);
  });

  test("numeração só com algarismos romanos", () => {
    const rules = read(
      "IV - DO PRAZO. O contrato é firmado pelo período de 24 meses.",
      "VI - DO REAJUSTE. A cada período de um ano, o valor será atualizado pelo IPCA acumulado.",
    );
    expect(rules.termMonths).toMatchObject({ value: 24, number: "4" });
    expect(rules.adjustment).toMatchObject({ value: { index: "IPCA", everyMonths: 12 }, number: "6" });
  });

  test("incisos romanos continuam na cláusula numerada", () => {
    const rules = read(
      "Cláusula 5ª. São deveres do locatário:",
      "II - pagar o aluguel de R$ 900,00 por mês, até o dia 5.",
    );
    expect(rules.rentCents).toMatchObject({ value: 90_000, number: "5" });
  });

  test.each([
    ["O aluguel deverá ser quitado no dia 30 de cada mês e, em fevereiro, no último dia.", 30],
    ["Os aluguéis vencem-se todo dia 05 (cinco).", 5],
    ["O aluguel será pago até o décimo dia de cada mês.", 10],
    ["O aluguel vence no dia 15 (quinze) do mês subsequente ao vencido.", 15],
  ])("vencimento: %s", (line, day) => {
    expect(read(`3. ${line}`).dueDay.value).toBe(day);
  });

  test.each([
    [
      "Pagará multa rescisória equivalente a 3 (três) vezes o valor do aluguel, reduzida proporcionalmente, o locatário que sair antes do prazo.",
      3,
      true,
    ],
    [
      "Ocorrendo a rescisão antecipada por iniciativa do inquilino, será devida multa igual a 2 aluguéis, paga integralmente.",
      2,
      false,
    ],
    [
      "Fica estipulada a multa de 3 aluguéis para o locatário que devolver o imóvel antes do prazo, cobrada proporcionalmente ao período restante.",
      3,
      true,
    ],
  ])("saída: %s", (line, rents, proportional) => {
    expect(read(`8. ${line}`).earlyExit.value).toEqual({ kind: "rents", rents, proportional });
  });
});

test("serviço embutido no aluguel não é o aluguel", () => {
  const rules = read(
    "3. O aluguel é de R$ 4.100,00 mensais.",
    "6. A limpeza do jardim, ao custo de R$ 180,00 por mês, já está embutida no aluguel.",
  );
  expect(rules.rentCents.value).toBe(410_000);
});

describe("outras formas vistas na avaliação", () => {
  test("valor antes da palavra multa", () => {
    expect(
      read(
        "Se ele resolver sair antes de completar os 6 meses, me paga R$ 500,00 de multa, não importa quanto tempo falte.",
      ).earlyExit.value,
    ).toEqual({
      kind: "fixed",
      amountCents: 50_000,
      proportional: false,
    });
  });

  test("denúncia antes do termo, com a indenização na frase seguinte", () => {
    const rules = read(
      "10. É facultado ao locatário denunciar o contrato antes do termo final, por escrito, com sessenta dias de antecedência.",
      "Nessa hipótese, indenizará o locador com quatro aluguéis, na proporção do tempo que faltar.",
    );
    expect(rules.earlyExit).toMatchObject({
      value: { kind: "rents", rents: 4, proportional: true },
      number: "10",
    });
    expect(rules.noticeDays.value).toBe(60);
  });

  test("tempo e valor em palavras simples", () => {
    const rules = read(
      "O tempo do contrato é de 18 meses.",
      "O valor é R$ 700,00 por mês, com a água já incluída.",
    );
    expect([rules.termMonths.value, rules.rentCents.value]).toEqual([18, 70_000]);
  });

  test("aviso de venda feito pela dona não é aviso de saída", () => {
    const rules = read(
      "9. Se a locadora decidir vender o imóvel, avisará o locatário com 60 (sessenta) dias de antecedência.",
    );
    expect(rules.noticeDays).toEqual(absent);
  });

  test.each([
    "O inquilino será avisado com 30 dias de antecedência sobre a retomada.",
    "Caso queira o imóvel de volta, notificará a locatária com 90 dias de antecedência.",
  ])("aviso dado a quem aluga: %s", (line) => {
    expect(read(`9. ${line}`).noticeDays).toEqual(absent);
  });

  test("entre o quadro resumo e a cláusula com o mesmo valor, aponta a cláusula", () => {
    const rules = read(
      "Prazo: 30 meses | Início: 05/02/2026 | Término: 04/08/2028",
      "2. A locação vigorará por 30 meses.",
    );
    expect(rules.termMonths).toMatchObject({ value: 30, number: "2" });
  });
});

test("cláusula penal que só o título identifica", () => {
  const rules = read(
    "X – CLÁUSULA PENAL COMPENSATÓRIA",
    "Exercida a faculdade da cláusula anterior, os locatários pagarão quantia correspondente a quatro aluguéis, proporcional ao período remanescente.",
  );
  expect(rules.earlyExit).toMatchObject({
    value: { kind: "rents", rents: 4, proportional: true },
    number: "10",
  });
});

describe("erros sem aviso da medição final", () => {
  test("formulário de papelaria, com os espaços preenchidos", () => {
    const rules = read(
      "2ª - O aluguel mensal é de R$ _980,00_ (_novecentos e oitenta reais_), a pagar até o dia _05_ de cada mês.",
      "3ª - O aluguel será corrigido anualmente pelo índice _IPCA_.",
      "9ª - Em caso de atraso, o aluguel será acrescido de multa de _2_ % e juros de _1_ % ao mês.",
      "11ª - Querendo desocupar o imóvel, o locatário avisará o locador com _30_ dias de antecedência.",
    );
    expect(summary(rules)).toEqual({
      rentCents: 98_000,
      dueDay: 5,
      adjustment: { index: "IPCA", everyMonths: 12, capPercent: null },
      late: { finePercent: 2, monthlyInterestPercent: 1 },
      noticeDays: 30,
    });
  });

  test("multa e juros em alíneas separadas", () => {
    const rules = read(
      "6. Em caso de atraso, o locatário pagará:",
      "a) multa de 10% (dez por cento) sobre o débito;",
      "b) juros de mora de 1% (um por cento) ao mês.",
    );
    expect(rules.late).toMatchObject({ value: { finePercent: 10, monthlyInterestPercent: 1 }, number: "6" });
  });

  test("alínea de juros não supõe multa zero quando a multa está em outra alínea", () => {
    const rules = read(
      "6. Sobre a quantia devida incidirão, na falta de pagamento, os encargos abaixo, sem prejuízo da correção.",
      "a) multa a combinar;",
      "b) juros de mora de 1% ao mês.",
    );
    expect(rules.late).toMatchObject({ value: null, number: "6" });
  });

  test("artigos sem pontuação depois do número", () => {
    const rules = read(
      "Art. 1º O sobrado é locado pelo período de 4 (quatro) anos.",
      "Art. 11. Pela saída antes de completado o período do art. 1º, o locatário pagará o equivalente a 3 aluguéis, diminuindo esse valor na mesma proporção do tempo já cumprido.",
      "Art. 12. O uso para fim comercial dará causa à rescisão imediata e a multa de R$ 2.000,00.",
    );
    expect(rules.termMonths).toMatchObject({ value: 48, number: "1" });
    expect(rules.earlyExit).toMatchObject({
      value: { kind: "rents", rents: 3, proportional: true },
      number: "11",
    });
  });

  test("multa que só a rescisão por outra causa gera não é a de saída", () => {
    const rules = read(
      "12. O uso do imóvel para fim comercial dará causa à rescisão imediata e a multa de R$ 2.000,00.",
    );
    expect(rules.earlyExit.value).toBeNull();
  });

  test("dois pagamentos citados na mesma cláusula: vale o que tem dia", () => {
    const rules = read(
      "2. O valor do aluguel é de 620 reais por mês. O pagamento será feito todo dia 10, em dinheiro ou depósito.",
    );
    expect(rules.dueDay.value).toBe(10);
  });
});

test("linha que só cita outra cláusula não começa uma cláusula nova", () => {
  const rules = read(
    "Cláusula Sétima. A LOCATÁRIA que rescindir a locação antes do prazo estipulado na",
    "Cláusula Terceira pagará multa de quatro aluguéis, devida por inteiro.",
  );
  expect(rules.earlyExit).toMatchObject({
    value: { kind: "rents", rents: 4, proportional: false },
    number: "7",
  });
});
