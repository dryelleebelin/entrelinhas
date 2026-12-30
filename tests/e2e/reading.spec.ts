import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// A IA é trocada por respostas prontas: aqui se testa a tela, não a leitura.
const LEASE = [
  "CONTRATO DE LOCAÇÃO. Locatária: Maria Souza, CPF 123.456.789-09.",
  "1. O prazo da locação é de 20 meses, com início em 1º de março de 2026.",
  "2. O aluguel mensal é de R$ 1.500,00, com vencimento no dia 5 de cada mês.",
  "3. Na devolução antecipada, a locatária pagará multa de dois aluguéis.",
];
const nothing = { value: null, excerpt: null, number: null };
const RULES = {
  termMonths: { value: 20, excerpt: "O prazo da locação é de 20 meses", number: "1" },
  startDate: { value: "2026-03-01", excerpt: "com início em 1º de março de 2026", number: "1" },
  rentCents: { value: 150_000, excerpt: "O aluguel mensal é de R$ 1.500,00", number: "2" },
  dueDay: { value: 5, excerpt: "com vencimento no dia 5 de cada mês", number: "2" },
  adjustment: nothing,
  late: {
    value: { finePercent: 10, monthlyInterestPercent: 1 },
    excerpt: "multa inventada de 10%",
    number: "4",
  },
  earlyExit: {
    value: { kind: "rents", rents: 2, proportional: false },
    excerpt: "a locatária pagará multa de dois aluguéis",
    number: "3",
  },
  noticeDays: nothing,
};

const headline = (page: Page) => page.getByRole("heading", { level: 1 });
const read = (page: Page) => page.getByRole("button", { name: "Ler o contrato" });

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Usar meu contrato" }).click();
  await page.getByRole("textbox", { name: "Texto do contrato" }).fill(LEASE.join("\n"));
  await page.getByRole("button", { name: "Revisar o texto" }).click();
  await expect(read(page)).toBeVisible();
});

test("lê o texto mascarado e simula com o contrato da pessoa", async ({ page }) => {
  let sent = "";
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/read-lease", async (route) => {
    sent = route.request().postData() ?? "";
    await held;
    await route.fulfill({ json: { ok: true, rules: RULES } });
  });
  await expect(page.getByText("30 dias")).toBeVisible();
  await read(page).click();
  await expect(page.getByRole("status")).toContainText("Procurando as cláusulas");
  await expect(page.getByRole("button", { name: "Editar o texto" })).toBeDisabled();
  await expectAccessible(page);
  release();

  await expect(headline(page)).toHaveText("Sair no fim de novembro de 2026 custa R$ 1.650,00.");
  expect(sent).toContain("[CPF]");
  expect(sent).not.toContain("123.456.789-09");
  expect(await page.locator("p[data-lit] b").allTextContents()).toEqual(["1.", "2.", "3."]);

  await page.getByRole("button", { name: "E se eu atrasar?" }).click();
  await expect(headline(page)).toHaveText("Ainda não dá para calcular o atraso.");
  await expect(page.getByText("A leitura não bate com o texto do contrato")).toBeVisible();
  await page.getByRole("button", { name: "E se o aluguel subir?" }).click();
  await expect(headline(page)).toHaveText("O contrato não diz como o aluguel é reajustado.");
  await expectAccessible(page);
});

for (const [reason, status, message] of [
  ["visitor-limit", 429, "Você já usou as leituras de hoje"],
  ["day-limit", 429, "O site chegou ao limite de leituras de hoje"],
  ["refused", 422, "A IA recusou a leitura deste texto"],
  ["incomplete", 502, "A leitura veio incompleta e foi descartada"],
  ["unavailable", 503, "A leitura por IA está fora do ar"],
] as const) {
  test(`falha com saída útil: ${reason}`, async ({ page }) => {
    await page.route("**/api/read-lease", (route) => route.fulfill({ status, json: { ok: false, reason } }));
    await read(page).click();
    await expect(page.locator("main").getByRole("alert")).toContainText(message);
    await expect(read(page)).toBeEnabled();
    await expectAccessible(page);
  });
}

test("sem a chave da IA, o servidor responde que está fora do ar e os exemplos continuam", async ({
  page,
}) => {
  await read(page).click();
  await expect(page.locator("main").getByRole("alert")).toContainText("A leitura por IA está fora do ar");
  await page.getByRole("link", { name: "Ver os exemplos" }).click();
  await expect(headline(page)).toHaveText("Sair no fim de novembro de 2026 custa R$ 5.040,00.");
});

test("sem conexão, a pessoa não perde o texto", async ({ page }) => {
  await page.route("**/api/read-lease", (route) => route.abort());
  await read(page).click();
  await expect(page.locator("main").getByRole("alert")).toContainText("Não conseguimos falar com o servidor");
  await page.getByRole("button", { name: "Editar o texto" }).click();
  await expect(page.getByRole("textbox")).toHaveValue(LEASE.join("\n"));
});
