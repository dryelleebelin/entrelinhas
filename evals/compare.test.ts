import { describe, expect, test } from "vitest";
import { compareRule } from "./compare";

const nothing = { value: null, excerpt: null, number: null };
const unread = { value: null, excerpt: "Multa em faixas.", number: "7" };

describe("compareRule", () => {
  test("regra que não existe e não foi lida está certa", () => {
    expect(compareRule("late", nothing, { value: null, clause: null }).outcome).toBe("right");
    expect(compareRule("late", nothing, { value: null, clause: null, why: "absent" }).outcome).toBe("right");
  });

  test("regra que existe, mas não cabe na conta, precisa apontar a cláusula", () => {
    const tiers = { value: null, clause: "7", why: "multa em faixas" };
    expect(compareRule("earlyExit", unread, tiers).outcome).toBe("right");
    expect(compareRule("earlyExit", nothing, tiers).outcome).toBe("left");
  });

  test("achar cláusula onde não há regra não conta como certo", () => {
    expect(compareRule("late", unread, { value: null, clause: null, why: "absent" }).outcome).toBe("left");
  });

  test("valor diferente é erro sem aviso, inclusive quando a regra não existe", () => {
    const read = { value: 100, excerpt: "R$ 1,00", number: "2" };
    expect(compareRule("rentCents", read, { value: null, clause: null, why: "absent" })).toMatchObject({
      outcome: "wrong",
      isMoney: true,
    });
  });
});
