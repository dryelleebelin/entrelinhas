import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { aiUsage } from "@/server/db/schema";
import { createTestDatabase } from "../../../tests/support/database";
import type { Database } from "@/server/db/client";
import { finishReading, hashVisitor, reserveReading } from "./usage";

const limits = { perVisitor: 3, perDay: 5 };
const now = new Date("2026-12-30T15:00:00Z");
let db: Database;
let close: () => Promise<void>;

beforeAll(async () => {
  ({ db, close } = await createTestDatabase());
}, 60_000);
afterAll(() => close());
beforeEach(() => db.delete(aiUsage));

const reserve = (visitorHash: string, at = now) => reserveReading(db, { visitorHash, limits, now: at });

describe("reserveReading", () => {
  test("cada visitante tem um limite por dia", async () => {
    for (let count = 0; count < 3; count += 1) expect(await reserve("ana")).toMatchObject({ ok: true });
    expect(await reserve("ana")).toEqual({ ok: false, reason: "visitor-limit" });
    expect(await reserve("bia")).toMatchObject({ ok: true });
  });

  test("há um limite total por dia, que vale para todos", async () => {
    for (const visitor of ["a", "b", "c", "d", "e"]) await reserve(visitor);
    expect(await reserve("f")).toEqual({ ok: false, reason: "day-limit" });
  });

  test("pedidos ao mesmo tempo não furam o limite", async () => {
    const results = await Promise.all(Array.from({ length: 8 }, () => reserve("ana")));
    expect(results.filter(({ ok }) => ok)).toHaveLength(3);
  });

  test("o dia vira à meia-noite de Brasília", async () => {
    for (let count = 0; count < 3; count += 1) await reserve("ana", new Date("2026-12-31T02:59:00Z"));
    expect(await reserve("ana", new Date("2026-12-31T02:59:59Z"))).toMatchObject({ ok: false });
    expect(await reserve("ana", new Date("2026-12-31T03:00:00Z"))).toMatchObject({ ok: true });
  });

  test("falha do serviço não gasta a cota de ninguém", async () => {
    const usage = { inputTokens: 0, outputTokens: 0, costMicroUsd: 0 };
    for (let count = 0; count < 3; count += 1) {
      const reservation = await reserve("ana");
      if (!reservation.ok) throw new Error("deveria caber");
      await finishReading(db, reservation.id, { outcome: "unavailable", usage, durationMs: 10 });
    }
    expect(await reserve("ana")).toMatchObject({ ok: true });
  });
});

test("finishReading guarda resultado, tokens, custo e duração", async () => {
  const reservation = await reserve("ana");
  if (!reservation.ok) throw new Error("deveria caber");
  const usage = { inputTokens: 1200, outputTokens: 300, costMicroUsd: 10_800 };
  await finishReading(db, reservation.id, { outcome: "ok", usage, durationMs: 4321 });
  const [row] = await db.select().from(aiUsage);
  expect(row).toMatchObject({
    day: "2026-12-30",
    visitorHash: "ana",
    outcome: "ok",
    ...usage,
    durationMs: 4321,
  });
});

test("o visitante vira um hash com sal, que muda a cada dia", () => {
  const hash = hashVisitor("203.0.113.7", "sal", now);
  expect(hash).toMatch(/^[0-9a-f]{64}$/);
  expect(hashVisitor("203.0.113.7", "sal", now)).toBe(hash);
  expect(hashVisitor("203.0.113.7", "outro", now)).not.toBe(hash);
  expect(hashVisitor("203.0.113.7", "sal", new Date("2027-01-01T15:00:00Z"))).not.toBe(hash);
});
