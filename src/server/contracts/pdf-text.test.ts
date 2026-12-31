import { describe, expect, test } from "vitest";
import { createPdf } from "../../../tests/support/pdf";
import { MAX_PDF_BYTES } from "@/domain/text/pdf";
import { extractPdfText } from "./pdf-text";

describe("extractPdfText", () => {
  test("lê o texto de todas as páginas, com acentos e sem as quebras da margem", async () => {
    const pdf = createPdf([
      ["CONTRATO DE LOCAÇÃO", "1. O prazo da locação é de", "30 meses."],
      ["2. O aluguel é de R$ 900,00 (novecentos reais)."],
    ]);
    expect(await extractPdfText(pdf)).toEqual({
      ok: true,
      text: "CONTRATO DE LOCAÇÃO\n1. O prazo da locação é de 30 meses.\n2. O aluguel é de R$ 900,00 (novecentos reais).",
    });
  });

  test("tira o cabeçalho repetido e separa as linhas da tabela", async () => {
    const page = (number: number, ...body: { text: string; x: number; y: number }[]) => [
      { text: "MODELO DE CONTRATO", x: 200, y: 810 },
      ...body,
      { text: `Página ${number}`, x: 480, y: 30 },
    ];
    const pdf = createPdf([
      page(1, { text: "1. O locatário pagará:", x: 50, y: 760 }),
      page(
        2,
        { text: "Aluguel", x: 50, y: 760 },
        { text: "R$ 900,00", x: 250, y: 760 },
        { text: "Condomínio", x: 50, y: 740 },
        { text: "R$ 200,00", x: 250, y: 740 },
      ),
    ]);
    expect(await extractPdfText(pdf)).toEqual({
      ok: true,
      text: "1. O locatário pagará:\nAluguel R$ 900,00\nCondomínio R$ 200,00",
    });
  });

  test("PDF escaneado, sem texto, tem resposta própria", async () => {
    expect(await extractPdfText(createPdf([[]]))).toEqual({ ok: false, reason: "no-text" });
  });

  test("PDF com senha tem resposta própria", async () => {
    const pdf = createPdf([["segredo"]], { encrypted: true });
    expect(await extractPdfText(pdf)).toEqual({ ok: false, reason: "protected" });
  });

  test("arquivo que não é PDF é recusado sem abrir", async () => {
    const file = new TextEncoder().encode("PK\u0003\u0004 planilha");
    expect(await extractPdfText(file)).toEqual({ ok: false, reason: "not-pdf" });
  });

  test("PDF corrompido não derruba o servidor", async () => {
    const file = new TextEncoder().encode("%PDF-1.4\nlixo");
    expect(await extractPdfText(file)).toEqual({ ok: false, reason: "unreadable" });
  });

  test("acima de 4 MB é recusado", async () => {
    expect(await extractPdfText(new Uint8Array(MAX_PDF_BYTES + 1))).toEqual({
      ok: false,
      reason: "too-large",
    });
  });
});
