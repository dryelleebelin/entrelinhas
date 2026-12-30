import { expect, test } from "vitest";
import { createPdf } from "../../../../tests/support/pdf";
import { POST } from "./route";

const send = (body: BodyInit, headers: Record<string, string> = {}) =>
  POST(new Request("http://localhost/api/pdf-text", { method: "POST", body, headers }));

test("devolve o texto e proíbe guardar a resposta", async () => {
  const response = await send(createPdf([["1. O aluguel vence no dia 5."]]));
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(await response.json()).toEqual({ ok: true, text: "1. O aluguel vence no dia 5." });
});

test("recusa pelo tamanho anunciado, antes de ler o arquivo", async () => {
  const response = await send("x", { "content-length": String(5 * 1024 * 1024) });
  expect(response.status).toBe(413);
  expect(await response.json()).toEqual({ ok: false, reason: "too-large" });
});

test("problema no arquivo vira erro 422 com o motivo", async () => {
  const response = await send("não é pdf");
  expect(response.status).toBe(422);
  expect(await response.json()).toEqual({ ok: false, reason: "not-pdf" });
});
