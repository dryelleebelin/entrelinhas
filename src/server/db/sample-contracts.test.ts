import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { simulateAdjustment } from "@/domain/lease/adjustment";
import { simulateExit } from "@/domain/lease/exit";
import { simulateLate } from "@/domain/lease/late";
import { findExcerpt } from "@/domain/text/excerpts";
import { createTestDatabase } from "../../../tests/support/database";
import type { Database } from "./client";
import { loadSampleContracts, seedSampleContracts } from "./sample-contracts";
import { SAMPLE_CONTRACTS } from "./sample-contracts.data";
import { readContract } from "@/domain/reader/read-contract";
import { sampleContracts } from "./schema";

describe("contratos de exemplo", () => {
  test("são três e diferentes no que importa para as contas", () => {
    const penalties = SAMPLE_CONTRACTS.map(({ rules }) => rules.earlyExit.value);
    expect(penalties).toEqual([
      { kind: "rents", rents: 3, proportional: false },
      { kind: "fixed", amountCents: 600_000, proportional: false },
      { kind: "rents", rents: 2, proportional: true },
    ]);
    expect(SAMPLE_CONTRACTS.map(({ rules }) => rules.adjustment.value)).toEqual([
      { index: "IPCA", everyMonths: 12, capPercent: null },
      { index: "IGP-M", everyMonths: 12, capPercent: null },
      { index: "IPCA", everyMonths: 12, capPercent: 5 },
    ]);
  });

  test.each(SAMPLE_CONTRACTS.map((contract) => [contract.label, contract] as const))(
    "%s: todo trecho existe no texto e as três contas funcionam",
    (_, { text, rules }) => {
      for (const [key, { excerpt, value }] of Object.entries(rules)) {
        expect(value, key).not.toBeNull();
        expect(findExcerpt(text, excerpt ?? ""), key).not.toBeNull();
      }
      expect(simulateExit(rules, 9).ok).toBe(true);
      expect(simulateLate(rules, 12).ok).toBe(true);
      expect(simulateAdjustment(rules, 4.5).ok).toBe(true);
    },
  );
});

describe("carga no banco", () => {
  let db: Database;
  let close: () => Promise<void>;
  beforeAll(async () => {
    ({ db, close } = await createTestDatabase());
  });
  afterAll(() => close());

  test("com o banco vazio ou ausente, usa a cópia do projeto", async () => {
    expect(await loadSampleContracts(null)).toEqual(SAMPLE_CONTRACTS);
    expect(await loadSampleContracts(db)).toEqual(SAMPLE_CONTRACTS);
  });

  test("grava, pode repetir sem duplicar e lê na ordem", async () => {
    await seedSampleContracts(db);
    await seedSampleContracts(db);
    expect(await db.$count(sampleContracts)).toBe(3);
    expect(await loadSampleContracts(db)).toEqual(SAMPLE_CONTRACTS);
  });

  test("regra fora do formato no banco não chega à tela", async () => {
    await db.update(sampleContracts).set({ rules: { termMonths: "30" } as never });
    expect(await loadSampleContracts(db)).toEqual(SAMPLE_CONTRACTS);
  });
});

test.each(SAMPLE_CONTRACTS)("o leitor chega às mesmas regras conferidas à mão: $label", ({ text, rules }) => {
  expect(readContract(text)).toEqual(rules);
});
