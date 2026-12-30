import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { createPdf } from "../support/pdf";

const LEASE = [
  "CONTRATO DE LOCAÇÃO",
  "Locatária: Maria Souza, CPF 123.456.789-09, telefone (62) 99999-1234.",
  "1. O prazo da locação é de 30 meses, com início em 1º de março de 2026.",
  "2. O aluguel mensal é de R$ 1.500,00, com vencimento no dia 5 de cada mês.",
  "3. Na devolução antecipada, a locatária pagará multa de três aluguéis.",
];

const sheet = (page: Page) => page.getByRole("textbox", { name: "Texto do contrato" });
const headline = (page: Page) => page.getByRole("heading", { level: 1 });
const review = (page: Page) => page.getByRole("button", { name: "Revisar o texto" });
const problem = (page: Page) => page.locator("main").getByRole("alert");

const choosePdf = (page: Page, bytes: Uint8Array, name = "contrato.pdf") =>
  page
    .locator("input[type=file]")
    .setInputFiles({ name, mimeType: "application/pdf", buffer: Buffer.from(bytes) });

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
}

test.beforeEach(async ({ page }) => {
  await page.goto("/contrato");
  await expect(headline(page)).toHaveText("Cole seu contrato ou envie o PDF.");
});

test("o texto colado é mascarado no navegador, sem nenhum envio", async ({ page }) => {
  const sent: string[] = [];
  page.on("request", (request) => {
    if (request.method() !== "GET") sent.push(request.url());
  });
  await sheet(page).fill(LEASE.join("\n"));
  await expectAccessible(page);
  await review(page).click();

  await expect(headline(page)).toHaveText("É este o texto que a IA vai ler.");
  await expect(headline(page)).toBeFocused();
  await expect(page.getByText("Trocamos por rótulos 1 CPF e 1 telefone.")).toBeVisible();
  await expect(page.locator("mark")).toHaveText(["[CPF]", "[telefone]"]);
  await expect(page.getByText("123.456.789-09")).toHaveCount(0);
  await expect(page.getByText("R$ 1.500,00")).toBeVisible();
  await page.waitForTimeout(800); // o marca-texto termina de crescer
  await expectAccessible(page);
  expect(sent).toEqual([]);

  await page.getByRole("button", { name: "Editar o texto" }).click();
  await expect(sheet(page)).toHaveValue(LEASE.join("\n"));
  await expect(sheet(page)).toBeFocused();
});

test("o PDF vira texto na folha e segue para a revisão", async ({ page }) => {
  await choosePdf(page, createPdf([LEASE]));
  await expect(sheet(page)).toHaveValue(/1\. O prazo da locação é de 30 meses/);
  await expect(page.getByText("Lemos o arquivo contrato.pdf. Confira o texto na folha.")).toBeVisible();
  await review(page).click();
  await expect(page.locator("mark")).toHaveText(["[CPF]", "[telefone]"]);
});

test("o PDF pode ser solto na folha", async ({ page }) => {
  const data = await page.evaluateHandle(
    (bytes) => {
      const transfer = new DataTransfer();
      transfer.items.add(new File([new Uint8Array(bytes)], "solto.pdf", { type: "application/pdf" }));
      return transfer;
    },
    Array.from(createPdf([LEASE])),
  );
  await sheet(page).dispatchEvent("dragover", { dataTransfer: data });
  await expect(page.getByText("Solte o PDF aqui")).toBeVisible();
  await sheet(page).dispatchEvent("drop", { dataTransfer: data });
  await expect(page.getByText("Lemos o arquivo solto.pdf. Confira o texto na folha.")).toBeVisible();
});

test("cada problema no PDF tem uma saída", async ({ page }) => {
  await choosePdf(page, createPdf([[]]));
  await expect(problem(page)).toContainText("Esse PDF parece escaneado");
  await expectAccessible(page);

  await choosePdf(page, new TextEncoder().encode("planilha"));
  await expect(problem(page)).toContainText("Esse arquivo não é um PDF");

  await choosePdf(page, new Uint8Array(4 * 1024 * 1024 + 1));
  await expect(problem(page)).toContainText("O PDF passa de 4 MB");

  await page.route("**/api/pdf-text", (route) => route.abort());
  await choosePdf(page, createPdf([LEASE]));
  await expect(problem(page)).toContainText("O envio do PDF falhou");
});

test("enquanto o PDF é lido, a tela avisa e não aceita outro", async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/pdf-text", async (route) => {
    await held;
    await route.continue();
  });
  await choosePdf(page, createPdf([LEASE]));
  await expect(page.getByRole("button", { name: "Lendo o PDF" })).toBeDisabled();
  await expect(review(page)).toBeDisabled();
  await expectAccessible(page);
  release();
  await expect(review(page)).toBeEnabled();
});

test("texto vazio ou que não é contrato leva de volta à folha", async ({ page }) => {
  await review(page).click();
  await expect(problem(page)).toContainText("A folha está vazia");
  await expect(sheet(page)).toBeFocused();
  await expect(sheet(page)).toHaveAccessibleDescription(/A folha está vazia/);

  await sheet(page).fill("Receita de bolo: misture farinha, ovos e leite. ".repeat(10));
  await expect(problem(page)).toBeEmpty();
  await review(page).click();
  await expect(problem(page)).toContainText("Não parece um contrato de aluguel");
});
