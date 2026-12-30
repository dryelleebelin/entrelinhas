import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { aiUsage } from "@/server/db/schema";
import type { Database } from "@/server/db/client";
import { createFakeClaude, emptyReading } from "../../../tests/support/claude";
import { createTestDatabase } from "../../../tests/support/database";
import { handleReading, type ReadingConfig } from "./handle-reading";

const lease =
  "Locatária: Maria, CPF 123.456.789-09.\n1. O prazo da locação é de 30 meses.\n" +
  "2. O aluguel mensal é de R$ 1.500,00, com vencimento no dia 5 de cada mês.\n" +
  "3. A devolução antecipada gera multa de três aluguéis, a cargo da locatária.";
const reading = JSON.stringify({
  ...emptyReading,
  rent: { value: 1500, excerpt: "O aluguel mensal é de R$ 1.500,00", number: "2" },
});

let db: Database;
let close: () => Promise<void>;
beforeAll(async () => {
  ({ db, close } = await createTestDatabase());
}, 60_000);
afterAll(() => close());
beforeEach(() => db.delete(aiUsage));

const configWith = (client: ReadingConfig["client"]): ReadingConfig => ({
  db,
  client,
  model: "claude-opus-5-6",
  salt: "sal",
  limits: { perVisitor: 1, perDay: 30 },
});
const request = (body: unknown, headers: Record<string, string> = {}) =>
  new Request("http://localhost/api/read-lease", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.7", ...headers },
    body: JSON.stringify(body),
  });

test("lê o contrato, devolve as regras e registra o uso sem o texto", async () => {
  const { client } = createFakeClaude({ text: reading });
  const response = await handleReading(request({ text: lease }), configWith(client));
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(await response.json()).toMatchObject({ ok: true, rules: { rentCents: { value: 150_000 } } });

  const rows = await db.select().from(aiUsage);
  expect(rows).toMatchObject([{ outcome: "ok", inputTokens: 1000 }]);
  expect(JSON.stringify(rows)).not.toMatch(/aluguel|Maria|203\.0\.113/);
});

test("mascara de novo no servidor, mesmo que o navegador não tenha mascarado", async () => {
  const { client, requests } = createFakeClaude({ text: reading });
  await handleReading(request({ text: lease }), configWith(client));
  expect(JSON.stringify(requests)).not.toContain("123.456.789-09");
  expect(JSON.stringify(requests)).toContain("[CPF]");
});

test("no limite, recusa sem chamar a IA", async () => {
  const { client, requests } = createFakeClaude({ text: reading });
  await handleReading(request({ text: lease }), configWith(client));
  const response = await handleReading(request({ text: lease }), configWith(client));
  expect(response.status).toBe(429);
  expect(await response.json()).toEqual({ ok: false, reason: "visitor-limit" });
  expect(requests).toHaveLength(1);
});

test.each([
  [{ text: "curto" }, 422],
  [{ text: 42 }, 400],
  [{}, 400],
])("texto inválido não chama a IA nem gasta a cota: %j", async (body, status) => {
  const { client, requests } = createFakeClaude({ text: reading });
  const response = await handleReading(request(body), configWith(client));
  expect(response.status).toBe(status);
  expect(await response.json()).toEqual({ ok: false, reason: "invalid-text" });
  expect(requests).toHaveLength(0);
  expect(await db.select().from(aiUsage)).toHaveLength(0);
});

test("só aceita JSON, para outro site não gastar a cota de quem visita", async () => {
  const { client, requests } = createFakeClaude({ text: reading });
  const response = await handleReading(
    request({ text: lease }, { "content-type": "text/plain" }),
    configWith(client),
  );
  expect(response.status).toBe(415);
  expect(requests).toHaveLength(0);
});

test.each([
  [{ stop: "refusal" }, 422, "refused"],
  [{ stop: "max_tokens" }, 502, "incomplete"],
  [{ stop: "schema_enforcement_failed" }, 502, "incomplete"],
  ["offline" as const, 503, "unavailable"],
])("falha da leitura tem resposta própria: %j", async (reply, status, reason) => {
  const { client } = createFakeClaude(reply);
  const response = await handleReading(request({ text: lease }), configWith(client));
  expect(response.status).toBe(status);
  expect(await response.json()).toEqual({ ok: false, reason });
});

test("sem configuração, diz que está fora do ar", async () => {
  const response = await handleReading(request({ text: lease }), null);
  expect(response.status).toBe(503);
  expect(await response.json()).toEqual({ ok: false, reason: "unavailable" });
});

test("nenhuma falha leva o texto do contrato para o registro", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const broken = { ...configWith(createFakeClaude("offline").client), db: null as unknown as Database };
  const response = await handleReading(request({ text: lease }), broken);
  expect(response.status).toBe(503);
  await handleReading(request({ text: lease }), configWith(createFakeClaude({ status: 500 }).client));
  expect(log).toHaveBeenCalled();
  expect(JSON.stringify(log.mock.calls)).not.toMatch(/aluguel|contrato|Maria/);
  log.mockRestore();
});
