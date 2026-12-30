import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const LEASE = [
  "CONTRATO DE LOCAÇÃO. Locatária: Maria Souza, CPF 123.456.789-09.",
  "1. O prazo da locação é de 20 meses, com início em 1º de março de 2026.",
  "2. O aluguel mensal é de R$ 1.500,00, com vencimento no dia 5 de cada mês.",
  "3. Na devolução antecipada, a locatária pagará multa de dois aluguéis.",
  "4. O atraso no pagamento gera multa de 10% e juros legais.",
];

const headline = (page: Page) => page.getByRole("heading", { level: 1 });

async function readLease(page: Page, text: string) {
  await page.goto("/");
  await page.getByRole("link", { name: "Usar meu contrato" }).click();
  await page.getByRole("textbox", { name: "Texto do contrato" }).fill(text);
  await page.getByRole("button", { name: "Ler o contrato" }).click();
  await page.getByRole("button", { name: "Simular" }).click();
}

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
}

test("lê o contrato da pessoa e simula com ele", async ({ page }) => {
  await readLease(page, LEASE.join("\n"));
  await expect(headline(page)).toHaveText("Sair no fim de novembro de 2026 custa R$ 1.650,00.");
  expect(await page.locator("p[data-lit] b").allTextContents()).toEqual(["1.", "2.", "3."]);
  await page.waitForTimeout(800); // o marca-texto termina de crescer
  await expectAccessible(page);
});

test("o que não dá para ler fica fora da conta, com explicação", async ({ page }) => {
  await readLease(page, LEASE.join("\n"));
  await page.getByRole("button", { name: "E se eu atrasar?" }).click();
  await expect(headline(page)).toHaveText("Ainda não dá para calcular o atraso.");
  await expect(page.locator("main")).toContainText("O contrato trata disso, mas a leitura não chegou");
  await page.getByRole("button", { name: "E se o aluguel subir?" }).click();
  await expect(headline(page)).toHaveText("O contrato não diz como o aluguel é reajustado.");
  await expectAccessible(page);
});

test("lê também o texto copiado de um PDF, com as linhas cortadas", async ({ page }) => {
  await readLease(
    page,
    LEASE.join("\n").replace("início em ", "início em\n").replace("multa de dois", "multa de\ndois"),
  );
  await expect(headline(page)).toHaveText("Sair no fim de novembro de 2026 custa R$ 1.650,00.");
});
