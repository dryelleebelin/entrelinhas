/** Uma linha comum, ou um trecho em um ponto da página, como o de um cabeçalho ou de uma célula. */
type PdfLine = string | { text: string; x: number; y: number };

/** Monta um PDF mínimo e válido, para os testes não dependerem de arquivos binários. */
export function createPdf(
  pages: PdfLine[][],
  options: { encrypted?: boolean } = {},
): Uint8Array<ArrayBuffer> {
  const escape = (line: string) => line.replace(/[\\()]/g, "\\$&");
  const fontId = 3 + pages.length * 2;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, index) => `${3 + index * 2} 0 R`).join(" ")}] >>`,
    ...pages.flatMap((lines, index) => {
      const text = lines
        .map((line) =>
          typeof line === "string"
            ? `(${escape(line)}) Tj T*`
            : `1 0 0 1 ${line.x} ${line.y} Tm (${escape(line.text)}) Tj`,
        )
        .join("\n");
      const content = lines.length === 0 ? "0 0 100 100 re f" : `BT /F1 12 Tf 14 TL 50 780 Td\n${text}\nET`;
      return [
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${4 + index * 2} 0 R >>`,
        `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
      ];
    }),
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
  ];
  const secret = "00".repeat(32);
  if (options.encrypted)
    objects.push(`<< /Filter /Standard /V 1 /R 2 /O <${secret}> /U <${secret}> /P -4 >>`);

  let file = "%PDF-1.4\n";
  const offsets = objects.map((object, index) => {
    const offset = file.length;
    file += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  const start = file.length;
  const encrypt = options.encrypted ? ` /Encrypt ${objects.length} 0 R /ID [<${secret}> <${secret}>]` : "";
  file += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  file += offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("");
  file += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R${encrypt} >>\nstartxref\n${start}\n%%EOF`;
  return Uint8Array.from(file, (character) => character.charCodeAt(0));
}
