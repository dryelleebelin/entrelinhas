import { describe, expect, test, vi } from "vitest";
import { fetchMonthlyRates } from "./bcb";

const today = new Date("2026-12-30T15:00:00Z");
const respond = (body: unknown, status = 200) =>
  vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify(body), { status }));

describe("fetchMonthlyRates", () => {
  test("consulta por datas, com folga para o mês que ainda não saiu", async () => {
    const request = respond([{ data: "01/11/2026", valor: "0.36" }]);
    const rates = await fetchMonthlyRates("IPCA", today, request);

    const url = new URL(String(request.mock.calls[0]?.[0]));
    expect(url.pathname).toBe("/dados/serie/bcdata.sgs.433/dados");
    expect(url.searchParams.get("dataInicial")).toBe("01/10/2025");
    expect(url.searchParams.get("dataFinal")).toBe("30/12/2026");
    expect(rates).toEqual([{ month: "2026-11-01", percent: 0.36 }]);
  });

  test("usa a série 189 para o IGP-M", async () => {
    const request = respond([{ data: "01/11/2026", valor: "-0.12" }]);
    expect(await fetchMonthlyRates("IGP-M", today, request)).toEqual([
      { month: "2026-11-01", percent: -0.12 },
    ]);
    expect(String(request.mock.calls[0]?.[0])).toContain("bcdata.sgs.189");
  });

  test.each([
    ["erro do servidor", respond({}, 502)],
    ["resposta vazia", respond([])],
    ["formato inesperado", respond([{ data: "2026-11", valor: "x" }])],
  ])("recusa %s", async (_, request) => {
    await expect(fetchMonthlyRates("IPCA", today, request)).rejects.toThrow();
  });
});
