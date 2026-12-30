import { expect, test } from "vitest";
import { formatDay, formatMonth, listClauses } from "./text";

test("escreve mês e dia por extenso, sem depender do fuso", () => {
  expect(formatMonth("2026-11-30")).toBe("novembro de 2026");
  expect(formatDay("2026-12-14")).toBe("14 de dezembro de 2026");
  expect(formatDay("2027-01-01")).toBe("1º de janeiro de 2027");
});

test.each([
  [["4"], "da cláusula 4"],
  [["2", "4"], "das cláusulas 2 e 4"],
  [["1", "2", "5"], "das cláusulas 1, 2 e 5"],
  [[], "do contrato"],
])("cita as cláusulas %j", (numbers, expected) => {
  expect(listClauses(numbers)).toBe(expected);
});
