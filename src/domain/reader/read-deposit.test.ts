import { describe, expect, test } from "vitest";
import { readDeposit } from "./read-deposit";

const read = (...lines: string[]) => readDeposit(lines.join("\n"));

describe("caução", () => {
  test("lê o valor e o trecho literal da devolução", () => {
    expect(
      read(
        "6.1. Como garantia, o locatário depositará caução de R$ 7.200,00, equivalente a 3 (três) aluguéis, em caderneta de poupança.",
        "6.2. A caução será devolvida com os rendimentos ao final da locação, descontados eventuais débitos e danos comprovados.",
      ),
    ).toEqual({
      amountCents: 720_000,
      refund: {
        excerpt:
          "A caução será devolvida com os rendimentos ao final da locação, descontados eventuais débitos e danos comprovados.",
        number: "6.2",
      },
    });
  });

  test("sem cláusula de devolução, traz só o valor", () => {
    expect(read("6. O locatário entrega caução de R$ 3.000,00.")).toEqual({
      amountCents: 300_000,
      refund: null,
    });
  });

  test("dois valores diferentes: não escolhe nenhum", () => {
    expect(read("6. A caução é de R$ 3.000,00.", "7. A caução é de R$ 4.000,00.")).toBeNull();
  });

  test.each([
    "6. A garantia é prestada por fiador.",
    "6. Este contrato não tem caução nem fiador.",
    "6. O locatário poderá oferecer fiador ou caução.",
  ])("sem caução combinada, não diz nada: %s", (line) => {
    expect(read(line)).toBeNull();
  });
});
