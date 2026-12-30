import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("a página de privacidade se abre de qualquer tela e passa no axe", async ({ page }) => {
  for (const path of ["/", "/contrato"]) {
    await page.goto(path);
    await page.getByRole("contentinfo").getByRole("link", { name: "Privacidade e limites" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Seu contrato só é guardado se você pedir.",
    );
  }
  await expect(page.getByRole("article")).toContainText("abre por 30 dias");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("nenhuma visita deixa cookie nem chama outro site", async ({ page, context, baseURL }) => {
  const outside: string[] = [];
  page.on("request", (request) => {
    const url = request.url();
    if (!url.startsWith(baseURL ?? "") && !/^(?:data|blob):/.test(url)) outside.push(url);
  });
  for (const path of ["/", "/contrato", "/privacidade"]) await page.goto(path, { waitUntil: "networkidle" });
  expect(outside).toEqual([]);
  expect(await context.cookies()).toEqual([]);
});
