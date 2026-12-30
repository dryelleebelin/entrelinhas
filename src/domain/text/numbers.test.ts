import { describe, expect, test } from "vitest";
import { parseDate, parseQuantity } from "./numbers";

describe("parseQuantity", () => {
  test.each([
    ["30", 30],
    ["2.400,50", 2400.5],
    ["2.400", 2400],
    ["1.250.000,00", 1_250_000],
    ["0,033", 0.033],
    ["1.5", 1.5],
    ["trinta", 30],
    ["trinta e seis", 36],
    ["tres", 3],
    ["dois mil e quatrocentos", 2400],
    ["mil e duzentos", 1200],
    ["dois mil, trezentos e cinquenta", 2350],
    ["cento e vinte", 120],
    ["meio", 0.5],
  ])("%s", (text, expected) => {
    expect(parseQuantity(text)).toBe(expected);
  });

  test("aceita o extenso entre parênteses quando ele concorda", () => {
    expect(parseQuantity("30 (trinta)")).toBe(30);
    expect(parseQuantity("2.400,00 (dois mil e quatrocentos reais)")).toBe(2400);
    expect(parseQuantity("1.500,50 (mil e quinhentos reais e cinquenta centavos)")).toBe(1500.5);
    expect(parseQuantity("10 (dez por cento)")).toBe(10);
  });

  test("quando número e extenso discordam, não escolhe", () => {
    expect(parseQuantity("30 (trinta e seis)")).toBeNull();
    expect(parseQuantity("2.400,00 (dois mil reais)")).toBeNull();
  });

  test("um parêntese que não é número não atrapalha", () => {
    expect(parseQuantity("5 (sempre o mesmo dia)")).toBe(5);
  });

  test("o que não é número volta vazio", () => {
    expect(parseQuantity("alguns")).toBeNull();
  });
});

test.each([
  ["1º de marco de 2026", "2026-03-01"],
  ["15 de agosto de 2026", "2026-08-15"],
  ["primeiro de maio de 2027", "2027-05-01"],
  ["01/03/2026", "2026-03-01"],
  ["5.4.2026", "2026-04-05"],
  ["31/02/2026", null],
  ["10 de brumario de 2026", null],
])("parseDate: %s", (text, expected) => {
  expect(parseDate(text)).toBe(expected);
});
