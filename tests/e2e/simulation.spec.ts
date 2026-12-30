import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const headline = (page: Page) => page.getByRole("heading", { level: 1 });
const question = (page: Page, name: string) => page.getByRole("button", { name });
const litClauses = (page: Page) => page.locator("p[data-lit] b").allTextContents();

test.beforeEach(async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error" || message.type() === "warning") problems.push(message.text());
  });
  await page.goto("/");
  await expect(headline(page)).toBeVisible();
  expect(problems).toEqual([]);
});

test("cada pergunta mostra a conta e acende as cláusulas que a geraram", async ({ page }) => {
  await expect(headline(page)).toHaveText("Sair no fim de novembro de 2026 custa R$ 5.040,00.");
  await expect(page.getByText("R$ 7.200,00")).toBeVisible();
  expect(await litClauses(page)).toEqual(["1.", "2.", "5.", "6."]);

  await question(page, "E se eu atrasar?").click();
  await expect(headline(page)).toHaveText("Pagar com 12 dias de atraso acrescenta R$ 249,60.");
  expect(await litClauses(page)).toEqual(["2.", "4."]);

  await question(page, "E se o IPCA subir?").click();
  await expect(headline(page)).toContainText("o aluguel passa a R$ 2.508,00.");
  expect(await litClauses(page)).toEqual(["2.", "3."]);
});

test("a régua funciona só com o teclado e muda os valores na hora", async ({ page }) => {
  const slider = page.getByRole("slider", { name: "Meses cumpridos antes de sair" });
  await slider.focus();
  await slider.press("ArrowRight");
  await expect(headline(page)).toHaveText("Sair no fim de dezembro de 2026 custa R$ 4.800,00.");
  await expect(slider).toHaveAttribute("aria-valuetext", "10 meses cumpridos");

  await slider.press("End");
  await expect(headline(page)).toContainText("R$ 240,00");
  await expect(page.getByText("1 mês que falta")).toBeVisible();
});

test("o resultado é anunciado ao leitor de tela depois da mudança", async ({ page }) => {
  const status = page.getByRole("status");
  await expect(status).toBeEmpty();
  await page.getByRole("slider").focus();
  await page.keyboard.press("ArrowRight");
  await expect(status).toHaveText(
    "Sair no fim de dezembro de 2026 custa R$ 4.800,00. O que o contrato cobra: R$ 7.200,00.",
  );
});

test("a conferência vale para a regra e continua ao trocar de pergunta", async ({ page }) => {
  await question(page, "Conferi esta regra com o texto").click();
  await expect(question(page, "Regra conferida por você")).toBeVisible();

  await question(page, "E se eu atrasar?").click();
  await expect(question(page, "Conferi esta regra com o texto")).toBeVisible();
  await question(page, "E se eu sair antes?").click();
  await expect(question(page, "Regra conferida por você")).toBeVisible();
});

test("a nota da lei só aparece na saída antecipada", async ({ page }) => {
  const note = page.getByText("A Lei do Inquilinato (art. 4º)");
  await expect(note).toBeVisible();
  await question(page, "E se eu atrasar?").click();
  await expect(note).toHaveCount(0);
});

test("não há violação de acessibilidade em nenhuma pergunta", async ({ page }) => {
  for (const name of ["E se eu sair antes?", "E se eu atrasar?", "E se o IPCA subir?"]) {
    await question(page, name).click();
    await page.waitForTimeout(400); // o texto da cláusula termina de mudar de cor
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations, name).toEqual([]);
  }
});
