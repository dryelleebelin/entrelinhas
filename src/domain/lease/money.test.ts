import { expect, test } from "vitest";
import { divideHalfUp, formatCents } from "./money";

test.each([
  [5n, 2n, 3],
  [7n, 3n, 2],
  [-5n, 2n, -2],
  [-7n, 3n, -2],
  [-8n, 3n, -3],
])("%i ÷ %i arredonda para %i", (numerator, denominator, expected) => {
  expect(divideHalfUp(numerator, denominator)).toBe(expected);
});

test("escreve dinheiro no formato brasileiro", () => {
  expect(formatCents(720_000)).toBe("R$\u00a07.200,00");
});
