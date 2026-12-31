import { describe, expect, test } from "vitest";
import { tidyExtractedText } from "./pdf";
import { layoutPdfText, type PdfPiece } from "./pdf-layout";

const SIZE = 10;
/** Um trecho na página. A largura aproximada basta: cada letra ocupa meio corpo. */
const at = (x: number, y: number, str: string, width = str.length * 5): PdfPiece => ({
  str,
  x,
  y,
  width,
  fontSize: SIZE,
  hasEOL: false,
});
/** O pdf.js marca o fim de linha com um trecho vazio na posição do próximo. */
const lines = (...pieces: PdfPiece[]) =>
  pieces.flatMap((piece, index) => {
    const previous = pieces[index - 1];
    const isNewLine = previous !== undefined && previous.y !== piece.y;
    return isNewLine ? [{ ...piece, str: "", width: 0, hasEOL: true }, piece] : [piece];
  });
const read = (...pages: PdfPiece[][]) => tidyExtractedText(layoutPdfText(pages)).split("\n");

describe("cabeçalho e rodapé", () => {
  const page = (number: number, ...body: PdfPiece[]) =>
    lines(
      at(120, 807, "MODELO DE CONTRATO"),
      at(65, 34, "Contrato 0001/2027"),
      at(490, 34, `Página ${number}`),
      ...body,
    );

  test("saem quando se repetem na borda, mesmo com o número da página", () => {
    const pages = [
      page(1, at(71, 760, "1. O prazo é de 30 meses.")),
      page(2, at(71, 760, "2. O aluguel é de R$ 900,00.")),
    ];
    expect(read(...pages)).toEqual(["1. O prazo é de 30 meses.", "2. O aluguel é de R$ 900,00."]);
  });

  test("a frase cortada pela virada de página volta a ser uma só", () => {
    const pages = [
      page(1, at(71, 60, "1. O locatário pagará multa de")),
      page(2, at(71, 760, "três aluguéis.")),
    ];
    expect(read(...pages)).toEqual(["1. O locatário pagará multa de três aluguéis."]);
  });

  test("a numeração pode começar depois da capa", () => {
    const pages = [
      lines(at(71, 760, "CONTRATO")),
      lines(at(71, 760, "1. O prazo é de um ano."), at(300, 30, "1")),
      lines(at(71, 760, "2. O foro é Goiânia."), at(300, 30, "2")),
    ];
    expect(read(...pages)).toEqual(["CONTRATO", "1. O prazo é de um ano.", "2. O foro é Goiânia."]);
  });

  test("texto diferente na mesma altura fica", () => {
    const pages = [
      lines(at(71, 760, "1. O aluguel é de R$ 900,00."), at(71, 60, "Multa de 3 aluguéis.")),
      lines(at(71, 760, "2. O aluguel é de R$ 950,00."), at(71, 60, "Multa de 6 aluguéis.")),
    ];
    expect(read(...pages).join(" ")).toBe(
      "1. O aluguel é de R$ 900,00. Multa de 3 aluguéis. 2. O aluguel é de R$ 950,00. Multa de 6 aluguéis.",
    );
  });

  test("repetição no meio da página fica", () => {
    const body = (n: number) =>
      lines(at(71, 760, `Bloco ${n * 3}`), at(71, 400, "Sem prejuízo da multa."), at(71, 60, `Fim ${n * 5}`));
    expect(
      read(body(1), body(2))
        .join(" ")
        .match(/Sem prejuízo da multa\./g),
    ).toHaveLength(2);
  });

  test("duas vias iguais no mesmo arquivo não são cabeçalho", () => {
    const copy = () =>
      lines(
        ...Array.from({ length: 12 }, (_, index) =>
          at(71, 760 - index * 20, `${index + 1}. Cláusula igual.`),
        ),
      );
    expect(read(copy(), copy())).toHaveLength(24);
  });

  test("página que só tem o texto repetido fica como está", () => {
    const stamp = () => lines(at(71, 800, "Digitalizado"));
    expect(read(stamp(), stamp()).join(" ")).toBe("Digitalizado Digitalizado");
  });

  test("numa página só, nada é repetido", () => {
    expect(read(page(1, at(71, 760, "1. O prazo é de um ano.")))).toContain("1. O prazo é de um ano.");
  });
});

describe("linhas de tabela", () => {
  test("cada linha fica separada, e o parágrafo seguinte também", () => {
    const table = lines(
      at(71, 780, "3.1. O locatário pagará os seguintes valores:"),
      at(71, 765, "Aluguel"),
      at(201, 765, "R$ 2.400,00"),
      at(71, 750, "Condomínio"),
      at(201, 750, "R$ 480,00"),
      at(71, 735, "Total mensal"),
      at(201, 735, "R$ 3.000,00"),
      at(71, 720, "As partes concordam com os valores."),
    );
    expect(read(table)).toEqual([
      "3.1. O locatário pagará os seguintes valores:",
      "Aluguel R$ 2.400,00",
      "Condomínio R$ 480,00",
      "Total mensal R$ 3.000,00",
      "As partes concordam com os valores.",
    ]);
  });

  test("célula com mais de uma linha continua na linha dela", () => {
    const table = lines(
      at(71, 639, "Nacionalidade / estado"),
      at(71, 625, "civil"),
      at(201, 632, "Brasileira, casada"),
      at(71, 602, "Profissão"),
      at(201, 602, "Administradora"),
      at(71, 572, "Endereço"),
      at(201, 579, "Avenida Modelo, 1000, São Paulo/SP, CEP"),
      at(201, 565, "00000-000"),
    );
    expect(read(table)).toEqual([
      "Nacionalidade / estado civil Brasileira, casada",
      "Profissão Administradora",
      "Endereço Avenida Modelo, 1000, São Paulo/SP, CEP 00000-000",
    ]);
  });

  test("valores alinhados à direita também formam coluna", () => {
    const table = lines(
      at(71, 765, "Aluguel"),
      at(445, 765, "R$ 2.400,00"),
      at(71, 750, "IPTU"),
      at(455, 750, "R$ 120,00"),
    );
    expect(read(table)).toEqual(["Aluguel R$ 2.400,00", "IPTU R$ 120,00"]);
  });

  test("palavras afastadas por texto justificado não viram tabela", () => {
    const paragraph = lines(
      at(71, 765, "Na devolução antecipada, o locatário"),
      at(71, 750, "pagará"),
      at(201, 750, "multa"),
      at(330, 750, "de"),
      at(71, 735, "três"),
      at(201, 735, "aluguéis,"),
      at(330, 735, "sem"),
      at(71, 720, "desconto."),
    );
    expect(read(paragraph)).toEqual([
      "Na devolução antecipada, o locatário pagará multa de três aluguéis, sem desconto.",
    ]);
  });

  test("o número da cláusula afastado do texto não corta a frase", () => {
    const clauses = lines(
      at(71, 765, "5.1."),
      at(125, 765, "A multa por devolução antecipada será"),
      at(71, 750, "equivalente a"),
      at(71, 735, "Três aluguéis."),
      at(71, 720, "5.2."),
      at(125, 720, "O aviso é de"),
      at(71, 705, "30 dias."),
    );
    expect(read(clauses)).toEqual([
      "5.1. A multa por devolução antecipada será equivalente a Três aluguéis.",
      "5.2. O aviso é de 30 dias.",
    ]);
  });

  test("linha solta com espaço largo não basta para ser tabela", () => {
    const loose = lines(at(71, 765, "Goiânia, 5 de"), at(201, 765, "Março"), at(71, 750, "de 2026."));
    expect(read(loose)).toEqual(["Goiânia, 5 de Março de 2026."]);
  });
});
