import { expect, test } from "vitest";
import { describeMasked } from "./describe-masked";

test("diz o que foi trocado por rótulo, no singular e no plural", () => {
  expect(describeMasked({ CPF: 2, telefone: 1 })).toBe("Trocamos por rótulos 2 CPFs e 1 telefone.");
  expect(describeMasked({ "dado bancário": 3, "e-mail": 1, RG: 1 })).toBe(
    "Trocamos por rótulos 3 dados bancários, 1 e-mail e 1 RG.",
  );
});

test("avisa quando não achou nada, sem prometer que não há", () => {
  expect(describeMasked({})).toBe("Não encontramos CPF, RG, telefone, e-mail nem dados bancários.");
});
