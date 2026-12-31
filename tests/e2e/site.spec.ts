import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("endereço que não existe tem página própria, com saída", async ({ page }) => {
  const response = await page.goto("/nao-existe");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Esta página não existe.");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.getByRole("link", { name: "Ver a simulação" }).click();
  await expect(page).toHaveURL("/");
});

test("ícone, título, descrição e imagem de compartilhamento existem de verdade", async ({
  page,
  request,
}) => {
  await page.goto("/");
  await expect(page).toHaveTitle("Entrelinhas: teste o contrato antes de assinar");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /contrato de aluguel/);
  await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute("content", "pt_BR");
  await expect(page.locator('meta[property="og:image:alt"]')).toHaveAttribute("content", /cláusula/);

  const image = await page.locator('meta[property="og:image"]').getAttribute("content");
  const icon = await page.locator('link[rel="icon"]').getAttribute("href");
  for (const address of [image, icon]) {
    const { pathname, search } = new URL(address ?? "", page.url());
    const file = await request.get(pathname + search);
    expect(file.status()).toBe(200);
    expect(file.headers()["content-type"]).toMatch(/^image\//);
  }
  for (const path of ["/robots.txt", "/sitemap.xml"]) expect((await request.get(path)).status()).toBe(200);
});

test("nenhuma página quebra a política de segurança nem deixa aviso no console", async ({ page }) => {
  const notices: string[] = [];
  page.on("console", (message) => {
    if (["warning", "error"].includes(message.type())) notices.push(message.text());
  });
  page.on("pageerror", (error) => notices.push(error.message));
  for (const path of ["/", "/contrato", "/privacidade"]) {
    const response = await page.goto(path, { waitUntil: "networkidle" });
    expect(response?.headers()["content-security-policy"]).toContain("connect-src 'self'");
  }
  expect(notices).toEqual([]);
});

test("a simulação inteira funciona só com o teclado, na ordem da tela", async ({ page, browserName }) => {
  await page.goto("/");
  const names: string[] = [];
  for (let step = 0; step < 7; step += 1) {
    await page.keyboard.press("Tab");
    names.push(
      await page.evaluate(() => {
        const element = document.activeElement as HTMLElement;
        const { outlineStyle, outlineWidth } = getComputedStyle(element);
        const isVisible = outlineStyle !== "none" && parseFloat(outlineWidth) >= 2;
        return `${element.tagName}${isVisible ? "" : " sem foco visível"}`;
      }),
    );
  }
  // O Safari, de fábrica, não para em links com o Tab, e o WebKit do Playwright só para neles no Linux.
  // A ordem do resto é a mesma.
  const skipsLinks = browserName === "webkit" && process.platform !== "linux";
  const links = skipsLinks ? [] : ["A"];
  const order = [...links, "SELECT", "BUTTON", "BUTTON", "BUTTON", "INPUT", "BUTTON"];
  expect(names.slice(0, order.length)).toEqual(order);
  expect(names.slice(0, order.length).join()).not.toContain("sem foco visível");

  await page.getByRole("button", { name: "E se eu atrasar?" }).focus();
  await page.keyboard.press("Enter");
  await page.getByRole("slider").focus();
  await page.keyboard.press("End");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("60 dias");
});

test("no alto contraste do sistema, a aba escolhida, a régua e as caixas continuam visíveis", async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: "active" });
  await page.goto("/");
  const background = (name: string) =>
    page.getByRole("button", { name }).evaluate((element) => getComputedStyle(element).backgroundColor);
  expect(await background("E se eu sair antes?")).not.toBe(await background("E se eu atrasar?"));

  const borders = await page.evaluate(() =>
    ["section[aria-label=Contrato]", "dl > div", "input[type=range]"].map(
      (selector) => getComputedStyle(document.querySelector(selector) as Element).borderTopStyle,
    ),
  );
  expect(borders).toEqual(["solid", "solid", "solid"]);
});
