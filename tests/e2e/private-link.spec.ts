import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const LEASE = [
  "CONTRATO DE LOCAÇÃO. Locatária: Maria Souza, CPF 123.456.789-09, telefone (62) 99999-1234.",
  "1. O prazo da locação é de 20 meses, com início em 1º de março de 2026.",
  "2. O aluguel mensal é de R$ 1.500,00, com vencimento no dia 5 de cada mês.",
  "3. Na devolução antecipada, a locatária pagará multa de dois aluguéis.",
  "4. O atraso no pagamento gera multa de 10% e juros de 1% ao mês.",
].join("\n");

const headline = (page: Page) => page.getByRole("heading", { level: 1 });
const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();
const address = (page: Page) => page.getByRole("textbox", { name: "Endereço do link privado" });

async function expectAccessible(page: Page) {
  await page.waitForTimeout(800); // o marca-texto termina de crescer
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
}

async function openPreview(page: Page) {
  await page.goto("/contrato");
  await page.getByRole("textbox", { name: "Texto do contrato" }).fill(LEASE);
  await press(page, "Ler o contrato");
  await press(page, "Está certo");
  await press(page, "Simular");
  await press(page, "Criar link privado");
  await expect(headline(page)).toHaveText("Este é o texto que será salvo.");
}

async function createLink(page: Page): Promise<string> {
  await openPreview(page);
  await press(page, "Criar link privado");
  await expect(headline(page)).toHaveText("Seu link está pronto.");
  return address(page).inputValue();
}

test("mostra o texto mascarado antes de salvar, e nada sai do navegador até a pessoa mandar", async ({
  page,
}) => {
  const sent: string[] = [];
  page.on("request", (request) => {
    if (request.method() !== "GET") sent.push(request.postData() ?? "");
  });
  await openPreview(page);
  await expect(headline(page)).toBeFocused();
  const sheet = page.getByRole("region", { name: "Texto que será salvo" });
  await expect(sheet).toContainText("CPF [CPF], telefone [telefone]");
  await expect(sheet).not.toContainText("123.456");
  await expect(page.getByText("Trocamos por rótulos 1 CPF e 1 telefone.")).toBeVisible();
  await expectAccessible(page);
  expect(sent).toEqual([]);

  await press(page, "Criar link privado");
  await expect(headline(page)).toHaveText("Seu link está pronto.");
  expect(sent).toHaveLength(1);
  expect(sent[0]).not.toMatch(/123\.456|99999/);
  await expectAccessible(page);
});

test("o link abre em outro navegador, com a mesma conta e sem os dados pessoais", async ({
  page,
  browser,
}) => {
  const url = await createLink(page);
  expect(url).toMatch(/\/analise\/[\w-]{43}$/);

  const visitor = await (await browser.newContext()).newPage();
  const opened = await visitor.goto(url);
  expect(opened?.headers()["cache-control"]).toContain("no-store");
  await expect(headline(visitor)).toHaveText("Sair no fim de novembro de 2026 custa R$ 1.650,00.");
  await expect(visitor.locator("main")).toContainText("Contrato salvo");
  await expect(visitor.getByText("Regra ainda não conferida por quem salvou")).toBeVisible();
  await expect(visitor.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, nofollow");
  await expect(visitor.locator('meta[name="referrer"]')).toHaveAttribute("content", "no-referrer");
  await expect(visitor.locator("main")).not.toContainText("123.456");
  await expectAccessible(visitor);
  await visitor.context().close();
});

test("quem abre o link pode apagar, e ele para de abrir na hora", async ({ page }) => {
  const url = await createLink(page);
  await page.goto(url);
  await press(page, "Apagar agora");
  await expect(page.getByRole("button", { name: "Apagar de vez" })).toBeFocused();
  await press(page, "Manter");
  await press(page, "Apagar agora");
  await expectAccessible(page);
  await press(page, "Apagar de vez");
  await expect(headline(page)).toHaveText("A análise foi apagada.");
  await expect(headline(page)).toBeFocused();

  const again = await page.goto(url);
  expect(again?.status()).toBe(404);
  await expect(headline(page)).toHaveText("Este link não abre nenhuma análise.");
  await expectAccessible(page);
});

test("dá para apagar logo depois de criar, e o contrato continua na tela", async ({ page }) => {
  await createLink(page);
  await press(page, "Apagar agora");
  await press(page, "Apagar de vez");
  await expect(headline(page)).toHaveText("A análise foi apagada.");
  await press(page, "Voltar à simulação");
  await expect(headline(page)).toHaveText("Sair no fim de novembro de 2026 custa R$ 1.650,00.");
});

test("com o banco fora do ar, diz que nada foi salvo e deixa tentar de novo", async ({ page }) => {
  await openPreview(page);
  await page.route("**/api/analyses", (route) => route.fulfill({ status: 503 }));
  await press(page, "Criar link privado");
  await expect(page.getByText("Não conseguimos salvar agora. Nada foi salvo.")).toBeVisible();
  await expectAccessible(page);

  await page.unroute("**/api/analyses");
  await press(page, "Criar link privado");
  await expect(headline(page)).toHaveText("Seu link está pronto.");
});

test("se apagar falha, avisa que o link continua valendo", async ({ page }) => {
  await createLink(page);
  await page.route("**/api/analyses/*", (route) => route.fulfill({ status: 503 }));
  await press(page, "Apagar agora");
  await press(page, "Apagar de vez");
  await expect(page.getByText("Não conseguimos apagar. O link continua valendo.")).toBeVisible();
  await page.unroute("**/api/analyses/*");
  await press(page, "Tentar de novo");
  await expect(headline(page)).toHaveText("A análise foi apagada.");
});
