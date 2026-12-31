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
const read = (page: Page) => page.getByRole("button", { name: "Ler o contrato" });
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

test("antes do envio, a tela diz quais contratos e arquivos servem", async ({ page }) => {
  const answer = (term: string) => page.locator("dt", { hasText: new RegExp(`^${term}$`) }).locator("+ dd");
  await expect(answer("Serve")).toContainText("Aluguel de casa ou apartamento para morar");
  await expect(answer("Não serve")).toContainText("Aluguel comercial ou por temporada");
  await expect(answer("Não serve")).toContainText("compra e venda");
  await expect(answer("Arquivo")).toContainText("PDF com texto, de até 4 MB");
  await expect(answer("Arquivo")).toContainText("Word");
  await expect(page.getByRole("button", { name: "Escolher PDF" })).toBeInViewport({ ratio: 1 });
});

test("o texto colado é lido no navegador, sem nenhum envio", async ({ page }) => {
  const sent: string[] = [];
  page.on("request", (request) => {
    if (request.method() !== "GET") sent.push(request.url());
  });
  await sheet(page).fill(LEASE.join("\n"));
  await expectAccessible(page);
  await read(page).click();
  await page.getByRole("button", { name: "Simular" }).click();
  await expect(headline(page)).toHaveText("Sair no fim de novembro de 2026 custa R$ 3.150,00.");
  expect(sent).toEqual([]);
});

test("o PDF vira texto na folha e segue para a simulação", async ({ page }) => {
  await choosePdf(page, createPdf([LEASE]));
  await expect(sheet(page)).toHaveValue(/1\. O prazo da locação é de 30 meses/);
  await expect(page.getByText("Lemos o arquivo contrato.pdf. Confira o texto na folha.")).toBeVisible();
  await read(page).click();
  await page.getByRole("button", { name: "Simular" }).click();
  await expect(headline(page)).toHaveText("Sair no fim de novembro de 2026 custa R$ 3.150,00.");
});

test("a folha não traz o cabeçalho das páginas, e cada linha da tabela fica na sua", async ({ page }) => {
  const [title = "", tenant = "", term = "", , exit = ""] = LEASE;
  const withHeader = (number: number, body: Parameters<typeof createPdf>[0][number]) => [
    ...body,
    { text: "IMOBILIÁRIA MODELO", x: 220, y: 815 },
    { text: `Página ${number}`, x: 480, y: 30 },
  ];
  const row = (y: number, name: string, amount: string) => [
    { text: name, x: 50, y },
    { text: amount, x: 250, y },
  ];
  await choosePdf(
    page,
    createPdf([
      withHeader(1, [title, tenant, term, "2. O locatário pagará todo mês, no dia 5:"]),
      withHeader(2, [
        ...row(780, "Aluguel", "R$ 1.500,00"),
        ...row(760, "Condomínio", "R$ 400,00"),
        ...row(740, "Total mensal", "R$ 1.900,00"),
        { text: exit, x: 50, y: 710 },
      ]),
    ]),
  );
  await expect(sheet(page)).toHaveValue(
    [
      title,
      tenant,
      term,
      "2. O locatário pagará todo mês, no dia 5:",
      "Aluguel R$ 1.500,00",
      "Condomínio R$ 400,00",
      "Total mensal R$ 1.900,00",
      exit,
    ].join("\n"),
  );
  await read(page).click();
  await page.getByRole("button", { name: "Simular" }).click();
  await expect(headline(page)).toHaveText("Sair no fim de novembro de 2026 custa R$ 3.150,00.");
});

for (const [title, name] of [
  ["CONTRATO DE LOCAÇÃO COMERCIAL", "comercial"],
  ["CONTRATO DE LOCAÇÃO POR TEMPORADA", "por temporada"],
] as const) {
  test(`contrato ${name} recebe aviso, mas a pessoa pode seguir`, async ({ page }) => {
    const notice = page.getByText(`Este contrato parece ser de aluguel ${name}.`);
    await sheet(page).fill([title, ...LEASE.slice(1)].join("\n"));
    await read(page).click();
    await expect(notice).toBeInViewport({ ratio: 1 });
    await expectAccessible(page);
    await page.getByRole("button", { name: "Simular" }).click();
    await expect(notice).toBeInViewport({ ratio: 1 });
    await expect(headline(page)).toHaveText("Sair no fim de novembro de 2026 custa R$ 3.150,00.");
    await expectAccessible(page);
  });
}

test("contrato de moradia não recebe aviso, mesmo proibindo o uso comercial", async ({ page }) => {
  await sheet(page).fill([...LEASE, "4. É vedado o uso comercial e a locação por temporada."].join("\n"));
  await read(page).click();
  await expect(headline(page)).toHaveText("Confira o que lemos no contrato.");
  await expect(page.getByText("Este contrato parece ser")).toHaveCount(0);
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
  await expect(read(page)).toBeDisabled();
  await expectAccessible(page);
  release();
  await expect(read(page)).toBeEnabled();
});

test("texto vazio ou que não é contrato leva de volta à folha", async ({ page }) => {
  await read(page).click();
  await expect(problem(page)).toContainText("A folha está vazia");
  await expect(sheet(page)).toBeFocused();
  await expect(sheet(page)).toHaveAccessibleDescription(/A folha está vazia/);

  await sheet(page).fill("Receita de bolo: misture farinha, ovos e leite. ".repeat(10));
  await expect(problem(page)).toBeEmpty();
  await read(page).click();
  await expect(problem(page)).toContainText("Não parece um contrato de aluguel");
});

test("o que a pessoa cola antes de a página terminar de carregar não se perde", async ({ page }) => {
  await page.route("**/*.js*", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue();
  });
  await page.goto("/contrato", { waitUntil: "commit" });
  await sheet(page).fill(LEASE.join("\n"));
  await read(page).click();
  await expect(headline(page)).toHaveText("Confira o que lemos no contrato.");
});
