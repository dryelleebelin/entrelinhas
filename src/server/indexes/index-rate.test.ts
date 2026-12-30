import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import type { MonthlyRate } from "@/domain/indexes/accumulated";
import type { Database } from "@/server/db/client";
import { indexValues } from "@/server/db/schema";
import { createTestDatabase } from "../../../tests/support/database";
import { getIndexRate } from "./index-rate";

const now = new Date("2026-12-30T15:00:00Z");
const rates: MonthlyRate[] = [0.33, 0.33, 0.7, 0.88, 0.67, 0.58, 0.16, 0.07, -0.32, 0.82, 0.14, 0.36].map(
  (percent, offset) => ({
    month: new Date(Date.UTC(2025, 11 + offset, 1)).toISOString().slice(0, 10),
    percent,
  }),
);
const available = () => vi.fn().mockResolvedValue(rates);
const offline = () => vi.fn().mockRejectedValue(new Error("fora do ar"));

let db: Database;
let close: () => Promise<void>;
beforeAll(async () => {
  ({ db, close } = await createTestDatabase());
});
afterAll(() => close());
beforeEach(async () => {
  await db.delete(indexValues);
});

describe("getIndexRate", () => {
  test("consulta, guarda e devolve o acumulado com a data", async () => {
    const result = await getIndexRate("IPCA", { db, now, load: available() });
    expect(result).toEqual({ percent: 4.82, throughMonth: "2026-11-01", fetchedOn: "2026-12-30" });
    expect(await db.select().from(indexValues)).toHaveLength(12);
  });

  test("não consulta de novo no mesmo dia", async () => {
    await getIndexRate("IPCA", { db, now, load: available() });
    const load = available();
    await getIndexRate("IPCA", { db, now: new Date("2026-12-30T20:00:00Z"), load });
    expect(load).not.toHaveBeenCalled();
  });

  test("com o Banco Central fora do ar, usa o último valor guardado e mostra a data dele", async () => {
    await getIndexRate("IPCA", { db, now, load: available() });
    const later = new Date("2027-01-10T12:00:00Z");
    expect(await getIndexRate("IPCA", { db, now: later, load: offline() })).toEqual({
      percent: 4.82,
      throughMonth: "2026-11-01",
      fetchedOn: "2026-12-30",
    });
  });

  test("atualiza um mês revisado sem duplicar", async () => {
    await getIndexRate("IPCA", { db, now, load: available() });
    const revised = rates.map((rate, position) => (position === 11 ? { ...rate, percent: 0.5 } : rate));
    const later = new Date("2027-01-10T12:00:00Z");
    const result = await getIndexRate("IPCA", { db, now: later, load: vi.fn().mockResolvedValue(revised) });
    expect(result?.percent).toBe(4.96);
    expect(await db.select().from(indexValues)).toHaveLength(12);
  });

  test("sem banco, ainda consulta o Banco Central", async () => {
    expect(await getIndexRate("IPCA", { db: null, now, load: available() })).toMatchObject({ percent: 4.82 });
  });

  test("sem banco e sem Banco Central, não inventa um valor", async () => {
    expect(await getIndexRate("IPCA", { db: null, now, load: offline() })).toBeNull();
    expect(await getIndexRate("IPCA", { db, now, load: offline() })).toBeNull();
  });

  test("a data da consulta segue o horário de Brasília", async () => {
    const lateNight = new Date("2026-12-31T01:30:00Z");
    expect(await getIndexRate("IPCA", { db: null, now: lateNight, load: available() })).toMatchObject({
      fetchedOn: "2026-12-30",
    });
  });
});
