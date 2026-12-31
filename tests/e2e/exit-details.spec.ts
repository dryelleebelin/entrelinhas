import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const LEASE = [
  "CONTRATO DE LOCAÇÃO DE IMÓVEL RESIDENCIAL",
  "CLÁUSULA 2ª - DO PRAZO",
  "2.1. A locação terá prazo de 30 (trinta) meses, com início em 05/01/2027 e término em 04/07/2029.",
  "CLÁUSULA 3ª - DOS VALORES E DO PAGAMENTO",
  "3.1. O aluguel mensal é de R$ 2.400,00, com vencimento todo dia 10 (dez).",
  "CLÁUSULA 6ª - DA GARANTIA",
  "6.1. Como garantia, o locatário depositará caução de R$ 7.200,00, equivalente a 3 (três) aluguéis.",
  "6.2. A caução será devolvida com os rendimentos ao final da locação, descontados eventuais débitos e danos comprovados.",
  "CLÁUSULA 9ª - DA RESCISÃO",
  "9.1. Se o locatário devolver o imóvel antes do término do prazo, pagará multa de 3 (três) aluguéis, no total de R$ 7.200,00, reduzida proporcionalmente ao período já cumprido.",
  "9.2. Após 12 (doze) meses de locação, o locatário fica isento dessa multa, desde que avise a locadora por escrito com 30 (trinta) dias de antecedência.",
].join("\n");

const headline = (page: Page) => page.getByRole("heading", { level: 1 });
const details = (page: Page) => page.getByRole("region", { name: "A multa ao longo do contrato" });

async function openReview(page: Page) {
  await page.goto("/contrato");
  await page.getByRole("textbox", { name: "Texto do contrato" }).fill(LEASE);
  await page.getByRole("button", { name: "Ler o contrato" }).click();
}

async function simulate(page: Page) {
  await openReview(page);
  await page.getByRole("button", { name: "Simular" }).click();
}

test("multa que acaba depois de 12 meses: a conta sai, com a tabela e a caução", async ({ page }) => {
  await simulate(page);
  await expect(headline(page)).toHaveText("Sair em 4 de outubro de 2027 custa R$ 5.040,00.");
  await expect(page.locator("main")).toContainText(
    "Depois de 12 meses, a multa é zero, desde que você avise",
  );

  const rows = details(page).getByRole("row");
  await expect(rows).toHaveCount(8);
  await expect(rows.nth(1)).toHaveText(/3 meses\s*27 meses\s*R\$\s6\.480,00/);
  await expect(rows.nth(4)).toHaveText(/12 meses, com aviso\s*18 meses\s*R\$\s0,00/);
  await expect(rows.nth(5)).toHaveText(/12 meses, sem aviso\s*18 meses\s*R\$\s4\.320,00/);
  await expect(details(page)).toContainText("caução de R$ 7.200,00");
  await expect(details(page)).toContainText("“A caução será devolvida com os rendimentos");

  await page.waitForTimeout(800); // o marca-texto termina de crescer
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("na régua, a multa zera a partir do 12º mês, com aviso", async ({ page }) => {
  await simulate(page);
  await page.getByRole("slider").fill("12");
  await expect(headline(page)).toHaveText("Sair em 4 de janeiro de 2028, com aviso, não tem multa.");
  await expect(page.getByRole("definition").first()).toHaveText("R$ 4.320,00");
  await expect(page.getByRole("definition").nth(1)).toHaveText("R$ 0,00");
});

test("acende a multa e a isenção, com uma nota da lei só", async ({ page }) => {
  await simulate(page);
  expect(await page.locator("p[data-lit] b").allTextContents()).toEqual(["2.1.", "3.1.", "9.1.", "9.2."]);
  await expect(page.getByText("A Lei do Inquilinato (art. 4º)")).toHaveCount(1);
});

test("a pessoa pode tirar a isenção que não vale", async ({ page }) => {
  await openReview(page);
  await page.getByRole("button", { name: /^Saída antecipada/ }).click();
  await page.getByRole("button", { name: "Corrigir", exact: true }).click();
  await expect(page.getByLabel("Dias de aviso para não pagar a multa")).toHaveValue("30");
  await page.getByLabel("Meses até a multa acabar").fill("");
  await expect(page.getByLabel("Dias de aviso para não pagar a multa")).toHaveCount(0);
  await page.getByRole("button", { name: "Salvar" }).click();
  await page.getByRole("button", { name: "Simular" }).click();
  await page.getByRole("slider").fill("12");
  await expect(headline(page)).toHaveText("Sair em 4 de janeiro de 2028 custa R$ 4.320,00.");
});

test("a tabela aparece só na pergunta sobre sair, e cabe em todas as larguras", async ({ page }) => {
  await simulate(page);
  for (const width of [360, 390, 640, 768, 801, 1024, 1280, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    const overflow = await page.evaluate(() => {
      const panel = document.querySelector('section[aria-label="Simulação"]');
      return [document.documentElement, panel].map((box) => (box ? box.scrollWidth - box.clientWidth : -1));
    });
    expect(overflow, `${width} px`).toEqual([0, 0]);
  }
  await page.getByRole("button", { name: "E se eu atrasar?" }).click();
  await expect(details(page)).toHaveCount(0);
});

test("no computador, a tabela é alcançável só com o teclado", async ({ page, isMobile }) => {
  test.skip(isMobile, "no celular o painel não fica preso à tela");
  await page.setViewportSize({ width: 1280, height: 600 });
  await simulate(page);
  const end = details(page).getByText("Além da multa");
  await expect(end).not.toBeInViewport();
  await page.getByRole("button", { name: "Conferir com o texto" }).focus();
  for (let press = 0; press < 3; press += 1) {
    await page.keyboard.press("PageDown");
    await page.waitForTimeout(300); // a rolagem do navegador é animada
  }
  await expect(end).toBeInViewport({ ratio: 1 });
});
