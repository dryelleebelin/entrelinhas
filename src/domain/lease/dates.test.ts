import { describe, expect, test } from "vitest";
import { addMonths, exitDate } from "./dates";

describe("addMonths", () => {
  test("atravessa a virada de ano", () => {
    expect(addMonths("2026-03-01", 10)).toBe("2027-01-01");
    expect(addMonths("2026-12-15", 1)).toBe("2027-01-15");
  });

  test("usa o último dia quando o mês de destino é mais curto", () => {
    expect(addMonths("2027-01-31", 1)).toBe("2027-02-28");
    expect(addMonths("2028-01-31", 1)).toBe("2028-02-29");
  });
});

describe("exitDate", () => {
  test("a saída é o último dia do mês contratual cumprido", () => {
    expect(exitDate("2026-03-01", 9)).toBe("2026-11-30");
    expect(exitDate("2026-03-01", 30)).toBe("2028-08-31");
  });

  test("atravessa a virada de ano", () => {
    expect(exitDate("2026-03-01", 10)).toBe("2026-12-31");
    expect(exitDate("2026-03-15", 10)).toBe("2027-01-14");
  });
});
