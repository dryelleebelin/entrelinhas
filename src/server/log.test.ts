import { expect, test, vi } from "vitest";
import { logError } from "./log";

test("registra o evento e o tipo do erro, nunca a mensagem, que pode trazer o contrato", () => {
  const output = vi.spyOn(console, "error").mockImplementation(() => {});
  const error = Object.assign(new TypeError("Failed query: insert … params: CPF 123.456.789-09"), {
    code: "ECONNREFUSED",
  });

  logError("leitura-do-banco", error);
  logError("sem-erro", "texto solto do contrato");

  expect(output.mock.calls).toEqual([
    ['{"event":"leitura-do-banco","error":"TypeError","code":"ECONNREFUSED"}'],
    ['{"event":"sem-erro","error":"unknown"}'],
  ]);
  output.mockRestore();
});

test("mostra o código da causa, que é onde o Drizzle guarda o erro do Postgres", () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const cause = Object.assign(new Error("valor secreto"), { code: "53300" });
  logError("analise-abrir", new Error("consulta com o contrato", { cause }));
  expect(log).toHaveBeenCalledWith('{"event":"analise-abrir","error":"Error","code":"53300"}');
  log.mockRestore();
});
