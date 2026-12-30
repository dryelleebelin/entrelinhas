import { describe, expect, test } from "vitest";
import { accumulatedOver12Months, type MonthlyRate } from "./accumulated";

const months = (start: string, percents: number[]): MonthlyRate[] =>
  percents.map((percent, offset) => {
    const date = new Date(`${start}-01T00:00:00Z`);
    date.setUTCMonth(date.getUTCMonth() + offset);
    return { month: date.toISOString().slice(0, 10), percent };
  });

// Série 433 do Banco Central, de dezembro de 2025 a novembro de 2026.
const ipca = months("2025-12", [0.33, 0.33, 0.7, 0.88, 0.67, 0.58, 0.16, 0.07, -0.32, 0.82, 0.14, 0.36]);

describe("accumulatedOver12Months", () => {
  test("multiplica as variações mensais, como o IBGE", () => {
    expect(accumulatedOver12Months(ipca)).toEqual({ percent: 4.82, throughMonth: "2026-11-01" });
  });

  test("usa só os 12 meses mais recentes, em qualquer ordem", () => {
    const longer = [...months("2025-10", [9, 9]), ...ipca].reverse();
    expect(accumulatedOver12Months(longer)).toEqual({ percent: 4.82, throughMonth: "2026-11-01" });
  });

  test("não acumula com menos de 12 meses", () => {
    expect(accumulatedOver12Months(ipca.slice(1))).toBeNull();
  });

  test("não acumula se faltar um mês no meio", () => {
    const withGap = [...months("2025-11", [0.1]), ...ipca.filter(({ month }) => month !== "2026-05-01")];
    expect(accumulatedOver12Months(withGap)).toBeNull();
  });
});
