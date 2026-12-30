import { expect, test } from "vitest";
import { costMicroUsd } from "./cost";

test("cobra entrada e saída pelo preço do modelo", () => {
  expect(costMicroUsd("claude-opus-5-6", 1_000_000, 0)).toBe(4_000_000);
  expect(costMicroUsd("claude-opus-5-6", 0, 1_000_000)).toBe(20_000_000);
  expect(costMicroUsd("claude-sonnet-5-6", 3000, 1000)).toBe(16_000);
});

test("modelo sem preço conhecido usa o mais caro da tabela, para nunca subestimar", () => {
  expect(costMicroUsd("claude-futuro", 1_000_000, 0)).toBe(10_000_000);
});
