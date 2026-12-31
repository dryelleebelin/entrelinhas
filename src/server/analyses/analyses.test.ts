import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { readContract } from "@/domain/reader/read-contract";
import { checkRules } from "@/domain/lease/proof";
import type { SharedAnalysis } from "@/domain/lease/shared-analysis";
import type { Database } from "@/server/db/client";
import { analyses } from "@/server/db/schema";
import { createTestDatabase } from "../../../tests/support/database";
import { deleteAnalysis, findAnalysis, saveAnalysis } from "./analyses";

const text = [
  "1. O prazo da locação é de 30 meses.",
  "2. O aluguel é de R$ 2.400,00 por mês.",
  "3. Na devolução antecipada, a multa é de três aluguéis.",
  "3.1. Após 12 meses, o locatário fica isento da multa, desde que avise com 30 dias de antecedência.",
].join("\n");
const rules = readContract(text);
const analysis: SharedAnalysis = {
  text,
  rules,
  statuses: checkRules(text, rules),
  confirmed: ["rentCents"],
  corrected: [],
};
const now = new Date("2026-12-30T15:00:00Z");
const daysLater = (days: number) => new Date(now.getTime() + days * 86_400_000);

let db: Database;
let close: () => Promise<void>;
beforeAll(async () => {
  ({ db, close } = await createTestDatabase());
});
afterAll(() => close());
beforeEach(async () => {
  await db.delete(analyses);
});

async function save(at = now, perDay = 100) {
  const saved = await saveAnalysis(db, analysis, { now: at, perDay });
  if (!saved.ok) throw new Error("não salvou");
  return saved;
}

describe("análises guardadas", () => {
  test("volta igual pelo endereço, com validade de 30 dias", async () => {
    const { token, expiresAt } = await save();
    expect(expiresAt).toEqual(daysLater(30));
    expect(await findAnalysis(db, token, now)).toEqual({ analysis, expiresAt });
  });

  test("o endereço tem 256 bits aleatórios, e o banco só guarda o hash dele", async () => {
    const [first, second] = [await save(), await save()];
    expect(first.token).toMatch(/^[\w-]{43}$/);
    expect(first.token).not.toBe(second.token);
    expect(JSON.stringify(await db.select().from(analyses))).not.toContain(first.token);
  });

  test("vencida, não abre mais", async () => {
    const { token } = await save();
    expect(await findAnalysis(db, token, daysLater(29.9))).not.toBeNull();
    expect(await findAnalysis(db, token, daysLater(30))).toBeNull();
  });

  test("cada gravação apaga as vencidas", async () => {
    await save();
    await save(daysLater(10));
    await save(daysLater(31));
    expect(await db.select().from(analyses)).toHaveLength(2);
  });

  test("apagar vale na hora, e só para aquele endereço", async () => {
    const [first, second] = [await save(), await save()];
    expect(await deleteAnalysis(db, first.token)).toBe(true);
    expect(await findAnalysis(db, first.token, now)).toBeNull();
    expect(await findAnalysis(db, second.token, now)).not.toBeNull();
    expect(await deleteAnalysis(db, first.token)).toBe(false);
  });

  test.each(["", "curto", "x".repeat(43) + "!", "a".repeat(5000)])(
    "endereço malformado não abre nada",
    async (token) => {
      expect(await findAnalysis(db, token, now)).toBeNull();
      expect(await deleteAnalysis(db, token)).toBe(false);
    },
  );

  test("há um limite de links novos por dia, para o banco gratuito não encher", async () => {
    await save(now, 2);
    await save(now, 2);
    expect(await saveAnalysis(db, analysis, { now, perDay: 2 })).toEqual({ ok: false });
    expect((await saveAnalysis(db, analysis, { now: daysLater(1), perDay: 2 })).ok).toBe(true);
  });

  test("regra gravada fora do formato não quebra a página", async () => {
    const { token } = await save();
    await db.update(analyses).set({ rules: { termMonths: "x" } as never });
    expect(await findAnalysis(db, token, now)).toBeNull();
  });
});
