import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const LEASE = [
  "CONTRATO DE LOCAÇÃO. Locatária: Maria Souza.",
  "1. O prazo da locação é de 20 meses, com início em 1º de março de 2026.",
  "2. O aluguel mensal é de R$ 1.500,00, com vencimento no dia 5 de cada mês.",
  "3. Na devolução antecipada, a locatária pagará multa de dois aluguéis.",
  "4. O atraso no pagamento gera multa de 10% e juros legais.",
].join("\n");

const headline = (page: Page) => page.getByRole("heading", { level: 1 });
const rule = (page: Page, name: string) => page.getByRole("button", { name: new RegExp(`^${name}`) });
const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();
const litClauses = (page: Page) => page.locator("p[data-lit] b").allTextContents();

async function expectAccessible(page: Page) {
  await page.waitForTimeout(800); // o marca-texto termina de crescer
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
}

test.beforeEach(async ({ page }) => {
  await page.goto("/contrato");
  await page.getByRole("textbox", { name: "Texto do contrato" }).fill(LEASE);
  await press(page, "Ler o contrato");
  await expect(headline(page)).toHaveText("Confira o que lemos no contrato.");
});

test("confere regra por regra, com o trecho aceso na folha", async ({ page }) => {
  await expect(headline(page)).toBeFocused();
  await expect(rule(page, "Prazo")).toHaveAttribute("aria-expanded", "true");
  expect(await litClauses(page)).toEqual(["1."]);
  await expectAccessible(page);

  await press(page, "Está certo");
  await expect(rule(page, "Prazo")).toContainText("Conferida");
  await expect(rule(page, "Início")).toBeFocused();
  await press(page, "Está certo");
  await expect(rule(page, "Aluguel")).toHaveAttribute("aria-expanded", "true");
  expect(await litClauses(page)).toEqual(["2."]);
  await expect(page.getByText("2 de 8 regras conferidas", { exact: true })).toBeVisible();
});

test("corrigir muda a conta e fica dito na simulação", async ({ page }) => {
  await rule(page, "Saída antecipada").click();
  await press(page, "Corrigir");
  await page.getByLabel("Quantos aluguéis").fill("3");
  await expectAccessible(page);
  await press(page, "Salvar");
  await expect(rule(page, "Saída antecipada")).toContainText("3 aluguéis");
  await expect(rule(page, "Saída antecipada")).toContainText("Corrigida");

  await press(page, "Simular");
  await expect(headline(page)).toHaveText("Sair no fim de novembro de 2026 custa R$ 2.475,00.");
  await expect(page.locator("main")).toContainText("com valor informado por você");
});

test("um valor impossível não é salvo, e o erro aponta o campo", async ({ page }) => {
  await press(page, "Corrigir");
  const months = page.getByLabel("Prazo em meses");
  await months.fill("0");
  await press(page, "Salvar");
  await expect(months).toBeFocused();
  await expect(months).toHaveAttribute("aria-invalid", "true");
  await expect(months).toHaveAccessibleDescription(/número inteiro de meses/);
  await expectAccessible(page);
  await press(page, "Cancelar");
  await expect(rule(page, "Prazo")).toContainText("20 meses");
});

test("não consta tira a regra da conta, e a simulação leva de volta para preencher", async ({ page }) => {
  await rule(page, "Saída antecipada").click();
  await press(page, "Não consta");
  await press(page, "Simular");
  await expect(headline(page)).toHaveText("O contrato não diz quanto custa sair antes.");

  await press(page, "E se eu atrasar?");
  await expect(headline(page)).toHaveText("Ainda não dá para calcular o atraso.");
  await press(page, "Preencher à mão");
  await expect(rule(page, "Atraso")).toHaveAttribute("aria-expanded", "true");
  await expect(rule(page, "Atraso")).toBeFocused();
  await press(page, "Preencher");
  await page.getByLabel("Multa, em %").fill("10");
  await page.getByLabel("Juros ao mês, em %").fill("1");
  await press(page, "Salvar");
  await press(page, "Simular");
  // Volta para a mesma pergunta: 1.500 × 10% + 1.500 × 1% ÷ 30 × 12.
  await expect(headline(page)).toHaveText("Pagar com 12 dias de atraso acrescenta R$ 156,00.");
});

test("a simulação diz se a regra foi conferida", async ({ page }) => {
  await press(page, "Simular");
  await press(page, "Conferir com o texto");
  for (const name of ["Prazo", "Aluguel", "Saída antecipada"]) {
    if ((await rule(page, name).getAttribute("aria-expanded")) === "false") await rule(page, name).click();
    await press(page, "Está certo");
  }
  await press(page, "Simular");
  await expect(page.getByText("Regra conferida por você")).toBeVisible();
  await expectAccessible(page);
});

test("editar o texto mantém o contrato, e as decisões valem enquanto o texto é o mesmo", async ({ page }) => {
  await press(page, "Está certo");
  await press(page, "Editar o texto");
  const sheet = page.getByRole("textbox", { name: "Texto do contrato" });
  await expect(sheet).toHaveValue(LEASE);
  await press(page, "Ler o contrato");
  await expect(rule(page, "Prazo")).toContainText("Conferida");
  await press(page, "Editar o texto");
  await sheet.fill(LEASE.replace("20 meses", "24 meses"));
  await press(page, "Ler o contrato");
  await expect(rule(page, "Prazo")).toContainText("24 meses");
  await expect(rule(page, "Prazo")).toContainText("A conferir");
});
