import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { checkRules } from "@/domain/lease/proof";
import { readContract } from "@/domain/reader/read-contract";
import type { Database } from "@/server/db/client";
import { analyses } from "@/server/db/schema";
import { createTestDatabase } from "../../../tests/support/database";
import { handleCreate, handleDelete } from "./handle-analysis";

const TEXT = [
  "CONTRATO DE LOCAÇÃO. Locatária: Maria Souza, CPF 123.456.789-09.",
  "1. O prazo da locação é de 30 meses, com início em 1º de março de 2026.",
  "2. O aluguel mensal é de R$ 2.400,00, com vencimento no dia 5 de cada mês.",
  "3. Na devolução antecipada, a locatária pagará multa de três aluguéis.",
].join("\n");
const rules = readContract(TEXT);
const body = {
  text: TEXT,
  rules,
  statuses: checkRules(TEXT, rules),
  confirmed: ["termMonths"],
  corrected: [],
};
const post = (content: unknown, headers: Record<string, string> = {}) =>
  new Request("https://site.test/api/analyses", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: typeof content === "string" ? content : JSON.stringify(content),
  });

let db: Database;
let close: () => Promise<void>;
beforeAll(async () => {
  ({ db, close } = await createTestDatabase());
});
afterAll(() => close());
beforeEach(async () => {
  await db.delete(analyses);
});

describe("criar link", () => {
  test("mascara no servidor, mesmo que o navegador mande o texto inteiro", async () => {
    const response = await handleCreate(post(body), db);
    expect(response.status).toBe(201);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const [row] = await db.select().from(analyses);
    expect(JSON.stringify(row)).not.toContain("123.456");
    expect(row?.maskedText).toContain("[CPF]");
  });

  test.each([
    ["corpo que não é JSON", "{"],
    ["texto que não é contrato", { ...body, text: "receita de bolo ".repeat(30) }],
    ["regra fora do formato", { ...body, rules: { ...body.rules, dueDay: 5 } }],
    ["nome de regra inventado", { ...body, confirmed: ["senha"] }],
  ])("recusa %s", async (_, content) => {
    expect((await handleCreate(post(content), db)).status).toBe(400);
    expect(await db.select().from(analyses)).toHaveLength(0);
  });

  test("recusa outro tipo de conteúdo, como o de um formulário em outro site", async () => {
    expect((await handleCreate(post(body, { "content-type": "text/plain" }), db)).status).toBe(415);
  });

  test("recusa corpo grande demais", async () => {
    expect((await handleCreate(post({ ...body, extra: "x".repeat(400_000) }), db)).status).toBe(413);
  });

  test("sem banco ou com o banco fora do ar, diz que não deu, sem registrar o contrato", async () => {
    expect((await handleCreate(post(body), null)).status).toBe(503);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const broken = { transaction: () => Promise.reject(new Error(`falhou: ${TEXT}`)) } as unknown as Database;
    expect((await handleCreate(post(body), broken)).status).toBe(503);
    expect(JSON.stringify(log.mock.calls)).not.toContain("Maria");
    log.mockRestore();
  });
});

describe("apagar link", () => {
  test("apaga, e apagar de novo também responde que não existe mais", async () => {
    const { token } = (await (await handleCreate(post(body), db)).json()) as { token: string };
    expect((await handleDelete(token, db)).status).toBe(204);
    expect((await handleDelete(token, db)).status).toBe(204);
    expect(await db.select().from(analyses)).toHaveLength(0);
  });

  test("com o banco fora do ar, não finge que apagou", async () => {
    expect((await handleDelete("a".repeat(43), null)).status).toBe(503);
  });
});
