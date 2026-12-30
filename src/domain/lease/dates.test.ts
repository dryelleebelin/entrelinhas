import { describe, expect, test } from "vitest";
import { addMonths, exitDate, monthsBetween } from "./dates";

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

describe("monthsBetween", () => {
  test.each([
    ["2027-05-01", "2029-10-31", 30],
    ["2027-02-10", "2028-02-09", 12],
    ["2027-01-31", "2027-02-27", 1],
    ["2026-04-15", "2028-04-15", 24],
  ])("de %s a %s são %i meses", (start, end, months) => {
    expect(monthsBetween(start, end)).toBe(months);
  });

  test("não arredonda um período quebrado nem aceita datas trocadas", () => {
    expect(monthsBetween("2027-03-10", "2028-08-25")).toBeNull();
    expect(monthsBetween("2028-03-10", "2027-03-09")).toBeNull();
  });
});
