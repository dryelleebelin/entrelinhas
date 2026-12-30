import { expect, test, type Page } from "@playwright/test";

// 640 px equivale a uma tela de 1280 px com zoom de 200%.
const WIDTHS = [360, 390, 640, 768, 1024, 1280, 1440, 1920];
const QUESTIONS = ["E se eu sair antes?", "E se eu atrasar?", "E se o IPCA subir?"];

const measure = (page: Page) =>
  page.evaluate(() => ({
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    clipped: [...document.querySelectorAll("main *, header *")]
      .filter((element) => {
        const { display, clipPath } = getComputedStyle(element);
        return display !== "inline" && clipPath === "none"; // clip-path: só para leitor de tela
      })
      // O endereço do link é mais longo que o campo, que rola por dentro.
      .filter((element) => !element.matches("input[readonly]"))
      .filter((element) => element.scrollWidth > element.clientWidth + 1)
      .map((element) => `${element.tagName} ${element.textContent}`),
    headline: Math.round(document.querySelector("h1")?.getBoundingClientRect().height ?? 0),
    reserved: Math.round(parseFloat(getComputedStyle(document.querySelector("h1") as Element).minHeight)),
  }));

async function checkWidths(page: Page, step: string) {
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    const { overflow, clipped } = await measure(page);
    expect.soft(overflow, `${step}, ${width} px`).toBe(0);
    expect.soft(clipped, `${step}, ${width} px`).toEqual([]);
  }
}

for (const name of QUESTIONS) {
  test(`em nenhuma largura há vazamento, corte ou salto de altura: ${name}`, async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    await page.getByRole("button", { name }).click();
    const slider = page.getByRole("slider");

    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 800 });
      const heights = new Set<number>();
      for (const key of ["Home", "End"]) {
        await slider.press(key);
        const { overflow, clipped, headline, reserved } = await measure(page);
        expect.soft(overflow, `${width} px, ${key}`).toBe(0);
        expect.soft(clipped, `${width} px, ${key}`).toEqual([]);
        heights.add(headline).add(reserved);
      }
      expect.soft([...heights], `altura da manchete e altura reservada em ${width} px`).toHaveLength(1);
    }
  });
}

test("a entrada do contrato cabe em todas as larguras, vazia e com erro, e a conferência também", async ({
  page,
}) => {
  await page.goto("/contrato");
  await page.evaluate(() => document.fonts.ready);
  const check = (step: string) => checkWidths(page, step);
  await check("vazia");
  await page.getByRole("button", { name: "Ler o contrato" }).click();
  await check("com erro");
  const unbroken = "x".repeat(120);
  await page
    .getByRole("textbox")
    .fill(`O locador aluga a casa. O aluguel é de R$ 900,00. CPF 123.456.789-09 ${unbroken} `.repeat(2));
  await page.getByRole("button", { name: "Ler o contrato" }).click();
  await expect(page.getByRole("region", { name: "Contrato", exact: true })).toBeVisible();
  await check("conferência");
  await page.getByRole("button", { name: /^Saída antecipada/ }).click();
  await page.getByRole("button", { name: "Preencher", exact: true }).click();
  await check("formulário");
  await page.getByRole("button", { name: "Simular" }).click();
  await check("simulação sem regra");
});

test("as telas do link privado, a privacidade e a página não encontrada cabem em todas as larguras", async ({
  page,
}) => {
  await page.goto("/contrato");
  await page.evaluate(() => document.fonts.ready);
  const check = (step: string) => checkWidths(page, step);
  const unbroken = "x".repeat(120);
  await page
    .getByRole("textbox")
    .fill(`O locador aluga a casa. O aluguel é de R$ 900,00. CPF 123.456.789-09 ${unbroken} `.repeat(2));
  await page.getByRole("button", { name: "Ler o contrato" }).click();
  await page.getByRole("button", { name: "Simular" }).click();
  await page.getByRole("button", { name: "Criar link privado" }).click();
  await check("prévia do link");
  await page.getByRole("button", { name: "Criar link privado" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Seu link está pronto.");
  await check("link pronto");
  await page.getByRole("link", { name: "Abrir a análise" }).click();
  await page.getByRole("button", { name: "Apagar agora" }).click();
  await check("análise salva");
  await page.goto("/privacidade");
  await check("privacidade");
  await page.goto("/nao-existe");
  await check("página não encontrada");
});

test("no celular, o atalho leva à primeira cláusula acesa", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/");
  await page.getByRole("button", { name: "E se eu atrasar?" }).click();
  await page.getByRole("link", { name: "Ver no contrato" }).click();
  const clause = page.getByText("O aluguel mensal é de R$ 2.400,00");
  await expect(clause).toBeInViewport({ ratio: 1 });
});

for (const path of ["/", "/contrato", "/nao-existe"]) {
  test(`alvos de toque têm pelo menos 44 px de altura em ${path}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto(path);
    for (const target of await page
      .locator("button:visible, a:visible, input:visible, select:visible")
      .all()) {
      const box = await target.boundingBox();
      expect(box?.height, await target.innerText()).toBeGreaterThanOrEqual(44);
    }
  });
}

test("quem pede menos movimento não vê o marca-texto crescer", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const duration = await page
    .locator("span[data-lit]")
    .first()
    .evaluate((element) => getComputedStyle(element).transitionDuration);
  expect(duration).toBe("0s");
});
