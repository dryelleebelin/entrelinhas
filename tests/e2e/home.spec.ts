import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("a página inicial abre em português e sem violação de acessibilidade", async ({ page }) => {
  await page.goto("/");

  await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
});
