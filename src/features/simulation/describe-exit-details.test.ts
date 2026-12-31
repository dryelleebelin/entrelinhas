import { describe, expect, test } from "vitest";
import { absent, clause, referenceRules } from "@/domain/lease/fixtures";
import type { Penalty } from "@/domain/lease/types";
import { describeExitDetails } from "./describe-exit-details";

const plain = (value: unknown) => JSON.parse(JSON.stringify(value).replaceAll("\u00a0", " "));

describe("a multa mês a mês", () => {
  test("contrato proporcional com isenção", () => {
    const waiver = { afterMonths: 12, noticeDays: 30 };
    const earlyExit = clause<Penalty>({ kind: "rents", rents: 3, proportional: true, waiver }, "5");
    const rules = { ...referenceRules, earlyExit };
    expect(plain(describeExitDetails(rules))).toEqual({
      intro:
        "Você pode pagar até R$ 7.200,00 (3 aluguéis), e esse valor diminui R$ 240,00 a cada mês cumprido.",
      amountLabels: ["Multa"],
      rows: [
        { when: "3 meses", remaining: "27 meses", amounts: ["R$ 6.480,00"] },
        { when: "6 meses", remaining: "24 meses", amounts: ["R$ 5.760,00"] },
        { when: "9 meses", remaining: "21 meses", amounts: ["R$ 5.040,00"] },
        { when: "12 meses, com aviso", remaining: "18 meses", amounts: ["R$ 0,00"] },
        { when: "12 meses, sem aviso", remaining: "18 meses", amounts: ["R$ 4.320,00"] },
        { when: "18 meses, sem aviso", remaining: "12 meses", amounts: ["R$ 2.880,00"] },
        { when: "24 meses, sem aviso", remaining: "6 meses", amounts: ["R$ 1.440,00"] },
      ],
    });
  });

  test("multa cheia mostra o contrato e a conta proporcional", () => {
    const details = plain(describeExitDetails(referenceRules));
    expect(details.intro).toBe(
      "O contrato cobra R$ 7.200,00 (3 aluguéis) em qualquer mês. Na conta proporcional, esse valor diminui R$ 240,00 a cada mês cumprido.",
    );
    expect(details.amountLabels).toEqual(["No contrato", "Proporcional"]);
    expect(details.rows[0].amounts).toEqual(["R$ 7.200,00", "R$ 6.480,00"]);
  });

  test("valor fixo que não divide certo diz que a queda é aproximada", () => {
    const earlyExit = clause({ kind: "fixed" as const, amountCents: 500_000, proportional: true }, "5");
    expect(plain(describeExitDetails({ ...referenceRules, earlyExit }))).toMatchObject({
      intro: "Você pode pagar até R$ 5.000,00, e esse valor diminui cerca de R$ 166,67 a cada mês cumprido.",
    });
  });

  test("sem a multa, não há o que detalhar", () => {
    expect(describeExitDetails({ ...referenceRules, earlyExit: absent })).toBeNull();
  });
});
